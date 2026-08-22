const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const { listAttendance } = require("../controllers/attendanceController");
const { listLogs } = require("../controllers/logController");
const { getEfficiency } = require("../controllers/efficiencyController");
const { pool } = require("../config/db");

const router = express.Router();

router.use(authenticate, requireRole("EMPLOYEE"));

// Own profile
router.get("/profile", async (req, res) => {
  const result = await pool.query(`SELECT * FROM employees WHERE id = $1`, [req.user.employeeId]);
  if (result.rows.length === 0) return res.status(404).json({ error: "Employee not found." });
  res.json(result.rows[0]);
});

// Own attendance, own in/out logs, own efficiency (daily/weekly/monthly)
router.get("/attendance", listAttendance);
router.get("/logs", listLogs);
router.get("/efficiency", getEfficiency);

module.exports = router;
