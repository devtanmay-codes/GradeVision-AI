"""Live academic records with student, faculty and administrator access control."""
import hashlib
import json
from decimal import Decimal, InvalidOperation

import mysql.connector
from flask import jsonify, request, session

from academic_policy import read_policy, classify_attendance, PolicyError

from faculty_access import (
    AccessError,
    require_faculty_profile,
    faculty_has_permission,
    faculty_has_assignment,
)

# Single canonical dataset: actual records live in MySQL, not in the ML workbook.
RECORD_SELECT = """
SELECT ss.enrollment_id, ss.subject_id, e.student_id, u.name AS student_name,
       e.roll_number, c.class_id, c.course_code, c.semester, c.division, c.academic_year,
       sub.subject_name, sub.internal_max, sub.assignment_max, sub.end_sem_max,
       sub.total_max,
       a.enrollment_id AS attendance_record_id,
       a.lectures_conducted, a.lectures_attended, a.attendance_percentage, a.attendance_status,
       m.enrollment_id AS marks_record_id,
       m.internal_marks, m.internal_status, m.assignment_marks,
       CASE WHEN task_sub.assignment_id IS NOT NULL AND task_sub.submitted_at IS NULL
                      AND task.due_at < UTC_TIMESTAMP() THEN 'Not submitted'
            ELSE m.assignment_status END AS assignment_status,
       CASE WHEN task_sub.assignment_id IS NOT NULL THEN 1 ELSE 0 END AS assignment_managed,
       m.end_sem_marks, m.end_sem_status, m.actual_total
FROM student_subjects ss
JOIN enrollments e ON e.enrollment_id = ss.enrollment_id
JOIN students s ON s.student_id = e.student_id
JOIN users u ON u.id = s.user_id
JOIN class_sections c ON c.class_id = e.class_id
JOIN subjects sub ON sub.subject_id = ss.subject_id
LEFT JOIN attendance a ON a.enrollment_id = ss.enrollment_id AND a.subject_id = ss.subject_id
LEFT JOIN marks m ON m.enrollment_id = ss.enrollment_id AND m.subject_id = ss.subject_id
LEFT JOIN assignment_submissions task_sub ON task_sub.enrollment_id = ss.enrollment_id
    AND task_sub.subject_id = ss.subject_id AND task_sub.standard_slot = 1
LEFT JOIN assignments task ON task.assignment_id = task_sub.assignment_id
"""

ATTENDANCE_FIELDS = ("lectures_conducted", "lectures_attended")
MARK_FIELDS = ("internal_marks", "internal_status", "assignment_marks",
               "assignment_status", "end_sem_marks", "end_sem_status")

EXAM_STATUSES = {"Not recorded", "Present", "Absent", "Result pending"}
ASSIGNMENT_STATUSES = {"Not recorded", "Submitted", "Late submission", "Not submitted", "Not evaluated"}


class RecordError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def version_for(row, fields):
    # Normalizing Decimal avoids connector-specific representations (e.g. 3.00).
    values = [float(row[key]) if isinstance(row[key], Decimal) else row[key] for key in fields]
    raw = json.dumps(values, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def serialize_record(row, policy):
    result = {key: float(value) if isinstance(value, Decimal) else value
              for key, value in row.items()
              if key not in {"attendance_record_id", "marks_record_id"}}
    # MySQL stores attendance as a fraction; the public API displays percentages.
    fraction = row["attendance_percentage"]
    result["attendance_percentage"] = round(float(fraction) * 100, 2) if fraction is not None else None
    result["attendance_status"] = classify_attendance(fraction, policy)
    for field in ("internal_status", "assignment_status", "end_sem_status"):
        result[field] = row[field] or "Not recorded"
    result["assignment_managed"] = bool(row["assignment_managed"])
    result["attendance_version"] = version_for(row, ATTENDANCE_FIELDS)
    result["marks_version"] = version_for(row, MARK_FIELDS)
    return result


def record_for_update(db, enrollment_id, subject_id):
    # A locking read retrieves the latest committed values even if another
    # read in this transaction created an earlier snapshot.
    db.execute(RECORD_SELECT + " WHERE ss.enrollment_id = %s AND ss.subject_id = %s FOR UPDATE",
               (enrollment_id, subject_id))
    row = db.fetchone()
    if not row:
        raise RecordError("Student-subject record not found.", 404)
    return row


def allowed_records(db, user):
    policy = read_policy(db)
    role = user["role"]
    if role == "admin":
        where, params = "", ()
        can_attendance, can_marks = True, True
    elif role == "faculty":
        where = """
            WHERE EXISTS (SELECT 1 FROM faculty_assignments fa
                          WHERE fa.faculty_user_id = %s
                            AND fa.enrollment_id = ss.enrollment_id
                            AND fa.subject_id = ss.subject_id)
        """
        params = (user["id"],)
        can_attendance = faculty_has_permission(db, user["id"], "manage_attendance")
        can_marks = faculty_has_permission(db, user["id"], "manage_marks")
    elif role == "student":
        where, params = " WHERE s.user_id = %s", (user["id"],)
        can_attendance, can_marks = False, False
    else:
        raise RecordError("You are not authorized to access these records.", 403)

    db.execute(RECORD_SELECT + where + """
        ORDER BY CASE WHEN c.academic_year = %s AND c.semester = %s THEN 0
                      WHEN c.academic_year = %s THEN 1 ELSE 2 END,
                 c.academic_year DESC, c.class_id, e.student_id, ss.subject_id
    """, (*params, policy["academic_year"], policy["current_semester"], policy["academic_year"]))
    return {
        "records": [serialize_record(row, policy) for row in db.fetchall()],
        "attendance_warning_threshold": policy["minimum_attendance"],
        "can_manage_attendance": can_attendance,
        "can_manage_marks": can_marks,
    }


def require_write_access(db, user, permission, enrollment_id, subject_id):
    if user["role"] == "admin":
        return
    if user["role"] != "faculty":
        raise RecordError("Only authorized faculty and administrators can edit records.", 403)

    # Serialize access changes with Faculty Access's profile lock. Once a grant
    # or assignment is revoked, a later write cannot use the stale selection.
    try:
        profile = require_faculty_profile(db, user["id"], lock=True)
    except AccessError:
        raise RecordError("You do not have an authorized faculty profile.", 403) from None
    if (not profile["is_active"]
            or not faculty_has_permission(db, user["id"], permission)
            or not faculty_has_assignment(db, user["id"], enrollment_id, subject_id)):
        raise RecordError("You do not have permission to edit this student and subject.", 403)


def require_payload(data, fields, row):
    if not isinstance(data, dict) or set(data) != set(fields) | {"version"}:
        raise RecordError("Send the required record fields and version.")
    if data["version"] != version_for(row, fields):
        raise RecordError("This record was changed after you opened it. Refresh the records before saving.", 409)


def nullable_count(value, label):
    if value is None:
        return None
    if type(value) is not int or not 0 <= value <= 65535:
        raise RecordError(f"{label} must be a whole number between 0 and 65,535, or blank.")
    return value


def nullable_mark(value, label, maximum):
    if value is None:
        return None
    if type(value) not in (int, float):
        raise RecordError(f"{label} must be a number or blank.")
    try:
        value = Decimal(str(value))
        if not value.is_finite() or not 0 <= value <= maximum:
            raise RecordError(f"{label} must be between 0 and {maximum}.")
        if value != value.quantize(Decimal("0.01")):
            raise RecordError(f"{label} may have at most two decimal places.")
        return value
    except InvalidOperation:
        raise RecordError(f"{label} is not a valid mark.") from None


def validated_mark(data, mark_field, status_field, label, maximum, valid_statuses, scored_statuses):
    mark = nullable_mark(data[mark_field], label, maximum)
    status = data[status_field]
    if not isinstance(status, str) or status not in valid_statuses:
        raise RecordError(f"Select a valid {label.lower()} status.")
    if status in scored_statuses and mark is None:
        raise RecordError(f"Enter {label.lower()} for a scored assessment. Zero is valid.")
    if status not in scored_statuses and mark is not None:
        raise RecordError(f"Leave {label.lower()} blank when the status is {status}.")
    return mark, status


def save_attendance(db, user, enrollment_id, subject_id, data):
    require_write_access(db, user, "manage_attendance", enrollment_id, subject_id)
    row = record_for_update(db, enrollment_id, subject_id)
    require_payload(data, ATTENDANCE_FIELDS, row)
    conducted = nullable_count(data["lectures_conducted"], "Lectures conducted")
    attended = nullable_count(data["lectures_attended"], "Lectures attended")
    if attended is not None and (conducted is None or attended > conducted):
        raise RecordError("Attended lectures cannot exceed conducted lectures; enter conducted lectures first.")
    if row["attendance_record_id"] is None:
        db.execute("""
            INSERT INTO attendance
                (enrollment_id, subject_id, lectures_conducted, lectures_attended, updated_by)
            VALUES (%s, %s, %s, %s, %s)
        """, (enrollment_id, subject_id, conducted, attended, user["id"]))
    else:
        db.execute("""
            UPDATE attendance
            SET lectures_conducted = %s, lectures_attended = %s, updated_by = %s
            WHERE enrollment_id = %s AND subject_id = %s
        """, (conducted, attended, user["id"], enrollment_id, subject_id))
    return serialize_record(record_for_update(db, enrollment_id, subject_id), read_policy(db))


def save_marks(db, user, enrollment_id, subject_id, data):
    require_write_access(db, user, "manage_marks", enrollment_id, subject_id)
    row = record_for_update(db, enrollment_id, subject_id)
    require_payload(data, MARK_FIELDS, row)
    internal = validated_mark(data, "internal_marks", "internal_status", "Internal marks",
                              row["internal_max"], EXAM_STATUSES, {"Present"})
    assignment = validated_mark(data, "assignment_marks", "assignment_status", "Assignment marks",
                                row["assignment_max"], ASSIGNMENT_STATUSES, {"Submitted", "Late submission"})
    if row["assignment_managed"] and (
            assignment[0] != (Decimal(str(row["assignment_marks"])) if row["assignment_marks"] is not None else None)
            or assignment[1] != row["assignment_status"]):
        raise RecordError("This assignment is managed by Academic Tasks. Evaluate it there instead.", 409)
    end_sem = validated_mark(data, "end_sem_marks", "end_sem_status", "End-semester marks",
                             row["end_sem_max"], EXAM_STATUSES, {"Present"})
    values = (*internal, *assignment, *end_sem, user["id"])
    if row["marks_record_id"] is None:
        db.execute("""
            INSERT INTO marks (
                enrollment_id, subject_id, internal_marks, internal_status,
                assignment_marks, assignment_status, end_sem_marks, end_sem_status, updated_by
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (enrollment_id, subject_id, *values))
    else:
        db.execute("""
            UPDATE marks SET internal_marks = %s, internal_status = %s,
              assignment_marks = %s, assignment_status = %s,
              end_sem_marks = %s, end_sem_status = %s, updated_by = %s
            WHERE enrollment_id = %s AND subject_id = %s
        """, (*values, enrollment_id, subject_id))
    return serialize_record(record_for_update(db, enrollment_id, subject_id), read_policy(db))


def register_academic_record_routes(app, get_db, role_required):
    def process(operation):
        try:
            with get_db() as db:
                result = operation(db)
            return jsonify(result), 200
        except (RecordError, PolicyError) as error:
            return jsonify({"message": str(error)}), error.status
        except mysql.connector.IntegrityError:
            app.logger.exception("Academic record validation failed in database")
            return jsonify({"message": "The academic record could not be saved. Refresh and try again."}), 409
        except mysql.connector.Error:
            app.logger.exception("Academic records database error")
            return jsonify({"message": "Unable to access the database."}), 503

    @app.get("/api/academic/records")
    @role_required("admin", "faculty", "student")
    def academic_records():
        return process(lambda db: allowed_records(db, session["user"]))

    @app.patch("/api/academic/records/<int:enrollment_id>/<subject_id>/attendance")
    @role_required("admin", "faculty")
    def academic_update_attendance(enrollment_id, subject_id):
        data = request.get_json(silent=True)
        return process(lambda db: {"record": save_attendance(
            db, session["user"], enrollment_id, subject_id, data)})

    @app.patch("/api/academic/records/<int:enrollment_id>/<subject_id>/marks")
    @role_required("admin", "faculty")
    def academic_update_marks(enrollment_id, subject_id):
        data = request.get_json(silent=True)
        return process(lambda db: {"record": save_marks(
            db, session["user"], enrollment_id, subject_id, data)})
