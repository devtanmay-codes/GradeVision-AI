from ml.load_data import load_data


# Combine all datasets
def prepare_data():

    sheets = load_data()

    students = sheets["Students"]
    subjects = sheets["Subjects"]
    attendance = sheets["Attendance"]
    marks = sheets["Marks"]
    surveys = sheets["Surveys"]
    end_sem = sheets["EndSem"]

    keys = ["student_id", "subject_id"]

    # Create one record for each student and subject
    data = students.merge(subjects, how="cross")

    # Add academic marks
    data = data.merge(
        marks,
        on=keys,
        how="left",
        validate="one_to_one"
    )

    # Add attendance records
    data = data.merge(
        attendance,
        on=keys,
        how="left",
        validate="one_to_one"
    )

    # Add survey responses
    data = data.merge(
        surveys,
        on="student_id",
        how="left",
        validate="many_to_one"
    )

    # Add actual end-semester results
    data = data.merge(
        end_sem,
        on=keys,
        how="left",
        validate="one_to_one"
    )

    # Calculate total weekly study hours
    study_columns = [
        "home_hours_weekly",
        "library_hours_weekly",
        "practical_hours_weekly"
    ]

    data["weekly_study_hours"] = data[study_columns].sum(
        axis=1,
        min_count=3
    )

    # Identify survey participation
    data["survey_completed"] = (
        data["survey_status"] == "Completed"
    ).astype(int)

    return data


# Test preprocessing
if __name__ == "__main__":

    data = prepare_data()

    print("Data preprocessing successful!\n")
    print("Total records:", len(data))
    print("Total students:", data["student_id"].nunique())
    print("Total subjects:", data["subject_id"].nunique())

    print("\nMissing values:")
    print(data[[
        "internal_marks",
        "assignment_marks",
        "attendance_percentage",
        "weekly_study_hours",
        "end_sem_marks"
    ]].isnull().sum())