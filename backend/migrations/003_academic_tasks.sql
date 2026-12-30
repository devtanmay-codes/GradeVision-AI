-- GradeVision AI Phase 8: Academic Tasks (MySQL 8.0.16+).
-- Back up gradevision_ai; apply AFTER 001 and 002, BEFORE replacing/running code.
-- Additive migration: does not change existing grades, logins or faculty grants.
USE gradevision_ai;

CREATE TABLE IF NOT EXISTS assignments (
    assignment_id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    subject_id VARCHAR(20) NOT NULL,
    task_type ENUM('standard', 'additional_practice') NOT NULL,
    title VARCHAR(160) NOT NULL,
    instructions TEXT NOT NULL,
    due_at DATETIME NULL COMMENT 'UTC; NULL for additional practice',
    created_by INT NOT NULL,
    created_at DATETIME NOT NULL COMMENT 'UTC',
    attachment_name VARCHAR(200) NULL,
    attachment_content MEDIUMBLOB NULL,
    UNIQUE KEY uq_task_scope (assignment_id, subject_id, task_type),
    CONSTRAINT fk_task_subject FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
    CONSTRAINT fk_task_author FOREIGN KEY (created_by) REFERENCES users(id),
    CONSTRAINT chk_task_deadline CHECK ((task_type = 'standard' AND due_at IS NOT NULL) OR (task_type = 'additional_practice' AND due_at IS NULL)),
    CONSTRAINT chk_task_attachment CHECK (
        (attachment_name IS NULL AND attachment_content IS NULL)
        OR (attachment_name IS NOT NULL AND attachment_content IS NOT NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assignment_submissions (
    assignment_id INT UNSIGNED NOT NULL,
    enrollment_id INT UNSIGNED NOT NULL,
    subject_id VARCHAR(20) NOT NULL,
    task_type ENUM('standard', 'additional_practice') NOT NULL,
    -- One official 20-mark task per enrollment-subject. Multiple practice tasks.
    standard_slot TINYINT GENERATED ALWAYS AS (
        CASE WHEN task_type = 'standard' THEN 1 ELSE NULL END
    ) STORED,
    previous_assignment_marks DECIMAL(5,2) NULL,
    previous_assignment_status VARCHAR(24) NULL,
    submission_name VARCHAR(200) NULL,
    submission_content MEDIUMBLOB NULL,
    submitted_at DATETIME NULL COMMENT 'UTC',
    score DECIMAL(5,2) NULL,
    feedback TEXT NULL,
    evaluated_by INT NULL,
    evaluated_at DATETIME NULL COMMENT 'UTC',
    revision INT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (assignment_id, enrollment_id),
    UNIQUE KEY uq_official_assignment (enrollment_id, subject_id, standard_slot),
    INDEX idx_registration_tasks (enrollment_id, subject_id),
    CONSTRAINT fk_task_allocation FOREIGN KEY (assignment_id, subject_id, task_type)
        REFERENCES assignments (assignment_id, subject_id, task_type),
    CONSTRAINT fk_task_registration FOREIGN KEY (enrollment_id, subject_id)
        REFERENCES student_subjects (enrollment_id, subject_id),
    CONSTRAINT fk_task_evaluator FOREIGN KEY (evaluated_by) REFERENCES users(id),
    CONSTRAINT chk_practice_resource_only CHECK (task_type = 'standard' OR
        (submitted_at IS NULL AND submission_name IS NULL AND submission_content IS NULL
         AND evaluated_at IS NULL AND evaluated_by IS NULL AND score IS NULL AND feedback IS NULL
         AND previous_assignment_marks IS NULL AND previous_assignment_status IS NULL)),
    CONSTRAINT chk_task_score CHECK (score IS NULL OR score BETWEEN 0 AND 20),
    CONSTRAINT chk_task_submission CHECK (
        (submitted_at IS NULL AND submission_name IS NULL AND submission_content IS NULL)
        OR (submitted_at IS NOT NULL AND submission_name IS NOT NULL AND submission_content IS NOT NULL)
    ),
    CONSTRAINT chk_task_evaluation CHECK (
        (evaluated_at IS NULL AND evaluated_by IS NULL AND score IS NULL AND feedback IS NULL)
        OR (evaluated_at IS NOT NULL AND evaluated_by IS NOT NULL AND submitted_at IS NOT NULL
            AND task_type = 'standard' AND score IS NOT NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Preserve the existing permission code and its grants. Only change its label.
UPDATE permissions SET permission_name = 'Manage Academic Tasks'
WHERE permission_code = 'manage_practice';

SHOW TABLES LIKE 'assignment%';
SELECT permission_code, permission_name FROM permissions WHERE permission_code = 'manage_practice';
