-- ==========================================================
-- Non-destructive patch for an EXISTING database.
-- Safe to run multiple times. Never drops tables or rows.
-- Use this instead of schema.sql when you already have data
-- (e.g. employees, face_embeddings) that must be kept.
-- ==========================================================

-- Core employee table - only created if it doesn't already exist.
CREATE TABLE IF NOT EXISTS employees (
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

CREATE TABLE IF NOT EXISTS face_embeddings (
    id SERIAL PRIMARY KEY,
    employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    embedding BYTEA NOT NULL,
    embedding_dimension INT NOT NULL,
    model_name VARCHAR(50),
    quality_score NUMERIC(5,2),
    source_image TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employee_presence_status (
    employee_id INT PRIMARY KEY REFERENCES employees(id) ON DELETE CASCADE,
    current_status VARCHAR(20) CHECK (current_status IN ('INSIDE','OUTSIDE')),
    first_seen_today TIMESTAMP,
    last_seen TIMESTAMP,
    last_camera VARCHAR(100),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employee_presence_events (
    id BIGSERIAL PRIMARY KEY,
    employee_id INT REFERENCES employees(id) ON DELETE CASCADE,
    event_type VARCHAR(50),
    camera_name VARCHAR(100),
    occurred_at TIMESTAMP,
    metadata JSONB
);

CREATE TABLE IF NOT EXISTS attendance_sessions (
    id BIGSERIAL PRIMARY KEY,
    employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    attendance_date DATE NOT NULL,
    check_in TIMESTAMP,
    check_out TIMESTAMP,
    working_seconds INT DEFAULT 0,
    outside_seconds INT DEFAULT 0,
    attendance_status VARCHAR(20) CHECK (attendance_status IN ('PRESENT','ABSENT','HALF_DAY','LEAVE')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employee_efficiency_daily (
    id BIGSERIAL PRIMARY KEY,
    employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    work_date DATE NOT NULL,
    working_seconds INT DEFAULT 0,
    outside_seconds INT DEFAULT 0,
    efficiency_percent NUMERIC(5,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employee_users (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER UNIQUE REFERENCES employees(id) ON DELETE CASCADE,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN','EMPLOYEE')),
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------
-- Constraints the backend relies on for upserts (ON CONFLICT).
-- Added only if missing - safe on tables that already existed.
-- ----------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'unique_employee_attendance_date'
  ) THEN
    ALTER TABLE attendance_sessions
      ADD CONSTRAINT unique_employee_attendance_date UNIQUE (employee_id, attendance_date);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'unique_employee_day'
  ) THEN
    ALTER TABLE employee_efficiency_daily
      ADD CONSTRAINT unique_employee_day UNIQUE (employee_id, work_date);
  END IF;
END $$;

-- ----------------------------------------------------------
-- Indexes - CREATE INDEX IF NOT EXISTS is safe by default.
-- ----------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_employee_code ON employees(employee_code);
CREATE INDEX IF NOT EXISTS idx_presence_status ON employee_presence_status(current_status);
CREATE INDEX IF NOT EXISTS idx_events_employee ON employee_presence_events(employee_id);
CREATE INDEX IF NOT EXISTS idx_events_time ON employee_presence_events(occurred_at);
CREATE INDEX IF NOT EXISTS idx_attendance_employee ON attendance_sessions(employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_sessions(attendance_date);
CREATE INDEX IF NOT EXISTS idx_efficiency_employee ON employee_efficiency_daily(employee_id);
CREATE INDEX IF NOT EXISTS idx_efficiency_date ON employee_efficiency_daily(work_date);

-- NOTE: run `npm run create-admin -- <username> <password>` afterwards
-- to add (or update) the single admin login in employee_users.
