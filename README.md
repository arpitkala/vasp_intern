# VASP Intern — Office Attendance & Efficiency Tracker

A full-stack workplace system that automatically tracks employee attendance and working efficiency using entrance-camera face recognition — no manual check-in/check-out required.

> **Note:** This repository contains only the **full-stack portion** (backend + frontend) of the larger VASP project. The **ML model** (entrance-camera face recognition, YOLO person detection, presence tracking) lives in a **separate folder/repo** and is not included here. Both are part of the same overall project and communicate through the shared PostgreSQL database.

---

## Overview

An ML pipeline watches the office entrance, recognizes employees by face, and logs entry/exit events. Those events feed a PostgreSQL database, which powers a Node.js/Express API and a single-admin React dashboard showing who's in the office, attendance history, and efficiency trends over time.

---

## Features

| Module | Description |
|---|---|
| **Admin Auth** | Single admin login, JWT-secured |
| **Employees** | Add, edit, view, deactivate employee records |
| **Attendance** | Daily attendance status (Present / Absent / Half-day / Leave) |
| **In/Out Logs** | Full check-in / check-out event history per employee |
| **Efficiency** | Working time vs. time outside office — daily, weekly, and monthly views |

---

## Tech Stack

- **Frontend:** React
- **Backend:** Node.js + Express.js
- **Database:** PostgreSQL
- **ML Service:** Python — YOLO (person detection) + InsightFace (face recognition), runs independently and writes directly to the shared database

---

## Project Structure

```
vasp_intern/                # this repo (fullstack only)
├── client/                # React admin dashboard
├── server/                # Express API
│   ├── src/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   └── repositories/
│   └── .env
├── office_efficiency_schema_postgresql.sql
└── README.md
```

The **ML model** (`ml/` — entrance camera worker, face recognition, presence coordinator, etc.) is maintained in a **separate folder outside this repo**, as part of the same overall VASP project. It writes attendance/presence events directly to the same PostgreSQL database this backend reads from.

---

## Getting Started

### 1. Database

Create a PostgreSQL database and run the schema:

```bash
psql -U <db_user> -d <db_name> -f office_efficiency_schema_postgresql.sql
```

### 2. Backend

```bash
cd server
npm install
```

Create `server/.env`:

```env
DATABASE_URL=postgresql://<user>:<password>@localhost:5432/<db_name>
JWT_SECRET=<your_secret>
PORT=5000
```

Start the server:

```bash
npm run dev
```

### 3. Frontend

```bash
cd client
npm install
npm start
```

App runs at `http://localhost:3000` (API at `http://localhost:5000`).

---

## Admin Login

- **Username:** `admin`
- **Password:** set in the `employee_users` table — see [Resetting the Admin Password](#resetting-the-admin-password).

⚠️ Change the default credentials before deploying to production.

### Resetting the Admin Password

```sql
UPDATE employee_users
SET password_hash = '<bcrypt_hash>'
WHERE username = 'admin';
```

Generate a bcrypt hash (Node example):

```bash
node -e "console.log(require('bcrypt').hashSync('yourNewPassword', 10))"
```

---

## Notes

- Only the **entrance camera** drives dashboard data. Interior room cameras (if present) are used only for occupancy detection and do not affect attendance or efficiency figures.
- Built for internal handover — kept intentionally simple (no Docker, Redis, or microservices) for long-term maintainability by the receiving team.

---

## License

Internal / proprietary — not for external distribution.