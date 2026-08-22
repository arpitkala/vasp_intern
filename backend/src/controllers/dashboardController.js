const { pool } = require("../config/db");

// GET /api/admin/dashboard-summary
// Powers the "main dashboard" - today's status at a glance.
async function getDashboardSummary(req, res) {
  const today = new Date().toISOString().slice(0, 10);

  const totalsResult = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE is_active = TRUE) AS total_employees
     FROM employees`
  );

  const presenceResult = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE ps.status = 'INSIDE') AS currently_inside,
       COUNT(*) FILTER (WHERE ps.status = 'OUTSIDE') AS currently_outside
     FROM presence_states ps
     JOIN employees e ON e.id = ps.employee_id
     WHERE e.is_active = TRUE`
  );

  const attendanceTodayResult = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE attendance_status = 'PRESENT') AS present_today,
       COUNT(*) FILTER (WHERE attendance_status = 'HALF_DAY') AS half_day_today,
       COUNT(*) FILTER (WHERE attendance_status = 'ABSENT') AS absent_today,
       COALESCE(AVG(NULLIF(working_seconds,0)) FILTER (WHERE working_seconds > 0), 0) AS avg_working_seconds_today
     FROM daily_attendance_summary
     WHERE attendance_date = $1`,
    [today]
  );

  const efficiencyTodayResult = await pool.query(
    `SELECT COALESCE(AVG(efficiency_percent), 0) AS avg_efficiency_today
     FROM employee_efficiency_daily
     WHERE work_date = $1`,
    [today]
  );

  const totalEmployees = Number(totalsResult.rows[0].total_employees);
  const presentToday = Number(attendanceTodayResult.rows[0].present_today);
  const halfDayToday = Number(attendanceTodayResult.rows[0].half_day_today);
  const absentTodayFromSessions = Number(attendanceTodayResult.rows[0].absent_today);
  // Employees with no attendance_sessions row yet today also count as "not marked present".
  const trackedToday = presentToday + halfDayToday + absentTodayFromSessions;
  const notYetSeenToday = Math.max(0, totalEmployees - trackedToday);

  res.json({
    date: today,
    total_employees: totalEmployees,
    currently_inside: Number(presenceResult.rows[0].currently_inside),
    currently_outside: Number(presenceResult.rows[0].currently_outside),
    present_today: presentToday,
    half_day_today: halfDayToday,
    absent_today: absentTodayFromSessions + notYetSeenToday,
    avg_working_seconds_today: Math.round(Number(attendanceTodayResult.rows[0].avg_working_seconds_today)),
    avg_efficiency_today: Math.round(Number(efficiencyTodayResult.rows[0].avg_efficiency_today) * 100) / 100,
  });
}

module.exports = { getDashboardSummary };
