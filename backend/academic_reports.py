"""On-demand, permission-scoped academic reports. No stored demo or report snapshots."""
import csv
import io
import re
from collections import defaultdict
from datetime import datetime, timezone
from flask import jsonify, request, session, Response
import mysql.connector

from academic_policy import read_policy, PolicyError
from academic_records import allowed_records, RecordError
from dashboard import marks_fraction
from faculty_access import faculty_has_permission
from ml.live_predictions import prediction_for_enrollment, PredictionError

CATEGORIES = {
    "academic": "Academic Performance Report",
    "attendance": "Attendance Report",
    "prediction": "AI Prediction Report",
    "class": "Class Performance Report",
    "risk": "At-Risk Students Report",
}
STUDENT_CATEGORIES = {"academic", "attendance", "prediction"}
FILTERS = {"academic_year", "class_id", "enrollment_id", "subject_id"}


class ReportError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def capabilities(db, user):
    if user["role"] == "admin":
        return {"can_view": True, "can_generate": True, "can_download": True}
    if user["role"] == "student":
        return {"can_view": True, "can_generate": False, "can_download": True}
    if user["role"] != "faculty":
        return {"can_view": False, "can_generate": False, "can_download": False}
    view = faculty_has_permission(db, user["id"], "view_reports")
    return {
        "can_view": view,
        "can_generate": view and faculty_has_permission(db, user["id"], "generate_reports"),
        "can_download": view and faculty_has_permission(db, user["id"], "download_reports"),
    }


def categories_for(user):
    return [key for key in CATEGORIES if user["role"] != "student" or key in STUDENT_CATEGORIES]


def class_label(row):
    return f'{row["course_code"]} · Semester {row["semester"]} · Division {row["division"]}'


def default_year(rows, policy):
    years = sorted({r["academic_year"] for r in rows}, reverse=True)
    return policy["academic_year"] if policy["academic_year"] in years else years[0] if years else None


def report_options(db, user):
    caps = capabilities(db, user)
    if not caps["can_view"]:
        return {**caps, "categories": [], "choices": [], "default_academic_year": None, "academic_years": []}
    policy = read_policy(db)
    rows = allowed_records(db, user)["records"]
    # Return only identifiers/labels for already authorized student-subject pairs.
    keys = ("academic_year", "class_id", "course_code", "semester", "division",
            "enrollment_id", "student_id", "student_name", "subject_id", "subject_name")
    choices = [{key: r[key] for key in keys} for r in rows]
    return {
        **caps, "categories": categories_for(user), "choices": choices,
        "academic_years": sorted({r["academic_year"] for r in rows}, reverse=True),
        "default_academic_year": default_year(rows, policy),
    }


def positive_id(value, label):
    if not isinstance(value, str) or not value.isascii() or not value.isdigit() or len(value) > 10:
        raise ReportError(f"Invalid {label}.")
    value = int(value)
    if not 1 <= value <= 4294967295:
        raise ReportError(f"Invalid {label}.")
    return value


def filter_rows(rows, args, user, caps, policy):
    if set(args) - FILTERS or any(len(args.getlist(k)) != 1 for k in args):
        raise ReportError("Use valid academic year, class, enrollment and subject filters.")
    custom = any(args.get(k) for k in ("class_id", "enrollment_id", "subject_id"))
    if user["role"] == "faculty" and custom and not caps["can_generate"]:
        raise ReportError("Ask your administrator for Generate Reports permission to use custom filters.", 403)
    year = args.get("academic_year") or default_year(rows, policy)
    selected = {"academic_year": year, "class_id": None, "enrollment_id": None, "subject_id": None}
    accessible_years = {r["academic_year"] for r in rows}
    if year is not None and year not in accessible_years:
        raise ReportError("The selected academic year is not available to your account.", 403)
    scope = [r for r in rows if r["academic_year"] == year]
    for key, label in (("class_id", "class"), ("enrollment_id", "student enrollment"),
                       ("subject_id", "subject")):
        value = args.get(key)
        if not value:
            continue
        if key != "subject_id":
            value = positive_id(value, label)
        elif len(value) > 20:
            raise ReportError("Invalid subject.")
        if not any(r[key] == value for r in scope):
            raise ReportError(f"The selected {label} is not accessible in this report.", 403)
        selected[key] = value
        scope = [r for r in scope if r[key] == value]
    return scope, selected


def percentage(value, maximum):
    return round(100 * float(value) / float(maximum), 2) if value is not None and maximum else None


def mean(values):
    valid = [float(v) for v in values if v is not None]
    return round(sum(valid) / len(valid), 2) if valid else None


def count_students(rows):
    return len({r["student_id"] for r in rows})


def weighted_attendance(rows):
    known = [r for r in rows if r["attendance_percentage"] is not None and r["lectures_conducted"] and
             r["lectures_attended"] is not None]
    conducted = sum(r["lectures_conducted"] for r in known)
    attended = sum(r["lectures_attended"] for r in known)
    return percentage(attended, conducted), conducted, attended


def mark_percent(row):
    value = marks_fraction(row)
    return round(100 * value, 2) if value is not None else None


def risk_reasons(row, policy):
    reasons = []
    # The record's attendance status was assigned from the unrounded fraction.
    if row["attendance_status"] in {"Critical", "Low"}:
        reasons.append(f'Attendance below {policy["minimum_attendance"]:g}%')
    fraction = marks_fraction(row)
    if fraction is not None and fraction < policy["risk_marks_threshold"] / 100:
        reasons.append(f'Marks below {policy["risk_marks_threshold"]:g}%')
    return reasons


BASE_COLS = [
    ("student_id", "Student ID"), ("student_name", "Student"), ("class", "Class"),
    ("subject_id", "Subject Code"), ("subject_name", "Subject"),
]


def base_row(r):
    return {**{k: r[k] for k in ("student_id", "student_name", "subject_id", "subject_name")},
            "class": class_label(r)}


def metric(label, value, suffix=""):
    return {"label": label, "value": "Unavailable" if value is None else f"{value}{suffix}"}


def academic_report(rows):
    cols = BASE_COLS + [
        ("internal_marks", "Internal (/30)"), ("internal_status", "Internal Status"),
        ("assignment_marks", "Assignment (/20)"), ("assignment_status", "Assignment Status"),
        ("end_sem_marks", "End Sem (/50)"), ("end_sem_status", "End Sem Status"),
        ("actual_total", "Actual Total (/100)"), ("actual_pct", "Actual Total (%)"),
    ]
    result = []
    for r in rows:
        result.append({**base_row(r), **{k: r[k] for k, _ in cols[len(BASE_COLS):-1]},
                       "actual_pct": percentage(r["actual_total"], r["total_max"])})
    scores = [r["actual_pct"] for r in result if r["actual_pct"] is not None]
    metrics = [metric("Students", count_students(rows)), metric("Subject Records", len(rows)),
               metric("Completed Totals", len(scores)), metric("Mean Actual Total", mean(scores), "%")]
    return cols, result, metrics, "Final totals and the mean use complete actual marks only. Missing results remain blank."


def attendance_report(rows):
    cols = BASE_COLS + [
        ("lectures_conducted", "Lectures Conducted"), ("lectures_attended", "Lectures Attended"),
        ("attendance_percentage", "Attendance (%)"), ("attendance_status", "Status"),
    ]
    result = [{**base_row(r), **{k: r[k] for k, _ in cols[len(BASE_COLS):]}} for r in rows]
    rate, total, attended = weighted_attendance(rows)
    metrics = [metric("Students", count_students(rows)), metric("Known Attendance Records",
        sum(r["attendance_percentage"] is not None for r in rows)), metric("Overall Attendance", rate, "%"),
        metric("Warning Records", sum(r["attendance_status"] in {"Critical", "Low"} for r in rows))]
    return cols, result, metrics, "Overall attendance is total attended / total conducted across known records, not an average of percentages."


def prediction_report(db, user, rows):
    cols = BASE_COLS + [
        ("internal_marks", "Internal (/30)"), ("assignment_marks", "Assignment (/20)"),
        ("attendance_percentage", "Attendance (%)"), ("survey_completed", "Survey Completed"),
        ("predicted_end_sem", "Predicted End Sem (/50)"), ("predicted_total", "Predicted Total (/100)"),
        ("prediction_status", "Prediction Status"),
    ]
    predictions = {}
    for enrollment_id in dict.fromkeys(r["enrollment_id"] for r in rows):
        result = prediction_for_enrollment(db, user, enrollment_id)
        for subject in result["subjects"]:
            predictions[(enrollment_id, subject["subject_id"])] = (subject, result["survey_completed"])
    result = []
    for r in rows:
        subject, survey = predictions.get((r["enrollment_id"], r["subject_id"]), ({}, False))
        result.append({**base_row(r), **{key: subject.get(key) for key, _ in cols[len(BASE_COLS):]},
                       "survey_completed": "Yes" if survey else "No"})
    end_sem = [r["predicted_end_sem"] for r in result if r["predicted_end_sem"] is not None]
    totals = [r["predicted_total"] for r in result if r["predicted_total"] is not None]
    metrics = [metric("Subject Records", len(rows)), metric("Predictions Available", len(end_sem)),
               metric("Mean Predicted End Sem", mean(end_sem), "/50"),
               metric("Mean Predicted Total", mean(totals), "/100")]
    return cols, result, metrics, "Estimates from the synthetic-data Linear Regression model, not actual grades. Provisional and unavailable values are explicitly labeled."


def risk_report(rows, policy):
    cols = BASE_COLS + [
        ("attendance_percentage", "Attendance (%)"), ("attendance_status", "Attendance Status"),
        ("marks_percentage", "Recorded Marks (%)"), ("reason", "Warning Reason"),
    ]
    result, evaluated, flagged_students = [], set(), set()
    for r in rows:
        pct = mark_percent(r)
        if pct is not None or r["attendance_percentage"] is not None:
            evaluated.add(r["student_id"])
        reasons = risk_reasons(r, policy)
        if reasons:
            flagged_students.add(r["student_id"])
            result.append({**base_row(r), "attendance_percentage": r["attendance_percentage"],
                           "attendance_status": r["attendance_status"], "marks_percentage": pct,
                           "reason": "; ".join(reasons)})
    metrics = [metric("Accessible Students", count_students(rows)), metric("Students Evaluated", len(evaluated)),
               metric("Students At Risk", len(flagged_students) if evaluated or not rows else None),
               metric("Flagged Subject Records", len(result))]
    return cols, result, metrics, "Warnings use saved academic thresholds, not an AI diagnosis. Marks use completed actual total, otherwise both recorded internal and assignment marks."


def class_report(rows, policy):
    groups = defaultdict(list)
    for r in rows:
        groups[r["class_id"]].append(r)
    cols = [("class", "Class"), ("students", "Students"), ("subject_records", "Subject Records"),
            ("complete_totals", "Complete Totals"), ("mean_actual", "Mean Actual Total (%)"),
            ("overall_attendance", "Weighted Attendance (%)"), ("evaluated_students", "Students Evaluated"),
            ("risk_students", "Students At Risk")]
    result = []
    all_flagged, all_evaluated = set(), set()
    for group in groups.values():
        scores = [percentage(r["actual_total"], r["total_max"]) for r in group if r["actual_total"] is not None]
        rate, _, _ = weighted_attendance(group)
        risk = {r["student_id"] for r in group if risk_reasons(r, policy)}
        all_flagged.update(risk)
        evaluated = {r["student_id"] for r in group if r["attendance_percentage"] is not None or marks_fraction(r) is not None}
        all_evaluated.update(evaluated)
        result.append({"class": class_label(group[0]), "students": count_students(group),
                       "subject_records": len(group), "complete_totals": len(scores),
                       "mean_actual": mean(scores), "overall_attendance": rate,
                       "evaluated_students": len(evaluated),
                       "risk_students": len(risk) if evaluated else None})
    metrics = [metric("Classes", len(groups)), metric("Unique Students", count_students(rows)),
               metric("Subject Records", len(rows)), metric("Students With Warnings", len(all_flagged) if all_evaluated or not rows else None)]
    return cols, result, metrics, "Each class uses only accessible registrations; faculty summaries never include other students or subjects. Totals exclude missing grades."


def build_report(db, user, category, args, download=False):
    caps = capabilities(db, user)
    if not caps["can_view"]:
        raise ReportError("You do not have View Reports permission.", 403)
    if download and not caps["can_download"]:
        raise ReportError("You do not have Download Reports permission.", 403)
    if category not in CATEGORIES:
        raise ReportError("Report category not found.", 404)
    if category not in categories_for(user):
        raise ReportError("This report category is not available to your role.", 403)
    policy = read_policy(db)
    all_rows = allowed_records(db, user)["records"]
    rows, selected = filter_rows(all_rows, args, user, caps, policy)
    if category == "academic":
        cols, result, metrics, note = academic_report(rows)
    elif category == "attendance":
        cols, result, metrics, note = attendance_report(rows)
    elif category == "prediction":
        cols, result, metrics, note = prediction_report(db, user, rows)
    elif category == "risk":
        cols, result, metrics, note = risk_report(rows, policy)
    else:
        cols, result, metrics, note = class_report(rows, policy)
    return {"category": category, "name": CATEGORIES[category],
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "filters": selected, "metrics": metrics, "columns": [{"key": k, "label": label} for k, label in cols],
            "rows": result, "note": note, "source": "mysql",
            "can_download": caps["can_download"]}


def safe_csv_cell(value):
    # Spreadsheet programs may interpret text as formulas even inside quotes.
    if value is None:
        return ""
    if isinstance(value, str) and (value.startswith(("\t", "\r", "\n")) or value.lstrip().startswith(("=", "+", "-", "@"))):
        return "'" + value
    return value


def csv_response(report):
    stream = io.StringIO(newline="")
    writer = csv.writer(stream)
    def write(row):
        writer.writerow([safe_csv_cell(value) for value in row])
    write(["GradeVision AI", report["name"]])
    write(["Generated at (UTC)", report["generated_at"]])
    for key, value in report["filters"].items():
        if value is not None:
            write([key.replace("_", " ").title(), value])
    write(["Source", "MySQL live records"])
    write(["Note", report["note"]])
    write([])
    write(["Metric", "Value"])
    for item in report["metrics"]:
        write([item["label"], item["value"]])
    write([])
    write([col["label"] for col in report["columns"]])
    for row in report["rows"]:
        write([row.get(col["key"]) for col in report["columns"]])
    year = report["filters"]["academic_year"]
    safe_year = year if year and re.fullmatch(r"\d{4}-\d{4}", year) else "no-year"
    filename = f'GradeVision_{report["category"]}_{safe_year}.csv'
    return Response("\ufeff" + stream.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"',
                             "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})


def register_report_routes(app, get_db, role_required):
    def respond(operation, csv_export=False):
        try:
            with get_db() as db:
                result = operation(db, session["user"])
            if csv_export:
                return csv_response(result)
            response = jsonify(result)
            response.headers["Cache-Control"] = "no-store"
            return response, 200
        except (ReportError, RecordError, PolicyError, PredictionError) as error:
            return jsonify({"message": str(error)}), error.status
        except FileNotFoundError:
            return jsonify({"message": "Trained model unavailable. Other report categories remain available."}), 503
        except mysql.connector.Error:
            app.logger.exception("Unable to load reports")
            return jsonify({"message": "Unable to retrieve academic reports."}), 503
        except Exception:
            app.logger.exception("Report generation failed")
            return jsonify({"message": "Unable to generate report. Check academic records and the saved model."}), 500

    @app.get("/api/reports/options")
    @role_required("admin", "faculty", "student")
    def report_filter_options():
        return respond(report_options)

    @app.get("/api/reports/<category>")
    @role_required("admin", "faculty", "student")
    def report_preview(category):
        return respond(lambda db, user: build_report(db, user, category, request.args))

    @app.get("/api/reports/<category>/download")
    @role_required("admin", "faculty", "student")
    def report_download(category):
        return respond(lambda db, user: build_report(db, user, category, request.args, download=True), True)
