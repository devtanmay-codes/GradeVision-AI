"""Persistent administrator academic preferences and configurable warning rules."""
from decimal import Decimal, InvalidOperation
import re

import mysql.connector
from flask import jsonify, request, session


class PolicyError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


# Use these only for standalone numerical scoring, not as a silent fallback
# for a missing database configuration. The migration seeds the same defaults.
DEFAULT_POLICY = {
    "academic_year": "2026-2027",
    "current_semester": 1,
    "minimum_attendance": 75,
    "risk_marks_threshold": 50,
}
POLICY_FIELDS = frozenset(DEFAULT_POLICY)


def read_policy(db, lock=False):
    db.execute("""
        SELECT academic_year, current_semester, minimum_attendance,
               risk_marks_threshold, revision, updated_by
        FROM academic_settings WHERE settings_id = 1
    """ + (" FOR UPDATE" if lock else ""))
    row = db.fetchone()
    if not row:
        raise PolicyError("Run migration 002_academic_settings.sql to initialize academic settings.", 503)
    return {**row,
            "minimum_attendance": float(row["minimum_attendance"]),
            "risk_marks_threshold": float(row["risk_marks_threshold"])}


def percentage(value, label, minimum=0):
    if type(value) not in (int, float):
        raise PolicyError(f"{label} must be a number.")
    try:
        value = Decimal(str(value))
        if not value.is_finite() or not minimum <= value <= 100:
            raise PolicyError(f"{label} must be between {minimum} and 100.")
        if value != value.quantize(Decimal("0.01")):
            raise PolicyError(f"{label} may have at most two decimal places.")
        return value
    except InvalidOperation:
        raise PolicyError(f"{label} is invalid.") from None


def valid_year(value):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{4}", value):
        return False
    start, end = map(int, value.split("-"))
    return 1900 <= start < 9999 and end == start + 1


def save_policy(db, data, admin_id):
    if not isinstance(data, dict) or set(data) != POLICY_FIELDS | {"revision"}:
        raise PolicyError("Enter academic year, current semester, attendance threshold, marks warning threshold and revision.")
    previous = read_policy(db, lock=True)
    if type(data["revision"]) is not int or data["revision"] != previous["revision"]:
        raise PolicyError("Academic settings were changed. Refresh and try again.", 409)
    year = data["academic_year"]
    if not valid_year(year):
        raise PolicyError("Use consecutive academic years, such as 2026-2027.")
    semester = data["current_semester"]
    if type(semester) is not int or not 1 <= semester <= 8:
        raise PolicyError("Semester must be between 1 and 8.")
    minimum = percentage(data["minimum_attendance"], "Attendance warning threshold", 50)
    marks = percentage(data["risk_marks_threshold"], "Marks warning threshold")
    db.execute("""
        UPDATE academic_settings
        SET academic_year = %s, current_semester = %s, minimum_attendance = %s,
            risk_marks_threshold = %s, revision = revision + 1, updated_by = %s
        WHERE settings_id = 1
    """, (year, semester, minimum, marks, admin_id))
    return read_policy(db)


def classify_attendance(fraction, policy):
    """Keep the preexisting 50% Critical cutoff; configurable Low threshold."""
    if fraction is None:
        return "Unknown"
    fraction = float(fraction)
    if fraction < 0.50:
        return "Critical"
    if fraction < float(policy["minimum_attendance"]) / 100:
        return "Low"
    return "Satisfactory"


def register_academic_policy_routes(app, get_db, role_required):
    def respond(operation):
        try:
            with get_db() as db:
                data = operation(db)
            response = jsonify({"settings": data})
            response.headers["Cache-Control"] = "no-store"
            return response, 200
        except PolicyError as ex:
            return jsonify({"message": str(ex)}), ex.status
        except mysql.connector.Error:
            app.logger.exception("Unable to access academic settings")
            return jsonify({"message": "Unable to access academic settings. Check migration 002 and the database connection."}), 503

    @app.get("/api/admin/academic-settings")
    @role_required("admin")
    def get_academic_settings():
        return respond(read_policy)

    @app.put("/api/admin/academic-settings")
    @role_required("admin")
    def put_academic_settings():
        return respond(lambda db: save_policy(db, request.get_json(silent=True), session["user"]["id"]))
