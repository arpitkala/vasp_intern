const ExcelJS = require("exceljs");
const PDFDocument = require("pdfkit");
const { pool } = require("../config/db");

function monthRange(monthStr) {
  // monthStr = "YYYY-MM"
  const [year, month] = monthStr.split("-").map(Number);
  const from = new Date(Date.UTC(year, month - 1, 1));
  const to = new Date(Date.UTC(year, month, 0)); // last day of month
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

function fmtHours(seconds) {
  return Math.round((seconds / 3600) * 100) / 100;
}

async function fetchMonthlyReportRows(month, employeeId) {
  const { from, to } = monthRange(month);

  const values = [from, to];
  let employeeFilter = "";
  if (employeeId) {
    values.push(employeeId);
    employeeFilter = `AND e.id = $${values.length}`;
  }

  const result = await pool.query(
    `SELECT
       e.id AS employee_id, e.employee_code, e.full_name, e.department, e.designation,
       COUNT(a.*) FILTER (WHERE a.attendance_status = 'PRESENT') AS present_days,
       COUNT(a.*) FILTER (WHERE a.attendance_status = 'HALF_DAY') AS half_days,
       COUNT(a.*) FILTER (WHERE a.attendance_status = 'ABSENT') AS absent_days,
       COALESCE(SUM(a.working_seconds), 0) AS total_working_seconds,
       COALESCE(SUM(a.outside_seconds), 0) AS total_outside_seconds,
       COALESCE(ROUND(AVG(d.efficiency_percent), 2), 0) AS avg_efficiency_percent
     FROM employees e
     LEFT JOIN daily_attendance_summary a
       ON a.employee_id = e.id AND a.attendance_date BETWEEN $1 AND $2
     LEFT JOIN employee_efficiency_daily d
       ON d.employee_id = e.id AND d.work_date BETWEEN $1 AND $2
     WHERE e.is_active = TRUE ${employeeFilter}
     GROUP BY e.id, e.employee_code, e.full_name, e.department, e.designation
     ORDER BY e.full_name`,
    values
  );

  return { rows: result.rows, from, to };
}

// GET /api/admin/reports/monthly?month=YYYY-MM&format=xlsx|pdf&employee_id=(optional)
async function monthlyReport(req, res) {
  const { month, format = "xlsx", employee_id: employeeId } = req.query;

  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return res.status(400).json({ error: "month is required in YYYY-MM format." });
  }
  if (!["xlsx", "pdf"].includes(format)) {
    return res.status(400).json({ error: "format must be xlsx or pdf." });
  }

  const { rows, from, to } = await fetchMonthlyReportRows(month, employeeId);

  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(`Report ${month}`);

    sheet.columns = [
      { header: "Employee Code", key: "employee_code", width: 16 },
      { header: "Full Name", key: "full_name", width: 24 },
      { header: "Department", key: "department", width: 18 },
      { header: "Designation", key: "designation", width: 18 },
      { header: "Present Days", key: "present_days", width: 14 },
      { header: "Half Days", key: "half_days", width: 12 },
      { header: "Absent Days", key: "absent_days", width: 13 },
      { header: "Total Working Hours", key: "working_hours", width: 18 },
      { header: "Total Outside Hours", key: "outside_hours", width: 18 },
      { header: "Avg Efficiency %", key: "avg_efficiency_percent", width: 16 },
    ];
    sheet.getRow(1).font = { bold: true };

    rows.forEach((row) => {
      sheet.addRow({
        employee_code: row.employee_code,
        full_name: row.full_name,
        department: row.department || "-",
        designation: row.designation || "-",
        present_days: Number(row.present_days),
        half_days: Number(row.half_days),
        absent_days: Number(row.absent_days),
        working_hours: fmtHours(Number(row.total_working_seconds)),
        outside_hours: fmtHours(Number(row.total_outside_seconds)),
        avg_efficiency_percent: Number(row.avg_efficiency_percent),
      });
    });

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="attendance-report-${month}.xlsx"`);
    await workbook.xlsx.write(res);
    return res.end();
  }

  // PDF
  const doc = new PDFDocument({ margin: 36, size: "A4", layout: "landscape" });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="attendance-report-${month}.pdf"`);
  doc.pipe(res);

  doc.fontSize(16).text(`Monthly Attendance & Efficiency Report`, { align: "left" });
  doc.fontSize(10).fillColor("#555").text(`Period: ${from} to ${to}`);
  doc.moveDown(1);

  const columns = [
    { key: "employee_code", label: "Code", width: 60 },
    { key: "full_name", label: "Name", width: 130 },
    { key: "department", label: "Department", width: 100 },
    { key: "present_days", label: "Present", width: 55 },
    { key: "half_days", label: "Half Day", width: 55 },
    { key: "absent_days", label: "Absent", width: 55 },
    { key: "working_hours", label: "Work Hrs", width: 65 },
    { key: "outside_hours", label: "Outside Hrs", width: 70 },
    { key: "avg_efficiency_percent", label: "Efficiency %", width: 70 },
  ];

  let y = doc.y;
  const startX = doc.x;

  function drawRow(values, opts = {}) {
    let x = startX;
    doc.fontSize(9).fillColor(opts.header ? "#000" : "#222");
    if (opts.header) doc.font("Helvetica-Bold");
    else doc.font("Helvetica");

    columns.forEach((col, i) => {
      doc.text(String(values[i]), x, y, { width: col.width, ellipsis: true });
      x += col.width;
    });
    y += 18;
  }

  drawRow(columns.map((c) => c.label), { header: true });
  doc.moveTo(startX, y).lineTo(startX + columns.reduce((s, c) => s + c.width, 0), y).strokeColor("#ccc").stroke();
  y += 6;

  rows.forEach((row) => {
    if (y > doc.page.height - 60) {
      doc.addPage({ margin: 36, size: "A4", layout: "landscape" });
      y = doc.y;
    }
    drawRow([
      row.employee_code,
      row.full_name,
      row.department || "-",
      Number(row.present_days),
      Number(row.half_days),
      Number(row.absent_days),
      fmtHours(Number(row.total_working_seconds)),
      fmtHours(Number(row.total_outside_seconds)),
      Number(row.avg_efficiency_percent),
    ]);
  });

  doc.end();
}

module.exports = { monthlyReport };
