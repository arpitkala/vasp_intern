const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");
const { signToken } = require("../utils/jwt");

async function login(req, res) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required." });
  }

  try {
    const result = await pool.query(
      `SELECT u.id, u.employee_id, u.username, u.password_hash, u.role,
              e.full_name, e.employee_code, e.department, e.designation
       FROM employee_users u
       LEFT JOIN employees e ON e.id = u.employee_id
       WHERE u.username = $1`,
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid username or password." });
    }

    const user = result.rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({ error: "Invalid username or password." });
    }

    await pool.query(`UPDATE employee_users SET last_login = NOW() WHERE id = $1`, [user.id]);

    const token = signToken({
      userId: user.id,
      role: user.role,
      employeeId: user.employee_id,
      username: user.username,
    });

    return res.json({
      token,
      role: user.role,
      employee: user.employee_id
        ? {
            employee_id: user.employee_id,
            employee_code: user.employee_code,
            full_name: user.full_name,
            department: user.department,
            designation: user.designation,
          }
        : null,
      username: user.username,
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Something went wrong during login." });
  }
}

async function me(req, res) {
  const { role, employeeId, username } = req.user;

  if (role === "ADMIN") {
    return res.json({ role, username });
  }

  const result = await pool.query(`SELECT * FROM employees WHERE id = $1`, [employeeId]);
  return res.json({ role, username, employee: result.rows[0] || null });
}

module.exports = { login, me };
