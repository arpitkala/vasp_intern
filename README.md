# Office Attendance & Efficiency Dashboard

Built around your existing entrance-camera ML pipeline (face recognition +
entry/exit detection). This project does **not** touch the cameras or the ML
code — it only reads/writes the PostgreSQL database that your ML pipeline
(or an ingestion script) writes entry/exit events into, and exposes it
through a clean **Admin dashboard** and a self-service **Employee dashboard**.

## What's included

- `backend/` — Node.js + Express REST API, PostgreSQL, JWT auth
- `frontend/` — React (Vite) dashboard, two roles: ADMIN and EMPLOYEE
- `backend/src/db/schema.sql` — full DB schema

## Connecting to the ML team's registration script

The Admin dashboard's **"Register Face"** button (Employee Info tab) triggers
`register_employee.py` exactly as if you ran it from the terminal:
```
python register_employee.py --code <employee_code> --name "<full_name>" --camera 0 --samples 25
```
This opens the registration camera window **on the machine running the Node
backend** (a physical kiosk with the camera attached) - not in the browser.
The admin follows the on-screen prompts there; the dashboard just waits for
the script to finish and reports success/failure.

Configure these in `backend/.env` first:
```
ML_SCRIPTS_DIR=D:\VASP\ml                       # folder containing register_employee.py
PYTHON_EXECUTABLE=D:\VASP\.venv\Scripts\python.exe   # their venv's python
```

**Before using this, run the compatibility patch once** - their `database.py`
(SQLAlchemy) writes to `employees`/`face_embeddings` using slightly different
columns than this project's schema (`active` vs `is_active`, `vector_json`
vs `embedding`/`embedding_dimension`). This patch adds what's missing and
relaxes what's not required, without renaming or dropping anything the Node
backend already uses:
```bash
psql -U <user> -d <db> -f backend/src/db/patch-for-ml-compatibility.sql
```

Also point their `.env` (`DATABASE_URL`) at this same Postgres database so
`register_employee.py` and the entrance-recognition scripts write to the
tables the dashboard actually reads from.

## Data model

| Table | Purpose |
|---|---|
| `employees` | Employee master info (code, name, dept, designation, etc.) |
| `employee_users` | Login accounts. One row per admin, one per employee login. `role` = `ADMIN` or `EMPLOYEE` |
| `employee_presence_status` | Live INSIDE/OUTSIDE state per employee (for the "currently in office" indicator) |
| `employee_presence_events` | Raw entry/exit log — every entrance-camera detection (`event_type` = `ENTRY` or `EXIT`) |
| `attendance_sessions` | One row per employee per day: check-in, check-out, working time, outside time, status (derived) |
| `employee_efficiency_daily` | Daily effective working time + efficiency % per employee (derived, then rolled up into weekly/monthly on the fly) |

**Important — connecting your ML pipeline to this database:**
Whatever process currently writes `entrance_events.json` / `presence_events.json`
needs to instead (or additionally) insert rows into `employee_presence_events`:

```sql
INSERT INTO employee_presence_events (employee_id, event_type, camera_name, occurred_at, metadata)
VALUES ($1, 'ENTRY', $2, $3, $4);   -- when the entrance camera confirms someone walked in
VALUES ($1, 'EXIT',  $2, $3, $4);   -- when the entrance camera confirms someone walked out
```

Also keep `employee_presence_status` up to date (INSIDE/OUTSIDE) for the live
board — this mirrors what your Python `PresenceCoordinator` already tracks in
memory.

The Node backend then turns these raw events into `attendance_sessions` and
`employee_efficiency_daily` automatically:
- A cron job runs nightly at 00:30 and rolls up the previous day
- Admin can also trigger it manually: `POST /api/admin/recompute { "date": "2026-07-31" }`

## 1. Backend setup

```bash
cd backend
cp .env.example .env      # fill in your PostgreSQL credentials + a JWT_SECRET
npm install
npm run init-db           # creates all tables from schema.sql - ONLY for a fresh/empty database
npm run create-admin -- admin YourStrongPassword123
npm run dev                # starts API on http://localhost:4000
```

**Already have a Postgres database with existing data (e.g. from the ML team) that you need to keep?**
Do **not** run `npm run init-db` — `schema.sql` starts with `DROP TABLE` statements and will wipe it.
Use the non-destructive patch instead, which only creates missing tables/constraints/indexes and never
touches existing rows:

```bash
npm run patch-db
```

`npm run create-admin -- <username> <password>` is the **only** way to create
an admin login — there is no admin sign-up screen, exactly as you asked.
Employee logins are created from the Admin dashboard (Employee Info tab →
Add Employee → optional login username/password fields).

## 2. Frontend setup

```bash
cd frontend
cp .env.example .env      # points at your backend, defaults to localhost:4000
npm install
npm run dev                 # starts UI on http://localhost:5173
```

Open `http://localhost:5173`, log in with the admin account you created (or
an employee's login), and you land on the right dashboard automatically.

## Admin dashboard

- **Dashboard (default landing tab)** — today's status at a glance: total employees, currently inside/outside, present/absent today, average efficiency today, a live in/out table for every employee, and monthly report generation (download as Excel or PDF)
- **Employee Info** — table of all employees, live INSIDE/OUTSIDE status, add/deactivate employees, optionally create their login
- **Attendance** — daily check-in/check-out, working time, outside time, status (PRESENT / HALF_DAY / ABSENT / LEAVE), filterable by date range
- **Attendance Log** — raw entry/exit event stream per employee (from the entrance camera)
- **Efficiency** — effective working time & efficiency %, toggle between **Daily / Weekly / Monthly**

## Employee dashboard

Employees only ever see their own data:
- **My Attendance**
- **My In/Out Log**
- **My Efficiency** (daily/weekly/monthly)

## API summary

All admin routes are under `/api/admin/*` and require an ADMIN JWT.
All employee routes are under `/api/employee/*`, require an EMPLOYEE JWT,
and are automatically scoped to that employee — there is no way for an
employee token to read another employee's data.

- `POST /api/auth/login`
- `GET /api/admin/employees`, `POST/PUT/DELETE /api/admin/employees/:id`
- `GET /api/admin/attendance?employee_id=&from=&to=`
- `GET /api/admin/logs?employee_id=&from=&to=&limit=`
- `GET /api/admin/presence` (live in/out board)
- `GET /api/admin/efficiency?period=daily|weekly|monthly&employee_id=&from=&to=`
- `POST /api/admin/recompute { date }`
- `GET /api/admin/dashboard-summary` (today's overview counts)
- `GET /api/admin/reports/monthly?month=YYYY-MM&format=xlsx|pdf&employee_id=` (report download, all employees if `employee_id` omitted)
- `GET /api/employee/profile`
- `GET /api/employee/attendance?from=&to=`
- `GET /api/employee/logs?from=&to=`
- `GET /api/employee/efficiency?period=&from=&to=`
