import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import AttendanceTable from "../components/AttendanceTable.jsx";
import LogsTable from "../components/LogsTable.jsx";
import EfficiencyTable from "../components/EfficiencyTable.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";

const TABS = [
  { key: "attendance", label: "My Attendance" },
  { key: "logs", label: "My In/Out Log" },
  { key: "efficiency", label: "My Efficiency" },
];

export default function EmployeeDashboard() {
  const { session, logout } = useAuth();
  const [tab, setTab] = useState("attendance");
  const emp = session.employee;

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="brand">My Attendance</div>
        <nav>
          {TABS.map((t) => (
            <button key={t.key} className={tab === t.key ? "nav-item active" : "nav-item"} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <ThemeToggle />
          <div>{emp?.full_name}</div>
          <div className="muted">{emp?.employee_code}</div>
          <button className="link-btn" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <main className="content">
        {tab === "attendance" && <AttendanceTable token={session.token} isAdmin={false} />}
        {tab === "logs" && <LogsTable token={session.token} isAdmin={false} />}
        {tab === "efficiency" && <EfficiencyTable token={session.token} isAdmin={false} />}
      </main>
    </div>
  );
}
