import json
import numpy as np
import pandas as pd
import joblib

from ml.preprocess import prepare_data
from ml.train_model import MODEL_PATH, transform_features


# Convert missing values to None
def get_number(value):
    return None if pd.isna(value) else float(value)


# Evaluate individual student
def predict_student(student_id):

    data = prepare_data()
    saved_model = joblib.load(MODEL_PATH)

    student = data[data["student_id"] == student_id]

    if student.empty:
        raise ValueError("Student not found.")

    results = []

    for _, row in student.iterrows():

        internal = get_number(row["internal_marks"])
        assignment = get_number(row["assignment_marks"])
        attendance = get_number(row["attendance_percentage"])

        recommendations = []
        predicted_marks = None
        predicted_total = None

        # Check availability of academic data
        available_inputs = sum(
            value is not None
            for value in [internal, assignment, attendance]
        )

        # Generate prediction
        if available_inputs >= 2:

            X = row[saved_model["features"]].to_numpy(
                dtype=float
            ).reshape(1, -1)

            X = transform_features(
                X,
                saved_model["medians"],
                saved_model["missing_columns"]
            )

            prediction = X @ saved_model["coefficients"]

            predicted_marks = round(
                float(np.clip(prediction[0], 0, 50)), 2
            )

            # Calculate total only when all marks are available
            if internal is not None and assignment is not None:
                predicted_total = round(
                    internal + assignment + predicted_marks, 2
                )

            prediction_status = "Available"

            if available_inputs < 3 or row["survey_completed"] == 0:
                prediction_status = "Provisional"

        else:
            prediction_status = "Insufficient data"
            recommendations.append(
                "Contact faculty to complete academic records."
            )

        # Attendance evaluation
        if attendance is None:
            attendance_status = "Unknown"
            recommendations.append("Update attendance records.")

        elif attendance < 0.50:
            attendance_status = "Critical"
            recommendations.append("Immediate attendance improvement required.")

        elif attendance < 0.75:
            attendance_status = "Low"
            recommendations.append("Attend lectures regularly.")

        else:
            attendance_status = "Satisfactory"

        # Internal examination evaluation
        if internal is None:
            recommendations.append("Review missing internal exam marks.")

        elif internal < 15:
            recommendations.append("Revise weak academic concepts.")

        # Assignment evaluation
        if assignment is None:
            recommendations.append("Review pending assignment records.")

        elif assignment < 10:
            recommendations.append("Improve assignment performance.")

        # End-semester prediction evaluation
        if predicted_marks is not None and predicted_marks < 25:
            recommendations.append("Prioritise end-semester preparation.")

        if not recommendations:
            recommendations.append("Maintain consistent performance.")

        results.append({
            "subject": row["subject_name"],
            "internal_marks": internal,
            "assignment_marks": assignment,
            "attendance_percentage": (
                round(attendance * 100, 2)
                if attendance is not None else None
            ),
            "attendance_status": attendance_status,
            "predicted_end_sem": predicted_marks,
            "predicted_total": predicted_total,
            "prediction_status": prediction_status,
            "recommendations": recommendations
        })

    return {
        "student_id": student_id,
        "student_name": student.iloc[0]["student_name"],
        "survey_completed": bool(
            student.iloc[0]["survey_completed"]
        ),
        "held_out_for_testing": (
            student_id in saved_model["test_student_ids"]
        ),
        "subjects": results
    }


# Test individual student prediction
if __name__ == "__main__":

    student_id = input("Enter Student ID: ").strip().upper()

    try:
        result = predict_student(student_id)
        print(json.dumps(result, indent=4))

    except ValueError as error:
        print(error)