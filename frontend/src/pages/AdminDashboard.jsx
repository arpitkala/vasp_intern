import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import OverviewDashboard from "../components/OverviewDashboard.jsx";
import EmployeeTable from "../components/EmployeeTable.jsx";
import AttendanceTable from "../components/AttendanceTable.jsx";
import LogsTable from "../components/LogsTable.jsx";
import EfficiencyTable from "../components/EfficiencyTable.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";

const TABS = [
  { key: "overview", label: "Dashboard" },
  { key: "employees", label: "Employee Info" },
  { key: "attendance", label: "Attendance" },
  { key: "logs", label: "Attendance Log" },
  { key: "efficiency", label: "Efficiency" },
];

export default function AdminDashboard() {
  const { session, logout } = useAuth();
  const [tab, setTab] = useState("overview");

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="brand">Attendance Admin</div>
        <nav>
          {TABS.map((t) => (
            <button key={t.key} className={tab === t.key ? "nav-item active" : "nav-item"} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <ThemeToggle />
          <div className="muted">{session.username}</div>
          <button className="link-btn" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <main className="content">
        {tab === "overview" && <OverviewDashboard token={session.token} />}
        {tab === "employees" && <EmployeeTable token={session.token} />}
        {tab === "attendance" && <AttendanceTable token={session.token} isAdmin />}
        {tab === "logs" && <LogsTable token={session.token} isAdmin />}
        {tab === "efficiency" && <EfficiencyTable token={session.token} isAdmin />}
      </main>
    </div>
  );
}
