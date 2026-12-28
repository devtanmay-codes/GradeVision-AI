"""Use the saved regression weights to score live academic inputs.

Training remains an explicit offline operation. Actual end-semester marks
are intentionally not an input to this module.
"""
import argparse
import json
import math

import joblib
import numpy as np

from ml.train_model import FEATURES, MODEL_PATH, transform_features
from academic_policy import DEFAULT_POLICY, classify_attendance

# The existing model was trained for only these MCA Semester 1 subjects and
# the 30/20/50 assessment scheme. Do not present estimates for other schemes.
SUPPORTED_SUBJECTS = frozenset({"MCA101", "MCA102", "MCA103", "MCA104", "MCA105"})


def get_number(value):
    if value is None:
        return None
    value = float(value)
    return value if math.isfinite(value) else None


def load_saved_model():
    model = joblib.load(MODEL_PATH)
    if list(model["features"]) != FEATURES:
        raise ValueError("Saved model feature list is incompatible.")
    medians = np.asarray(model["medians"], dtype=float)
    missing_columns = np.asarray(model["missing_columns"], dtype=bool)
    coefficients = np.asarray(model["coefficients"], dtype=float)
    if (medians.shape != (len(FEATURES),)
            or missing_columns.shape != (len(FEATURES),)
            or coefficients.shape != (1 + len(FEATURES) + int(missing_columns.sum()),)
            or not np.isfinite(medians).all()
            or not np.isfinite(coefficients).all()):
        raise ValueError("Saved model is incompatible or has invalid parameters.")
    return medians, missing_columns, coefficients


def model_applies(row):
    return (
        row["course_code"] == "MCA"
        and row["semester"] == 1
        and row["subject_id"] in SUPPORTED_SUBJECTS
        and (row["internal_max"], row["assignment_max"], row["end_sem_max"]) == (30, 20, 50)
    )


def predict_subjects(rows, policy=None):
    """Score authorized live rows. Preserve NULL vs zero and prediction scope."""
    policy = policy or DEFAULT_POLICY
    marks_threshold = float(policy["risk_marks_threshold"]) / 100
    model = None
    subjects = []
    for row in rows:
        internal = get_number(row["internal_marks"])
        assignment = get_number(row["assignment_marks"])
        attendance = get_number(row["attendance_percentage"])  # fraction, not 0-100
        study_hours = get_number(row["weekly_study_hours"])
        survey_completed = bool(row["survey_completed"])
        recommendations = []
        predicted_marks = None
        predicted_total = None

        available_inputs = sum(value is not None for value in (internal, assignment, attendance))
        if not model_applies(row):
            prediction_status = "Model not applicable"
            recommendations.append("The current model is trained only for MCA Semester 1 subjects.")
        elif available_inputs < 2:
            prediction_status = "Insufficient data"
            recommendations.append("Complete the academic records before generating a prediction.")
        else:
            # Load existing weights once per prediction request. No retraining
            # and no target/end-semester result are used during inference.
            if model is None:
                model = load_saved_model()
            medians, missing_columns, coefficients = model
            values = (internal, assignment, attendance, study_hours, int(survey_completed))
            features = np.array([[np.nan if v is None else v for v in values]], dtype=float)
            transformed = transform_features(features, medians, missing_columns)
            prediction = transformed @ coefficients
            predicted_marks = round(float(np.clip(prediction[0], 0, 50)), 2)
            if internal is not None and assignment is not None:
                predicted_total = round(internal + assignment + predicted_marks, 2)
            prediction_status = (
                "Provisional"
                if available_inputs < 3 or not survey_completed or study_hours is None
                else "Available"
            )

        attendance_status = classify_attendance(attendance, policy)
        if attendance_status == "Unknown":
            recommendations.append("Update attendance records.")
        elif attendance_status == "Critical":
            recommendations.append("Immediate attendance improvement required.")
        elif attendance_status == "Low":
            recommendations.append("Attend lectures regularly.")

        if internal is None:
            recommendations.append("Review missing internal exam marks.")
        elif row["internal_max"] > 0 and internal < float(row["internal_max"]) * marks_threshold:
            recommendations.append("Revise weak academic concepts.")
        if assignment is None:
            recommendations.append("Review pending assignment records.")
        elif row["assignment_max"] > 0 and assignment < float(row["assignment_max"]) * marks_threshold:
            recommendations.append("Improve assignment performance.")
        if predicted_marks is not None and predicted_marks < float(row["end_sem_max"]) * marks_threshold:
            recommendations.append("Prioritise end-semester preparation.")
        if not recommendations:
            recommendations.append("Maintain consistent performance.")

        subjects.append({
            "subject_id": row["subject_id"],
            "subject": row["subject_name"],
            "internal_marks": internal,
            "internal_max": get_number(row["internal_max"]),
            "assignment_max": get_number(row["assignment_max"]),
            "end_sem_max": get_number(row["end_sem_max"]),
            "assignment_marks": assignment,
            "attendance_percentage": round(attendance * 100, 2) if attendance is not None else None,
            "attendance_status": attendance_status,
            "predicted_end_sem": predicted_marks,
            "predicted_total": predicted_total,
            "prediction_status": prediction_status,
            "recommendations": recommendations,
        })
    return subjects


def predict_student(student_id):
    """Local CLI helper; now reads the selected student's live MySQL records."""
    from app import get_db
    from ml.live_predictions import prediction_for_student
    with get_db() as db:
        return prediction_for_student(db, {"role": "admin"}, student_id.strip().upper())


def main():
    parser = argparse.ArgumentParser(description="Generate a live MySQL academic prediction.")
    parser.add_argument("--student-id", help="Student identifier, e.g. ST001.")
    parser.add_argument("--enrollment-id", type=int, help="Use an exact enrollment if the student has multiple semesters.")
    args = parser.parse_args()
    try:
        if args.enrollment_id is not None:
            from app import get_db
            from ml.live_predictions import prediction_for_enrollment
            with get_db() as db:
                result = prediction_for_enrollment(db, {"role": "admin"}, args.enrollment_id)
        else:
            result = predict_student(args.student_id or input("Enter Student ID: "))
        print(json.dumps(result, indent=4))
    except Exception as error:
        print(f"Prediction stopped: {error}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
