from pathlib import Path
import numpy as np
import joblib

from ml.preprocess import prepare_data


MODEL_PATH = Path(__file__).resolve().parent / "performance_model.joblib"

FEATURES = [
    "internal_marks",
    "assignment_marks",
    "attendance_percentage",
    "weekly_study_hours",
    "survey_completed"
]

TARGET = "end_sem_marks"


# Handle missing values
def transform_features(X, medians, missing_columns):

    missing = np.isnan(X)

    X = np.where(missing, medians, X)

    return np.column_stack([
        np.ones(len(X)),
        X,
        missing[:, missing_columns]
    ])


def train_model():

    data = prepare_data()
    data = data.dropna(subset=[TARGET])

    # Split by student ID
    student_ids = np.unique(data["student_id"])

    test_count = int(np.ceil(len(student_ids) * 0.2))

    test_ids = np.random.RandomState(42).permutation(
        student_ids
    )[:test_count]

    train = data[~data["student_id"].isin(test_ids)]
    test = data[data["student_id"].isin(test_ids)]

    X_train = train[FEATURES].to_numpy(dtype=float)
    X_test = test[FEATURES].to_numpy(dtype=float)

    y_train = train[TARGET].to_numpy(dtype=float)
    y_test = test[TARGET].to_numpy(dtype=float)

    # Calculate missing-value replacements
    medians = np.nanmedian(X_train, axis=0)
    missing_columns = np.isnan(X_train).any(axis=0)

    X_train = transform_features(
        X_train, medians, missing_columns
    )

    X_test = transform_features(
        X_test, medians, missing_columns
    )

    # Train Linear Regression using NumPy
    coefficients = np.linalg.lstsq(
        X_train,
        y_train,
        rcond=None
    )[0]

    # Generate predictions
    predictions = np.clip(
        X_test @ coefficients,
        0,
        50
    )

    # Evaluate model
    mae = np.mean(np.abs(y_test - predictions))

    r2 = 1 - (
        np.sum((y_test - predictions) ** 2)
        / np.sum((y_test - y_test.mean()) ** 2)
    )

    # Save model
    joblib.dump({
        "coefficients": coefficients,
        "medians": medians,
        "missing_columns": missing_columns,
        "features": FEATURES,
        "test_student_ids": test_ids.tolist()
    }, MODEL_PATH)

    print("Model trained successfully!")
    print("Training records:", len(train))
    print("Testing records:", len(test))
    print(f"Mean Absolute Error: {mae:.2f}")
    print(f"R2 Score: {r2:.4f}")
    print("Model saved successfully!")


if __name__ == "__main__":

    train_model()