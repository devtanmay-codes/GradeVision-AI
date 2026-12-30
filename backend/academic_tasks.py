"""Authorized academic tasks, private document uploads and official grade integration.

Practice resources deliberately have no upload, submission, evaluation or marks.
"""
import io
import json
import zipfile
from datetime import datetime, timezone
from pathlib import PurePath

import mysql.connector
from flask import jsonify, request, session, send_file
from werkzeug.exceptions import RequestEntityTooLarge
from werkzeug.utils import secure_filename

from academic_policy import read_policy, PolicyError
from academic_records import allowed_records, record_for_update, nullable_mark, RecordError
from dashboard import marks_fraction
from faculty_access import require_faculty_profile, faculty_has_permission, faculty_has_assignment, AccessError
from ml.live_predictions import prediction_for_enrollment, PredictionError

MAX_FILE = 5 * 1024 * 1024
MAX_REQUEST = 6 * 1024 * 1024
TYPES = {"standard", "additional_practice"}
EXTENSIONS = {".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg"}

class TaskError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def utc_now():
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)


def as_datetime(value):
    return datetime.fromisoformat(value) if isinstance(value, str) else value


def iso_utc(value):
    return as_datetime(value).isoformat(timespec="seconds") + "Z" if value is not None else None


def count_id(value):
    if type(value) is not int or not 1 <= value <= 4294967295:
        raise TaskError("Invalid student enrollment or task identifier.")
    return value


def clean_text(value, field, maximum, required=True):
    if not isinstance(value, str):
        raise TaskError(f"Enter valid {field}.")
    value = value.strip()
    if len(value) > maximum or (required and not value):
        raise TaskError(f"{field.capitalize()} must contain {'1 to' if required else 'at most'} {maximum} characters.")
    return value


def parse_due(value):
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            raise ValueError()
        due = parsed.astimezone(timezone.utc).replace(tzinfo=None, microsecond=0)
    except (ValueError, TypeError, OverflowError, AttributeError):
        raise TaskError("Choose a valid submission deadline.") from None
    if due <= utc_now():
        raise TaskError("Choose a future submission deadline.")
    return due


def capabilities(db, user):
    if user["role"] == "admin":
        return {"can_view": True, "can_post_practice": True, "can_post_standard": True, "can_evaluate": True}
    if user["role"] == "student":
        return {"can_view": True, "can_post_practice": False, "can_post_standard": False, "can_evaluate": False}
    manage = faculty_has_permission(db, user["id"], "manage_practice")
    graded = manage and faculty_has_permission(db, user["id"], "manage_marks")
    return {"can_view": manage, "can_post_practice": manage, "can_post_standard": graded, "can_evaluate": graded}


def require_view(db, user):
    caps = capabilities(db, user)
    if not caps["can_view"]:
        raise TaskError("Ask your administrator for Manage Academic Tasks permission.", 403)
    return caps


def lock_staff(db, user, standard=False):
    if user["role"] == "admin":
        return
    if user["role"] != "faculty":
        raise TaskError("Only authorized staff can manage academic tasks.", 403)
    # Same profile lock as the faculty access editor and academic grade writer.
    profile = require_faculty_profile(db, user["id"], lock=True)
    if not profile["is_active"]:
        raise TaskError("Your faculty account is inactive.", 403)
    caps = require_view(db, user)
    if standard and not caps["can_evaluate"]:
        raise TaskError("Manage Academic Marks permission is also required for standard assignments.", 403)


def require_pair(db, user, enrollment_id, subject_id, lock=False):
    if user["role"] == "faculty" and not faculty_has_assignment(db, user["id"], enrollment_id, subject_id):
        raise TaskError("This student-subject registration is not assigned to you.", 403)
    conditions = ["ss.enrollment_id = %s", "ss.subject_id = %s"]
    params = [enrollment_id, subject_id]
    if user["role"] == "student":
        conditions.append("s.user_id = %s")
        params.append(user["id"])
    db.execute("""
        SELECT ss.enrollment_id, ss.subject_id, u.is_active
        FROM student_subjects ss JOIN enrollments e ON e.enrollment_id = ss.enrollment_id
        JOIN students s ON s.student_id = e.student_id
        JOIN users u ON u.id = s.user_id
        WHERE """ + " AND ".join(conditions) + (" FOR UPDATE" if lock else ""), tuple(params))
    row = db.fetchone()
    if not row:
        raise TaskError("This student-subject registration is not accessible.", 403)
    return row


def valid_upload(upload, required=False):
    if upload is None or not upload.filename:
        if required:
            raise TaskError("Select a file to upload.")
        return None, None
    raw = upload.filename
    suffix = PurePath(raw.replace("\\", "/")).suffix.lower()
    if suffix not in EXTENSIONS:
        raise TaskError("Allowed files: PDF, DOCX, TXT, PNG, JPG/JPEG.")
    content = upload.stream.read(MAX_FILE + 1)
    if not content or len(content) > MAX_FILE:
        raise TaskError("Upload a non-empty file no larger than 5 MB.", 413 if len(content) > MAX_FILE else 400)
    valid = False
    if suffix == ".pdf":
        valid = content.startswith(b"%PDF-")
    elif suffix == ".png":
        valid = content.startswith(b"\x89PNG\r\n\x1a\n")
    elif suffix in {".jpg", ".jpeg"}:
        valid = content.startswith(b"\xff\xd8\xff")
    elif suffix == ".docx":
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as archive:
                names = set(archive.namelist())
                valid = {"[Content_Types].xml", "word/document.xml"}.issubset(names)
        except (zipfile.BadZipFile, OSError, ValueError):
            valid = False
    else:
        try:
            content.decode("utf-8-sig")
            valid = b"\x00" not in content
        except UnicodeDecodeError:
            valid = False
    if not valid:
        raise TaskError("The document does not match its file type.")
    # Never use a client filename as a storage path. Keep a safe download name.
    base = secure_filename(PurePath(raw.replace("\\", "/")).stem)[:180] or "document"
    return base + suffix, content


def has_previous(row):
    return row["assignment_marks"] is not None or (row["assignment_status"] or "Not recorded") != "Not recorded"


def sync_marks(db, enrollment_id, subject_id, score, status, updated_by, current):
    # Update ONLY assignment component. Do not touch internal/end-sem/attendance.
    if current["marks_record_id"] is None:
        db.execute("""
            INSERT INTO marks (enrollment_id, subject_id, assignment_marks, assignment_status, updated_by)
            VALUES (%s, %s, %s, %s, %s)
        """, (enrollment_id, subject_id, score, status, updated_by))
    else:
        db.execute("""
            UPDATE marks SET assignment_marks = %s, assignment_status = %s, updated_by = %s
            WHERE enrollment_id = %s AND subject_id = %s
        """, (score, status, updated_by, enrollment_id, subject_id))


def options(db, user):
    caps = capabilities(db, user)
    if not caps["can_post_practice"]:
        return {**caps, "registrations": []}
    keys = ("enrollment_id", "student_id", "student_name", "subject_id", "subject_name",
            "class_id", "course_code", "semester", "division", "academic_year", "assignment_managed")
    rows = allowed_records(db, user)["records"]
    # Inactive student accounts are excluded by the authoritative posting check.
    db.execute("SELECT s.student_id FROM students s JOIN users u ON u.id = s.user_id WHERE u.is_active = 1")
    active = {r["student_id"] for r in db.fetchall()}
    return {**caps, "registrations": [
        {**{key: r[key] for key in keys}, "has_previous_assignment": has_previous(r)}
        for r in rows if r["student_id"] in active
    ]}


def post_task(db, user, form, files):
    task_type = form.get("task_type")
    if task_type not in TYPES:
        raise TaskError("Choose Standard Assignment or Additional Practice Assignment.")
    standard = task_type == "standard"
    lock_staff(db, user, standard)
    subject = clean_text(form.get("subject_id"), "subject", 20)
    title = clean_text(form.get("title"), "title", 160)
    instructions = clean_text(form.get("instructions", ""), "instructions", 12000)
    if standard:
        due = parse_due(form.get("due_at"))
    else:
        if form.get("due_at"):
            raise TaskError("Additional practice resources do not have submission deadlines.")
        due = None
    try:
        ids = json.loads(form.get("enrollment_ids", "[]"))
    except (ValueError, TypeError):
        raise TaskError("Select valid students.") from None
    if not isinstance(ids, list) or not 1 <= len(ids) <= 500:
        raise TaskError("Select between 1 and 500 eligible students.")
    ids = [count_id(value) for value in ids]
    if len(set(ids)) != len(ids):
        raise TaskError("Duplicate student selection.")
    if form.get("replace_existing", "false") not in {"true", "false"}:
        raise TaskError("Invalid confirmation.")
    replace = form.get("replace_existing") == "true"
    records = {}
    # Lock registrations in consistent order. Recheck every selected pair.
    for enrollment in sorted(ids):
        registration = require_pair(db, user, enrollment, subject, lock=True)
        if not registration["is_active"]:
            raise TaskError("A selected student account is inactive. Refresh the list.", 409)
        if standard:
            record = record_for_update(db, enrollment, subject)
            if record["assignment_managed"]:
                raise TaskError("A selected student already has a standard assignment for this subject.", 409)
            if has_previous(record) and not replace:
                raise TaskError("A selected student has an existing assignment result. Confirm replacement or choose additional practice.", 409)
            records[enrollment] = record
    name, content = valid_upload(files.get("attachment"))
    now = utc_now()
    db.execute("""
        INSERT INTO assignments (subject_id, task_type, title, instructions, due_at, created_by, created_at,
                                 attachment_name, attachment_content)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
    """, (subject, task_type, title, instructions, due, user["id"], now, name, content))
    task_id = db.lastrowid
    for enrollment in sorted(ids):
        previous = records.get(enrollment)
        db.execute("""
            INSERT INTO assignment_submissions (assignment_id, enrollment_id, subject_id, task_type,
                                                previous_assignment_marks, previous_assignment_status)
            VALUES (%s,%s,%s,%s,%s,%s)
        """, (task_id, enrollment, subject, task_type,
              previous["assignment_marks"] if previous else None,
              (previous["assignment_status"] or "Not recorded") if previous else None))
        if standard:
            sync_marks(db, enrollment, subject, None, "Not recorded", user["id"], previous)
    return {"assignment_id": task_id, "allocated_students": len(ids), "message": "Academic task posted successfully."}


# Never select file BLOBs for task lists. Join exact enrollment + subject scope.
TASK_SELECT = """
SELECT t.assignment_id, t.title, t.instructions, t.subject_id, t.task_type, t.due_at,
       t.created_at, author.name AS author_name, t.attachment_name,
       sub.subject_name, a.enrollment_id, e.student_id, u.name AS student_name,
       c.course_code, c.semester, c.division, c.academic_year, a.submission_name, a.submitted_at,
       a.score, a.feedback, a.evaluated_at, evaluator.name AS evaluator_name, a.revision
FROM assignment_submissions a
JOIN assignments t ON t.assignment_id = a.assignment_id
JOIN users author ON author.id = t.created_by
JOIN enrollments e ON e.enrollment_id = a.enrollment_id
JOIN students s ON s.student_id = e.student_id
JOIN users u ON u.id = s.user_id
JOIN subjects sub ON sub.subject_id = a.subject_id
JOIN class_sections c ON c.class_id = e.class_id
LEFT JOIN users evaluator ON evaluator.id = a.evaluated_by
"""


def scope(user):
    if user["role"] == "admin":
        return "1 = 1", []
    if user["role"] == "student":
        return "s.user_id = %s", [user["id"]]
    return """EXISTS (SELECT 1 FROM faculty_assignments fa WHERE fa.faculty_user_id = %s
                      AND fa.enrollment_id = a.enrollment_id AND fa.subject_id = a.subject_id)""", [user["id"]]


def rows_for(db, user, task_id=None, enrollment=None, lock=False):
    where, params = scope(user)
    if task_id is not None:
        where += " AND t.assignment_id = %s"
        params.append(count_id(task_id))
    if enrollment is not None:
        where += " AND a.enrollment_id = %s"
        params.append(count_id(enrollment))
    db.execute(TASK_SELECT + " WHERE " + where +
               " ORDER BY t.created_at DESC, t.assignment_id DESC, e.student_id" + (" FOR UPDATE" if lock else ""), tuple(params))
    return db.fetchall()


def submission_status(row):
    if row["task_type"] == "additional_practice":
        return "Study resource"
    due = as_datetime(row["due_at"])
    submitted = as_datetime(row["submitted_at"])
    if submitted is not None:
        return "Late submission" if submitted > due else "Submitted"
    return "Not submitted" if utc_now() > due else "Pending"


def task_list(db, user):
    caps = capabilities(db, user)
    if not caps["can_view"]:
        return {**caps, "tasks": []}
    groups = {}
    for row in rows_for(db, user):
        key = row["assignment_id"]
        if key not in groups:
            groups[key] = {k: row[k] for k in ("assignment_id", "title", "instructions", "subject_id", "subject_name",
                           "task_type", "author_name", "attachment_name")}
            groups[key].update(due_at=iso_utc(row["due_at"]), created_at=iso_utc(row["created_at"]), students=[])
        item = {k: row[k] for k in ("enrollment_id", "student_id", "student_name", "course_code", "semester",
                                   "division", "academic_year", "submission_name", "feedback", "evaluator_name", "revision")}
        item.update(submission_status=submission_status(row), submitted_at=iso_utc(row["submitted_at"]),
                    evaluated_at=iso_utc(row["evaluated_at"]),
                    score=float(row["score"]) if row["score"] is not None else None,
                    can_submit=user["role"] == "student" and row["task_type"] == "standard" and row["evaluated_at"] is None,
                    can_evaluate=caps["can_evaluate"] and row["task_type"] == "standard" and row["submitted_at"] is not None)
        groups[key]["students"].append(item)
    return {**caps, "tasks": list(groups.values())}


def checked_row(db, user, task_id, enrollment, lock=False):
    rows = rows_for(db, user, task_id, enrollment, lock=lock)
    if not rows:
        raise TaskError("This assignment or submission is not accessible.", 403)
    return rows[0]


def check_revision(row, revision):
    if type(revision) is not int or revision != row["revision"]:
        raise TaskError("This submission changed. Refresh before continuing.", 409)


def upload_submission(db, user, task_id, enrollment, form, files):
    require_view(db, user)
    row = checked_row(db, user, task_id, enrollment)
    if row["task_type"] != "standard":
        raise TaskError("Additional Practice Assignments are study resources only. No submission is accepted.", 403)
    # Lock the registration first, then read the latest submission and marks.
    require_pair(db, user, enrollment, row["subject_id"], lock=True)
    row = checked_row(db, user, task_id, enrollment, lock=True)
    if row["evaluated_at"] is not None:
        raise TaskError("An evaluated submission cannot be replaced.", 409)
    try:
        revision = int(form.get("revision", ""))
    except (TypeError, ValueError, OverflowError):
        raise TaskError("Invalid submission revision.") from None
    check_revision(row, revision)
    name, content = valid_upload(files.get("file"), required=True)
    current = record_for_update(db, enrollment, row["subject_id"])
    now = utc_now()
    db.execute("""
        UPDATE assignment_submissions
        SET submission_name = %s, submission_content = %s, submitted_at = %s, revision = revision + 1
        WHERE assignment_id = %s AND enrollment_id = %s
    """, (name, content, now, task_id, enrollment))
    # Keep the actual upload timestamp on task; marks are pending evaluation.
    sync_marks(db, enrollment, row["subject_id"], None, "Not evaluated", user["id"], current)
    return {"message": "Assignment submitted successfully.",
            "status": "Late submission" if now > as_datetime(row["due_at"]) else "Submitted"}


def evaluate(db, user, task_id, enrollment, payload):
    lock_staff(db, user, standard=True)
    row = checked_row(db, user, task_id, enrollment)
    if row["task_type"] != "standard":
        raise TaskError("Additional Practice Assignments are study resources only and cannot be evaluated.", 403)
    require_pair(db, user, enrollment, row["subject_id"], lock=True)
    row = checked_row(db, user, task_id, enrollment, lock=True)
    if row["submitted_at"] is None:
        raise TaskError("A student must submit the standard assignment before evaluation.", 409)
    if not isinstance(payload, dict) or set(payload) != {"score", "feedback", "revision"}:
        raise TaskError("Send marks, feedback and the submission revision.")
    check_revision(row, payload["revision"])
    score = nullable_mark(payload["score"], "Assignment marks", 20)
    if score is None:
        raise TaskError("Enter a mark between 0 and 20. Zero is valid.")
    feedback = clean_text(payload["feedback"], "feedback", 5000, required=False)
    current = record_for_update(db, enrollment, row["subject_id"])
    db.execute("""
        UPDATE assignment_submissions SET score = %s, feedback = %s, evaluated_by = %s, evaluated_at = %s,
                                          revision = revision + 1
        WHERE assignment_id = %s AND enrollment_id = %s
    """, (score, feedback, user["id"], utc_now(), task_id, enrollment))
    sync_marks(db, enrollment, row["subject_id"], score, submission_status(row), user["id"], current)
    return {"message": "Evaluation saved. Official assignment marks and academic predictions are updated."}


def attachment(db, user, task_id):
    require_view(db, user)
    if not rows_for(db, user, task_id):
        raise TaskError("This assignment is not accessible.", 403)
    db.execute("SELECT attachment_name AS name, attachment_content AS content FROM assignments WHERE assignment_id = %s",
               (task_id,))
    row = db.fetchone()
    if not row or not row["name"] or row["content"] is None:
        raise TaskError("No attachment was posted.", 404)
    return row


def submission_file(db, user, task_id, enrollment):
    require_view(db, user)
    row = checked_row(db, user, task_id, enrollment)
    if row["task_type"] != "standard":
        raise TaskError("Study resources do not have submissions.", 403)
    db.execute("""
        SELECT submission_name AS name, submission_content AS content FROM assignment_submissions
        WHERE assignment_id = %s AND enrollment_id = %s
    """, (task_id, enrollment))
    stored = db.fetchone()
    if not stored or not stored["name"] or stored["content"] is None:
        raise TaskError("No assignment has been uploaded.", 404)
    return stored


def recommendations(db, user):
    require_view(db, user)
    policy = read_policy(db)
    rows = allowed_records(db, user)["records"]
    estimates = {}
    model_available = True
    for enrollment in dict.fromkeys(r["enrollment_id"] for r in rows):
        try:
            prediction = prediction_for_enrollment(db, user, enrollment)
            for sub in prediction["subjects"]:
                estimates[(enrollment, sub["subject_id"])] = sub.get("predicted_total")
        except (FileNotFoundError, PredictionError, ValueError, OSError):
            model_available = False
    result = []
    for r in rows:
        reasons = []
        if r["attendance_status"] in {"Low", "Critical"}:
            reasons.append("Attendance below academic threshold")
        actual = marks_fraction(r)
        if actual is not None and actual < policy["risk_marks_threshold"] / 100:
            reasons.append("Recorded marks below academic threshold")
        predicted = estimates.get((r["enrollment_id"], r["subject_id"]))
        if predicted is not None and predicted < policy["risk_marks_threshold"]:
            reasons.append("Predicted total below academic threshold")
        if reasons:
            result.append({**{key: r[key] for key in ("enrollment_id", "student_id", "student_name",
                        "subject_id", "subject_name", "course_code", "semester", "division", "academic_year")},
                           "reasons": reasons, "predicted_total": predicted,
                           "recorded_percent": round(100 * actual, 2) if actual is not None else None,
                           "attendance_percentage": r["attendance_percentage"]})
    return {"recommendations": result, "model_available": model_available,
            "note": "Recommendations are optional study-support indicators from current marks, attendance and model estimates."}


def register_task_routes(app, get_db, role_required):
    # Existing APIs only accept small JSON; bound the new multipart uploads.
    app.config["MAX_CONTENT_LENGTH"] = MAX_REQUEST

    def call(operation, status=200, file=False):
        try:
            with get_db() as db:
                result = operation(db, session["user"])
            if file:
                response = send_file(io.BytesIO(bytes(result["content"])), as_attachment=True,
                                     download_name=result["name"], mimetype="application/octet-stream", max_age=0)
            else:
                response = jsonify(result)
                response.status_code = status
            response.headers["Cache-Control"] = "no-store"
            response.headers["X-Content-Type-Options"] = "nosniff"
            return response
        except RequestEntityTooLarge:
            return jsonify({"message": "Upload must be no larger than 5 MB."}), 413
        except (TaskError, PolicyError, RecordError, AccessError) as error:
            return jsonify({"message": str(error)}), error.status
        except mysql.connector.IntegrityError:
            return jsonify({"message": "This task changed or already exists. Refresh and try again."}), 409
        except mysql.connector.Error:
            app.logger.exception("Academic Tasks database request failed")
            return jsonify({"message": "Unable to access Academic Tasks. Check that migration 003 is applied, then retry."}), 503

    @app.get("/api/tasks/options")
    @role_required("admin", "faculty", "student")
    def task_options():
        return call(options)

    @app.get("/api/tasks")
    @role_required("admin", "faculty", "student")
    def academic_tasks():
        return call(task_list)

    @app.get("/api/tasks/recommendations")
    @role_required("admin", "faculty", "student")
    def task_recommendations():
        return call(recommendations)

    @app.post("/api/tasks")
    @role_required("admin", "faculty")
    def create_task():
        return call(lambda db, user: post_task(db, user, request.form, request.files), 201)

    @app.post("/api/tasks/<int:task_id>/submissions/<int:enrollment_id>/upload")
    @role_required("student")
    def submit_task(task_id, enrollment_id):
        return call(lambda db, user: upload_submission(db, user, task_id, enrollment_id, request.form, request.files))

    @app.patch("/api/tasks/<int:task_id>/submissions/<int:enrollment_id>/evaluation")
    @role_required("admin", "faculty")
    def evaluate_task(task_id, enrollment_id):
        return call(lambda db, user: evaluate(db, user, task_id, enrollment_id, request.get_json(silent=True)))

    @app.get("/api/tasks/<int:task_id>/attachment")
    @role_required("admin", "faculty", "student")
    def download_attachment(task_id):
        return call(lambda db, user: attachment(db, user, task_id), file=True)

    @app.get("/api/tasks/<int:task_id>/submissions/<int:enrollment_id>/file")
    @role_required("admin", "faculty", "student")
    def download_submission(task_id, enrollment_id):
        return call(lambda db, user: submission_file(db, user, task_id, enrollment_id), file=True)
