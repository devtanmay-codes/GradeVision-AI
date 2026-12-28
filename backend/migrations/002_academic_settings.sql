-- Phase 6: persistent institutional academic preferences and warning rules.
-- Safe to run more than once. Does not update academic records or model weights.
USE gradevision_ai;

CREATE TABLE IF NOT EXISTS academic_settings (
    settings_id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
    academic_year VARCHAR(9) NOT NULL,
    current_semester TINYINT UNSIGNED NOT NULL,
    minimum_attendance DECIMAL(5,2) NOT NULL,
    risk_marks_threshold DECIMAL(5,2) NOT NULL,
    revision INT UNSIGNED NOT NULL DEFAULT 1,
    updated_by INT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_settings_singleton CHECK (settings_id = 1),
    CONSTRAINT chk_settings_semester CHECK (current_semester BETWEEN 1 AND 8),
    CONSTRAINT chk_settings_attendance CHECK (minimum_attendance BETWEEN 50 AND 100),
    CONSTRAINT chk_settings_marks CHECK (risk_marks_threshold BETWEEN 0 AND 100),
    CONSTRAINT fk_settings_admin FOREIGN KEY (updated_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Keep the previously implemented Phase 5 academic-warning defaults.
-- ON DUPLICATE KEY UPDATE is intentionally a no-op; never replace saved policy.
INSERT INTO academic_settings
    (settings_id, academic_year, current_semester, minimum_attendance, risk_marks_threshold)
VALUES (1, '2026-2027', 1, 75.00, 50.00)
ON DUPLICATE KEY UPDATE settings_id = academic_settings.settings_id;

SELECT settings_id, academic_year, current_semester, minimum_attendance,
       risk_marks_threshold, revision
FROM academic_settings;
