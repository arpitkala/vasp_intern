const { pool } = require("../config/db");

// Builds a WHERE clause + params for optional employee scoping and date range.
function buildFilters({ employeeId, from, to }, startIndex = 1) {
  const clauses = [];
  const values = [];
  let idx = startIndex;

  if (employeeId) {
    clauses.push(`employee_id = $${idx++}`);
    values.push(employeeId);
  }
  if (from) {
    clauses.push(`attendance_date >= $${idx++}`);
    values.push(from);
  }
  if (to) {
    clauses.push(`attendance_date <= $${idx++}`);
    values.push(to);
  }

  return { where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", values };
}

// GET /api/admin/attendance  (or /api/employee/attendance, self-scoped)
async function listAttendance(req, res) {
  const employeeId = req.user.role === "EMPLOYEE" ? req.user.employeeId : req.query.employee_id;
  const { from, to } = req.query;

  const { where, values } = buildFilters({ employeeId, from, to });

  const result = await pool.query(
    `SELECT a.*, e.employee_code, e.full_name, e.department
     FROM daily_attendance_summary a
     JOIN employees e ON e.id = a.employee_id
     ${where}
     ORDER BY a.attendance_date DESC, e.full_name
     LIMIT 500`,
    values
  );

  res.json(result.rows);
}

module.exports = { listAttendance };
