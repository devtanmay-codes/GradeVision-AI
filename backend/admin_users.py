"""Phase 2A: administrator-only user account management."""
import re

import mysql.connector
from flask import jsonify, request
from werkzeug.security import generate_password_hash


class UserManagementError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def required_text(value, label, limit):
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > limit:
        raise UserManagementError(f"Enter a valid {label} (maximum {limit} characters).")
    return value.strip()


def account_fields(data):
    name = required_text(data.get("name"), "full name", 120)
    email = required_text(data.get("email"), "email address", 190).lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        raise UserManagementError("Enter a valid email address.")
    return name, email


def public_user(db, user_id):
    db.execute("""
        SELECT u.id, u.name, u.email, u.role, u.is_active,
               s.student_id, f.employee_code
        FROM users u
        LEFT JOIN students s ON s.user_id = u.id
        LEFT JOIN faculty f ON f.user_id = u.id
        WHERE u.id = %s
    """, (user_id,))
    row = db.fetchone()
    if not row:
        raise UserManagementError("User not found.", 404)
    row["active"] = bool(row.pop("is_active"))
    return row


def create_user(db, data):
    name, email = account_fields(data)
    role = data.get("role")
    if role not in ("student", "faculty"):
        raise UserManagementError("Only student and faculty accounts can be created here.")
    password = data.get("password")
    if not isinstance(password, str) or not 12 <= len(password) <= 128 or not password.strip():
        raise UserManagementError("Enter a password of 12–128 characters.")

    # Validate the class and registration details before creating the login.
    subject_ids = []
    if role == "student":
        student_id = required_text(data.get("student_id"), "student ID", 20).upper()
        if not re.fullmatch(r"[A-Z0-9_-]+", student_id):
            raise UserManagementError("Student ID may contain letters, digits, hyphens and underscores.")
        roll = required_text(data.get("roll_number"), "roll number", 20)
        class_id = data.get("class_id")
        if type(class_id) is not int or class_id < 1:
            raise UserManagementError("Select an academic class.")
        db.execute("SELECT course_code, semester FROM class_sections WHERE class_id = %s", (class_id,))
        section = db.fetchone()
        if not section:
            raise UserManagementError("The selected class does not exist.")
        db.execute("""
            SELECT subject_id FROM subjects WHERE course_code = %s AND semester = %s
        """, (section["course_code"], section["semester"]))
        subject_ids = [row["subject_id"] for row in db.fetchall()]
        if not subject_ids:
            raise UserManagementError("The class has no subjects configured.")

        db.execute("SELECT 1 FROM students WHERE student_id = %s", (student_id,))
        if db.fetchone():
            raise UserManagementError("This student ID already exists.", 409)
        db.execute("SELECT 1 FROM enrollments WHERE class_id = %s AND roll_number = %s",
                   (class_id, roll))
        if db.fetchone():
            raise UserManagementError("This roll number already exists in the selected class.", 409)
    else:
        employee = data.get("employee_code") or None
        department = data.get("department") or None
        if employee is not None:
            employee = required_text(employee, "employee code", 30)
        if department is not None:
            department = required_text(department, "department", 120)

    db.execute("SELECT id FROM users WHERE email = %s", (email,))
    if db.fetchone():
        raise UserManagementError("An account with this email already exists.", 409)

    db.execute("""
        INSERT INTO users (name, email, password_hash, role)
        VALUES (%s, %s, %s, %s)
    """, (name, email, generate_password_hash(password), role))
    user_id = db.lastrowid

    if role == "student":
        db.execute("""
            INSERT INTO students (student_id, user_id, data_source) VALUES (%s, %s, %s)
        """, (student_id, user_id, "Manual"))
        db.execute("""
            INSERT INTO enrollments (student_id, class_id, roll_number) VALUES (%s, %s, %s)
        """, (student_id, class_id, roll))
        enrollment_id = db.lastrowid
        registrations = [(enrollment_id, sub) for sub in subject_ids]
        db.executemany("INSERT INTO student_subjects (enrollment_id, subject_id) VALUES (%s, %s)",
                       registrations)
        db.executemany("INSERT INTO attendance (enrollment_id, subject_id) VALUES (%s, %s)",
                       registrations)
        db.executemany("INSERT INTO marks (enrollment_id, subject_id) VALUES (%s, %s)",
                       registrations)
        db.execute("INSERT INTO surveys (enrollment_id) VALUES (%s)", (enrollment_id,))
    else:
        db.execute("INSERT INTO faculty (user_id, employee_code, department) VALUES (%s, %s, %s)",
                   (user_id, employee, department))
    return public_user(db, user_id)


def update_user(db, user_id, data):
    db.execute("SELECT role FROM users WHERE id = %s FOR UPDATE", (user_id,))
    target = db.fetchone()
    if not target:
        raise UserManagementError("User not found.", 404)
    if target["role"] == "admin":
        raise UserManagementError("Administrator accounts are protected.", 403)

    # Roles and academic identifiers are immutable in this account-management
    # screen; changing a role requires a deliberate academic migration.
    if set(data) == {"active"}:
        if type(data["active"]) is not bool:
            raise UserManagementError("Active status must be true or false.")
        db.execute("UPDATE users SET is_active = %s WHERE id = %s",
                   (int(data["active"]), user_id))
    elif set(data) == {"name", "email"}:
        name, email = account_fields(data)
        db.execute("SELECT id FROM users WHERE email = %s AND id <> %s", (email, user_id))
        if db.fetchone():
            raise UserManagementError("An account with this email already exists.", 409)
        db.execute("UPDATE users SET name = %s, email = %s WHERE id = %s",
                   (name, email, user_id))
    else:
        raise UserManagementError("Only name/email or account activation status can be updated.")
    return public_user(db, user_id)


def register_admin_user_routes(app, get_db, role_required):
    def process(operation, success_status=200):
        try:
            with get_db() as db:
                result = operation(db)
            return jsonify(result), success_status
        except UserManagementError as error:
            return jsonify({"message": str(error)}), error.status
        except mysql.connector.IntegrityError as error:
            if error.errno == 1062:
                return jsonify({"message": "A unique email, student ID, roll number or employee code already exists."}), 409
            app.logger.exception("Admin user integrity error")
            return jsonify({"message": "Unable to save account data."}), 400
        except mysql.connector.Error:
            app.logger.exception("Admin user database error")
            return jsonify({"message": "Unable to access the database."}), 503

    @app.get("/api/admin/users")
    @role_required("admin")
    def admin_list_users():
        def operation(db):
            db.execute("""
                SELECT u.id, u.name, u.email, u.role, u.is_active,
                       s.student_id, f.employee_code
                FROM users u
                LEFT JOIN students s ON s.user_id = u.id
                LEFT JOIN faculty f ON f.user_id = u.id
                ORDER BY u.id
            """)
            users = db.fetchall()
            for row in users:
                row["active"] = bool(row.pop("is_active"))
            return {"users": users}
        return process(operation)

    @app.get("/api/admin/classes")
    @role_required("admin")
    def admin_list_classes():
        def operation(db):
            db.execute("""
                SELECT class_id, course_code, semester, division, academic_year
                FROM class_sections ORDER BY academic_year DESC, course_code, semester, division
            """)
            return {"classes": db.fetchall()}
        return process(operation)

    @app.post("/api/admin/users")
    @role_required("admin")
    def admin_create_user():
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"message": "A JSON account object is required."}), 400
        return process(lambda db: {"user": create_user(db, data)}, 201)

    @app.patch("/api/admin/users/<int:user_id>")
    @role_required("admin")
    def admin_update_user(user_id):
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"message": "A JSON account object is required."}), 400
        return process(lambda db: {"user": update_user(db, user_id, data)})
