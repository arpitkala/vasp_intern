import { useEffect, useState } from "react";
import { api } from "../api/client";
import SearchBar from "./SearchBar.jsx";

function fmtDuration(seconds) {
  if (!seconds) return "0h 0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

function currentMonthValue() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function OverviewDashboard({ token }) {
  const [summary, setSummary] = useState(null);
  const [presence, setPresence] = useState([]);
  const [presenceSearch, setPresenceSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(currentMonthValue());
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");

  async function load() {
    setLoading(true);
    try {
      const [summaryData, presenceData] = await Promise.all([
        api.dashboardSummary(token),
        api.livePresence(token),
      ]);
      setSummary(summaryData);
      setPresence(presenceData);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, []);

  async function handleDownload(format) {
    setReportError("");
    setReportLoading(true);
    try {
      await api.downloadMonthlyReport(token, { month, format });
    } catch (err) {
      setReportError(err.message);
    } finally {
      setReportLoading(false);
    }
  }

  if (loading && !summary) return <p className="muted">Loading dashboard...</p>;

  return (
    <div className="overview">
      <div className="cards">
        <div className="card">
          <div className="card-label">Total Employees</div>
          <div className="card-value">{summary.total_employees}</div>
        </div>
        <div className="card">
          <div className="card-label">Currently Inside</div>
          <div className="card-value" style={{ color: "var(--green)" }}>{summary.currently_inside}</div>
        </div>
        <div className="card">
          <div className="card-label">Currently Outside</div>
          <div className="card-value" style={{ color: "var(--red)" }}>{summary.currently_outside}</div>
        </div>
        <div className="card">
          <div className="card-label">Present Today</div>
          <div className="card-value">{summary.present_today}</div>
        </div>
        <div className="card">
          <div className="card-label">Absent Today</div>
          <div className="card-value">{summary.absent_today}</div>
        </div>
        <div className="card">
          <div className="card-label">Avg Efficiency Today</div>
          <div className="card-value">{summary.avg_efficiency_today}%</div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Generate Monthly Report</h2>
          <div className="filters">
            <label>
              Month
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            </label>
            <button disabled={reportLoading} onClick={() => handleDownload("xlsx")}>
              Download Excel
            </button>
            <button disabled={reportLoading} onClick={() => handleDownload("pdf")}>
              Download PDF
            </button>
          </div>
        </div>
        {reportError && <div className="auth-error">{reportError}</div>}
        <p className="muted" style={{ margin: 0 }}>
          {/* Includes present/half-day/absent day counts, total working hours, outside hours, and average efficiency
          for every active employee across the selected month. */}
        </p>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Today's Status - All Employees</h2>
          <SearchBar value={presenceSearch} onChange={setPresenceSearch} />
        </div>
        <table>
          <thead>
            <tr>
              <th>Employee</th>
              <th>Department</th>
              <th>Status</th>
              <th>Last seen</th>
              <th>Camera</th>
            </tr>
          </thead>
          <tbody>
            {presence.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">No presence data yet.</td>
              </tr>
            )}
            {presence
              .filter((row) => {
                const q = presenceSearch.trim().toLowerCase();
                if (!q) return true;
                return row.full_name?.toLowerCase().includes(q) || row.employee_code?.toLowerCase().includes(q);
              })
              .map((row) => (
              <tr key={row.employee_id}>
                <td>
                  {row.full_name} <span className="muted">({row.employee_code})</span>
                </td>
                <td>{row.department || "-"}</td>
                <td>
                  <span className={`badge ${row.current_status === "INSIDE" ? "badge-green" : "badge-red"}`}>
                    {row.current_status || "OUTSIDE"}
                  </span>
                </td>
                <td>{row.last_seen ? new Date(row.last_seen).toLocaleString() : "-"}</td>
                <td>{row.last_camera || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}