-- ==========================================================
-- Office Attendance & Efficiency System - PostgreSQL schema
-- ==========================================================

DROP TABLE IF EXISTS employee_efficiency_daily CASCADE;
DROP TABLE IF EXISTS attendance_sessions CASCADE;
DROP TABLE IF EXISTS employee_presence_events CASCADE;
DROP TABLE IF EXISTS employee_presence_status CASCADE;
DROP TABLE IF EXISTS employee_users CASCADE;
DROP TABLE IF EXISTS face_embeddings CASCADE;
DROP TABLE IF EXISTS employees CASCADE;

-- ----------------------------------------------------------
-- Employee master data
-- ----------------------------------------------------------
CREATE TABLE employees (
    id SERIAL PRIMARY KEY,
    employee_code VARCHAR(20) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE,
    phone VARCHAR(20),
    department VARCHAR(100),
    designation VARCHAR(100),
    joining_date DATE,
    photo_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Kept for completeness / future re-registration flows.
-- Not exposed on the UI.
CREATE TABLE face_embeddings (
    id SERIAL PRIMARY KEY,
    employee_id INT NOT NULL,
    embedding BYTEA NOT NULL,
    embedding_dimension INT NOT NULL,
    model_name VARCHAR(50),
    quality_score NUMERIC(5,2),
    source_image TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_face_employee FOREIGN KEY(employee_id)
        REFERENCES employees(id) ON DELETE CASCADE
);

-- ----------------------------------------------------------
-- Live entrance in/out state (one row per employee)
-- ----------------------------------------------------------
CREATE TABLE employee_presence_status (
    employee_id INT PRIMARY KEY,
    current_status VARCHAR(20) CHECK (current_status IN ('INSIDE','OUTSIDE')),
    first_seen_today TIMESTAMP,
    last_seen TIMESTAMP,
    last_camera VARCHAR(100),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_presence_employee FOREIGN KEY(employee_id)
        REFERENCES employees(id) ON DELETE CASCADE
);

-- ----------------------------------------------------------
-- Raw entrance camera events (entry/exit log)
-- ----------------------------------------------------------
CREATE TABLE employee_presence_events (
    id BIGSERIAL PRIMARY KEY,
    employee_id INT,
    event_type VARCHAR(50),   -- ENTRY | EXIT
    camera_name VARCHAR(100),
    occurred_at TIMESTAMP,
    metadata JSONB,
    CONSTRAINT fk_event_employee FOREIGN KEY(employee_id)
        REFERENCES employees(id) ON DELETE CASCADE
);

-- ----------------------------------------------------------
-- One row per employee per day-session (derived from events)
-- ----------------------------------------------------------
CREATE TABLE attendance_sessions (
    id BIGSERIAL PRIMARY KEY,
    employee_id INT NOT NULL,
    attendance_date DATE NOT NULL,
    check_in TIMESTAMP,
    check_out TIMESTAMP,
    working_seconds INT DEFAULT 0,
    outside_seconds INT DEFAULT 0,
    attendance_status VARCHAR(20)
        CHECK (attendance_status IN ('PRESENT','ABSENT','HALF_DAY','LEAVE')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_attendance_employee FOREIGN KEY(employee_id)
        REFERENCES employees(id) ON DELETE CASCADE,
    CONSTRAINT unique_employee_attendance_date UNIQUE(employee_id, attendance_date)
);

-- ----------------------------------------------------------
-- Daily effective-working-time / efficiency rollup
-- ----------------------------------------------------------
CREATE TABLE employee_efficiency_daily (
    id BIGSERIAL PRIMARY KEY,
    employee_id INT NOT NULL,
    work_date DATE NOT NULL,
    working_seconds INT DEFAULT 0,
    outside_seconds INT DEFAULT 0,
    efficiency_percent NUMERIC(5,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_efficiency_employee FOREIGN KEY(employee_id)
        REFERENCES employees(id) ON DELETE CASCADE,
    CONSTRAINT unique_employee_day UNIQUE(employee_id, work_date)
);

-- ----------------------------------------------------------
-- Login accounts. One row per admin AND per employee-login.
-- role = ADMIN  -> employee_id is NULL, full dashboard access
-- role = EMPLOYEE -> employee_id is set, self-service access only
-- ----------------------------------------------------------
CREATE TABLE employee_users (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER UNIQUE REFERENCES employees(id) ON DELETE CASCADE,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN','EMPLOYEE')),
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------
CREATE INDEX idx_employee_code ON employees(employee_code);
CREATE INDEX idx_presence_status ON employee_presence_status(current_status);
CREATE INDEX idx_events_employee ON employee_presence_events(employee_id);
CREATE INDEX idx_events_time ON employee_presence_events(occurred_at);
CREATE INDEX idx_attendance_employee ON attendance_sessions(employee_id);
CREATE INDEX idx_attendance_date ON attendance_sessions(attendance_date);
CREATE INDEX idx_efficiency_employee ON employee_efficiency_daily(employee_id);
CREATE INDEX idx_efficiency_date ON employee_efficiency_daily(work_date);

-- NOTE: no admin user is seeded here on purpose.
-- Run `npm run create-admin -- <username> <password>` after setup
-- (see backend/src/scripts/createAdmin.js) to create the one admin login.
