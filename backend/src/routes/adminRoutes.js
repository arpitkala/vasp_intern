const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const {
  listEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deactivateEmployee,
} = require("../controllers/employeeController");
const { listAttendance } = require("../controllers/attendanceController");
const { listLogs, livePresence } = require("../controllers/logController");
const { getEfficiency } = require("../controllers/efficiencyController");
const { getDashboardSummary } = require("../controllers/dashboardController");
const { monthlyReport } = require("../controllers/reportController");
const { registerFace } = require("../controllers/registrationController");
const { runAggregationForDate } = require("../jobs/dailyAggregation");

const router = express.Router();

router.use(authenticate, requireRole("ADMIN"));

// Main overview dashboard - today's status at a glance
router.get("/dashboard-summary", getDashboardSummary);

// Monthly report download (xlsx or pdf)
router.get("/reports/monthly", monthlyReport);

// Employee info table
router.get("/employees", listEmployees);
router.get("/employees/:id", getEmployee);
router.post("/employees", createEmployee);
router.put("/employees/:id", updateEmployee);
router.delete("/employees/:id", deactivateEmployee);
router.post("/employees/:id/register-face", registerFace);

// Attendance table
router.get("/attendance", listAttendance);

// Attendance log / entry-exit sessions + live in/out board
router.get("/logs", listLogs);
router.get("/presence", livePresence);

// Efficiency table (daily/weekly/monthly)
router.get("/efficiency", getEfficiency);

// Manually trigger recomputation of attendance + efficiency for a date
router.post("/recompute", async (req, res) => {
  const date = req.body.date || new Date().toISOString().slice(0, 10);
  try {
    const summary = await runAggregationForDate(date);
    res.json({ message: `Recomputed attendance & efficiency for ${date}`, summary });
  } catch (err) {
    console.error("Recompute error:", err);
    res.status(500).json({ error: "Recomputation failed." });
  }
});

module.exports = router;
