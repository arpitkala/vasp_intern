/**
 * Usage: npm run create-admin -- <username> <password>
 * Creates the admin login row in employee_users (or updates the password
 * if that username already exists). This is the ONLY admin account -
 * there is no admin signup flow on the UI, by design.
 */
const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");

async function main() {
  const [username, password] = process.argv.slice(2);

  if (!username || !password) {
    console.error("Usage: npm run create-admin -- <username> <password>");
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);

  const existing = await pool.query(`SELECT id FROM employee_users WHERE username = $1`, [username]);

  if (existing.rows.length > 0) {
    await pool.query(`UPDATE employee_users SET password_hash = $1, role = 'ADMIN' WHERE username = $2`, [
      hash,
      username,
    ]);
    console.log(`Updated password for existing admin user "${username}".`);
  } else {
    await pool.query(
      `INSERT INTO employee_users (employee_id, username, password_hash, role) VALUES (NULL, $1, $2, 'ADMIN')`,
      [username, hash]
    );
    console.log(`Created admin user "${username}".`);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to create admin:", err);
  process.exit(1);
});
