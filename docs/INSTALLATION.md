# Installation Guide

This guide walks you through running the WBBVET University website and management system on your
machine for development or evaluation.

- [1. Prerequisites](#1-prerequisites)
- [2. Get the code](#2-get-the-code)
- [3. Install & configure the backend](#3-install--configure-the-backend)
- [4. Seed the database](#4-seed-the-database)
- [5. Start the backend](#5-start-the-backend)
- [6. Install & configure the frontend](#6-install--configure-the-frontend)
- [7. Start the frontend](#7-start-the-frontend)
- [8. First login checklist](#8-first-login-checklist)
- [9. Running the tests](#9-running-the-tests)
- [10. Production build check](#10-production-build-check)
- [11. Troubleshooting](#11-troubleshooting)

---

## 1. Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | **20 or newer** (22 LTS recommended) | `node -v` |
| npm | 10+ (bundled with Node) | `npm -v` |
| MongoDB | 6.x / 7.x, local or Atlas | Not required to run the automated tests (they use an in-memory MongoDB). |
| Git | optional | Only if you clone the repository. |

Check your versions:

```bash
node -v
npm -v
mongod --version   # or use a MongoDB Atlas connection string
```

If MongoDB is not installed locally, you have three options:

1. **Zero-install (fastest):** set `MONGODB_URI=memory` in `backend/.env`. The backend starts a bundled
   MongoDB (`mongodb-memory-server`) and stores its data in `backend/.mongodb-data/`, so seeding and the
   API work immediately. Data persists across restarts. This is intended for local development/demo only.
2. Install MongoDB locally — see [`DATABASE_SETUP.md`](DATABASE_SETUP.md).
3. Create a free MongoDB Atlas cluster and use its connection string.

---

## 2. Get the code

```bash
cd /path/to/your/projects
# git clone <repository-url> university-website-final   (if cloning)
cd university-website-final
```

The project has two independent packages: `backend/` and `frontend/`. Each has its own
`package.json`, `node_modules` and `.env` file.

---

## 3. Install & configure the backend

```bash
cd backend
npm install
cp .env.example .env
```

Open `backend/.env` and review at least these values:

```env
PORT=5000
MONGODB_URI=memory                      # or mongodb://127.0.0.1:27017/wbbvet / your Atlas URI
CLIENT_URL=http://localhost:5173
API_PUBLIC_URL=http://localhost:5000
JWT_ACCESS_SECRET=<a long random string>
JWT_REFRESH_SECRET=<a different long random string>
STORAGE_DRIVER=local
```

Generate strong secrets (optional for local development, required for production):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Run it twice and paste one value into `JWT_ACCESS_SECRET` and the other into `JWT_REFRESH_SECRET`.

> Uploads in local mode are stored in `backend/uploads/` and served at `/uploads`. The folder is created
> automatically.

---

## 4. Seed the database

Make sure MongoDB is reachable with the `MONGODB_URI` you configured (`memory` needs no setup), then:

```bash
# Required — grading scale, super admin account, website pages, important links
npm run seed

# Optional — demo staff accounts, courses, subjects, centres, students, results, notices, documents
npm run seed:demo
```

Expected output (abridged):

```
✓ Grade scale seeded
✓ Super admin created: admin@wbbvet.ac.in / Admin@12345
✓ Website pages seeded
✓ Important links seeded

Seeding demo data (--demo)…
✓ Demo staff accounts (password: Staff@12345)
✓ Demo courses
✓ Demo subjects
✓ Demo study centres
✓ Demo examination session & schedule
✓ Demo students (portal password = date of birth DDMMYYYY, e.g. 14052004 for WBB2026001)
✓ Demo results (2 published, 2 draft)
✓ Demo notices
✓ Demo document
✓ Demo people
✓ Demo FAQs
✓ Demo calendar events
Seed completed successfully.
```

Both commands are safe to re-run — existing records are skipped.

---

## 5. Start the backend

```bash
npm run dev
```

You should see the API listening on `http://localhost:5000`. Verify:

```bash
curl http://localhost:5000/api/health
# {"success":true,"message":"WBBVET API is running","timestamp":"..."}
```

For a production-style start without nodemon: `npm start`.

---

## 6. Install & configure the frontend

In a **second terminal**:

```bash
cd frontend
npm install
cp .env.example .env
```

The default `frontend/.env` is all you need for local development:

```env
VITE_API_URL=/api
# VITE_API_PROXY_TARGET=http://localhost:5001   # only if the API does not run on port 5000
```

Vite proxies `/api` and `/uploads` to the backend (`http://localhost:5000` by default, or
`VITE_API_PROXY_TARGET`), so browser cookies are first-party and no CORS configuration is required.
If you change `PORT` in `backend/.env`, set `VITE_API_PROXY_TARGET` to the same port and restart Vite.

If you prefer the browser to call the API directly, set `VITE_API_URL=http://localhost:5000/api` —
the backend already allows the origin `http://localhost:5173` via CORS with credentials.

---

## 7. Start the frontend

```bash
npm run dev
```

Vite prints the local URL, normally **http://localhost:5173**. Open it in your browser.

| Page | URL |
| --- | --- |
| Public website | http://localhost:5173/ |
| Admin sign in | http://localhost:5173/admin/login |
| Student portal sign in | http://localhost:5173/student/login |
| Forgot password | http://localhost:5173/forgot-password |

---

## 8. First login checklist

1. Open http://localhost:5173/admin/login and sign in with the Super Admin account
   (`admin@wbbvet.ac.in` / `Admin@12345`, or the values you set in `SEED_ADMIN_*`).
2. Go to **My Profile** and change the password.
3. Explore **Dashboard**, **Students**, **Courses**, **Study Centres**, **Examination Sessions**, **Subjects**,
   **Schedules** and **Results**.
4. Enter a result manually or use **Results → Import**, publish it, then open `/results` on the public site
   to check it and download the marksheet PDF.
5. Sign in to the student portal with `WBB2026001` / `14052004` (demo data) to see the student experience.
6. Try the other demo roles (`exam@`, `results@`, `centre@`, `content@wbbvet.ac.in` / `Staff@12345`) to see
   the role-based menus and permissions.

---

## 9. Running the tests

```bash
cd backend
npm test
```

- Uses `mongodb-memory-server`, which downloads a MongoDB binary the first time (cached in
  `~/.cache/mongodb-binaries` or `node_modules/.cache`). No running `mongod` is required.
- Runs 106 integration tests sequentially against an isolated in-memory database.
- Tests run with `NODE_ENV=test`, which disables rate limiters and request logging.

If you are offline and the MongoDB binary cannot be downloaded, point `MONGOMS_SYSTEM_BINARY` at an
existing `mongod` executable, or start a local MongoDB and set `MONGOMS_VERSION` to a cached version.

---

## 10. Production build check

```bash
cd frontend
npm run build
npm run preview     # serves frontend/dist on http://localhost:4173
```

For a real production deployment (Nginx, PM2, HTTPS, Atlas, Cloudinary) see [`DEPLOYMENT.md`](DEPLOYMENT.md).

---

## 11. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `MongooseServerSelectionError: connect ECONNREFUSED 127.0.0.1:27017` | MongoDB is not running or `MONGODB_URI` is wrong. Start `mongod` or use an Atlas URI. See `DATABASE_SETUP.md`. |
| API starts but login returns 500 | The database has not been seeded (no users). Run `npm run seed`. |
| `EADDRINUSE: address already in use :::5000` | Another process is using port 5000 — on macOS this is usually **AirPlay Receiver** (`ControlCenter`). Either disable *System Settings → General → AirDrop & Handoff → AirPlay Receiver*, or run the API on another port: set `PORT=5001` and `API_PUBLIC_URL=http://localhost:5001` in `backend/.env`, and `VITE_API_PROXY_TARGET=http://localhost:5001` in `frontend/.env`, then restart both servers. (The local `.env` files shipped with this project are already configured this way.) |
| Frontend loads but every request fails with 404/502 | The backend is not running on port 5000, or `VITE_API_URL` points to the wrong URL. Check the backend terminal. |
| Signed in but immediately redirected back to login | Cookies are blocked or `COOKIE_SECURE=true` on plain HTTP. For local development use `COOKIE_SECURE=false` and open the site via `http://localhost:5173` (not an IP or a different hostname). |
| Uploads return 404 | In local storage mode files are served from `/uploads`. Make sure `API_PUBLIC_URL` matches the URL the browser uses to reach the API (default `http://localhost:5000`). |
| `npm test` fails downloading MongoDB binary | Corporate proxy/firewall. Set `HTTPS_PROXY`, pre-download the binary, or set `MONGOMS_SYSTEM_BINARY=/path/to/mongod`. |
| Port 5173 already in use | Vite will automatically pick the next free port; update `CLIENT_URL` in `backend/.env` to match if it is not 5173, then restart the backend. |
| Forgot-password email not received | No SMTP provider is bundled. The reset link is printed in the backend console (and returned in the API response when `NODE_ENV` is not `production`). Open the link directly. |
| Need to reset everything | Drop the database (e.g. `mongosh wbbvet --eval "db.dropDatabase()"`) and run `npm run seed && npm run seed:demo` again. |
