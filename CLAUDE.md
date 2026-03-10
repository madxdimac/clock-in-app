# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# First-time setup (creates app.db and .env with SESSION_SECRET)
node setup.js

# Development server (auto-restarts on changes)
npm run dev

# Production server
npm start
```

Node.js is installed at `C:\Program Files\nodejs\` and is **not** on the system PATH by default. In Git Bash prefix commands with `export PATH="/c/Program Files/nodejs:$PATH"`. In PowerShell: `$env:PATH = "C:\Program Files\nodejs;$env:PATH"`.

**GUI launch:** Double-click `start.bat` in File Explorer. Opens the browser and starts the server in a console window. Close the window to stop the server. The batch file uses the full path to `node.exe` to work around the PATH issue.

**Killing the server (PowerShell/CMD):**
```powershell
taskkill /IM node.exe /F
```

## Architecture

**Backend:** Express.js server (`server.js`) with four route modules mounted at `/api/*`. SQLite via Node's built-in `node:sqlite` module (no native compilation). Sessions stored as JSON files in `/sessions/`.

**Frontend:** Static HTML/CSS/JS files served from `/public/`. No build step. Each page loads `/js/api.js` as a shared base, then a page-specific JS file.

**Auth model:** Two roles — `manager` (password only, single row in `manager` table) and `employee` (ID + PIN). Session stores `role`, `employeeId`, `employeeName`. All `/api/employees`, `/api/schedules` routes are manager-only. `/api/shifts/clock-in|out` and `/api/shifts/my` are employee-only. Active shift detection (`GET /api/shifts/active`) is manager-only.

**Database:** `app.db` (auto-created). Schema in `db/schema.sql`. `db/database.js` exports a thin wrapper around `DatabaseSync` that normalises `lastInsertRowid` from BigInt to Number. WAL mode and foreign keys are enabled on every connection.

**Key logic in `routes/shifts.js`:**
- Clock-in: inserts row with `clock_out_time = NULL`; 409 if open shift exists
- Clock-out: updates that row; 409 if no open shift
- `GET /active`: JOINs open shifts against today's `schedules`; returns `status: 'ok' | 'overtime' | 'late'`; overtime = elapsed > scheduled duration or > 8h if unscheduled; late = scheduled today, no clock-in, current time > start + 5 min

**Dependency notes:**
- `bcryptjs` (pure JS) — used instead of `bcrypt` to avoid native compilation on Windows
- `session-file-store` — used instead of `connect-sqlite3` for the same reason
- `dotenv` — reads `SESSION_SECRET` and `PORT` from `.env`
