require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cron = require("node-cron");

const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const { runAggregationForDate, yesterdayDateString, todayDateString } = require("./jobs/dailyAggregation");

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/employee", employeeRoutes);

app.use((req, res) => res.status(404).json({ error: "Not found." }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`API listening on port ${PORT}`);
});

// Nightly aggregation: 00:30 server time, rolls up "yesterday" into
// attendance_sessions + employee_efficiency_daily.
cron.schedule("30 0 * * *", async () => {
  const date = yesterdayDateString();
  try {
    const results = await runAggregationForDate(date);
    console.log(`[cron] Aggregated ${results.length} employee(s) for ${date}.`);
  } catch (err) {
    console.error("[cron] Aggregation failed:", err);
  }
});

// Intra-day refresh: every 2 hours, recompute TODAY's running totals so
// Attendance/Efficiency don't sit empty/stale until midnight. Safe to run
// repeatedly - it's an upsert (ON CONFLICT DO UPDATE) on today's row.
cron.schedule("0 */2 * * *", async () => {
  const date = todayDateString();
  try {
    const results = await runAggregationForDate(date);
    console.log(`[cron] Intra-day refresh: ${results.length} employee(s) for ${date}.`);
  } catch (err) {
    console.error("[cron] Intra-day refresh failed:", err);
  }
});