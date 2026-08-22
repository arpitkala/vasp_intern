/**
 * Turns the ML pipeline's own attendance_sessions rows (written by
 * coordinator.py via ensure_open_attendance / close_open_attendance -
 * columns: employee_id, entry_at, entry_camera, exit_at, exit_reason,
 * one row per continuous INSIDE period) into:
 *   - daily_attendance_summary: one row per employee per day (check_in,
 *     check_out, working_seconds, outside_seconds, attendance_status)
 *   - employee_efficiency_daily: working_seconds, outside_seconds,
 *     efficiency_percent per employee per day
 *
 * Run nightly via cron (see src/server.js) for "yesterday", or on demand via
 * POST /api/admin/recompute { "date": "YYYY-MM-DD" }.
 */

const { pool } = require("../config/db");
require("dotenv").config();

const HALF_DAY_THRESHOLD_SECONDS = Number(process.env.HALF_DAY_THRESHOLD_SECONDS || 14400); // 4h
// Efficiency % is working time against a FIXED standard workday length -
// not against however long the camera happened to observe the employee.
// A 1-minute visit with no gap should NOT show 100% just because there was
// no observed "outside" time; it should show how much of a real workday
// that 1 minute represents.
const STANDARD_WORKDAY_HOURS = Number(process.env.STANDARD_WORKDAY_HOURS || 8);
const STANDARD_WORKDAY_SECONDS = STANDARD_WORKDAY_HOURS * 3600;

function computeDayMetrics(sessions, dayEnd) {
  // sessions: rows { entry_at, exit_at } sorted ascending by entry_at.
  let workingSeconds = 0;
  let outsideSeconds = 0;
  let checkIn = null;
  let checkOut = null;
  let previousExit = null;
  const now = new Date();
  const isToday = dayEnd >= now; // dayEnd is 23:59:59 of the date being computed

  for (const session of sessions) {
    const entryAt = new Date(session.entry_at);
    const exitAt = session.exit_at ? new Date(session.exit_at) : null;

    if (checkIn === null) checkIn = entryAt;
    if (previousExit) {
      outsideSeconds += Math.max(0, (entryAt - previousExit) / 1000);
    }

    if (exitAt) {
      workingSeconds += Math.max(0, (exitAt - entryAt) / 1000);
      checkOut = exitAt;
      previousExit = exitAt;
    } else if (isToday) {
      // Still open, and this IS today - "now" is a safe, known bound (they
      // are, as far as we know, still inside right now). Count elapsed
      // time so far so intra-day refreshes show live progress.
      workingSeconds += Math.max(0, (now - entryAt) / 1000);
      checkOut = now;
      previousExit = null; // don't count "outside" time after an ongoing session
    }
    // If exit_at is missing on a PAST (already-finished) day, we deliberately
    // do NOT add any working time for this trailing session - we genuinely
    // don't know how long they stayed (could be real overtime past when the
    // detection script was running, could be a missed/glitched exit).
    // check_out stays as the LAST CONFIRMED exit of that day (the "main exit").
  }

  return {
    checkIn,
    checkOut,
    workingSeconds: Math.round(workingSeconds),
    outsideSeconds: Math.round(outsideSeconds),
  };
}

async function runAggregationForDate(dateStr) {
  const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
  const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);

  const employeesResult = await pool.query(
    `SELECT DISTINCT employee_id FROM attendance_sessions
     WHERE entry_at >= $1 AND entry_at <= $2 AND employee_id IS NOT NULL`,
    [dayStart, dayEnd]
  );

  const results = [];

  for (const row of employeesResult.rows) {
    const employeeId = row.employee_id;

    const sessionsResult = await pool.query(
      `SELECT entry_at, exit_at FROM attendance_sessions
       WHERE employee_id = $1 AND entry_at >= $2 AND entry_at <= $3
       ORDER BY entry_at ASC`,
      [employeeId, dayStart, dayEnd]
    );

    const { checkIn, checkOut, workingSeconds, outsideSeconds } = computeDayMetrics(
      sessionsResult.rows,
      dayEnd
    );

    let attendanceStatus = "ABSENT";
    if (workingSeconds > 0) {
      attendanceStatus = workingSeconds < HALF_DAY_THRESHOLD_SECONDS ? "HALF_DAY" : "PRESENT";
    }

    await pool.query(
      `INSERT INTO daily_attendance_summary
        (employee_id, attendance_date, check_in, check_out, working_seconds, outside_seconds, attendance_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (employee_id, attendance_date) DO UPDATE SET
         check_in = EXCLUDED.check_in,
         check_out = EXCLUDED.check_out,
         working_seconds = EXCLUDED.working_seconds,
         outside_seconds = EXCLUDED.outside_seconds,
         attendance_status = EXCLUDED.attendance_status`,
      [employeeId, dateStr, checkIn, checkOut, workingSeconds, outsideSeconds, attendanceStatus]
    );

    const efficiencyPercent = workingSeconds > 0
      ? Math.min(100, Math.round((workingSeconds / STANDARD_WORKDAY_SECONDS) * 10000) / 100)
      : 0;

    await pool.query(
      `INSERT INTO employee_efficiency_daily
        (employee_id, work_date, working_seconds, outside_seconds, efficiency_percent)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (employee_id, work_date) DO UPDATE SET
         working_seconds = EXCLUDED.working_seconds,
         outside_seconds = EXCLUDED.outside_seconds,
         efficiency_percent = EXCLUDED.efficiency_percent`,
      [employeeId, dateStr, workingSeconds, outsideSeconds, efficiencyPercent]
    );

    results.push({ employeeId, checkIn, checkOut, workingSeconds, outsideSeconds, attendanceStatus, efficiencyPercent });
  }

  return results;
}

function yesterdayDateString() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function todayDateString() {
  return new Date().toISOString().slice(0, 10);
}

// Allow running directly: `node src/jobs/dailyAggregation.js [YYYY-MM-DD]`
if (require.main === module) {
  const date = process.argv[2] || yesterdayDateString();
  runAggregationForDate(date)
    .then((results) => {
      console.log(`Aggregated ${results.length} employee(s) for ${date}.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Aggregation failed:", err);
      process.exit(1);
    });
}

module.exports = { runAggregationForDate, yesterdayDateString, todayDateString };