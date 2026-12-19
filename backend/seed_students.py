import csv
import secrets
from pathlib import Path

from werkzeug.security import generate_password_hash

from app import get_db
from ml.load_data import load_data


# Location for temporary demo login credentials
CREDENTIALS_PATH = (
    Path(__file__).resolve().parent
    / "data"
    / "student_login_credentials.csv"
)


# CREATE STUDENT ACCOUNTS

def seed_students():

    students = load_data()["Students"]

    emails = students["email"].str.strip().str.lower()

    if emails.isna().any() or emails.duplicated().any():
        raise ValueError("Student emails must be unique and available.")

    credentials = []

    with get_db() as db:

        for _, student in students.iterrows():

            student_id = student["student_id"]
            name = student["student_name"]
            email = student["email"].strip().lower()

            # Check whether account already exists
            db.execute(
                "SELECT id FROM users WHERE email = %s",
                (email,)
            )

            if db.fetchone():
                print(f"{student_id}: Account already exists.")
                continue

            # Generate a unique password
            password = secrets.token_urlsafe(12)

            # Insert student into MySQL
            db.execute(
                """
                INSERT INTO users
                    (name, email, password_hash, role)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    name,
                    email,
                    generate_password_hash(password),
                    "student"
                )
            )

            credentials.append([
                student_id,
                name,
                email,
                password
            ])

            print(f"{student_id}: Account created successfully.")

    # Save new demo credentials
    if credentials:

        file_exists = CREDENTIALS_PATH.exists()

        with open(
            CREDENTIALS_PATH,
            "a",
            newline="",
            encoding="utf-8"
        ) as file:

            writer = csv.writer(file)

            if not file_exists:
                writer.writerow([
                    "Student ID",
                    "Name",
                    "Email",
                    "Password"
                ])

            writer.writerows(credentials)

    print(f"\nNew accounts created: {len(credentials)}")


if __name__ == "__main__":

    seed_students()