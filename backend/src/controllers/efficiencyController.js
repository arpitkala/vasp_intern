const { pool } = require("../config/db");

// GET /api/admin/efficiency?period=daily|weekly|monthly&employee_id=&from=&to=
// GET /api/employee/efficiency?period=... (self-scoped)
async function getEfficiency(req, res) {
  const employeeId = req.user.role === "EMPLOYEE" ? req.user.employeeId : req.query.employee_id;
  const period = (req.query.period || "daily").toLowerCase();
  const { from, to } = req.query;

  if (!["daily", "weekly", "monthly"].includes(period)) {
    return res.status(400).json({ error: "period must be daily, weekly, or monthly." });
  }

  const clauses = [];
  const values = [];
  let idx = 1;

  if (employeeId) {
    clauses.push(`d.employee_id = $${idx++}`);
    values.push(employeeId);
  }
  if (from) {
    clauses.push(`d.work_date >= $${idx++}`);
    values.push(from);
  }
  if (to) {
    clauses.push(`d.work_date <= $${idx++}`);
    values.push(to);
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  if (period === "daily") {
    const result = await pool.query(
      `SELECT d.employee_id, e.employee_code, e.full_name, d.work_date,
              d.working_seconds, d.outside_seconds, d.efficiency_percent
       FROM employee_efficiency_daily d
       JOIN employees e ON e.id = d.employee_id
       ${where}
       ORDER BY d.work_date DESC, e.full_name
       LIMIT 500`,
      values
    );
    return res.json(result.rows);
  }

  const bucket = period === "weekly" ? "week" : "month";
  const standardWorkdaySeconds = Number(process.env.STANDARD_WORKDAY_HOURS || 8) * 3600;

  const result = await pool.query(
    `SELECT d.employee_id, e.employee_code, e.full_name,
            date_trunc('${bucket}', d.work_date)::date AS period_start,
            SUM(d.working_seconds) AS working_seconds,
            SUM(d.outside_seconds) AS outside_seconds,
            LEAST(100, ROUND(
              CASE WHEN COUNT(*) > 0
                THEN 100.0 * SUM(d.working_seconds) / (${standardWorkdaySeconds} * COUNT(*))
                ELSE 0 END
            , 2)) AS efficiency_percent
     FROM employee_efficiency_daily d
     JOIN employees e ON e.id = d.employee_id
     ${where}
     GROUP BY d.employee_id, e.employee_code, e.full_name, period_start
     ORDER BY period_start DESC, e.full_name
     LIMIT 500`,
    values
  );

  res.json(result.rows);
}

module.exports = { getEfficiency };