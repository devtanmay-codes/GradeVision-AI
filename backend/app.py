import os
from contextlib import contextmanager
from datetime import timedelta
from functools import wraps
from pathlib import Path
from ml.live_predictions import register_prediction_routes
from admin_users import register_admin_user_routes
from faculty_access import register_faculty_access_routes
from academic_records import register_academic_record_routes
from dashboard import register_dashboard_routes
from academic_policy import register_academic_policy_routes
from study_surveys import register_survey_routes
from academic_reports import register_report_routes
from academic_tasks import register_task_routes

import mysql.connector
from dotenv import load_dotenv
from flask import Flask, jsonify, request, session, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash


# --------------------------------------------------
# APPLICATION CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent
FRONTEND_DIST = PROJECT_DIR / "frontend" / "dist"

load_dotenv(BASE_DIR / ".env")

app = Flask(
    __name__,
    static_folder=str(FRONTEND_DIST / "assets"),
    static_url_path="/assets",
)

app.config.update(
    SECRET_KEY=os.environ.get(
        "GRADEVISION_SECRET_KEY",
        "change-this-secret-before-deployment"
    ),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get(
        "COOKIE_SECURE", "false"
    ).lower() == "true",
    PERMANENT_SESSION_LIFETIME=timedelta(days=7),
)

DB_CONFIG = {
    "host": os.environ.get("MYSQL_HOST", "localhost"),
    "port": int(os.environ.get("MYSQL_PORT", "3306")),
    "user": os.environ.get("MYSQL_USER", "root"),
    "password": os.environ.get("MYSQL_PASSWORD", ""),
    "database": os.environ.get("MYSQL_DATABASE", "gradevision_ai"),
    "autocommit": False,
}


# --------------------------------------------------
# DATABASE CONNECTION
# --------------------------------------------------

@contextmanager
def get_db():
    """
    Open a MySQL connection and dictionary cursor.
    The cursor supports row access such as user["email"].
    """

    connection = mysql.connector.connect(**DB_CONFIG)
    cursor = connection.cursor(dictionary=True)

    try:
        yield cursor
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
        connection.close()


# --------------------------------------------------
# DATABASE INITIALIZATION
# --------------------------------------------------

def initialize_database():
    """
    Create the users table if it does not exist, then add
    demo accounts only when their email addresses are absent.

    Create the gradevision_ai database first by running
    database.sql in MySQL Workbench.
    """

    with get_db() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(190) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                role ENUM('admin', 'faculty', 'student') NOT NULL,
                is_active TINYINT(1) NOT NULL DEFAULT 1,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """)

        # Do not recreate demonstration accounts after an administrator edits
        # their names or emails. Seed only a completely new user database.
        db.execute("SELECT COUNT(*) AS n FROM users")
        if db.fetchone()["n"] > 0:
            return

        demo_users = [
            (
                "GradeVision Administrator",
                "admin@gradevision.ai",
                "Admin@123",
                "admin"
            ),
            (
                "Demo Faculty",
                "faculty@gradevision.ai",
                "Faculty@123",
                "faculty"
            ),
            (
                "Demo Student One",
                "student1@gradevision.ai",
                "Student@123",
                "student"
            ),
            (
                "Demo Student Two",
                "student2@gradevision.ai",
                "Student@123",
                "student"
            ),
        ]

        for name, email, password, role in demo_users:
            db.execute(
                """
                INSERT IGNORE INTO users
                    (name, email, password_hash, role)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    name,
                    email,
                    generate_password_hash(password),
                    role
                )
            )


# --------------------------------------------------
# LOGIN REQUIRED DECORATOR
# --------------------------------------------------

def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        original = session.get("user")
        if not original:
            return jsonify({"message": "Please sign in to continue."}), 401

        # Check current account status for every protected request.
        # Deactivation immediately blocks even a previously signed-in user.
        try:
            with get_db() as db:
                db.execute(
                    "SELECT id, name, email, role, is_active FROM users WHERE id = %s",
                    (original.get("id"),)
                )
                current = db.fetchone()
        except mysql.connector.Error:
            app.logger.exception("Unable to validate account session")
            return jsonify({"message": "Unable to verify your session."}), 503

        if not current or not current["is_active"] or current["role"] != original["role"]:
            session.clear()
            return jsonify({"message": "Your session is no longer valid. Please sign in again."}), 401

        refreshed = {**original, "name": current["name"], "email": current["email"]}
        if refreshed != original:
            session["user"] = refreshed

        return view(*args, **kwargs)

    return wrapped


# --------------------------------------------------
# ROLE-BASED AUTHORIZATION
# --------------------------------------------------

def role_required(*allowed_roles):
    def decorator(view):
        @wraps(view)
        @login_required
        def wrapped(*args, **kwargs):
            user = session.get("user")

            if user["role"] not in allowed_roles:
                return jsonify({
                    "message": "You are not authorized to access this resource."
                }), 403

            return view(*args, **kwargs)

        return wrapped

    return decorator


# Register administrator-only user management routes.
register_admin_user_routes(app, get_db, role_required)
register_faculty_access_routes(app, get_db, role_required)
register_academic_record_routes(app, get_db, role_required)
register_prediction_routes(app, get_db, role_required)
register_dashboard_routes(app, get_db, role_required)
register_academic_policy_routes(app, get_db, role_required)
register_survey_routes(app, get_db, role_required)
register_report_routes(app, get_db, role_required)
register_task_routes(app, get_db, role_required)


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/api/health")
def health():
    try:
        with get_db() as db:
            db.execute("SELECT 1 AS database_connected")
            db.fetchone()

        return jsonify({
            "status": "ok",
            "application": "GradeVision AI",
            "database": "connected"
        }), 200

    except mysql.connector.Error:
        app.logger.exception("MySQL health check failed")
        return jsonify({
            "status": "error",
            "application": "GradeVision AI",
            "database": "not connected",
            "message": "Check your MySQL service and backend .env settings."
        }), 503


# --------------------------------------------------
# LOGIN API - STUDENT / STAFF / ADMIN AUTHENTICATION
# --------------------------------------------------

@app.post("/api/auth/login")
def login():
    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    account_type = str(
        data.get("accountType", "")
    ).strip().lower()

    remember = data.get("remember", False) is True

    # Clear any previous login session.
    session.clear()

    # Validate email and password.
    if not email or not password:
        return jsonify({
            "message": "Enter both your email address and password."
        }), 400

    # Validate selected account type.
    if account_type not in ("student", "staff", "admin"):
        return jsonify({
            "message": "Please select Student, Staff Member or Admin."
        }), 400

    # Map frontend account types to database roles.
    role_mapping = {
        "student": "student",
        "staff": "faculty",
        "admin": "admin"
    }

    expected_role = role_mapping[account_type]

    # --------------------------------------------------
    # FETCH USER FROM MYSQL
    # --------------------------------------------------

    try:
        with get_db() as db:
            db.execute(
                """
                SELECT id, name, email, password_hash, role, is_active
                FROM users
                WHERE email = %s
                """,
                (email,)
            )

            user = db.fetchone()

    except mysql.connector.Error:
        app.logger.exception("Database error during login")

        return jsonify({
            "message": "Unable to connect to the database. Please try again."
        }), 503

    # --------------------------------------------------
    # VERIFY PASSWORD
    # --------------------------------------------------

    if not user or not check_password_hash(
        user["password_hash"], password
    ):
        return jsonify({
            "message": "The email address or password is incorrect."
        }), 401

    # --------------------------------------------------
    # CHECK ACCOUNT STATUS
    # --------------------------------------------------

    if not user["is_active"]:
        return jsonify({
            "message": (
                "This account is currently disabled. "
                "Please contact your college administrator."
            )
        }), 403

    # --------------------------------------------------
    # VERIFY DATABASE ROLE
    # --------------------------------------------------

    if user["role"] != expected_role:

        if user["role"] == "student":
            message = (
                "This is a Student account. "
                "Please select Student to sign in."
            )

        elif user["role"] == "faculty":
            message = (
                "This is a Staff Member account. "
                "Please select Staff Member to sign in."
            )

        elif user["role"] == "admin":
            message = (
                "This is an Admin account. "
                "Please select Admin to sign in."
            )

        else:
            message = "Invalid account role."

        return jsonify({
            "message": message
        }), 403

    # --------------------------------------------------
    # CREATE LOGIN SESSION
    # --------------------------------------------------

    session.clear()
    session.permanent = remember

    display_roles = {
        "student": "Student",
        "faculty": "Staff Member",
        "admin": "Admin"
    }

    display_role = display_roles[user["role"]]

    session["user"] = {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "accountType": account_type,
        "displayRole": display_role
    }

    # --------------------------------------------------
    # SUCCESSFUL LOGIN
    # --------------------------------------------------

    return jsonify({
        "message": "Login successful.",
        "user": session["user"]
    }), 200


# --------------------------------------------------
# CURRENT LOGGED-IN USER
# --------------------------------------------------

@app.get("/api/auth/me")
@login_required
def current_user():
    return jsonify({
        "user": session["user"]
    }), 200


# --------------------------------------------------
# LOGOUT API
# --------------------------------------------------

@app.post("/api/auth/logout")
def logout():
    session.clear()

    return jsonify({
        "message": "You have been signed out."
    }), 200


# --------------------------------------------------
# SERVE REACT FRONTEND
# --------------------------------------------------

@app.get("/")
def serve_frontend():
    index_file = FRONTEND_DIST / "index.html"

    if index_file.exists():
        return send_from_directory(FRONTEND_DIST, "index.html")

    return jsonify({
        "message": (
            "GradeVision AI backend is running. "
            "Start the React development server on port 5173."
        )
    })


@app.get("/<path:path>")
def frontend_fallback(path):
    requested = FRONTEND_DIST / path

    if requested.is_file():
        return send_from_directory(FRONTEND_DIST, path)

    index_file = FRONTEND_DIST / "index.html"

    if index_file.exists():
        return send_from_directory(FRONTEND_DIST, "index.html")

    return jsonify({
        "message": (
            "Frontend build not found. "
            "Run npm run build in the frontend folder."
        )
    }), 404



# --------------------------------------------------
# START APPLICATION
# --------------------------------------------------

if __name__ == "__main__":
    try:
        initialize_database()
        print("GradeVision AI MySQL database is ready.")
    except mysql.connector.Error as error:
        print("\nCould not connect to MySQL.")
        print("Check backend/.env and make sure MySQL Server is running.")
        print(f"MySQL error: {error}")
        raise SystemExit(1)

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
