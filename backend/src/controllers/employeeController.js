const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");

// GET /api/admin/employees
async function listEmployees(req, res) {
  const result = await pool.query(
    `SELECT e.*,
            ps.status AS current_status, ps.last_seen_at AS last_seen, ps.last_seen_camera AS last_camera
     FROM employees e
     LEFT JOIN presence_states ps ON ps.employee_id = e.id
     ORDER BY e.full_name`
  );
  res.json(result.rows);
}

// GET /api/admin/employees/:id
async function getEmployee(req, res) {
  const result = await pool.query(`SELECT * FROM employees WHERE id = $1`, [req.params.id]);
  if (result.rows.length === 0) return res.status(404).json({ error: "Employee not found." });
  res.json(result.rows[0]);
}

// POST /api/admin/employees
// Creates the employee record and, optionally, a login for the employee dashboard.
async function createEmployee(req, res) {
  const {
    employee_code,
    full_name,
    email,
    phone,
    department,
    designation,
    joining_date,
    photo_url,
    login_username,
    login_password,
  } = req.body;

  if (!employee_code || !full_name) {
    return res.status(400).json({ error: "employee_code and full_name are required." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const empResult = await client.query(
      `INSERT INTO employees
        (employee_code, full_name, email, phone, department, designation, joining_date, photo_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [employee_code, full_name, email || null, phone || null, department || null, designation || null, joining_date || null, photo_url || null]
    );

    const employee = empResult.rows[0];

    if (login_username && login_password) {
      const hash = await bcrypt.hash(login_password, 10);
      await client.query(
        `INSERT INTO employee_users (employee_id, username, password_hash, role)
         VALUES ($1,$2,$3,'EMPLOYEE')`,
        [employee.id, login_username, hash]
      );
    }

    await client.query(
  `INSERT INTO presence_states (employee_id, status, updated_at)
   VALUES ($1, 'OUTSIDE', NOW())
   ON CONFLICT (employee_id) DO NOTHING`,
  [employee.id]
);

    await client.query("COMMIT");
    res.status(201).json(employee);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Create employee error:", err);
    if (err.code === "23505") {
      return res.status(409).json({ error: "Employee code, email, or login username already exists." });
    }
    res.status(500).json({ error: "Could not create employee." });
  } finally {
    client.release();
  }
}

// PUT /api/admin/employees/:id
async function updateEmployee(req, res) {
  const { id } = req.params;
  const fields = ["full_name", "email", "phone", "department", "designation", "joining_date", "photo_url", "is_active"];
  const updates = [];
  const values = [];

  fields.forEach((field) => {
    if (req.body[field] !== undefined) {
      values.push(req.body[field]);
      updates.push(`${field} = $${values.length}`);
    }
  });

  if (updates.length === 0) {
    return res.status(400).json({ error: "No fields to update." });
  }

  values.push(id);
  const result = await pool.query(
    `UPDATE employees SET ${updates.join(", ")}, updated_at = NOW() WHERE id = $${values.length} RETURNING *`,
    values
  );

  if (result.rows.length === 0) return res.status(404).json({ error: "Employee not found." });
  res.json(result.rows[0]);
}

// DELETE /api/admin/employees/:id  (soft delete)
async function deactivateEmployee(req, res) {
  const result = await pool.query(
    `UPDATE employees SET is_active = FALSE, updated_at = NOW() WHERE id = $1 RETURNING *`,
    [req.params.id]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: "Employee not found." });
  res.json({ message: "Employee deactivated.", employee: result.rows[0] });
}

module.exports = { listEmployees, getEmployee, createEmployee, updateEmployee, deactivateEmployee };
