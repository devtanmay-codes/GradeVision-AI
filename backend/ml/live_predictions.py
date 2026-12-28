"""Enrollment-specific prediction inputs with SQL-enforced access scope."""
from flask import jsonify, session
import mysql.connector

from ml.predict import predict_subjects
from academic_policy import read_policy, PolicyError


class PredictionError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


# Scope through registered subjects, not legacy Excel email or student lists.
BASE_JOIN = """
FROM student_subjects ss
JOIN enrollments e ON e.enrollment_id = ss.enrollment_id
JOIN students s ON s.student_id = e.student_id
JOIN users u ON u.id = s.user_id
JOIN class_sections c ON c.class_id = e.class_id
JOIN subjects sub ON sub.subject_id = ss.subject_id
"""
ENROLLMENT_COLUMNS = """
e.enrollment_id, e.student_id, u.name AS student_name,
c.course_code, c.semester, c.division, c.academic_year
"""


def scope_conditions(user):
    role = user["role"]
    if role == "admin":
        return [], []
    if role == "student":
        return ["s.user_id = %s"], [user["id"]]
    if role == "faculty":
        return ["""
          EXISTS (SELECT 1 FROM faculty_assignments fa
                  WHERE fa.faculty_user_id = %s AND fa.enrollment_id = ss.enrollment_id
                    AND fa.subject_id = ss.subject_id)
        """], [user["id"]]
    raise PredictionError("You are not authorized to access predictions.", 403)


def list_enrollments(db, user, student_id=None):
    conditions, params = scope_conditions(user)
    if student_id is not None:
        conditions.append("e.student_id = %s")
        params.append(student_id)
    where = " WHERE " + " AND ".join(conditions) if conditions else ""
    db.execute("SELECT DISTINCT " + ENROLLMENT_COLUMNS + BASE_JOIN + where + """
        ORDER BY c.academic_year DESC, e.student_id, c.semester, e.enrollment_id
    """, tuple(params))
    rows = db.fetchall()
    policy = read_policy(db)
    rows.sort(key=lambda row: (0 if row["academic_year"] == policy["academic_year"]
                              and row["semester"] == policy["current_semester"] else
                              1 if row["academic_year"] == policy["academic_year"] else 2))
    return rows


def prediction_for_enrollment(db, user, enrollment_id):
    conditions, params = scope_conditions(user)
    conditions.append("e.enrollment_id = %s")
    params.append(enrollment_id)
    # Every feature comes from live MySQL records. Observed end-semester
    # results are deliberately not selected, so they cannot leak into inference.
    db.execute("SELECT " + ENROLLMENT_COLUMNS + """,
        ss.subject_id, sub.subject_name,
        sub.internal_max, sub.assignment_max, sub.end_sem_max,
        m.internal_marks, m.assignment_marks, a.attendance_percentage,
        CASE WHEN sv.survey_status = 'Completed' THEN sv.weekly_study_hours ELSE NULL END AS weekly_study_hours,
        CASE WHEN sv.survey_status = 'Completed' THEN 1 ELSE 0 END AS survey_completed
    """ + BASE_JOIN + """
        LEFT JOIN marks m ON m.enrollment_id = ss.enrollment_id AND m.subject_id = ss.subject_id
        LEFT JOIN attendance a ON a.enrollment_id = ss.enrollment_id AND a.subject_id = ss.subject_id
        LEFT JOIN surveys sv ON sv.enrollment_id = ss.enrollment_id
        WHERE """ + " AND ".join(conditions) + " ORDER BY ss.subject_id", tuple(params))

    rows = db.fetchall()
    if not rows:
        if user["role"] != "admin":
            raise PredictionError("You cannot access this enrollment's predictions.", 403)
        raise PredictionError("No registered subjects found for this enrollment.", 404)

    first = rows[0]
    return {
        **{key: first[key] for key in ("enrollment_id", "student_id", "student_name",
                                       "course_code", "semester", "division", "academic_year")},
        "survey_completed": bool(first["survey_completed"]),
        "input_source": "mysql",
        "model_training_source": "synthetic_dataset",
        "subjects": predict_subjects(rows, read_policy(db)),
    }


def prediction_for_student(db, user, student_id):
    """Compatibility with the earlier student-ID prediction endpoint."""
    enrollments = list_enrollments(db, user, student_id)
    if not enrollments:
        if user["role"] != "admin":
            raise PredictionError("You cannot access this student's predictions.", 403)
        raise PredictionError("Student enrollment not found.", 404)
    if len(enrollments) != 1:
        raise PredictionError("Multiple accessible enrollments exist. Select a specific enrollment.", 409)
    return prediction_for_enrollment(db, user, enrollments[0]["enrollment_id"])


def register_prediction_routes(app, get_db, role_required):
    def process(operation):
        try:
            with get_db() as db:
                result = operation(db, session["user"])
            response = jsonify(result)
            response.headers["Cache-Control"] = "no-store"
            return response, 200
        except (PredictionError, PolicyError) as error:
            return jsonify({"message": str(error)}), error.status
        except FileNotFoundError:
            return jsonify({"message": "Trained model not found. Restore the saved model or train it first."}), 503
        except mysql.connector.Error:
            app.logger.exception("Unable to retrieve live prediction inputs")
            return jsonify({"message": "Unable to access academic records."}), 503
        except Exception:
            app.logger.exception("Live prediction failed")
            return jsonify({"message": "Unable to generate the prediction. Check the saved model and academic records."}), 500

    @app.get("/api/ml/students")
    @role_required("admin", "faculty", "student")
    def ml_students():
        return process(lambda db, user: {"students": list_enrollments(db, user)})

    @app.get("/api/ml/enrollments/<int:enrollment_id>/prediction")
    @role_required("admin", "faculty", "student")
    def ml_enrollment_prediction(enrollment_id):
        return process(lambda db, user: prediction_for_enrollment(db, user, enrollment_id))

    @app.get("/api/ml/predict/<student_id>")
    @role_required("admin", "faculty", "student")
    def ml_student_prediction(student_id):
        return process(lambda db, user: prediction_for_student(db, user, student_id.strip().upper()))
