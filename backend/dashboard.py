"""Read-only live dashboard summaries with enrollment and subject-level authorization."""
from flask import jsonify, request, session
import mysql.connector

from academic_policy import read_policy, PolicyError


class DashboardError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


ENROLLMENT_JOIN = """
FROM enrollments e
JOIN students s ON s.student_id = e.student_id
JOIN class_sections c ON c.class_id = e.class_id
"""


def accessible_enrollments(db, user):
    """List only enrollments in the current user's academic data scope."""
    conditions, params = [], []
    role = user["role"]
    if role == "student":
        conditions.append("s.user_id = %s")
        params.append(user["id"])
    elif role == "faculty":
        conditions.append("""
            EXISTS (SELECT 1 FROM faculty_assignments fa
                    WHERE fa.faculty_user_id = %s AND fa.enrollment_id = e.enrollment_id)
        """)
        params.append(user["id"])
    elif role != "admin":
        raise DashboardError("You cannot access this dashboard.", 403)
    where = " WHERE " + " AND ".join(conditions) if conditions else ""
    db.execute("""
        SELECT e.enrollment_id, e.student_id, c.class_id, c.course_code, c.semester,
               c.division, c.academic_year, sv.survey_status, sv.weekly_study_hours
    """ + ENROLLMENT_JOIN + """
        LEFT JOIN surveys sv ON sv.enrollment_id = e.enrollment_id
    """ + where + """
        ORDER BY c.academic_year DESC, c.semester DESC, e.enrollment_id DESC
    """, tuple(params))
    return db.fetchall()


def accessible_subject_records(db, user, selected_year, selected_enrollment_id):
    """Do not count nonassigned subjects within a faculty member's student enrollment."""
    role = user["role"]
    if role == "student":
        if selected_enrollment_id is None:
            return []
        conditions = ["s.user_id = %s", "e.enrollment_id = %s"]
        params = [user["id"], selected_enrollment_id]
    else:
        if selected_year is None:
            return []
        conditions = ["c.academic_year = %s"]
        params = [selected_year]
        if role == "faculty":
            conditions.append("""
                EXISTS (SELECT 1 FROM faculty_assignments fa
                        WHERE fa.faculty_user_id = %s AND fa.enrollment_id = ss.enrollment_id
                            AND fa.subject_id = ss.subject_id)
            """)
            params.append(user["id"])
        elif role != "admin":
            raise DashboardError("You cannot access these records.", 403)
    db.execute("""
        SELECT e.student_id, ss.enrollment_id, ss.subject_id,
               a.attendance_percentage, m.internal_marks, m.assignment_marks, m.actual_total,
               sub.internal_max, sub.assignment_max, sub.total_max
        FROM student_subjects ss
        JOIN enrollments e ON e.enrollment_id = ss.enrollment_id
        JOIN students s ON s.student_id = e.student_id
        JOIN class_sections c ON c.class_id = e.class_id
        JOIN subjects sub ON sub.subject_id = ss.subject_id
        LEFT JOIN attendance a ON a.enrollment_id = ss.enrollment_id AND a.subject_id = ss.subject_id
        LEFT JOIN marks m ON m.enrollment_id = ss.enrollment_id AND m.subject_id = ss.subject_id
        WHERE """ + " AND ".join(conditions), tuple(params))
    return db.fetchall()


def marks_fraction(row):
    """Use the actual final total if complete, otherwise both continuous-assessment scores.

    Missing components are unknown, not zero. Keep this dashboard signal based
    on recorded data; the synthetic-data regression model is not a risk diagnosis.
    """
    if row["actual_total"] is not None and row["total_max"] > 0:
        return float(row["actual_total"]) / float(row["total_max"])
    if row["internal_marks"] is not None and row["assignment_marks"] is not None:
        maximum = float(row["internal_max"]) + float(row["assignment_max"])
        if maximum > 0:
            return (float(row["internal_marks"]) + float(row["assignment_marks"])) / maximum
    return None


def aggregate_rows(rows, enrollments, policy):
    attendance_threshold = policy["minimum_attendance"] / 100
    marks_threshold = policy["risk_marks_threshold"] / 100
    student_ids = {e["student_id"] for e in enrollments}
    evaluated_students = set()
    at_risk_students = set()
    attendance_known = attendance_warnings = marks_available = final_totals = 0
    for row in rows:
        fraction = row["attendance_percentage"]
        mark_fraction = marks_fraction(row)
        if fraction is not None:
            attendance_known += 1
            if float(fraction) < attendance_threshold:
                attendance_warnings += 1
        if mark_fraction is not None:
            marks_available += 1
        if row["actual_total"] is not None:
            final_totals += 1
        if fraction is not None or mark_fraction is not None:
            evaluated_students.add(row["student_id"])
        if ((fraction is not None and float(fraction) < attendance_threshold)
                or (mark_fraction is not None and mark_fraction < marks_threshold)):
            at_risk_students.add(row["student_id"])

    return {
        "student_count": len(student_ids),
        "class_count": len({e["class_id"] for e in enrollments}),
        "enrollment_count": len(enrollments),
        "risk_evaluated_students": len(evaluated_students),
        # A nonempty cohort with no usable attendance or marks isn't evidence of zero risk.
        "at_risk_students": (len(at_risk_students) if evaluated_students or not student_ids else None),
        "subject_count": len({r["subject_id"] for r in rows}),
        "subject_records": len(rows),
        "attendance_recorded": attendance_known,
        "attendance_warnings": attendance_warnings,
        "marks_available": marks_available,
        "final_totals_recorded": final_totals,
        "surveys_completed": sum(e["survey_status"] == "Completed" for e in enrollments),
    }


def dashboard_summary(db, user, requested_year=None, requested_enrollment=None):
    role = user["role"]
    policy = read_policy(db)
    enrollments = accessible_enrollments(db, user)
    years, choices, selected_year, selected_id = [], [], None, None
    selection_reset = False

    if role == "student":
        choices = [{k: e[k] for k in ("enrollment_id", "course_code", "semester", "division", "academic_year")}
                   for e in enrollments]
        if requested_enrollment is not None:
            try:
                selected_id = int(requested_enrollment)
            except (TypeError, ValueError):
                raise DashboardError("Choose a valid enrollment.") from None
            if not any(e["enrollment_id"] == selected_id for e in enrollments):
                raise DashboardError("You cannot access this enrollment.", 403)
        elif enrollments:
            preferred = next((e for e in enrollments if e["academic_year"] == policy["academic_year"]
                              and e["semester"] == policy["current_semester"]), None)
            in_year = next((e for e in enrollments if e["academic_year"] == policy["academic_year"]), None)
            selected_id = (preferred or in_year or enrollments[0])["enrollment_id"]
        selected = [e for e in enrollments if e["enrollment_id"] == selected_id]
        if selected:
            selected_year = selected[0]["academic_year"]
    else:
        years = sorted({e["academic_year"] for e in enrollments}, reverse=True)
        preferred_year = policy["academic_year"] if policy["academic_year"] in years else (years[0] if years else None)
        selected_year = requested_year if requested_year in years else preferred_year
        # If a teacher loses access to a year, refresh only the still-authorized scope.
        selection_reset = requested_year is not None and requested_year != selected_year
        selected = [e for e in enrollments if e["academic_year"] == selected_year]

    rows = accessible_subject_records(db, user, selected_year, selected_id)
    metrics = aggregate_rows(rows, selected, policy)

    if role == "admin":
        db.execute("""
            SELECT COUNT(*) AS total FROM faculty f JOIN users u ON u.id = f.user_id
            WHERE u.role = 'faculty' AND u.is_active = 1
        """)
        metrics["active_faculty_count"] = db.fetchone()["total"]
    elif role == "student":
        enrollment = selected[0] if selected else None
        hours = enrollment["weekly_study_hours"] if enrollment and enrollment["survey_status"] == "Completed" else None
        metrics["weekly_study_hours"] = float(hours) if hours is not None else None
    # Return only scoped totals. Only students get details of their own selectable enrollments.
    return {
        "role": role,
        "academic_years": years,
        "enrollments": choices,
        "selected_academic_year": selected_year,
        "selected_enrollment_id": selected_id,
        "selection_reset": selection_reset,
        "metrics": metrics,
        "risk_criteria": {"attendance_below_percent": policy["minimum_attendance"],
                          "marks_below_percent": policy["risk_marks_threshold"]},
        "data_source": "mysql",
    }


def register_dashboard_routes(app, get_db, role_required):
    def respond():
        try:
            with get_db() as db:
                result = dashboard_summary(db, session["user"], request.args.get("academic_year"),
                                           request.args.get("enrollment_id"))
            response = jsonify(result)
            response.headers["Cache-Control"] = "no-store"
            return response, 200
        except (DashboardError, PolicyError) as error:
            return jsonify({"message": str(error)}), error.status
        except mysql.connector.Error:
            app.logger.exception("Unable to load dashboard statistics")
            return jsonify({"message": "Unable to retrieve dashboard statistics. Check the database connection."}), 503

    @app.get("/api/admin/dashboard")
    @role_required("admin")
    def admin_dashboard():
        return respond()

    @app.get("/api/staff/dashboard")
    @role_required("faculty")
    def staff_dashboard():
        return respond()

    @app.get("/api/student/dashboard")
    @role_required("student")
    def student_dashboard():
        return respond()
