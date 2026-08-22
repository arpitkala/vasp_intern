import { useEffect, useState } from "react";
import { api } from "../api/client";
import SearchBar from "./SearchBar.jsx";

export default function LogsTable({ token, isAdmin }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const params = { limit: "200" };
      if (from) params.from = from;
      if (to) params.to = to;
      const data = isAdmin ? await api.listLogsAdmin(token, params) : await api.myLogs(token, params);
      setRows(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [from, to]);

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
        <h2>Attendance Log (Entry / Exit events)</h2>
        <div className="filters">
          {isAdmin && <SearchBar value={search} onChange={setSearch} />}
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
              <th>Time</th>
              {isAdmin && <th>Employee</th>}
              <th>Event</th>
              <th>Camera</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 4 : 3} className="muted">
                  No events found.
                </td>
              </tr>
            )}
            {filteredRows.map((row) => (
              <tr key={row.id}>
                <td>{new Date(row.occurred_at).toLocaleString()}</td>
                {isAdmin && (
                  <td>
                    {row.full_name} <span className="muted">({row.employee_code})</span>
                  </td>
                )}
                <td>
                  <span className={`badge ${row.event_type === "ENTRY" ? "badge-green" : "badge-red"}`}>
                    {row.event_type}
                  </span>
                </td>
                <td>{row.camera_name || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}