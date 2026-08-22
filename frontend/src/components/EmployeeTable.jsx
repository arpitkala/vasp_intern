import { useEffect, useState } from "react";
import { api } from "../api/client";
import PasswordInput from "./PasswordInput.jsx";
import SearchBar from "./SearchBar.jsx";

const EMPTY_ADD_FORM = {
  employee_code: "",
  full_name: "",
  email: "",
  phone: "",
  department: "",
  designation: "",
  joining_date: "",
  login_username: "",
  login_password: "",
};

const EMPTY_EDIT_FORM = {
  full_name: "",
  email: "",
  phone: "",
  department: "",
  designation: "",
  joining_date: "",
};

function toDateInputValue(value) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function sortEmployees(list, sortField, sortDirection) {
  return [...list].sort((a, b) => {
    const valA = (a[sortField] || "").toString().toLowerCase();
    const valB = (b[sortField] || "").toString().toLowerCase();
    const cmp = valA.localeCompare(valB);
    return sortDirection === "asc" ? cmp : -cmp;
  });
}

function filterEmployees(list, search) {
  const q = search.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (emp) =>
      emp.full_name?.toLowerCase().includes(q) ||
      emp.employee_code?.toLowerCase().includes(q) ||
      emp.department?.toLowerCase().includes(q)
  );
}

export default function EmployeeTable({ token }) {
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [form, setForm] = useState(EMPTY_ADD_FORM);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(null); // employee id currently registering
  const [registerResult, setRegisterResult] = useState(null); // { employeeId, success, message }
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_EDIT_FORM);
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sortField, setSortField] = useState("full_name"); // "full_name" | "employee_code"
  const [sortDirection, setSortDirection] = useState("asc"); // "asc" | "desc"

  function toggleSort(field) {
    if (sortField === field) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  }

  async function load() {
    setLoading(true);
    try {
      const data = await api.listEmployees(token);
      setEmployees(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError("");
    try {
      await api.createEmployee(token, form);
      setForm(EMPTY_ADD_FORM);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeactivate(id) {
    if (!confirm("Deactivate this employee? They'll move to the Inactive list.")) return;
    await api.deactivateEmployee(token, id);
    load();
  }

  async function handleReactivate(id) {
    await api.updateEmployee(token, id, { is_active: true });
    load();
  }

  async function handleRegisterFace(id) {
    setRegistering(id);
    setRegisterResult(null);
    try {
      const result = await api.registerFace(token, id);
      setRegisterResult({ employeeId: id, success: result.success !== false, message: result.message || "Done." });
    } catch (err) {
      setRegisterResult({ employeeId: id, success: false, message: err.message });
    } finally {
      setRegistering(null);
    }
  }

  function startEdit(emp) {
    setEditingId(emp.id);
    setEditError("");
    setEditForm({
      full_name: emp.full_name || "",
      email: emp.email || "",
      phone: emp.phone || "",
      department: emp.department || "",
      designation: emp.designation || "",
      joining_date: toDateInputValue(emp.joining_date),
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm(EMPTY_EDIT_FORM);
    setEditError("");
  }

  async function handleSaveEdit(id) {
    setSaving(true);
    setEditError("");
    try {
      await api.updateEmployee(token, id, editForm);
      setEditingId(null);
      load();
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const activeEmployees = employees.filter((emp) => emp.is_active);
  const inactiveEmployees = employees.filter((emp) => !emp.is_active);

  const visibleActive = sortEmployees(filterEmployees(activeEmployees, search), sortField, sortDirection);
  const visibleInactive = sortEmployees(filterEmployees(inactiveEmployees, search), sortField, sortDirection);

  function renderRow(emp, { inactive = false } = {}) {
    if (editingId === emp.id) {
      return (
        <tr key={emp.id}>
          <td colSpan={9}>
            <div className="inline-form" style={{ marginBottom: 0 }}>
              <input placeholder="Full name" value={editForm.full_name} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} />
              <input placeholder="Email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
              <input placeholder="Phone" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
              <input placeholder="Department" value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })} />
              <input placeholder="Designation" value={editForm.designation} onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })} />
              <input type="date" value={editForm.joining_date} onChange={(e) => setEditForm({ ...editForm, joining_date: e.target.value })} />
              <div style={{ display: "flex", gap: "8px", gridColumn: "1 / -1" }}>
                <button type="button" disabled={saving} onClick={() => handleSaveEdit(emp.id)}>
                  {saving ? "Saving..." : "Save changes"}
                </button>
                <button type="button" className="link-btn" onClick={cancelEdit}>
                  Cancel
                </button>
              </div>
              {editError && <div className="auth-error" style={{ gridColumn: "1 / -1" }}>{editError}</div>}
            </div>
          </td>
        </tr>
      );
    }

    return (
      <tr key={emp.id}>
        <td>{emp.employee_code}</td>
        <td>{emp.full_name}</td>
        <td>{emp.department || "-"}</td>
        <td>{emp.designation || "-"}</td>
        <td>
          <span className={`badge ${emp.is_active ? "badge-green" : "badge-gray"}`}>
            {emp.is_active ? "Active" : "Inactive"}
          </span>
        </td>
        <td>
          <span className={`badge ${emp.current_status === "INSIDE" ? "badge-green" : "badge-red"}`}>
            {emp.current_status || "OUTSIDE"}
          </span>
        </td>
        <td>{emp.last_seen ? new Date(emp.last_seen).toLocaleString() : "-"}</td>
        <td>
          <button disabled={registering === emp.id} onClick={() => handleRegisterFace(emp.id)}>
            {registering === emp.id ? "Registering..." : "Register Face"}
          </button>
        </td>
        <td style={{ display: "flex", gap: "10px" }}>
          <button className="link-btn" onClick={() => startEdit(emp)}>
            Edit
          </button>
          {inactive ? (
            <button className="link-btn" onClick={() => handleReactivate(emp.id)}>
              Reactivate
            </button>
          ) : (
            <button className="link-btn" onClick={() => handleDeactivate(emp.id)}>
              Deactivate
            </button>
          )}
        </td>
      </tr>
    );
  }

  const tableHead = (
    <thead>
      <tr>
        <th className="sortable" onClick={() => toggleSort("employee_code")}>
          Code {sortField === "employee_code" && (sortDirection === "asc" ? "\u25b2" : "\u25bc")}
        </th>
        <th className="sortable" onClick={() => toggleSort("full_name")}>
          Name {sortField === "full_name" && (sortDirection === "asc" ? "\u25b2" : "\u25bc")}
        </th>
        <th>Department</th>
        <th>Designation</th>
        <th>Status</th>
        <th>Live</th>
        <th>Last seen</th>
        <th>Face registration</th>
        <th></th>
      </tr>
    </thead>
  );

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Employee Info</h2>
        <SearchBar value={search} onChange={setSearch} />
        <label className="sort-select">
          Sort by
          <select
            value={`${sortField === "full_name" ? "name" : "code"}_${sortDirection}`}
            onChange={(e) => {
              const [fieldKey, direction] = e.target.value.split("_");
              setSortField(fieldKey === "name" ? "full_name" : "employee_code");
              setSortDirection(direction);
            }}
          >
            <option value="name_asc">Name (A-Z)</option>
            <option value="name_desc">Name (Z-A)</option>
            <option value="code_asc">Code (A-Z)</option>
            <option value="code_desc">Code (Z-A)</option>
          </select>
        </label>
        <button onClick={() => setShowForm((s) => !s)}>{showForm ? "Cancel" : "+ Add Employee"}</button>
      </div>

      {showForm && (
        <form className="inline-form" onSubmit={handleAdd}>
          <input placeholder="Employee code" required value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} />
          <input placeholder="Full name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <input placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          <input placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
          <input type="date" placeholder="Joining date" value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} />
          <input placeholder="Login username (optional)" value={form.login_username} onChange={(e) => setForm({ ...form, login_username: e.target.value })} />
          <PasswordInput placeholder="Login password (optional)" value={form.login_password} onChange={(e) => setForm({ ...form, login_password: e.target.value })} />
          <button type="submit">Save employee</button>
          {error && <div className="auth-error">{error}</div>}
        </form>
      )}

      {registering && (
        <div className="auth-error" style={{ color: "var(--accent)" }}>
          Registration camera window opened on the kiosk machine - follow the on-screen prompts there
          (look straight, then slowly turn head). This may take up to a minute.
        </div>
      )}
      {registerResult && (
        <div className="auth-error" style={{ color: registerResult.success ? "var(--green)" : "var(--red)" }}>
          {registerResult.message}
        </div>
      )}

      {loading ? (
        <p className="muted">Loading...</p>
      ) : (
        <table>
          {tableHead}
          <tbody>
            {visibleActive.length === 0 && (
              <tr>
                <td colSpan={9} className="muted">No active employees match.</td>
              </tr>
            )}
            {visibleActive.map((emp) => renderRow(emp))}
          </tbody>
        </table>
      )}

      {inactiveEmployees.length > 0 && (
        <div style={{ marginTop: "18px" }}>
          <button className="link-btn" onClick={() => setShowInactive((s) => !s)}>
            {showInactive ? "Hide" : "Show"} Inactive Employees ({inactiveEmployees.length})
          </button>

          {showInactive && (
            <table style={{ marginTop: "12px" }}>
              {tableHead}
              <tbody>
                {visibleInactive.length === 0 && (
                  <tr>
                    <td colSpan={9} className="muted">No inactive employees match.</td>
                  </tr>
                )}
                {visibleInactive.map((emp) => renderRow(emp, { inactive: true }))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}