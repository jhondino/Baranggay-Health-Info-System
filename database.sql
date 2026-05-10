-- ══════════════════════════════════════════════
--  BPHIS · database.sql
--  Run this first to set up your MySQL database
--  Command: mysql -u root -p < database.sql
-- ══════════════════════════════════════════════

CREATE DATABASE IF NOT EXISTS bphis_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE bphis_db;

-- ── USERS (accounts) ──────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  username   VARCHAR(100) NOT NULL UNIQUE,
  password   VARCHAR(255) NOT NULL,
  name       VARCHAR(200) NOT NULL,
  role       ENUM('admin','BHW','user') NOT NULL DEFAULT 'user',
  created_at DATE NOT NULL DEFAULT (CURDATE())
);

-- Default admin account (username: admin / password: admin123)
INSERT IGNORE INTO users (id, username, password, name, role, created_at)
VALUES (1, 'admin', 'admin123', 'System Administrator', 'admin', '2025-01-01');

-- ── PATIENTS ──────────────────────────────────
CREATE TABLE IF NOT EXISTS patients (
  id             INT AUTO_INCREMENT PRIMARY KEY,
 patient_code VARCHAR(20) DEFAULT NULL,
  name           VARCHAR(200) NOT NULL,
  age            INT          NOT NULL DEFAULT 0,
  sex            ENUM('Female','Male') NOT NULL DEFAULT 'Female',
  blood_type     VARCHAR(10)  DEFAULT '—',
  status         ENUM('Active','Inactive') NOT NULL DEFAULT 'Active',
  civil_status   ENUM('Single','Married','Widowed','Separated','Annulled') NOT NULL DEFAULT 'Single',
  address        VARCHAR(300) DEFAULT '',
  contact        VARCHAR(50)  DEFAULT '',
  birthdate      DATE         DEFAULT NULL,
  last_visit     DATE         DEFAULT NULL,
  linked_user_id INT          DEFAULT NULL,
  notes          TEXT         DEFAULT NULL,
  FOREIGN KEY (linked_user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Add notes column if upgrading from older version
ALTER TABLE patients ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT NULL;

-- Add civil_status column if upgrading from older version
ALTER TABLE patients ADD COLUMN IF NOT EXISTS civil_status ENUM('Single','Married','Widowed','Separated','Annulled') NOT NULL DEFAULT 'Single';

-- Sample patients
INSERT IGNORE INTO patients (id, name, age, sex, blood_type, status, civil_status, address, contact, birthdate, last_visit) VALUES
(1, 'Maria Santos',       34, 'Female', 'O+',  'Active',   'Married',  'Purok 3, Brgy. Guinlajon', '09171234567', '1991-03-12', '2025-02-18'),
(2, 'Jose Reyes',         58, 'Male',   'A+',  'Active',   'Married',  'Purok 1, Brgy. Guinlajon', '09281234567', '1967-06-01', '2025-02-25'),
(3, 'Ana dela Cruz',      12, 'Female', 'B+',  'Active',   'Single',   'Purok 5, Brgy. Guinlajon', '09391234567', '2013-08-20', '2025-01-10'),
(4, 'Roberto Lim',        67, 'Male',   'AB-', 'Inactive', 'Widowed',  'Purok 2, Brgy. Guinlajon', '09501234567', '1958-11-05', '2025-03-01'),
(5, 'Leonora Villanueva', 45, 'Female', 'A-',  'Active',   'Married',  'Purok 4, Brgy. Guinlajon', '09611234567', '1980-04-17', '2025-02-10');

-- ── CONSULTATIONS ─────────────────────────────
CREATE TABLE IF NOT EXISTS consultations (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  consult_code VARCHAR(20) DEFAULT NULL, 
  patient_id      INT          NOT NULL,
  patient_name    VARCHAR(200) NOT NULL,
  date            DATE         NOT NULL,
  complaint       TEXT         NOT NULL,
  diagnosis       TEXT         NOT NULL,
  treatment       TEXT         DEFAULT '',
  attending_BHW VARCHAR(200) DEFAULT '',
  follow_up       DATE         DEFAULT NULL,
  bp              VARCHAR(30)  DEFAULT '',
  temperature     VARCHAR(20)  DEFAULT '',
  weight          VARCHAR(20)  DEFAULT '',
  notes           TEXT         DEFAULT NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- Add notes column if upgrading from older version
ALTER TABLE consultations ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT NULL;

-- Sample consultations
INSERT IGNORE INTO consultations (id, patient_id, patient_name, date, complaint, diagnosis, treatment, attending_BHW, follow_up, bp, temperature, weight) VALUES
(1, 1, 'Maria Santos',       '2025-02-18', 'Fever and cough',           'URTI',              'Paracetamol 500mg, Amoxicillin', 'BHW Ana Reyes', '2025-02-25', '120/80', '38.5', '58'),
(2, 2, 'Jose Reyes',         '2025-02-25', 'Hypertension monitoring',   'Stage 2 HTN',       'Amlodipine 5mg',                'BHW Ana Reyes', '2025-03-25', '150/95', '36.8', '72'),
(3, 3, 'Ana dela Cruz',      '2025-01-10', 'Stomach pain, loose stool', 'Gastroenteritis',   'ORS, Probiotics',               'BHW Mark Cruz', '2025-01-17', '100/70', '37.2', '35'),
(4, 5, 'Leonora Villanueva', '2025-02-10', 'Dizziness',                 'Mild Hypertension', 'Rest, low-salt diet',           'BHW Mark Cruz', '2025-02-24', '135/85', '36.6', '65');
