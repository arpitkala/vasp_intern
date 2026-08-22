const { pool } = require("../config/db");

// Maps their generic event_type strings to a simple ENTRY/EXIT label for the UI.
const EVENT_TYPE_LABELS = {
  ENTRANCE_RECOGNIZED: "ENTRY",
  ENTRANCE_EXIT_RECOGNIZED: "EXIT",
};

const ENTRY_EXIT_EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS);

// GET /api/admin/logs  (or /api/employee/logs, self-scoped)
// Raw entrance-camera entry/exit event log, sourced from the `events` table
// that coordinator.py writes to.
async function listLogs(req, res) {
  const employeeId = req.user.role === "EMPLOYEE" ? req.user.employeeId : req.query.employee_id;
  const { from, to, limit } = req.query;

  const clauses = [`ev.event_type = ANY($1)`];
  const values = [ENTRY_EXIT_EVENT_TYPES];
  let idx = 2;

  if (employeeId) {
    clauses.push(`ev.employee_id = $${idx++}`);
    values.push(employeeId);
  }
  if (from) {
    clauses.push(`ev.occurred_at >= $${idx++}`);
    values.push(from);
  }
  if (to) {
    clauses.push(`ev.occurred_at <= $${idx++}`);
    values.push(to);
  }

  const where = `WHERE ${clauses.join(" AND ")}`;
  values.push(Math.min(Number(limit) || 200, 1000));

  const result = await pool.query(
    `SELECT ev.id, ev.employee_id, e.employee_code, e.full_name,
            ev.event_type, ev.camera_id AS camera_name, ev.occurred_at, ev.detail_json
     FROM events ev
     JOIN employees e ON e.id = ev.employee_id
     ${where}
     ORDER BY ev.occurred_at DESC
     LIMIT $${idx}`,
    values
  );

  const rows = result.rows.map((row) => ({
    ...row,
    event_type: EVENT_TYPE_LABELS[row.event_type] || row.event_type,
  }));

  res.json(rows);
}

// GET /api/admin/presence - live in/out board, sourced from presence_states
// (the table coordinator.py's mark_inside/mark_outside write to).
async function livePresence(req, res) {
  const result = await pool.query(
    `SELECT ps.employee_id, e.employee_code, e.full_name, e.department,
            ps.status AS current_status, ps.last_seen_at AS last_seen, ps.last_seen_camera AS last_camera
     FROM presence_states ps
     JOIN employees e ON e.id = ps.employee_id
     WHERE e.is_active = TRUE
     ORDER BY e.full_name`
  );
  res.json(result.rows);
}

module.exports = { listLogs, livePresence };
