"""Persistent faculty access administration for GradeVision AI."""
import hashlib
import json

import mysql.connector
from flask import jsonify, request, session

# These are the existing permission catalog IDs. High-privilege account and
# system administration remains admin-only; unknown codes are denied.
GRANTABLE_PERMISSIONS = frozenset({
    "create_students", "edit_students", "manage_attendance", "manage_marks",
    "manage_practice", "view_reports", "generate_reports", "download_reports",
    "import_data",
})


class AccessError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def require_faculty_profile(db, faculty_id, lock=False):
    suffix = " FOR UPDATE" if lock else ""
    db.execute("""
        SELECT f.user_id, u.name, u.email, u.is_active
        FROM faculty f JOIN users u ON u.id = f.user_id
        WHERE f.user_id = %s AND u.role = 'faculty'
    """ + suffix, (faculty_id,))
    row = db.fetchone()
    if not row:
        raise AccessError("Faculty profile not found.", 404)
    return row


def permission_codes(db, faculty_id):
    db.execute("SELECT permission_code FROM faculty_permissions WHERE faculty_user_id = %s",
               (faculty_id,))
    return {row["permission_code"] for row in db.fetchall()}


def assignment_pairs(db, faculty_id):
    db.execute("""
        SELECT enrollment_id, subject_id FROM faculty_assignments
        WHERE faculty_user_id = %s
    """, (faculty_id,))
    return {(row["enrollment_id"], row["subject_id"]) for row in db.fetchall()}


def version_for(grants, pairs):
    # A stale editor cannot overwrite another administrator's saved changes.
    content = json.dumps([sorted(grants), sorted(pairs)], separators=(",", ":"))
    return hashlib.sha256(content.encode()).hexdigest()


def access_payload(grants, pairs):
    return {
        "permission_codes": sorted(grants & GRANTABLE_PERMISSIONS),
        "assignments": [
            {"enrollment_id": enrollment_id, "subject_id": subject_id}
            for enrollment_id, subject_id in sorted(pairs)
        ],
        "version": version_for(grants, pairs),
    }


def registration_rows(db):
    db.execute("""
        SELECT ss.enrollment_id, ss.subject_id, e.student_id, u.name AS student_name,
               e.roll_number, c.class_id, c.course_code, c.semester, c.division,
               c.academic_year, sub.subject_name
        FROM student_subjects ss
        JOIN enrollments e ON e.enrollment_id = ss.enrollment_id
        JOIN students s ON s.student_id = e.student_id
        JOIN users u ON u.id = s.user_id
        JOIN class_sections c ON c.class_id = e.class_id
        JOIN subjects sub ON sub.subject_id = ss.subject_id
        ORDER BY c.academic_year DESC, c.class_id, e.student_id, sub.subject_id
    """)
    return db.fetchall()


def validate_payload(db, data):
    if not isinstance(data, dict) or set(data) != {"permission_codes", "assignments", "version"}:
        raise AccessError("Send permission codes, student-subject assignments and the access version.")
    grants = data["permission_codes"]
    pairs = data["assignments"]
    if (not isinstance(grants, list) or len(grants) > 100
            or any(not isinstance(code, str) for code in grants)
            or len(grants) != len(set(grants))):
        raise AccessError("Invalid permission list.")
    grant_set = set(grants)
    db.execute("SELECT permission_code FROM permissions")
    catalog = {row["permission_code"] for row in db.fetchall()}
    if not grant_set.issubset(GRANTABLE_PERMISSIONS & catalog):
        raise AccessError("One or more permissions are unknown or reserved for administrators.")

    if not isinstance(pairs, list) or len(pairs) > 10000:
        raise AccessError("Invalid assignment list.")
    pair_set = set()
    for entry in pairs:
        if (not isinstance(entry, dict) or set(entry) != {"enrollment_id", "subject_id"}
                or type(entry["enrollment_id"]) is not int or entry["enrollment_id"] < 1
                or not isinstance(entry["subject_id"], str)
                or not 1 <= len(entry["subject_id"]) <= 20):
            raise AccessError("Each assignment must contain a valid enrollment and subject.")
        pair = (entry["enrollment_id"], entry["subject_id"])
        if pair in pair_set:
            raise AccessError("Duplicate student-subject assignment.")
        pair_set.add(pair)
    db.execute("SELECT enrollment_id, subject_id FROM student_subjects")
    registrations = {(row["enrollment_id"], row["subject_id"]) for row in db.fetchall()}
    if not pair_set.issubset(registrations):
        raise AccessError("One or more student-subject registrations do not exist.")
    return grant_set, pair_set


def save_access(db, faculty_id, admin_id, data):
    # Serialize concurrent edits to one faculty profile; preserve the timestamp
    # and granting admin on assignments and grants that have not changed.
    require_faculty_profile(db, faculty_id, lock=True)
    desired_grants, desired_pairs = validate_payload(db, data)
    old_grants = permission_codes(db, faculty_id)
    old_pairs = assignment_pairs(db, faculty_id)
    if data["version"] != version_for(old_grants, old_pairs):
        raise AccessError("Access was changed elsewhere. Reload before saving again.", 409)

    for code in old_grants - desired_grants:
        db.execute("DELETE FROM faculty_permissions WHERE faculty_user_id = %s AND permission_code = %s",
                   (faculty_id, code))
    for code in desired_grants - old_grants:
        db.execute("""
            INSERT INTO faculty_permissions (faculty_user_id, permission_code, granted_by_user_id)
            VALUES (%s, %s, %s)
        """, (faculty_id, code, admin_id))
    for enrollment_id, subject_id in old_pairs - desired_pairs:
        db.execute("""
            DELETE FROM faculty_assignments
            WHERE faculty_user_id = %s AND enrollment_id = %s AND subject_id = %s
        """, (faculty_id, enrollment_id, subject_id))
    for enrollment_id, subject_id in desired_pairs - old_pairs:
        db.execute("""
            INSERT INTO faculty_assignments
                (faculty_user_id, enrollment_id, subject_id, assigned_by_user_id)
            VALUES (%s, %s, %s, %s)
        """, (faculty_id, enrollment_id, subject_id, admin_id))
    return access_payload(desired_grants, desired_pairs)


def faculty_has_permission(db, faculty_id, code):
    """Use inside future faculty action APIs, not as an authorization substitute."""
    if code not in GRANTABLE_PERMISSIONS:
        return False
    db.execute("""
        SELECT 1 FROM faculty_permissions fp JOIN users u ON u.id = fp.faculty_user_id
        WHERE fp.faculty_user_id = %s AND fp.permission_code = %s
          AND u.role = 'faculty' AND u.is_active = 1
    """, (faculty_id, code))
    return db.fetchone() is not None


def faculty_has_assignment(db, faculty_id, enrollment_id, subject_id):
    """Scope check for future mark/attendance writes; require the action grant too."""
    db.execute("""
        SELECT 1 FROM faculty_assignments fa JOIN users u ON u.id = fa.faculty_user_id
        WHERE fa.faculty_user_id = %s AND fa.enrollment_id = %s AND fa.subject_id = %s
          AND u.role = 'faculty' AND u.is_active = 1
    """, (faculty_id, enrollment_id, subject_id))
    return db.fetchone() is not None


def register_faculty_access_routes(app, get_db, role_required):
    def process(operation):
        try:
            with get_db() as db:
                result = operation(db)
            return jsonify(result), 200
        except AccessError as error:
            return jsonify({"message": str(error)}), error.status
        except mysql.connector.IntegrityError:
            app.logger.exception("Faculty access integrity error")
            return jsonify({"message": "Unable to save access. Some records may have changed. Reload and retry."}), 409
        except mysql.connector.Error:
            app.logger.exception("Faculty access database error")
            return jsonify({"message": "Unable to access the database."}), 503

    @app.get("/api/admin/faculty-access/options")
    @role_required("admin")
    def admin_faculty_access_options():
        def operation(db):
            db.execute("""
                SELECT f.user_id AS id, u.name, u.email, u.is_active
                FROM faculty f JOIN users u ON u.id = f.user_id
                WHERE u.role = 'faculty' ORDER BY u.name, u.id
            """)
            faculty = db.fetchall()
            for row in faculty:
                row["active"] = bool(row.pop("is_active"))
            db.execute("SELECT permission_code, permission_name FROM permissions ORDER BY permission_code")
            permissions = db.fetchall()
            for row in permissions:
                row["grantable"] = row["permission_code"] in GRANTABLE_PERMISSIONS
            return {"faculty": faculty, "permissions": permissions, "registrations": registration_rows(db)}
        return process(operation)

    @app.get("/api/admin/faculty-access/<int:faculty_id>")
    @role_required("admin")
    def admin_faculty_access(faculty_id):
        def operation(db):
            require_faculty_profile(db, faculty_id)
            return access_payload(permission_codes(db, faculty_id), assignment_pairs(db, faculty_id))
        return process(operation)

    @app.put("/api/admin/faculty-access/<int:faculty_id>")
    @role_required("admin")
    def admin_save_faculty_access(faculty_id):
        data = request.get_json(silent=True)
        return process(lambda db: save_access(db, faculty_id, session["user"]["id"], data))

    @app.get("/api/faculty/access")
    @role_required("faculty")
    def current_faculty_access():
        def operation(db):
            faculty_id = session["user"]["id"]
            require_faculty_profile(db, faculty_id)
            db.execute("""
                SELECT p.permission_code, p.permission_name
                FROM faculty_permissions fp JOIN permissions p ON p.permission_code = fp.permission_code
                WHERE fp.faculty_user_id = %s ORDER BY p.permission_name
            """, (faculty_id,))
            grants = [row for row in db.fetchall() if row["permission_code"] in GRANTABLE_PERMISSIONS]
            # Query only the authenticated teacher's scope, never other assignments.
            db.execute("""
                SELECT e.student_id, u.name AS student_name, fa.enrollment_id,
                       fa.subject_id, sub.subject_name, c.course_code, c.semester,
                       c.division, c.academic_year
                FROM faculty_assignments fa
                JOIN enrollments e ON e.enrollment_id = fa.enrollment_id
                JOIN students s ON s.student_id = e.student_id
                JOIN users u ON u.id = s.user_id
                JOIN subjects sub ON sub.subject_id = fa.subject_id
                JOIN class_sections c ON c.class_id = e.class_id
                WHERE fa.faculty_user_id = %s
                ORDER BY c.academic_year DESC, e.student_id, fa.subject_id
            """, (faculty_id,))
            return {"permissions": grants, "assignments": db.fetchall()}
        return process(operation)
