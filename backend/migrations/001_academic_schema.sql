-- GradeVision AI | Phase 1: Academic database schema
-- MySQL 8.0.16+ (enforced CHECK constraints)
-- Run this file in MySQL Workbench after backing up your existing database.
-- This migration is additive: it does not delete, alter, or reseed existing users.
-- Rerunning it is safe if the tables already have these same definitions.
-- No student records, marks, passwords, faculty assignments, or permissions
-- are imported/granted by this script. Only reference catalogs are seeded.

CREATE DATABASE IF NOT EXISTS gradevision_ai
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE gradevision_ai;

-- 1. Existing authentication table (unchanged).
CREATE TABLE IF NOT EXISTS users (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'faculty', 'student') NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Course catalog.
CREATE TABLE IF NOT EXISTS courses (
    course_code VARCHAR(20) PRIMARY KEY,
    course_name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Academic class/section (one division of one semester in one year).
-- Example: MCA, semester 1, division A, 2026-2027.
-- The actual academic year must be selected when importing the cohort.
CREATE TABLE IF NOT EXISTS class_sections (
    class_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    course_code VARCHAR(20) NOT NULL,
    semester TINYINT UNSIGNED NOT NULL,
    division VARCHAR(20) NOT NULL,
    academic_year VARCHAR(9) NOT NULL,
    UNIQUE KEY uq_class_section (course_code, semester, division, academic_year),
    CONSTRAINT fk_class_course FOREIGN KEY (course_code)
        REFERENCES courses (course_code),
    CONSTRAINT chk_class_semester CHECK (semester >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Student profiles. Names, emails and password hashes live in users.
-- user_id links one academic student to exactly one existing login.
-- The admin/import API must ensure the linked user has the student role.
CREATE TABLE IF NOT EXISTS students (
    student_id VARCHAR(20) PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    data_source VARCHAR(60) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_student_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Faculty profiles (login and name/email remain in users).
-- The admin API must ensure the linked user has the faculty role.
CREATE TABLE IF NOT EXISTS faculty (
    user_id INT PRIMARY KEY,
    employee_code VARCHAR(30) NULL UNIQUE,
    department VARCHAR(120) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_faculty_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Subject catalog, matching the workbook and current assessment scheme.
-- The scheme is 30 internal + 20 assignment + 50 end-sem = 100.
-- Supporting a different scheme in the future requires updating these
-- subject/marks constraints and the ML model's scoring assumptions.
CREATE TABLE IF NOT EXISTS subjects (
    subject_id VARCHAR(20) PRIMARY KEY,
    subject_name VARCHAR(200) NOT NULL,
    course_code VARCHAR(20) NOT NULL,
    semester TINYINT UNSIGNED NOT NULL,
    internal_max TINYINT UNSIGNED NOT NULL DEFAULT 30,
    assignment_max TINYINT UNSIGNED NOT NULL DEFAULT 20,
    end_sem_max TINYINT UNSIGNED NOT NULL DEFAULT 50,
    total_max SMALLINT UNSIGNED GENERATED ALWAYS AS
        (internal_max + assignment_max + end_sem_max) STORED,
    INDEX idx_subject_course_semester (course_code, semester),
    CONSTRAINT fk_subject_course FOREIGN KEY (course_code)
        REFERENCES courses (course_code),
    CONSTRAINT chk_subject_semester CHECK (semester >= 1),
    CONSTRAINT chk_subject_assessment CHECK
        (internal_max = 30 AND assignment_max = 20 AND end_sem_max = 50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Student enrollments. Roll numbers belong to a particular class/term,
-- not to the permanent student profile; this preserves semester history.
CREATE TABLE IF NOT EXISTS enrollments (
    enrollment_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL,
    class_id INT UNSIGNED NOT NULL,
    roll_number VARCHAR(20) NOT NULL,
    enrolled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_class (student_id, class_id),
    UNIQUE KEY uq_class_roll (class_id, roll_number),
    CONSTRAINT fk_enrollment_student FOREIGN KEY (student_id)
        REFERENCES students (student_id),
    CONSTRAINT fk_enrollment_class FOREIGN KEY (class_id)
        REFERENCES class_sections (class_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Student-subject registrations. One record per enrolled subject.
-- The import/admin API must validate that the subject belongs to the
-- enrollment's course and semester.
-- Attendance, marks and faculty assignments must reference an existing pair.
CREATE TABLE IF NOT EXISTS student_subjects (
    enrollment_id INT UNSIGNED NOT NULL,
    subject_id VARCHAR(20) NOT NULL,
    registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (enrollment_id, subject_id),
    CONSTRAINT fk_registration_enrollment FOREIGN KEY (enrollment_id)
        REFERENCES enrollments (enrollment_id),
    CONSTRAINT fk_registration_subject FOREIGN KEY (subject_id)
        REFERENCES subjects (subject_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Cumulative attendance per student, subject and enrollment.
-- NULL = missing data; zero lectures attended = recorded zero attendance.
-- attendance_percentage is a fraction (0.0 to 1.0), just like Excel/ML.
-- The frontend can multiply by 100 for display.
CREATE TABLE IF NOT EXISTS attendance (
    enrollment_id INT UNSIGNED NOT NULL,
    subject_id VARCHAR(20) NOT NULL,
    lectures_conducted SMALLINT UNSIGNED NULL,
    lectures_attended SMALLINT UNSIGNED NULL,
    attendance_percentage DECIMAL(7,6) GENERATED ALWAYS AS (
        CASE
            WHEN lectures_conducted IS NULL OR lectures_conducted = 0
                 OR lectures_attended IS NULL THEN NULL
            ELSE CAST(lectures_attended AS DECIMAL(12,6)) / lectures_conducted
        END
    ) STORED,
    attendance_status VARCHAR(16) GENERATED ALWAYS AS (
        CASE
            WHEN attendance_percentage IS NULL THEN 'Unknown'
            WHEN attendance_percentage < 0.50 THEN 'Critical'
            WHEN attendance_percentage < 0.75 THEN 'Low'
            ELSE 'Satisfactory'
        END
    ) STORED,
    updated_by INT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (enrollment_id, subject_id),
    CONSTRAINT fk_attendance_registration
        FOREIGN KEY (enrollment_id, subject_id)
        REFERENCES student_subjects (enrollment_id, subject_id),
    CONSTRAINT fk_attendance_updated_by FOREIGN KEY (updated_by)
        REFERENCES users (id),
    CONSTRAINT chk_attendance_counts CHECK (
        lectures_attended IS NULL OR
        (lectures_conducted IS NOT NULL AND lectures_attended <= lectures_conducted)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Actual marks: combines Excel's Marks and EndSem worksheets.
-- NULL and zero are intentionally distinct. Predictions are NOT stored in
-- end_sem_marks; that column is reserved for observed exam results.
CREATE TABLE IF NOT EXISTS marks (
    enrollment_id INT UNSIGNED NOT NULL,
    subject_id VARCHAR(20) NOT NULL,
    internal_marks DECIMAL(5,2) NULL,
    internal_status ENUM('Not recorded', 'Present', 'Absent', 'Result pending')
        NOT NULL DEFAULT 'Not recorded',
    assignment_marks DECIMAL(5,2) NULL,
    assignment_status ENUM('Not recorded', 'Submitted', 'Late submission',
        'Not submitted', 'Not evaluated') NOT NULL DEFAULT 'Not recorded',
    end_sem_marks DECIMAL(5,2) NULL,
    end_sem_status ENUM('Not recorded', 'Present', 'Absent', 'Result pending')
        NOT NULL DEFAULT 'Not recorded',
    actual_total DECIMAL(5,2) GENERATED ALWAYS AS
        (internal_marks + assignment_marks + end_sem_marks) STORED,
    updated_by INT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (enrollment_id, subject_id),
    CONSTRAINT fk_marks_registration FOREIGN KEY (enrollment_id, subject_id)
        REFERENCES student_subjects (enrollment_id, subject_id),
    CONSTRAINT fk_marks_updated_by FOREIGN KEY (updated_by)
        REFERENCES users (id),
    CONSTRAINT chk_internal_marks CHECK
        (internal_marks IS NULL OR internal_marks BETWEEN 0 AND 30),
    CONSTRAINT chk_assignment_marks CHECK
        (assignment_marks IS NULL OR assignment_marks BETWEEN 0 AND 20),
    CONSTRAINT chk_end_sem_marks CHECK
        (end_sem_marks IS NULL OR end_sem_marks BETWEEN 0 AND 50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Optional survey per enrollment. Missing responses remain NULL.
-- weekly_study_hours is derived, not fabricated if any component is missing.
CREATE TABLE IF NOT EXISTS surveys (
    enrollment_id INT UNSIGNED PRIMARY KEY,
    survey_status ENUM('Completed', 'Not submitted') NOT NULL DEFAULT 'Not submitted',
    home_hours_weekly DECIMAL(5,2) NULL,
    library_hours_weekly DECIMAL(5,2) NULL,
    practical_hours_weekly DECIMAL(5,2) NULL,
    weekly_study_hours DECIMAL(6,2) GENERATED ALWAYS AS (
        home_hours_weekly + library_hours_weekly + practical_hours_weekly
    ) STORED,
    study_days_weekly TINYINT UNSIGNED NULL,
    revision_frequency VARCHAR(100) NULL,
    assignment_completion VARCHAR(100) NULL,
    difficult_subjects TEXT NULL,
    concept_understanding_1_to_5 TINYINT UNSIGNED NULL,
    exam_preparation_1_to_5 TINYINT UNSIGNED NULL,
    doubt_clearing VARCHAR(100) NULL,
    resource_access VARCHAR(100) NULL,
    study_schedule VARCHAR(100) NULL,
    submitted_at DATETIME NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_survey_enrollment FOREIGN KEY (enrollment_id)
        REFERENCES enrollments (enrollment_id),
    CONSTRAINT chk_survey_home_hours CHECK
        (home_hours_weekly IS NULL OR home_hours_weekly BETWEEN 0 AND 168),
    CONSTRAINT chk_survey_library_hours CHECK
        (library_hours_weekly IS NULL OR library_hours_weekly BETWEEN 0 AND 168),
    CONSTRAINT chk_survey_practical_hours CHECK
        (practical_hours_weekly IS NULL OR practical_hours_weekly BETWEEN 0 AND 168),
    CONSTRAINT chk_survey_total_hours CHECK
        (weekly_study_hours IS NULL OR weekly_study_hours <= 168),
    CONSTRAINT chk_survey_days CHECK
        (study_days_weekly IS NULL OR study_days_weekly BETWEEN 0 AND 7),
    CONSTRAINT chk_survey_understanding CHECK
        (concept_understanding_1_to_5 IS NULL OR concept_understanding_1_to_5 BETWEEN 1 AND 5),
    CONSTRAINT chk_survey_preparation CHECK
        (exam_preparation_1_to_5 IS NULL OR exam_preparation_1_to_5 BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Permission catalog. These identifiers match FacultyPermissions.jsx.
-- A listed permission is not a grant. Actual grants are stored below.
CREATE TABLE IF NOT EXISTS permissions (
    permission_code VARCHAR(50) PRIMARY KEY,
    permission_name VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Faculty-to-student/subject scope.
-- Being assigned to a subject does not automatically grant edit permission.
-- Only the admin may assign scope through the future API.
CREATE TABLE IF NOT EXISTS faculty_assignments (
    faculty_user_id INT NOT NULL,
    enrollment_id INT UNSIGNED NOT NULL,
    subject_id VARCHAR(20) NOT NULL,
    assigned_by_user_id INT NOT NULL,
    assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (faculty_user_id, enrollment_id, subject_id),
    CONSTRAINT fk_assignment_faculty FOREIGN KEY (faculty_user_id)
        REFERENCES faculty (user_id),
    CONSTRAINT fk_assignment_registration FOREIGN KEY (enrollment_id, subject_id)
        REFERENCES student_subjects (enrollment_id, subject_id),
    CONSTRAINT fk_assignment_by_user FOREIGN KEY (assigned_by_user_id)
        REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Explicit permissions granted to faculty.
-- No grant row = permission denied. Revocation removes the grant.
-- The future API must check active accounts, administrator authorization,
-- action permission AND faculty assignment scope; these FKs alone cannot
-- enforce roles or web/API authorization.
CREATE TABLE IF NOT EXISTS faculty_permissions (
    faculty_user_id INT NOT NULL,
    permission_code VARCHAR(50) NOT NULL,
    granted_by_user_id INT NOT NULL,
    granted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (faculty_user_id, permission_code),
    CONSTRAINT fk_grant_faculty FOREIGN KEY (faculty_user_id)
        REFERENCES faculty (user_id),
    CONSTRAINT fk_grant_permission FOREIGN KEY (permission_code)
        REFERENCES permissions (permission_code),
    CONSTRAINT fk_grant_by_user FOREIGN KEY (granted_by_user_id)
        REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Reference data only. Reruns do not overwrite edited catalog entries.
INSERT INTO courses (course_code, course_name)
VALUES ('MCA', 'Master of Computer Applications')
ON DUPLICATE KEY UPDATE course_code = courses.course_code;

INSERT INTO subjects (subject_id, subject_name, course_code, semester)
VALUES
    ('MCA101', 'Big Data', 'MCA', 1),
    ('MCA102', 'Research Methodology', 'MCA', 1),
    ('MCA103', 'Artificial Intelligence & Machine Learning', 'MCA', 1),
    ('MCA104', 'Data Science', 'MCA', 1),
    ('MCA105', 'Statistics', 'MCA', 1)
ON DUPLICATE KEY UPDATE subject_id = subjects.subject_id;

INSERT INTO permissions (permission_code, permission_name)
VALUES
    ('create_students', 'Create Student Accounts'),
    ('create_faculty', 'Create Faculty Accounts'),
    ('edit_students', 'Edit Student Records'),
    ('edit_faculty', 'Edit Faculty Accounts'),
    ('deactivate_users', 'Deactivate Accounts'),
    ('manage_attendance', 'Manage Attendance'),
    ('manage_marks', 'Manage Academic Marks'),
    ('manage_practice', 'Manage Practice Tests'),
    ('view_reports', 'View Reports'),
    ('generate_reports', 'Generate Reports'),
    ('download_reports', 'Download Reports'),
    ('import_data', 'Import Student Data'),
    ('manage_academics', 'Manage Academic Settings'),
    ('view_activity', 'View Activity Logs')
ON DUPLICATE KEY UPDATE permission_code = permissions.permission_code;

-- Verification (read-only): list the project tables and check catalog counts.
SHOW TABLES;
SELECT COUNT(*) AS existing_login_accounts FROM users;
SELECT COUNT(*) AS mca_semester_1_subjects FROM subjects
WHERE course_code = 'MCA' AND semester = 1;
SELECT COUNT(*) AS permission_definitions FROM permissions;
SELECT COUNT(*) AS academic_student_profiles FROM students;
SELECT COUNT(*) AS faculty_permission_grants FROM faculty_permissions;
