# WBBVET University — Website & University Management System

A complete, production-ready university website **and** management system for **WBBVET University**
(West Bengal Board of Vocational Education & Training), built as two cleanly separated applications:

| App | Stack | Location |
| --- | --- | --- |
| **REST API** | Node.js, Express, MongoDB, Mongoose, JWT (HTTP-only cookies), Multer, PDFKit, ExcelJS | `backend/` |
| **Web app** | React 18, Vite 6, Tailwind CSS 3, Redux Toolkit, React Router 6, Axios, Recharts | `frontend/` |

Everything is wired to MongoDB — there are no mock screens. Every form, table, chart, button and
download calls a real API endpoint and persists real data.

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Quick start](#quick-start)
5. [Demo accounts](#demo-accounts)
6. [Environment variables](#environment-variables)
7. [Available scripts](#available-scripts)
8. [Testing](#testing)
9. [File storage](#file-storage)
10. [Security](#security)
11. [Documentation](#documentation)
12. [Notes & limitations](#notes--limitations)

---

## Features

### Public website (all content manageable from the admin dashboard)

- **Home** — hero, stats, featured courses, latest notices, gallery preview, important links.
- **About University, University History, Vision & Mission** — rich editable pages with sections.
- **Administration, Chancellor, Vice Chancellor, Academic Council** — managed people/leadership profiles with photos and messages.
- **Courses & Programs** — list with level filters and detail pages (eligibility, fees, duration, syllabus, syllabus PDF).
- **Affiliated Study Centres** — searchable directory of active centres.
- **Admission Information, Examination Information** — editable content pages.
- **Examination Schedule** — published schedules by session, course and term.
- **Results** — public result portal: choose session → course → enter enrollment number, view marks, download marksheet PDF.
- **Verify a Marksheet** — verify by verification ID or QR code; view authenticity details and download the PDF.
- **Notices & Announcements** — categories (Admission, Examination, Results, Recruitment, General, Academic), search, filter, pinned notices, PDF attachments, detail pages.
- **Academic Calendar** — academic events grouped by month.
- **Downloads** — documents in 7 categories (Admission Forms, Examination Forms, Syllabus, Academic Regulations, University Notifications, Circulars, Other Documents) with download tracking.
- **Gallery** — categorised photo gallery.
- **Contact Us** and **FAQ** — contact details and searchable FAQs.

### Administration dashboard (`/admin`)

- **Dashboard** — total/active students, courses, centres, examinations, published & pending results, latest admissions, recent activity, latest published results, quick actions, admissions trend chart, students-by-course chart, results-by-status chart.
- **Student management** — CRUD, search, filters (course, centre, session, status, gender), sorting, pagination, deactivate/cancel, hard delete when no results exist, photo and document uploads (PDF/images), Excel/CSV **import** (all-or-nothing validation) and **export**, import template download, portal password reset.
  - **Enrollment number is the unique identifier** (case-insensitive, enforced by a unique index).
- **Courses** — CRUD, activate/deactivate, fees, seats, eligibility, syllabus and syllabus PDF; courses with students are deactivated instead of deleted.
- **Study Centres** — CRUD, assign a Centre Manager, view centre students and result statistics, activate/deactivate.
- **Examinations** — examination sessions, subjects (per course & term with max/min/internal/external marks), and schedules (date, time, duration, centre).
- **Results**
  - Manual entry with live validation (internal/external/obtained marks, absent, withheld).
  - Server-side computation of totals, percentage, grade, grade point and status (`PASS`, `FAIL`, `BACKLOG`, `ABSENT`, `WITHHELD`) from the configurable grading scale.
  - Edit drafts before publication; full **revision history** (who, when, before/after totals, note).
  - Publish / unpublish single sheets or bulk by session/course/term/centre. Published sheets are read-only.
  - **Bulk Excel/CSV import** — every row is validated first; valid groups are applied with snapshot-based rollback if any sheet is already published. Imported sheets are unpublished drafts.
  - Export results to Excel, download the import template.
  - **Marksheet PDF** (PDFKit) with university branding, student/course details, subject table, totals, grade, result status, issue date, signature block and a QR code linking to public verification.
- **Notices** — CRUD, publish/unpublish, pin, schedule publish/expiry dates, PDF attachment, category and search filters.
- **Documents** — upload, replace, edit, delete, category filters, download counts.
- **Website content** — Pages (About, History, Vision & Mission, Admission, Examination, Contact, Academic Calendar intro), People & Leadership, Gallery, Academic Calendar events, FAQs, Important Links.
- **Reports & Analytics** — centre-wise report (Excel export), examination result report with grade distribution, subject-wise pass %, toppers (Excel + PDF export), admission report by session/course/centre.
- **Users & Roles** — create/edit/deactivate/delete staff accounts, reset passwords (revokes sessions), role assignment with escalation guards.
- **Grading Scale** (Super Admin only) — edit grade bands or reset to defaults; changes immediately affect new result computations.
- **Activity Logs** — audit trail of every mutation with user, module, action, description, IP and filters.
- **My Profile** — update name/phone/designation/avatar, change password, list active sessions, revoke individual sessions or all other sessions.

### Student portal (`/student`)

- Login with **enrollment number** and password. Default password is the date of birth in `DDMMYYYY` format; students are prompted to change it on first login.
- Dashboard with profile summary and published results.
- View and update permitted profile fields (email, mobile, address, photo). Enrollment number, name, course and centre are not editable by students.
- View **only own published results**, subject-wise marks and download marksheet PDFs.
- Notices and downloadable documents.
- Change password.
- Students can never access draft/unpublished results or another student's records.

### Roles & permissions (RBAC)

| Permission group | Super Admin | Admin | Exam Controller | Result Manager | Centre Manager | Content Manager |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| Dashboard | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Students read | ✓ | ✓ | ✓ | ✓ | ✓ (own centre) | – |
| Students write / import | ✓ | ✓ | – | – | ✓ (own centre) | – |
| Students export | ✓ | ✓ | ✓ | – | ✓ (own centre) | – |
| Courses / Centres read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Courses / Centres write | ✓ | ✓ | – | – | – | – |
| Exams read / write | ✓ | ✓ | ✓ / ✓ | ✓ / – | ✓ / – | – |
| Results read / write / import | ✓ | ✓ | ✓ | ✓ | ✓ (own centre) / – / – | – |
| Results publish / delete | ✓ | ✓ | ✓ | – | – | – |
| Notices read / write | ✓ | ✓ | ✓ / – | – | ✓ / – | ✓ / ✓ |
| Documents read / write | ✓ | ✓ | – | – | – | ✓ / ✓ |
| Website content read / write | ✓ | ✓ | ✓ / – | – | – | ✓ / ✓ |
| Reports | ✓ | ✓ | ✓ | ✓ | ✓ (own centre) | – |
| Users & roles | ✓ | ✓ | – | – | – | – |
| Activity logs | ✓ | ✓ | – | – | – | – |
| Grading scale write | ✓ | – | – | – | – | – |

Centre Managers are automatically scoped to students, results, reports and dashboard statistics of the
study centre(s) they manage.

---

## Tech stack

**Backend:** Node.js ≥ 20 (ES modules), Express 4, Mongoose 8, MongoDB, JWT access (30 min) + rotating
refresh (7 days) tokens in HTTP-only cookies, bcryptjs, express-validator, helmet, CORS, express-rate-limit,
Multer (memory storage) → local disk or Cloudinary, PDFKit + qrcode, ExcelJS (XLSX/CSV import & export),
morgan.

**Frontend:** React 18, Vite 6, React Router 6, Redux Toolkit, Axios, Tailwind CSS 3 (maroon `#6E1423`,
gold `#C99A3C`, cream `#FBF6EC` identity; Playfair Display + Inter), lucide-react icons, Recharts,
react-hot-toast. Mobile-first responsive layouts with loading, error and empty states throughout.

**Tests:** Node's built-in test runner + Supertest + `mongodb-memory-server` (no external database needed).

---

## Project structure

```
university-website-final/
├── README.md                     ← you are here
├── API_DOCUMENTATION.md          ← complete REST API reference
├── docs/
│   ├── INSTALLATION.md           ← step-by-step local setup
│   ├── DATABASE_SETUP.md         ← local MongoDB / Atlas / seeding
│   ├── DEPLOYMENT.md             ← single-server deployment guide (Nginx + PM2)
│   └── DEPLOYMENT_VERCEL_RENDER.md ← Vercel + Render + Atlas deployment guide
├── render.yaml                   ← optional Render Blueprint (backend)
├── backend/
│   ├── .env.example
│   ├── assets/logo.png           ← logo used in PDFs
│   ├── uploads/                  ← local file storage (STORAGE_DRIVER=local)
│   ├── src/
│   │   ├── app.js                ← Express app factory (createApp)
│   │   ├── server.js             ← HTTP server entry point
│   │   ├── config/               ← env, db, constants (roles, permissions, enums)
│   │   ├── models/               ← 19 Mongoose models
│   │   ├── middleware/           ← auth, RBAC, validation, uploads, rate limits, errors
│   │   ├── validators/           ← express-validator rule sets
│   │   ├── services/             ← result engine, PDF, Excel, storage, audit, settings, auth
│   │   ├── controllers/          ← request handlers
│   │   ├── routes/               ← route modules mounted under /api
│   │   └── utils/                ← ApiError, responses, pagination, grades, dates, seed
│   └── tests/                    ← integration tests (106 tests)
└── frontend/
    ├── .env.example
    ├── index.html
    ├── vite.config.js            ← dev proxy /api + /uploads → :5000
    ├── public/                   ← logo + static assets
    └── src/
        ├── App.jsx               ← all public, admin and student routes
        ├── main.jsx / app/store.js / features/ ← Redux store & auth slices
        ├── services/             ← axios instance (token refresh) & endpoint wrappers
        ├── hooks/                ← useQuery, useDebounce
        ├── layouts/              ← PublicLayout, AdminLayout, StudentLayout
        ├── routes/guards.jsx     ← AdminGuard, StudentGuard
        ├── components/           ← UI kit, public widgets, marksheet/print
        └── pages/                ← public/, auth/, admin/, student/
```

---

## Quick start

> Detailed instructions, including Windows notes, are in [`docs/INSTALLATION.md`](docs/INSTALLATION.md).

### Prerequisites

- **Node.js 20+** (developed and tested on Node 22) with npm
- **MongoDB** — either a local `mongod` (v6/v7), a free MongoDB Atlas cluster, **or** the zero-install
  bundled option (`MONGODB_URI=memory` in `backend/.env`, see below)
- No external services are required for local development (file uploads go to `backend/uploads`).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env          # adjust MONGODB_URI / secrets if needed
npm run seed                  # grading scale, super admin, website pages, important links
npm run seed:demo             # optional: demo staff, courses, centres, students, results, notices…
npm run dev                   # http://localhost:5000
```

`npm run seed` is idempotent — it only creates what is missing. `npm run seed:demo` adds a realistic
demo dataset and can be run on an empty database after `npm run seed`.

> **No MongoDB installed?** Set `MONGODB_URI=memory` in `backend/.env` (already the default in the local
> `.env` shipped with this project). The backend then starts a bundled MongoDB via `mongodb-memory-server`
> and persists its files in `backend/.mongodb-data/`, so the API, seed scripts and demo data work without
> any database installation. Data survives restarts. Use a real MongoDB/Atlas URI for staging and production.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env          # VITE_API_URL=/api (uses the Vite dev proxy)
npm run dev                   # http://localhost:5173
```

| URL | Description |
| --- | --- |
| http://localhost:5173 | Public website |
| http://localhost:5173/admin/login | Admin dashboard |
| http://localhost:5173/student/login | Student portal |
| `http://localhost:5000/api/health` (or your configured `PORT`) | API health check |

> **macOS note:** AirPlay Receiver listens on port 5000 by default. The local `backend/.env` and
> `frontend/.env` in this project therefore use `PORT=5001` / `VITE_API_PROXY_TARGET=http://localhost:5001`.
> When you create fresh `.env` files from the examples, either disable AirPlay Receiver or set both values to
> the same port (see `docs/INSTALLATION.md` → Troubleshooting).

---

## Demo accounts

Created by `npm run seed:demo` (passwords come from the seed script; change them in production):

| Role | Email | Password |
| --- | --- | --- |
| Super Admin | `admin@wbbvet.ac.in` | `Admin@12345` |
| Examination Controller | `exam@wbbvet.ac.in` | `Staff@12345` |
| Result Manager | `results@wbbvet.ac.in` | `Staff@12345` |
| Centre Manager (Berhampore, CTR001) | `centre@wbbvet.ac.in` | `Staff@12345` |
| Content Manager | `content@wbbvet.ac.in` | `Staff@12345` |

Demo students (portal login uses **enrollment number** + **DOB as `DDMMYYYY`**):

| Enrollment No | Name | Course | Centre | Portal password |
| --- | --- | --- | --- | --- |
| `WBB2026001` | Priya Sharma | DIT100 | CTR001 | `14052004` |
| `WBB2026002` | Arjun Mondal | DIT100 | CTR001 | `02112003` |
| `WBB2026003` | Sneha Roy | DIT100 | CTR002 | `27012005` |
| `WBB2026005` | Ritu Mahato | DEE200 | CTR001 | `08032004` |
| `WBB2026007` | Fatima Khatun | DHC300 | CTR001 | `12092005` |

Demo results: `WBB2026001` and `WBB2026002` have **published** results for DIT100 Semester 1
(December 2026 session); `WBB2026003` and `WBB2026004` have **draft** results visible only to staff.

> **Production:** set `SEED_ADMIN_PASSWORD` (and `SEED_ADMIN_EMAIL`) in `backend/.env` before running
> `npm run seed`, and never run `seed:demo` on a production database.

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` \| `production` \| `test` |
| `PORT` | `5000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/wbbvet` | MongoDB connection string. `memory` = zero-install bundled MongoDB persisted in `backend/.mongodb-data` (development only) |
| `CLIENT_URL` | `http://localhost:5173` | Public URL of the React app (CORS, QR codes, reset links) |
| `API_PUBLIC_URL` | `http://localhost:5000` | Public URL of the API (used to build local upload URLs) |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | dev fallbacks | **Must** be long random strings in production |
| `ACCESS_TOKEN_TTL` / `REFRESH_TOKEN_TTL` | `30m` / `7d` | Token lifetimes |
| `COOKIE_SECURE` | `false` | `true` when served over HTTPS |
| `COOKIE_SAME_SITE` | `lax` | `lax` for same-site deployments; `none` (with secure) for cross-site |
| `STORAGE_DRIVER` | `local` | `local` or `cloudinary` |
| `UPLOAD_DIR` | `backend/uploads` | Local upload directory. On Render with a persistent disk use e.g. `/var/data/uploads` |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | – | Required when `STORAGE_DRIVER=cloudinary` |
| `CLOUDINARY_FOLDER` | `wbbvet` | Cloudinary folder prefix |
| `MAX_UPLOAD_MB` | `10` | Maximum upload size |
| `SEED_ADMIN_NAME` / `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | `University Administrator` / `admin@wbbvet.ac.in` / `Admin@12345` | Super admin created by `npm run seed` |
| `PUBLIC_RESULTS_ENABLED` | `true` | Set `false` to temporarily disable the public result-check portal |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `/api` | API base URL. Keep `/api` for the Vite dev proxy and for same-origin production; use a full URL when the API is on another domain. |
| `VITE_API_PROXY_TARGET` | `http://localhost:5000` | Backend URL used by the Vite dev proxy. Set it to match `PORT` in `backend/.env` (e.g. `http://localhost:5001` when macOS AirPlay Receiver occupies port 5000). |

---

## Available scripts

### Backend (`backend/`)

| Command | Description |
| --- | --- |
| `npm run dev` | Start API with nodemon (auto-reload) |
| `npm start` | Start API with Node (production) |
| `npm run seed` | Seed essentials (grading scale, super admin, pages, links) |
| `npm run seed:demo` | Seed essentials **and** demo data |
| `npm test` | Run the full integration test suite (in-memory MongoDB) |

### Frontend (`frontend/`)

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Production build into `frontend/dist` |
| `npm run preview` | Preview the production build locally |

---

## Testing

```bash
cd backend
npm test
```

The suite uses Node's test runner, Supertest and an **in-memory MongoDB** (`mongodb-memory-server`), so it
does not touch your development database. Current coverage: **106 integration tests in 22 suites**:

- `tests/auth.test.js` — health, public config, login/logout, refresh rotation, password change, forgot/reset password, profile, sessions & revocation, RBAC for all roles, deactivation, centre scoping.
- `tests/students.test.js` — student CRUD, unique enrollment number, validation, search/filter/sort/pagination, export & template, bulk import (atomic failure + success + duplicate rejection), centre-manager scoping.
- `tests/academics.test.js` — courses, centres, examination sessions, subjects and schedules CRUD + public endpoints.
- `tests/results.test.js` — result listing/summary, manual entry validation & computation, revision history, role restrictions, publication/unpublication, marksheet PDFs, public result check/verify, bulk import validation and rollback, student portal (login, own results, PDF, profile restrictions, password change, notices, documents).
- `tests/content.test.js` — public home/site/pages, pages, people, FAQs, gallery uploads, calendar, links, notices, documents upload/download.
- `tests/admin.test.js` — dashboard (admin + centre manager scope), reports + exports, users & role-escalation guards, grading scale, activity logs.

The frontend production build is verified with `cd frontend && npm run build`.

---

## File storage

- `STORAGE_DRIVER=local` (default): files are written to `backend/uploads/<folder>/` (or `UPLOAD_DIR`)
  and served at `GET /uploads/<folder>/<file>`. URLs are built from `API_PUBLIC_URL`.
  On Render the container disk is ephemeral, so attach a persistent disk and set
  `UPLOAD_DIR=/var/data/uploads` to keep uploads across deploys (see
  [`docs/DEPLOYMENT_VERCEL_RENDER.md`](docs/DEPLOYMENT_VERCEL_RENDER.md#4-file-storage--local-uploader-default-or-cloudinary)).
- `STORAGE_DRIVER=cloudinary` (optional): uploads go to Cloudinary using `CLOUDINARY_*` credentials;
  public IDs are stored so files can be deleted/replaced cleanly.

Accepted uploads: images (`jpg`, `jpeg`, `png`, `webp`) for people/gallery/avatars/student photos;
documents (`pdf`, `doc`, `docx`, `xls`, `xlsx`, `csv`, `txt`, images) for notices, documents and student
documents; imports (`csv`, `xlsx`, `xls`). MIME type and extension are both checked, with a size limit of
`MAX_UPLOAD_MB`.

---

## Security

- Passwords hashed with **bcrypt** (cost 12); password hashes are never returned by any endpoint.
- Admin/staff authentication uses short-lived **JWT access tokens** and **rotating refresh tokens** stored in
  **HTTP-only, SameSite cookies**. Refresh tokens are stored hashed in a `sessions` collection; every
  authenticated request also verifies that its session has not been revoked.
- Logout, logout-all, password change/reset and account deactivation revoke sessions immediately.
- Students use a separate cookie (`wbbvet_student_at`) so a student session can never call admin APIs.
- **RBAC** on every admin route via `requirePermission(...)`; Centre Managers are scoped in the database
  queries themselves (not just in the UI).
- Input validation with express-validator on all write endpoints; Mongoose schema validation as a second line.
- **Rate limiting** on all API calls, sign-in attempts, public result lookups and uploads.
- Helmet security headers, strict CORS allow-list (`CLIENT_URL`), body size limits, upload type/size validation.
- **Audit logs** for every create/update/delete/publish/import/export/login-sensitive action.
- Public result responses expose only the fields needed to display/verify a result (no email, mobile, DOB or internal IDs).
- Students can only read their own **published** results; marksheet PDFs are only generated for published results.

---

## Documentation

- [`docs/INSTALLATION.md`](docs/INSTALLATION.md) — prerequisites, local setup, troubleshooting
- [`docs/DATABASE_SETUP.md`](docs/DATABASE_SETUP.md) — local MongoDB, Atlas, collections, seeding, backups
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — single-server production build, Nginx, PM2, HTTPS, Cloudinary, MongoDB Atlas
- [`docs/DEPLOYMENT_VERCEL_RENDER.md`](docs/DEPLOYMENT_VERCEL_RENDER.md) — Vercel (frontend) + Render (backend) + MongoDB Atlas + Cloudinary deployment guide
- [`API_DOCUMENTATION.md`](API_DOCUMENTATION.md) — every endpoint, payload, response and permission

---

## Notes & limitations

- **Email/SMTP is not bundled.** "Forgot password" generates a secure, one-hour reset link and logs it on
  the server. In non-production environments the link is also returned in the API response so the flow
  can be completed/tested without email. Wire an email provider in `authController.forgotPassword` for
  production use.
- **Payments / online admission forms** are not part of this system; admission information and downloadable
  forms are managed as content/documents.
- Public result checking can be switched off with `PUBLIC_RESULTS_ENABLED=false`; marksheet verification
  and PDF downloads continue to work for already-published results.
- The demo seed creates sample data only — review and replace all content before going live.
