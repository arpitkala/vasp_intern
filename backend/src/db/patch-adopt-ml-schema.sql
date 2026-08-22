-- ==========================================================
-- Adopts the ML pipeline's own schema (created via their
-- database.py / initialise_database()) as the canonical
-- source for live presence/attendance/event data.
--
-- WHY: coordinator.py writes into attendance_sessions using
-- columns (entry_at, entry_camera, exit_at, exit_reason) that
-- do not match the attendance_sessions table this project
-- originally created (attendance_date, check_in, check_out,
-- working_seconds, ...). Keeping both under the same table
-- name is not possible - their code would crash on first write.
--
-- This patch:
--   1. Drops OUR incompatible versions of attendance_sessions,
--      employee_presence_status, employee_presence_events.
--   2. Lets their code (which auto-creates missing tables via
--      SQLAlchemy's Base.metadata.create_all()) create the
--      correct attendance_sessions / presence_states / events /
--      camera_health / body_embeddings tables on its next run.
--   3. Creates a NEW, non-colliding table `daily_attendance_summary`
--      for OUR derived daily rollup (what used to live in our
--      old attendance_sessions table).
--
-- Run this once. Afterwards, run any ML script that calls
-- initialise_database() (e.g. `python register_employee.py`)
-- so the correct tables get created before you run the Node
-- backend's dailyAggregation job.
-- ==========================================================

DROP TABLE IF EXISTS attendance_sessions CASCADE;
DROP TABLE IF EXISTS employee_presence_status CASCADE;
DROP TABLE IF EXISTS employee_presence_events CASCADE;

CREATE TABLE IF NOT EXISTS daily_attendance_summary (
    id BIGSERIAL PRIMARY KEY,
    employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    attendance_date DATE NOT NULL,
    check_in TIMESTAMP,
    check_out TIMESTAMP,
    working_seconds INT DEFAULT 0,
    outside_seconds INT DEFAULT 0,
    attendance_status VARCHAR(20) CHECK (attendance_status IN ('PRESENT','ABSENT','HALF_DAY','LEAVE')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_employee_attendance_date UNIQUE (employee_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_summary_employee ON daily_attendance_summary(employee_id);
CREATE INDEX IF NOT EXISTS idx_daily_summary_date ON daily_attendance_summary(attendance_date);
