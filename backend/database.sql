-- GradeVision AI database setup
-- Run this entire script in MySQL Workbench before starting Flask.

CREATE DATABASE IF NOT EXISTS gradevision_ai
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE gradevision_ai;

CREATE TABLE IF NOT EXISTS users (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'faculty', 'student') NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Demo accounts are created automatically by backend/app.py
-- the first time it starts. Passwords are stored as secure hashes.
