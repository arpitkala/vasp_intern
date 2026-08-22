import { useEffect, useState } from "react";
import { api } from "../api/client";
import SearchBar from "./SearchBar.jsx";

function fmtTime(value) {
  return value ? new Date(value).toLocaleString() : "-";
}

function fmtDuration(seconds) {
  if (!seconds) return "0h 0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

const STATUS_CLASS = {
  PRESENT: "badge-green",
  HALF_DAY: "badge-yellow",
  ABSENT: "badge-red",
  LEAVE: "badge-gray",
};

export default function AttendanceTable({ token, isAdmin }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      const data = isAdmin ? await api.listAttendanceAdmin(token, params) : await api.myAttendance(token, params);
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
        <h2>Attendance</h2>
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
              <th>Date</th>
              {isAdmin && <th>Employee</th>}
              <th>Check-in</th>
              <th>Check-out</th>
              <th>Working time</th>
              <th>Outside time</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 7 : 6} className="muted">
                  No records found.
                </td>
              </tr>
            )}
            {filteredRows.map((row) => (
              <tr key={`${row.employee_id}-${row.attendance_date}`}>
                <td>{new Date(row.attendance_date).toLocaleDateString()}</td>
                {isAdmin && (
                  <td>
                    {row.full_name} <span className="muted">({row.employee_code})</span>
                  </td>
                )}
                <td>{fmtTime(row.check_in)}</td>
                <td>{fmtTime(row.check_out)}</td>
                <td>{fmtDuration(row.working_seconds)}</td>
                <td>{fmtDuration(row.outside_seconds)}</td>
                <td>
                  <span className={`badge ${STATUS_CLASS[row.attendance_status] || "badge-gray"}`}>
                    {row.attendance_status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}