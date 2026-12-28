"""Enrollment-specific surveys, with owner/admin writes and faculty summary-only scope."""
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
import hashlib
import json

from flask import jsonify, request, session
import mysql.connector

HOUR_FIELDS = ("home_hours_weekly", "library_hours_weekly", "practical_hours_weekly")
RATING_FIELDS = ("concept_understanding_1_to_5", "exam_preparation_1_to_5")
TEXT_FIELDS = (
    "revision_frequency", "assignment_completion", "difficult_subjects",
    "doubt_clearing", "resource_access", "study_schedule",
)
SURVEY_FIELDS = ("survey_status", *HOUR_FIELDS, "study_days_weekly", *RATING_FIELDS, *TEXT_FIELDS)

BASE_JOIN = """
FROM enrollments e
JOIN students s ON s.student_id = e.student_id
JOIN users u ON u.id = s.user_id
JOIN class_sections c ON c.class_id = e.class_id
LEFT JOIN surveys sv ON sv.enrollment_id = e.enrollment_id
"""
BASE_COLUMNS = """
e.enrollment_id, e.student_id, u.name AS student_name,
c.course_code, c.semester, c.division, c.academic_year,
sv.survey_status, sv.weekly_study_hours
"""


class SurveyError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def scope(user):
    if user["role"] == "admin":
        return [], []
    if user["role"] == "student":
        return ["s.user_id = %s"], [user["id"]]
    if user["role"] == "faculty":
        return ["""
            EXISTS (SELECT 1 FROM faculty_assignments fa
                    WHERE fa.faculty_user_id = %s AND fa.enrollment_id = e.enrollment_id)
        """], [user["id"]]
    raise SurveyError("You cannot access study surveys.", 403)


def json_value(value):
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value


def survey_summary(row):
    result = {key: json_value(row[key]) for key in (
        "enrollment_id", "student_id", "student_name", "course_code",
        "semester", "division", "academic_year", "survey_status", "weekly_study_hours",
    )}
    result["survey_status"] = result["survey_status"] or "Not submitted"
    if result["survey_status"] != "Completed":
        result["weekly_study_hours"] = None
    return result


def list_surveys(db, user):
    conditions, params = scope(user)
    where = " WHERE " + " AND ".join(conditions) if conditions else ""
    db.execute("SELECT " + BASE_COLUMNS + BASE_JOIN + where + """
        ORDER BY c.academic_year DESC, c.semester DESC, e.student_id, e.enrollment_id
    """, tuple(params))
    return [survey_summary(row) for row in db.fetchall()]


def read_survey_row(db, user, enrollment_id, lock=False):
    if user["role"] not in {"admin", "student"}:
        raise SurveyError("Faculty can view assigned survey summaries only.", 403)
    conditions, params = scope(user)
    conditions.append("e.enrollment_id = %s")
    params.append(enrollment_id)
    fields = ", ".join("sv." + field for field in SURVEY_FIELDS if field != "survey_status")
    db.execute("SELECT " + BASE_COLUMNS + ", sv.enrollment_id AS survey_id, " + fields +
               ", sv.submitted_at " + BASE_JOIN + " WHERE " + " AND ".join(conditions) +
               (" FOR UPDATE" if lock else ""), tuple(params))
    row = db.fetchone()
    if not row:
        raise SurveyError("Survey enrollment not available.", 404 if user["role"] == "admin" else 403)
    return row


def survey_version(row):
    values = [bool(row["survey_id"] is not None)] + [
        json_value(row[field]) for field in SURVEY_FIELDS
    ]
    return hashlib.sha256(json.dumps(values, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()


def serialize_survey(row):
    return {
        **survey_summary(row),
        **{field: json_value(row[field]) for field in SURVEY_FIELDS if field != "survey_status"},
        "submitted_at": json_value(row["submitted_at"]),
        "version": survey_version(row),
    }


def number(value, label):
    if value is None:
        return None
    if type(value) not in (int, float):
        raise SurveyError(f"{label} must be a number or blank.")
    try:
        value = Decimal(str(value))
        if not value.is_finite() or not 0 <= value <= 168 or value != value.quantize(Decimal("0.01")):
            raise SurveyError(f"{label} must be 0–168 with up to two decimal places.")
        return value
    except InvalidOperation:
        raise SurveyError(f"{label} is not a valid number.") from None


def optional_integer(value, label, minimum, maximum):
    if value is None:
        return None
    if type(value) is not int or not minimum <= value <= maximum:
        raise SurveyError(f"{label} must be a whole number between {minimum} and {maximum}, or blank.")
    return value


def optional_text(value, label, maximum):
    if value is None:
        return None
    if not isinstance(value, str) or len(value.strip()) > maximum:
        raise SurveyError(f"{label} may have at most {maximum} characters.")
    return value.strip() or None


def validated_values(data):
    if not isinstance(data, dict) or set(data) != set(SURVEY_FIELDS) | {"version"}:
        raise SurveyError("Send the complete study survey form and its version.")
    status = data["survey_status"]
    if not isinstance(status, str) or status not in {"Completed", "Not submitted"}:
        raise SurveyError("Choose Save Draft or Submit Survey.")
    hours = {field: number(data[field], field.replace("_", " ").capitalize()) for field in HOUR_FIELDS}
    if sum(value for value in hours.values() if value is not None) > 168:
        raise SurveyError("Combined weekly study hours cannot exceed 168.")
    if status == "Completed" and any(value is None for value in hours.values()):
        raise SurveyError("Enter all three weekly study-hour values, using zero only if no time was spent.")
    return {
        "survey_status": status, **hours,
        "study_days_weekly": optional_integer(data["study_days_weekly"], "Study days per week", 0, 7),
        **{field: optional_integer(data[field], field.replace("_", " "), 1, 5) for field in RATING_FIELDS},
        **{field: optional_text(data[field], field.replace("_", " "), 1000 if field == "difficult_subjects" else 100)
           for field in TEXT_FIELDS},
    }


def save_survey(db, user, enrollment_id, data):
    values = validated_values(data)
    # Lock the enrollment/survey before comparing the version and writing.
    row = read_survey_row(db, user, enrollment_id, lock=True)
    if data["version"] != survey_version(row):
        raise SurveyError("This survey has changed since you opened it. Reload before saving.", 409)
    fields = list(SURVEY_FIELDS)
    params = tuple(values[field] for field in fields)
    # submitted_at records submission, while drafts are excluded from model inputs.
    submitted = "CURRENT_TIMESTAMP" if values["survey_status"] == "Completed" else "NULL"
    if row["survey_id"] is None:
        db.execute("INSERT INTO surveys (enrollment_id, " + ", ".join(fields) +
                   ", submitted_at) VALUES (%s, " + ", ".join(["%s"] * len(fields)) +
                   ", " + submitted + ")", (enrollment_id, *params))
    else:
        db.execute("UPDATE surveys SET " + ", ".join(field + " = %s" for field in fields) +
                   ", submitted_at = " + submitted + " WHERE enrollment_id = %s", (*params, enrollment_id))
    return serialize_survey(read_survey_row(db, user, enrollment_id))


def register_survey_routes(app, get_db, role_required):
    def respond(operation):
        try:
            with get_db() as db:
                data = operation(db, session["user"])
            response = jsonify(data)
            response.headers["Cache-Control"] = "no-store"
            return response, 200
        except SurveyError as ex:
            return jsonify({"message": str(ex)}), ex.status
        except mysql.connector.IntegrityError:
            app.logger.exception("Survey constraint validation failed")
            return jsonify({"message": "Survey records changed or contain invalid values. Reload and try again."}), 409
        except mysql.connector.Error:
            app.logger.exception("Unable to access study surveys")
            return jsonify({"message": "Unable to access study surveys. Check the database connection."}), 503

    @app.get("/api/surveys")
    @role_required("admin", "faculty", "student")
    def get_surveys():
        return respond(lambda db, user: {"surveys": list_surveys(db, user),
                                         "can_edit": user["role"] in {"admin", "student"}})

    @app.get("/api/surveys/<int:enrollment_id>")
    @role_required("admin", "student")
    def get_survey(enrollment_id):
        return respond(lambda db, user: {"survey": serialize_survey(read_survey_row(db, user, enrollment_id))})

    @app.put("/api/surveys/<int:enrollment_id>")
    @role_required("admin", "student")
    def put_survey(enrollment_id):
        return respond(lambda db, user: {"survey": save_survey(db, user, enrollment_id, request.get_json(silent=True))})
