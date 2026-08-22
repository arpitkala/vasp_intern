import { useEffect, useState } from "react";
import { api } from "../api/client";
import SearchBar from "./SearchBar.jsx";

function fmtDuration(seconds) {
  if (!seconds) return "0h 0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

export default function EfficiencyTable({ token, isAdmin }) {
  const [period, setPeriod] = useState("daily");
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const params = { period };
      if (from) params.from = from;
      if (to) params.to = to;
      const data = isAdmin ? await api.getEfficiencyAdmin(token, params) : await api.myEfficiency(token, params);
      setRows(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [period, from, to]);

  const dateLabel = period === "daily" ? "Date" : period === "weekly" ? "Week starting" : "Month starting";
  const dateField = period === "daily" ? "work_date" : "period_start";

  const filteredRows = isAdmin
    ? rows.filter((row) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return row.full_name?.toLowerCase().includes(q) || row.employee_code?.toLowerCase().includes(q);
      })
    : rows;

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Efficiency (Effective working time)</h2>
        <div className="filters">
          {isAdmin && <SearchBar value={search} onChange={setSearch} />}
          <div className="tab-group">
            {["daily", "weekly", "monthly"].map((p) => (
              <button key={p} className={p === period ? "tab active" : "tab"} onClick={() => setPeriod(p)}>
                {p[0].toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
          <label>
            From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
      </div>

      {loading ? (
        <p className="muted">Loading...</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>{dateLabel}</th>
              {isAdmin && <th>Employee</th>}
              <th>Effective working time</th>
              <th>Outside time</th>
              <th>Efficiency</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 5 : 4} className="muted">
                  No data yet for this range.
                </td>
              </tr>
            )}
            {filteredRows.map((row, i) => (
              <tr key={`${row.employee_id}-${row[dateField]}-${i}`}>
                <td>{new Date(row[dateField]).toLocaleDateString()}</td>
                {isAdmin && (
                  <td>
                    {row.full_name} <span className="muted">({row.employee_code})</span>
                  </td>
                )}
                <td>{fmtDuration(row.working_seconds)}</td>
                <td>{fmtDuration(row.outside_seconds)}</td>
                <td>
                  <div className="efficiency-bar-wrap">
                    <div className="efficiency-bar" style={{ width: `${Math.min(100, row.efficiency_percent)}%` }} />
                    <span>{row.efficiency_percent}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}