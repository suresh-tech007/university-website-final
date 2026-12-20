# Database Setup Guide

The application uses **MongoDB** with **Mongoose 8**. You can run MongoDB locally or use a hosted
**MongoDB Atlas** cluster. The connection string is configured through `MONGODB_URI` in `backend/.env`.

- [1. Choose a MongoDB option](#1-choose-a-mongodb-option)
- [2. Option A — Local MongoDB](#2-option-a--local-mongodb)
- [3. Option B — MongoDB Atlas (free tier)](#3-option-b--mongodb-atlas-free-tier)
- [4. Configure the connection string](#4-configure-the-connection-string)
- [5. Collections and indexes](#5-collections-and-indexes)
- [6. Seeding](#6-seeding)
- [7. Resetting / re-seeding](#7-resetting--re-seeding)
- [8. Backups and restore](#8-backups-and-restore)
- [9. Tests use an in-memory database](#9-tests-use-an-in-memory-database)

---

## 1. Choose a MongoDB option

| Option | Best for | Notes |
| --- | --- | --- |
| **Local MongoDB Community Server** | Development, demos, offline use | Install and run `mongod` on your machine. |
| **MongoDB Atlas** | Production, shared/staging environments | Free M0 tier is fine for development; use a dedicated cluster for production. |

You do **not** need MongoDB installed just to run the app or the tests:

- **Zero-install development mode:** set `MONGODB_URI=memory` in `backend/.env`. The API starts a bundled
  MongoDB server (`mongodb-memory-server`) with persistent storage in `backend/.mongodb-data/`. Seeding,
  demo data and all API features work exactly as with a local MongoDB, and data survives restarts.
  This mode is for development/demo only — never use it in production.
- **Tests** start their own temporary in-memory MongoDB (see section 9).

---

## 2. Option A — Local MongoDB

### macOS (Homebrew)

```bash
brew tap mongodb/brew
brew install mongodb-community@7.0
brew services start mongodb-community@7.0
```

This starts MongoDB on `mongodb://127.0.0.1:27017` and keeps it running in the background.

To also install the shell: `brew install mongosh`.

### Windows

1. Download the **MongoDB Community Server** MSI installer from the MongoDB website.
2. During setup keep **"Install MongoDB as a Service"** checked (it starts automatically).
3. Optionally install **MongoDB Compass** (GUI) and **mongosh** (shell).

Default connection string: `mongodb://127.0.0.1:27017/wbbvet`.

### Linux (Ubuntu/Debian)

Follow the official instructions for your distribution, e.g. for Ubuntu 22.04:

```bash
sudo apt-get install -y gnupg curl
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org
sudo systemctl enable --now mongod
```

### Docker (alternative)

```bash
docker run -d --name wbbvet-mongo -p 27017:27017 -v wbbvet_mongo:/data/db mongo:7
```

### Verify

```bash
mongosh --eval "db.runCommand({ ping: 1 })"
# { ok: 1 }
```

MongoDB creates the `wbbvet` database automatically the first time the application writes to it.

---

## 3. Option B — MongoDB Atlas (free tier)

1. Create an account at <https://www.mongodb.com/cloud/atlas> and create a **free M0 cluster**.
2. **Database Access → Add New Database User** — use a strong username/password and the
   *Read and write to any database* role (or scope it to the `wbbvet` database).
3. **Network Access → Add IP Address** — add your server's public IP. For development you can add
   `0.0.0.0/0` temporarily (not recommended for production).
4. **Cluster → Connect → Drivers** and copy the connection string. It looks like:

   ```
   mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/wbbvet?retryWrites=true&w=majority
   ```

5. URL-encode special characters in the password (for example `@` → `%40`, `#` → `%23`).
6. Put the string in `backend/.env` as `MONGODB_URI`, then run `npm run seed`.

---

## 4. Configure the connection string

`backend/.env`:

```env
# Local
MONGODB_URI=mongodb://127.0.0.1:27017/wbbvet

# Atlas
# MONGODB_URI=mongodb+srv://user:password@cluster0.xxxxx.mongodb.net/wbbvet?retryWrites=true&w=majority
```

The database name (`wbbvet` above) is taken from the connection string. If you omit it, MongoDB defaults to
`test` — always include a database name.

Connection behaviour (`backend/src/config/db.js`):

- Fails fast with a clear error if MongoDB is unreachable at startup.
- Uses `serverSelectionTimeoutMS: 10000`.
- `autoIndex` is enabled outside production; in production indexes should be created by running once
  with `NODE_ENV` not set to `production`, or by `Model.syncIndexes()` during deployment. Unique indexes on
  `students.enrollmentNo`, `users.email`, `results(student, examSession, term)`, `subjects(course, code)`,
  `examschedules(examSession, course, term, subject)`, `sessions.tokenHash` and `gradescales.grade` are
  essential for data integrity — verify they exist in Atlas under **Indexes** after the first run.

---

## 5. Collections and indexes

| Collection | Purpose | Important indexes / constraints |
| --- | --- | --- |
| `users` | Admin / staff accounts with roles | unique `email` |
| `sessions` | Refresh-token sessions (hashed tokens) | unique `tokenHash`; TTL on `expiresAt` |
| `students` | Student master data (unique `enrollmentNo`), portal credentials, photo, documents | unique `enrollmentNo`; `(course, session, status)`; text index on name/enrollment/email/mobile |
| `courses` | Programmes offered | unique `name`, unique `code` |
| `centres` | Affiliated study centres with manager, address, capacity | unique `name`, unique `code` |
| `examsessions` | Examination sessions (e.g. DEC2026) | unique `code`; `(academicYear, name)` |
| `subjects` | Subjects per course and term with marks split | unique `(course, code)`; `(course, term)` |
| `examschedules` | Exam timetable per session/course/term/subject | unique `(examSession, course, term, subject)` |
| `results` | One marksheet per student + session + term (subjects embedded, snapshots, revisions, verification ID) | unique `(student, examSession, term)`; unique sparse `verificationId`; `(examSession, course, term, isPublished)`; `(enrollmentNo, examSession, isPublished)` |
| `gradescales` | Configurable grade bands | unique `grade` |
| `notices` | Notices with category, slug, publish/expiry dates, attachment | unique `slug`; `(isPublished, publishDate)` |
| `documents` | Downloadable documents with category and download counter | – |
| `pages` | Editable website pages keyed by `key` (about, history, vision-mission, admission, examination, contact, academic-calendar-intro) | unique `key` |
| `people` | Administration, Academic Council, Chancellor, Vice Chancellor profiles | – |
| `faqs` | Frequently asked questions | – |
| `galleryitems` | Gallery images | – |
| `calendarevents` | Academic calendar events | `startDate` |
| `importantlinks` | Quick links shown on the home page / footer | – |
| `activitylogs` | Audit trail of admin actions | `createdAt: -1` |

### Result document highlights

- `subjects[]` stores each subject's marks, max/min, internal/external split, computed totals, grade and status.
- `totalMax`, `totalObtained`, `percentage`, `grade`, `gradePoint`, `status` are recomputed by the result engine
  (`backend/src/services/resultService.js`) using the current grade scale.
- `status` is one of `PASS`, `FAIL`, `BACKLOG` (failed in up to two subjects), `ABSENT`, `WITHHELD`.
- `verificationId` (`WBBVET-XXXXX-XXXXX`) is unique and is encoded in the marksheet QR code; public verification
  only works while the result is published.
- `revisions[]` keeps an audit history of every create/update/import/publish/unpublish action.
- `isPublished`, `publishedAt`, `publishedBy`, `issueDate` control public visibility.

---

## 6. Seeding

With `MONGODB_URI` configured:

```bash
cd backend
npm run seed        # essentials only: grading scale, super admin, pages, important links
npm run seed:demo   # essentials + demo staff, courses, subjects, centres, exams, students, results, notices…
```

- Both commands are **idempotent**: they check for existing documents before creating anything, so they can
  be re-run safely.
- `npm run seed` creates the Super Admin from `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`
  in `backend/.env`.
- Never run `npm run seed:demo` against a production database.

---

## 7. Resetting / re-seeding

To wipe everything and start fresh (development only):

```bash
mongosh "mongodb://127.0.0.1:27017/wbbvet" --eval "db.dropDatabase()"
cd backend && npm run seed && npm run seed:demo
```

For Atlas, use `mongosh "<your-atlas-uri>"` or drop the collections from MongoDB Compass / Atlas UI.

---

## 8. Backups and restore

### Local MongoDB

```bash
# Backup
mongodump --uri="mongodb://127.0.0.1:27017/wbbvet" --out=./backups/$(date +%F)

# Restore
mongorestore --uri="mongodb://127.0.0.1:27017/wbbvet" --drop ./backups/2026-12-20
```

### Atlas

- Use **Atlas → Backup** (continuous cloud backups on M10+; on M0 use `mongodump` or export collections).
- Before restoring, remember that uploaded files are stored separately (local `backend/uploads` or
  Cloudinary) and should be backed up/snapshotted alongside the database.

---

## 9. Tests use an in-memory database

`npm test` starts a temporary MongoDB via `mongodb-memory-server` for each test file, seeds it with the
same seed functions used in development, and shuts it down afterwards. Nothing is written to your
development or production database, and no `mongod` service needs to be running.
