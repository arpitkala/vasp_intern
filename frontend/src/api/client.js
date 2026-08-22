const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

async function request(path, { method = "GET", body, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

export const api = {
  login: (username, password) => request("/auth/login", { method: "POST", body: { username, password } }),

  // Admin
  listEmployees: (token) => request("/admin/employees", { token }),
  createEmployee: (token, payload) => request("/admin/employees", { method: "POST", body: payload, token }),
  registerFace: (token, employeeId, options = {}) =>
    request(`/admin/employees/${employeeId}/register-face`, { method: "POST", body: options, token }),
  registerFace: (token, employeeId, images) =>
    request(`/admin/employees/${employeeId}/register-face`, { method: "POST", body: { images }, token }),
  updateEmployee: (token, id, payload) => request(`/admin/employees/${id}`, { method: "PUT", body: payload, token }),
  deactivateEmployee: (token, id) => request(`/admin/employees/${id}`, { method: "DELETE", token }),
  listAttendanceAdmin: (token, params) => request(`/admin/attendance?${new URLSearchParams(params)}`, { token }),
  listLogsAdmin: (token, params) => request(`/admin/logs?${new URLSearchParams(params)}`, { token }),
  livePresence: (token) => request("/admin/presence", { token }),
  getEfficiencyAdmin: (token, params) => request(`/admin/efficiency?${new URLSearchParams(params)}`, { token }),
  recompute: (token, date) => request("/admin/recompute", { method: "POST", body: { date }, token }),
  dashboardSummary: (token) => request("/admin/dashboard-summary", { token }),

  // Triggers a file download for the monthly report (xlsx or pdf).
  downloadMonthlyReport: async (token, { month, format, employeeId }) => {
    const params = new URLSearchParams({ month, format });
    if (employeeId) params.set("employee_id", employeeId);
    const res = await fetch(`${API_URL}/admin/reports/monthly?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Report generation failed.");
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-report-${month}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  // Employee (self)
  myProfile: (token) => request("/employee/profile", { token }),
  myAttendance: (token, params) => request(`/employee/attendance?${new URLSearchParams(params)}`, { token }),
  myLogs: (token, params) => request(`/employee/logs?${new URLSearchParams(params)}`, { token }),
  myEfficiency: (token, params) => request(`/employee/efficiency?${new URLSearchParams(params)}`, { token }),
};
