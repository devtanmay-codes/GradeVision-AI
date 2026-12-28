"""
GradeVision AI - initial academic data import (Phase 1B).

Uses the existing Excel loader and Flask database configuration.
Default: read-only preflight. Add --apply to import in one transaction.
No login accounts, passwords, faculty assignments or permission grants
are created or changed. Existing faculty users receive a profile only.

This is a first-import tool for the current MCA Semester 1 workbook.
It intentionally refuses to overwrite existing academic records.
"""

import argparse
from decimal import Decimal, InvalidOperation
import re
import sys

import pandas as pd

from ml.load_data import load_data


def clean(value):
    """Convert Excel NaN to SQL NULL and NumPy scalars to Python values."""
    if pd.isna(value):
        return None
    return value.item() if hasattr(value, "item") else value


def text(value, label, limit, optional=False):
    value = clean(value)
    if value is None or not str(value).strip():
        if optional:
            return None
        raise ValueError(f"{label} is missing.")
    value = str(value).strip()
    if len(value) > limit:
        raise ValueError(f"{label} exceeds {limit} characters.")
    return value


def number(value, label, maximum, minimum=0, integer=False):
    value = clean(value)
    if value is None:
        return None
    try:
        result = Decimal(str(value))
    except InvalidOperation as exc:
        raise ValueError(f"{label} must be a number.") from exc
    if not result.is_finite() or not minimum <= result <= maximum:
        raise ValueError(f"{label} is outside its allowed range.")
    if integer:
        if result != result.to_integral_value():
            raise ValueError(f"{label} must be a whole number.")
        return int(result)
    if result != result.quantize(Decimal("0.01")):
        raise ValueError(f"{label} has more than two decimal places.")
    return result


def status(value, label, allowed):
    result = text(value, label, 50)
    if result not in allowed:
        raise ValueError(f"{label} has an unsupported status: {result}")
    return result


def index_rows(frame, keys, label):
    output = {}
    for raw in frame.to_dict("records"):
        row = {key: clean(value) for key, value in raw.items()}
        key = tuple(text(row[field], f"{label}.{field}", 20) for field in keys)
        if key in output:
            raise ValueError(f"{label} has a duplicate key: {key}")
        output[key] = row
    return output


def prepare_workbook():
    sheets = load_data()
    students = index_rows(sheets["Students"], ["student_id"], "Students")
    subjects = index_rows(sheets["Subjects"], ["subject_id"], "Subjects")
    attendance = index_rows(sheets["Attendance"], ["student_id", "subject_id"], "Attendance")
    marks = index_rows(sheets["Marks"], ["student_id", "subject_id"], "Marks")
    end_sem = index_rows(sheets["EndSem"], ["student_id", "subject_id"], "EndSem")
    surveys = index_rows(sheets["Surveys"], ["student_id"], "Surveys")

    if not students or not subjects:
        raise ValueError("Workbook must contain students and subjects.")

    # The existing workbook is one course/semester; its subjects apply to all
    # students. For a different workbook, an explicit registration sheet
    # will be needed instead of assuming a student/subject cross product.
    expected_pairs = {(sid, sub) for (sid,) in students for (sub,) in subjects}
    for label, table in [("Attendance", attendance), ("Marks", marks), ("EndSem", end_sem)]:
        if set(table) != expected_pairs:
            raise ValueError(f"{label} must contain exactly one row per student/subject.")
    if set(surveys) != set(students):
        raise ValueError("Surveys must contain one row per student, including non-respondents.")

    student_data = {}
    emails = set()
    rolls = set()
    for (sid,), row in students.items():
        course = text(row["course"], f"{sid} course", 20)
        semester = number(row["semester"], f"{sid} semester", 255, 1, True)
        if (course, semester) != ("MCA", 1):
            raise ValueError("This first-import script is for MCA Semester 1 only.")
        division = text(row["division"], f"{sid} division", 20)
        roll_value = clean(row["roll_number"])
        if isinstance(roll_value, float) and roll_value.is_integer():
            roll_value = int(roll_value)
        roll = text(roll_value, f"{sid} roll number", 20)
        if (division, roll) in rolls:
            raise ValueError(f"Duplicate roll number in division {division}: {roll}")
        rolls.add((division, roll))
        email = text(row["email"], f"{sid} email", 190).lower()
        if email in emails or "@" not in email:
            raise ValueError(f"{sid} email is invalid or duplicated.")
        emails.add(email)
        student_data[sid] = {
            "email": email,
            "division": division,
            "roll": roll,
            "data_source": text(row["data_source"], f"{sid} data source", 60, True),
        }

    subject_data = {}
    for (sub,), row in subjects.items():
        maxima = tuple(number(row[field], f"{sub} {field}", 100, integer=True)
                       for field in ("internal_max", "assignment_max", "end_sem_max", "total_max"))
        if maxima != (30, 20, 50, 100):
            raise ValueError(f"{sub} does not match the 30/20/50 marking scheme.")
        subject_data[sub] = text(row["subject_name"], f"{sub} name", 200)

    attendance_data = {}
    marks_data = {}
    for sid, sub in sorted(expected_pairs):
        label = f"{sid}/{sub}"
        a, m, e = attendance[(sid, sub)], marks[(sid, sub)], end_sem[(sid, sub)]
        conducted = number(a["lectures_conducted"], label + " lectures conducted", 65535, integer=True)
        attended = number(a["lectures_attended"], label + " lectures attended", 65535, integer=True)
        if attended is not None and (conducted is None or attended > conducted):
            raise ValueError(f"{label}: attended lectures exceed conducted lectures.")
        # Do not insert Excel percentages/statuses: MySQL calculates them.
        old_fraction = a["attendance_percentage"]
        fraction = attended / conducted if conducted and attended is not None else None
        if ((old_fraction is None) != (fraction is None)
                or (fraction is not None and abs(float(old_fraction) - fraction) > 1e-6)):
            raise ValueError(f"{label}: attendance percentage does not match the lecture counts.")
        attendance_data[(sid, sub)] = (conducted, attended)
        marks_data[(sid, sub)] = (
            number(m["internal_marks"], label + " internal marks", 30),
            status(m["internal_status"], label + " internal status",
                   {"Not recorded", "Present", "Absent", "Result pending"}),
            number(m["assignment_marks"], label + " assignment marks", 20),
            status(m["assignment_status"], label + " assignment status",
                   {"Not recorded", "Submitted", "Late submission", "Not submitted", "Not evaluated"}),
            number(e["end_sem_marks"], label + " end semester marks", 50),
            status(e["end_sem_status"], label + " end semester status",
                   {"Not recorded", "Present", "Absent", "Result pending"}),
        )

    survey_data = {}
    for (sid,), row in surveys.items():
        hours = [number(row[field], f"{sid} {field}", 168)
                 for field in ("home_hours_weekly", "library_hours_weekly", "practical_hours_weekly")]
        if all(value is not None for value in hours) and sum(hours) > 168:
            raise ValueError(f"{sid}: weekly study hours exceed 168.")
        survey_data[sid] = (
            status(row["survey_status"], f"{sid} survey status", {"Completed", "Not submitted"}),
            *hours,
            number(row["study_days_weekly"], f"{sid} study days", 7, integer=True),
            text(row["revision_frequency"], f"{sid} revision frequency", 100, True),
            text(row["assignment_completion"], f"{sid} assignment completion", 100, True),
            text(row["difficult_subjects"], f"{sid} difficult subjects", 65535, True),
            number(row["concept_understanding_1_to_5"], f"{sid} concept understanding", 5, 1, True),
            number(row["exam_preparation_1_to_5"], f"{sid} exam preparation", 5, 1, True),
            text(row["doubt_clearing"], f"{sid} doubt clearing", 100, True),
            text(row["resource_access"], f"{sid} resource access", 100, True),
            text(row["study_schedule"], f"{sid} study schedule", 100, True),
        )

    return student_data, subject_data, attendance_data, marks_data, survey_data


def preflight(db, student_data, subject_data):
    # Refuse an accidental second import, even if a user supplies another year.
    # A future general importer will provide explicit merge/update semantics.
    for table in ("students", "enrollments", "student_subjects", "attendance", "marks", "surveys"):
        db.execute(f"SELECT COUNT(*) AS n FROM `{table}`")
        if db.fetchone()["n"]:
            raise ValueError(f"'{table}' is not empty. This initial importer will not overwrite existing academic data.")

    db.execute("SELECT id, email, role FROM users WHERE role = %s", ("student",))
    user_rows = db.fetchall()
    user_ids_by_email = {str(row["email"]).strip().lower(): row["id"] for row in user_rows}
    unmatched = [sid for sid, data in student_data.items() if data["email"] not in user_ids_by_email]
    if unmatched:
        raise ValueError("Missing existing student login account(s): " + ", ".join(unmatched))

    ids = {sid: user_ids_by_email[data["email"]] for sid, data in student_data.items()}
    if len(set(ids.values())) != len(ids):
        raise ValueError("More than one student maps to the same login account.")

    db.execute("""
        SELECT subject_id, subject_name, internal_max, assignment_max, end_sem_max, total_max
        FROM subjects WHERE course_code = %s AND semester = %s
    """, ("MCA", 1))
    db_subjects = {row["subject_id"]: row for row in db.fetchall()}
    for sid, name in subject_data.items():
        row = db_subjects.get(sid)
        if not row or row["subject_name"] != name or tuple(
            row[field] for field in ("internal_max", "assignment_max", "end_sem_max", "total_max")
        ) != (30, 20, 50, 100):
            raise ValueError(f"MySQL subject catalog does not match workbook subject {sid}.")

    db.execute("SELECT id FROM users WHERE role = %s", ("faculty",))
    faculty_users = [row["id"] for row in db.fetchall()]
    db.execute("SELECT user_id FROM faculty")
    existing_faculty = {row["user_id"] for row in db.fetchall()}
    faculty_to_create = [uid for uid in faculty_users if uid not in existing_faculty]
    return ids, len(user_rows) - len(ids), faculty_to_create


def apply_import(db, year, workbook, user_ids, faculty_to_create):
    student_data, subject_data, attendance_data, marks_data, survey_data = workbook

    # Reuse an existing class if an admin previously configured the same section.
    class_ids = {}
    for division in sorted({row["division"] for row in student_data.values()}):
        db.execute("""
            SELECT class_id FROM class_sections
            WHERE course_code = %s AND semester = %s AND division = %s AND academic_year = %s
        """, ("MCA", 1, division, year))
        existing = db.fetchone()
        if existing:
            class_ids[division] = existing["class_id"]
        else:
            db.execute("""
                INSERT INTO class_sections (course_code, semester, division, academic_year)
                VALUES (%s, %s, %s, %s)
            """, ("MCA", 1, division, year))
            class_ids[division] = db.lastrowid

    enrollment_ids = {}
    for sid, row in student_data.items():
        db.execute("INSERT INTO students (student_id, user_id, data_source) VALUES (%s, %s, %s)",
                   (sid, user_ids[sid], row["data_source"]))
        db.execute("""
            INSERT INTO enrollments (student_id, class_id, roll_number) VALUES (%s, %s, %s)
        """, (sid, class_ids[row["division"]], row["roll"]))
        enrollment_ids[sid] = db.lastrowid

    for user_id in faculty_to_create:
        db.execute("INSERT INTO faculty (user_id) VALUES (%s)", (user_id,))

    db.executemany("INSERT INTO student_subjects (enrollment_id, subject_id) VALUES (%s, %s)",
                   [(enrollment_ids[sid], sub) for sid, sub in attendance_data])
    db.executemany("""
        INSERT INTO attendance (enrollment_id, subject_id, lectures_conducted, lectures_attended)
        VALUES (%s, %s, %s, %s)
    """, [(enrollment_ids[sid], sub, *values) for (sid, sub), values in attendance_data.items()])
    db.executemany("""
        INSERT INTO marks (
            enrollment_id, subject_id, internal_marks, internal_status, assignment_marks,
            assignment_status, end_sem_marks, end_sem_status
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
    """, [(enrollment_ids[sid], sub, *values) for (sid, sub), values in marks_data.items()])
    db.executemany("""
        INSERT INTO surveys (
            enrollment_id, survey_status, home_hours_weekly, library_hours_weekly,
            practical_hours_weekly, study_days_weekly, revision_frequency, assignment_completion,
            difficult_subjects, concept_understanding_1_to_5, exam_preparation_1_to_5,
            doubt_clearing, resource_access, study_schedule
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
    """, [(enrollment_ids[sid], *values) for sid, values in survey_data.items()])

    # Verify within the same transaction. A mismatch causes a rollback.
    expected = {
        "students": len(student_data),
        "enrollments": len(student_data),
        "student_subjects": len(attendance_data),
        "attendance": len(attendance_data),
        "marks": len(marks_data),
        "surveys": len(survey_data),
    }
    for table, count in expected.items():
        db.execute(f"SELECT COUNT(*) AS n FROM `{table}`")
        if db.fetchone()["n"] != count:
            raise ValueError(f"Post-import row count mismatch in '{table}'.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--academic-year", required=True, help="Actual cohort year in YYYY-YYYY format.")
    parser.add_argument("--apply", action="store_true", help="Commit the first import; default checks only.")
    args = parser.parse_args()
    year = args.academic_year
    if not re.fullmatch(r"\d{4}-\d{4}", year) or int(year[5:]) != int(year[:4]) + 1:
        parser.error("--academic-year must be consecutive years, e.g. 2026-2027.")

    try:
        workbook = prepare_workbook()
        students, subjects, attendance, marks, surveys = workbook
        # Import lazily to reuse exactly the existing app's .env/DB configuration.
        from app import get_db

        with get_db() as db:
            user_ids, other_logins, faculty_profiles = preflight(db, students, subjects)
            print(f"Academic year: {year}")
            print(f"Matched student accounts: {len(user_ids)}")
            print(f"Other student logins left unchanged: {other_logins}")
            print(f"Subjects verified: {len(subjects)}")
            print(f"Student-subject registrations planned: {len(attendance)}")
            print(f"Attendance rows planned: {len(attendance)}")
            print(f"Combined academic marks rows planned: {len(marks)}")
            print(f"Survey rows planned: {len(surveys)}")
            print(f"New faculty profiles planned: {len(faculty_profiles)}")
            if args.apply:
                apply_import(db, year, workbook, user_ids, faculty_profiles)

        if args.apply:
            print("Academic import committed successfully. Existing login accounts and passwords are unchanged.")
        else:
            print("Preflight passed. No records were written. Run again with --apply to import.")
        return 0

    except Exception as error:
        # get_db rolls back any exception raised inside the transaction.
        print(f"Import stopped: {error}", file=sys.stderr)
        print("No academic import was committed by this run if the transaction failed.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
