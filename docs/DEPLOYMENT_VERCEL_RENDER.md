# Production Deployment — Vercel (frontend) + Render (backend) + MongoDB Atlas

This guide deploys the WBBVET University system with three managed services:

| Layer | Service | Root directory | Public URL (example) |
|---|---|---|---|
| Frontend (React + Vite) | **Vercel** | `frontend/` | `https://wbbvet.vercel.app` |
| Backend (Node.js + Express) | **Render** Web Service | `backend/` | `https://wbbvet-api.onrender.com` |
| Database | **MongoDB Atlas** | — | `mongodb+srv://…/wbbvet` |
| File uploads | Local disk (`backend/uploads`, optional Render disk) or Cloudinary | — | `https://<backend>/uploads/…` |

The frontend and API live on **different sites** (`vercel.app` vs `onrender.com`), so:

- the API must allow the exact Vercel origin with **CORS + credentials** (`CLIENT_URL` / `CORS_ORIGINS`),
- authentication cookies must be **`HttpOnly; Secure; SameSite=None`** (the production defaults),
- the frontend must be built with an **absolute API URL** (`VITE_API_URL=https://<backend>.onrender.com/api`).

> For a single-server (Nginx + PM2) deployment instead, see [`DEPLOYMENT.md`](DEPLOYMENT.md).
> **Never commit real `.env` files, Atlas passwords, JWT secrets or Cloudinary secrets.** They are
> listed in `.gitignore`; only `.env.example` files belong in Git.

---

## 1. What changed in the repository for this deployment

| File | Purpose |
|---|---|
| `backend/src/config/env.js` | `PORT` from `process.env.PORT`, production cookie defaults (`Secure`, `SameSite=None`), CORS origin list (`CLIENT_URL` + `CORS_ORIGINS`, localhost only outside production), `RENDER_EXTERNAL_URL` fallback for `API_PUBLIC_URL`, fail-fast validation of production config |
| `backend/src/app.js` | Credentialed CORS limited to configured origins; `GET /health` (DB-aware, 200/503); legacy `GET /api/health` preserved |
| `backend/src/config/db.js` | Atlas connection via `MONGODB_URI`; prefers IPv4 for `mongodb+srv` hosts |
| `backend/src/server.js` | Binds `process.env.PORT` (Render injects it); startup warning when Cloudinary is not active in production; graceful SIGTERM shutdown |
| `backend/src/services/storageService.js` | Local uploads honour `UPLOAD_DIR` (for a Render persistent disk); Cloudinary cleanup tries `image` → `raw` → `video` resource types |
| `backend/src/utils/seed.js` | Seed password is no longer printed to production logs |
| `backend/.env.example` | Documented template for local + production variables |
| `frontend/vercel.json` | SPA rewrites (`/* → /index.html`) and long-lived asset caching |
| `frontend/.env.example` | Documented `VITE_API_URL` for local dev and Vercel |
| `frontend/vite.config.js` | Warns on production builds that still use relative `/api` |
| `render.yaml` | Optional Render Blueprint matching the settings below |

No API routes, business logic, database schema or existing data were changed.

---

## 2. Prerequisites

- GitHub repository containing this project (see [Git commands](#8-git-commands)).
- [Render](https://render.com) account, [Vercel](https://vercel.com) account, [MongoDB Atlas](https://cloud.mongodb.com) cluster.
- [Cloudinary](https://cloudinary.com) account **only if** you choose Cloudinary storage; the default is the local uploader.
- Node.js **20 or newer** locally (Node 22 LTS recommended).

---

## 3. MongoDB Atlas

1. **Database Access** → create a dedicated user with **Read and write to database `wbbvet`** (least privilege; do not use an Atlas admin user for the app).
2. **Network Access** → allow Render's outbound traffic.
   - Render web services do not have fixed outbound IPs on the free/starter plans, so add `0.0.0.0/0` (allows connections from anywhere — protect with a strong DB password).
   - If your Render plan provides static outbound IPs, allow-list only those IPs instead.
3. Copy the SRV connection string and include the database name `wbbvet`:
   ```
   mongodb+srv://<user>:<url-encoded-password>@cluster0.xxxxx.mongodb.net/wbbvet?retryWrites=true&w=majority
   ```
   URL-encode special characters in the password (e.g. `@` → `%40`).
4. **Existing data:** deploying the backend does **not** reset or overwrite data. The startup migration in `backend/src/config/db.js` is idempotent and only backfills missing marksheet numbers/versions and verifies already-published sheets.
5. **Do not run `npm run seed:demo` against production** — it inserts demo students, courses, notices and results. Only run `npm run seed` if the production database is empty (it creates the grade scale, base pages/links and the initial Super Admin).
6. **Rotate credentials** that were ever shared in chat/screenshots (Atlas password, Cloudinary keys, JWT secrets) before going live.

---

## 4. File storage — local uploader (default) or Cloudinary

The project ships with the **local uploader** (`STORAGE_DRIVER=local`), which writes files to
`backend/uploads/<folder>/` and serves them at `https://<backend>/uploads/<folder>/<file>`.
The Cloudinary code path remains available but is optional and is only used when
`STORAGE_DRIVER=cloudinary`.

### Option A — local uploader + Render persistent disk (recommended if not using Cloudinary)

Render's container filesystem is **ephemeral**: without a disk, uploads are lost whenever the service
redeploys or restarts. To keep local uploads permanently:

1. Render Dashboard → your service → **Disks** → **Add Disk**:
   - Name: `wbbvet-uploads`
   - Mount Path: `/var/data`
   - Size: 1 GB (or more)
   > Persistent disks require a paid Render instance type (Starter or higher). The free plan does not
   > support disks, so on free the uploader works but files disappear on redeploy/restart.
2. Add the environment variable:
   ```env
   UPLOAD_DIR=/var/data/uploads
   ```
3. Optional: set `API_PUBLIC_URL=https://<backend>.onrender.com` (or your custom API domain). If unset,
   Render's `RENDER_EXTERNAL_URL` is used automatically.
4. Uploaded files are then stored on the disk and served from `https://<backend>/uploads/...`.

### Option B — local uploader without a disk

Leave `UPLOAD_DIR` unset. Uploads work immediately and are served from `https://<backend>/uploads/...`,
but they are **lost on every deploy/restart**. Suitable only for testing.

### Option C — Cloudinary (optional)

1. Cloudinary Console → copy **Cloud Name**, **API Key**, **API Secret**.
2. Set:
   ```env
   STORAGE_DRIVER=cloudinary
   CLOUDINARY_CLOUD_NAME=<cloud-name>
   CLOUDINARY_API_KEY=<api-key>
   CLOUDINARY_API_SECRET=<api-secret>
   CLOUDINARY_FOLDER=wbbvet
   ```
3. The backend **refuses to start in production** if `STORAGE_DRIVER=cloudinary` is set with any of the
   three credentials missing.

After deployment, test an upload (Admin → Documents or Students) and confirm the returned URL is
`https://<backend>/uploads/...` (local) or `https://res.cloudinary.com/...` (Cloudinary), and that it
still loads after a redeploy (required for local storage: verify the disk is attached).

---

## 5. Backend on Render — exact settings

Create **New → Web Service** and connect the repository (or use **New → Blueprint** with the included `render.yaml`).

| Setting | Value |
|---|---|
| Name | `wbbvet-api` (any) |
| Region | Singapore (or nearest to users) |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/health` |
| Auto-Deploy | Yes (on push to `main`) |
| Node version | `NODE_VERSION=22.12.0` env var (or rely on `engines.node >= 20`) |

### Backend environment variables

| Variable | Required | Production value |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `PORT` | Auto | **Do not set** — Render injects `PORT`; the app reads `process.env.PORT` |
| `MONGODB_URI` | Yes | `mongodb+srv://<user>:<pass>@cluster0.xxxxx.mongodb.net/wbbvet?retryWrites=true&w=majority` |
| `CLIENT_URL` | Yes | Exact Vercel production origin, **no trailing slash**, e.g. `https://wbbvet.vercel.app` (must be `https://`) |
| `CORS_ORIGINS` | Optional | Comma-separated extra origins, e.g. `https://wbbvet-git-main-you.vercel.app,https://www.yourdomain.com` (no spaces needed, no wildcards) |
| `API_PUBLIC_URL` | Optional | `https://wbbvet-api.onrender.com` — only used for locally stored upload URLs; falls back to Render's `RENDER_EXTERNAL_URL` |
| `JWT_ACCESS_SECRET` | Yes | Random string ≥ 32 chars (`openssl rand -hex 32`) |
| `JWT_REFRESH_SECRET` | Yes | A **different** random string ≥ 32 chars |
| `ACCESS_TOKEN_TTL` | Optional | `30m` |
| `REFRESH_TOKEN_TTL` | Optional | `7d` |
| `COOKIE_SECURE` | Yes | `true` |
| `COOKIE_SAME_SITE` | Yes | `none` (required for Vercel → Render cross-site cookies) |
| `STORAGE_DRIVER` | Yes | `local` (default) or `cloudinary` |
| `UPLOAD_DIR` | Optional | Local storage directory. Defaults to `backend/uploads`; on a Render disk use `/var/data/uploads` |
| `CLOUDINARY_CLOUD_NAME` | Only for Cloudinary | from Cloudinary |
| `CLOUDINARY_API_KEY` | Only for Cloudinary | from Cloudinary |
| `CLOUDINARY_API_SECRET` | Only for Cloudinary | from Cloudinary |
| `CLOUDINARY_FOLDER` | Optional | `wbbvet` |
| `MAX_UPLOAD_MB` | Optional | `10` |
| `SEED_ADMIN_NAME` | Optional | `University Administrator` |
| `SEED_ADMIN_EMAIL` | Optional | `admin@wbbvet.ac.in` |
| `SEED_ADMIN_PASSWORD` | Recommended | Strong password for the first Super Admin (used only by `npm run seed`) |
| `PUBLIC_RESULTS_ENABLED` | Optional | `true` |

Notes:

- In production the backend **fails fast** with a clear `Invalid production configuration` message if JWT secrets are missing/short/identical, `MONGODB_URI` is missing or `memory`, `CLIENT_URL` is not HTTPS, or Cloudinary is selected without credentials.
- `COOKIE_SECURE` defaults to `true` and `COOKIE_SAME_SITE` defaults to `none` when `NODE_ENV=production`; setting them explicitly is still recommended.
- Health check: `GET https://<backend>.onrender.com/health` returns `200` with `{ "success": true, "status": "ok", "database": "connected", … }` and `503` if MongoDB is not connected. `GET /api/health` remains available for backward compatibility.
- Free Render instances spin down after inactivity; the first request may take ~30–60 seconds.

### Initial admin (empty database only)

In Render → your service → **Shell**:

```bash
npm run seed
```

This creates the grade scale, base pages/links and the Super Admin from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. Sign in at `https://<vercel-app>/admin/login` and change the password immediately. If your Atlas database already contains the admin, skip this step.

---

## 6. Frontend on Vercel — exact settings

**Add New → Project** → import the repository.

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm install` |
| Node.js Version | 22.x (20.x also works) |

### Frontend environment variables

| Variable | Scope | Value |
|---|---|---|
| `VITE_API_URL` | Production (and Preview if previews should use the API) | `https://<backend>.onrender.com/api` |
| `VITE_API_PROXY_TARGET` | **Do not set on Vercel** | Dev-server only |

- `VITE_API_URL` is baked into the bundle at **build time**. After changing it, trigger a new deployment (**Deployments → Redeploy**).
- Do not include a trailing slash after `/api`.
- `frontend/vercel.json` already provides SPA rewrites so deep links such as `/results`, `/verify-result/<id>`, `/admin/results` and `/student/results` work on refresh, plus immutable caching for `/assets/*`.
- Vercel assigns a production URL such as `https://wbbvet.vercel.app` (or your custom domain). Use that exact origin as `CLIENT_URL` on Render.
- If you use Vercel **Preview** deployments and want them to reach the API, add each preview origin to Render's `CORS_ORIGINS` (wildcards are not supported for credentialed CORS).

---

## 7. Required CORS and cookie configuration (summary)

**Backend (Render):**

```env
NODE_ENV=production
CLIENT_URL=https://wbbvet.vercel.app          # exact Vercel production origin, no trailing slash
CORS_ORIGINS=                                  # optional extra origins, comma-separated
COOKIE_SECURE=true
COOKIE_SAME_SITE=none
```

**Frontend (Vercel):**

```env
VITE_API_URL=https://wbbvet-api.onrender.com/api
```

How it works:

- `backend/src/app.js` enables `cors({ origin, credentials: true })` only for `CLIENT_URL` + `CORS_ORIGINS` (+ localhost only when `NODE_ENV !== production`). Requests from other origins receive no `Access-Control-Allow-Origin` header and are blocked by the browser.
- Axios (`frontend/src/services/api.js`) sends `withCredentials: true` for all API calls, including the refresh-token call.
- Auth cookies (`wbbvet_at`, `wbbvet_rt`, `wbbvet_student_at`) are `HttpOnly`, `Secure`, `SameSite=None`, `Path=/`. Browsers require HTTPS for these — both Vercel and Render provide HTTPS by default.
- `app.set('trust proxy', 1)` is enabled so rate limiting and secure cookies work behind Render's proxy.
- After changing `CLIENT_URL` or `CORS_ORIGINS` on Render, the service restarts automatically.

---

## 8. Git commands

The project is not initialized as a Git repository yet. From the project root:

```bash
cd /Users/sureshkumar78/Desktop/university-website-final

git init
git branch -M main
git add .
git status                        # verify no .env files are staged
git commit -m "Prepare WBBVET University for Vercel + Render deployment"
git remote add origin https://github.com/<your-account>/<your-repo>.git
git push -u origin main
```

Verify ignored files before committing:

```bash
git check-ignore -v backend/.env frontend/.env
git ls-files | grep -E '(^|/)\.env' || echo "No .env files tracked"
```

Expected: `backend/.env`, `frontend/.env` and any `.env.*` (except `.env.example`) are ignored; `backend/uploads/*` and `backend/.mongodb-data/` are ignored. Only `.env.example` files are tracked.

If you already have a repository, simply commit and push:

```bash
git add .
git commit -m "Add Vercel + Render production configuration"
git push
```

---

## 9. Step-by-step deployment order

1. **Atlas** — create/confirm the database user, network access and connection string (`wbbvet` database).
2. **Cloudinary** — note Cloud Name, API Key, API Secret.
3. **Push code to GitHub** (Section 8).
4. **Create the Render Web Service** (Section 5) with:
   - `CLIENT_URL=https://wbbvet.vercel.app` (or the Vercel URL you are about to create — you can update it in step 6),
   - all required env vars from the table,
   - health check path `/health`.
   Wait for the deploy to go live; note the service URL (e.g. `https://wbbvet-api.onrender.com`).
   Check `https://wbbvet-api.onrender.com/health` → `200`.
5. **Create the Vercel project** (Section 6) with:
   - Root Directory `frontend`,
   - `VITE_API_URL=https://wbbvet-api.onrender.com/api` (your actual Render URL),
   - deploy and note the production URL.
6. **Update Render env vars**:
   - `CLIENT_URL` = exact Vercel production URL (e.g. `https://wbbvet.vercel.app`),
   - `CORS_ORIGINS` = any preview/custom domains (optional).
   Render restarts automatically.
7. **Seed the admin (only if the production DB is empty):** Render Shell → `npm run seed`, then sign in and change the password.
8. **Run the post-deployment checks** (Section 10).

---

## 10. Post-deployment verification

### API health

```bash
curl -i https://wbbvet-api.onrender.com/health
# HTTP/2 200
# {"success":true,"status":"ok","service":"wbbvet-api","database":"connected",...}
```

### CORS preflight

```bash
curl -i -X OPTIONS https://wbbvet-api.onrender.com/api/auth/login \
  -H "Origin: https://wbbvet.vercel.app" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type"
# Expect: access-control-allow-origin: https://wbbvet.vercel.app
#         access-control-allow-credentials: true
```

```bash
curl -i -X OPTIONS https://wbbvet-api.onrender.com/api/auth/login \
  -H "Origin: https://evil.example" \
  -H "Access-Control-Request-Method: POST"
# Expect: NO access-control-allow-origin header
```

### Cookie attributes

```bash
curl -i -X POST https://wbbvet-api.onrender.com/api/auth/login \
  -H "Content-Type: application/json" \
  -H "Origin: https://wbbvet.vercel.app" \
  -d '{"email":"admin@wbbvet.ac.in","password":"<password>"}' | grep -i set-cookie
# Expect: wbbvet_at=...; Max-Age=...; Path=/; HttpOnly; Secure; SameSite=None
#         wbbvet_rt=...; ...; HttpOnly; Secure; SameSite=None
```

### Browser checks on the Vercel URL

- [ ] Home page loads; refresh on `/results`, `/admin/login` and `/student/login` works (SPA rewrite).
- [ ] **Admin login** at `/admin/login` succeeds and `/admin/results` loads real database rows.
- [ ] **Result Statistics** tiles show real counts; no demo/test data was seeded in production.
- [ ] **Preview Marksheet** opens for a published result; **Download PDF** downloads a valid PDF with the logo, QR code and verification ID.
- [ ] **Quick Result Entry / Manual Result Entry / Bulk Import** pages load; a verified result can be published; correction workflow requires a reason and creates a new version.
- [ ] **Student portal** login at `/student/login` works; `/student/results` renders the marksheet; **Download PDF** and **Print** work.
- [ ] **Public result check** at `/results` and **Verify Marksheet** at `/verify-result` work for published + verified results only; the QR code in a PDF points to `https://<vercel-url>/verify-result/<verificationId>`.
- [ ] **File upload** (Admin → Documents or Students) works; the URL is `https://<backend>/uploads/...` (local) or `https://res.cloudinary.com/...` (Cloudinary) and still loads after a Render redeploy (local storage requires the persistent disk + `UPLOAD_DIR`).
- [ ] Browser DevTools → Network shows no CORS errors and no requests to `localhost`.
- [ ] `/api/auth/me` returns the signed-in user with the `wbbvet_at` cookie set as `HttpOnly; Secure; SameSite=None`.

---

## 11. Local pre-deployment checks (already verified during setup)

```bash
# Backend test suite (in-memory MongoDB; does not touch Atlas)
cd backend && npm test                 # 113/113 passing

# Frontend production build
cd frontend && npm run build

# Backend production-mode startup (against a throwaway local database)
cd backend
NODE_ENV=production PORT=5055 \
MONGODB_URI="mongodb://127.0.0.1:27017/wbbvet_check" \
CLIENT_URL="https://wbbvet.vercel.app" \
JWT_ACCESS_SECRET="$(openssl rand -hex 32)" \
JWT_REFRESH_SECRET="$(openssl rand -hex 32)" \
COOKIE_SECURE=true COOKIE_SAME_SITE=none \
STORAGE_DRIVER=local \
npm start
# then: curl -i http://localhost:5055/health
```

The production build was also tested end-to-end with a production-mode backend on a separate origin
(credentialed CORS, `SameSite=None; Secure` cookies, admin/student UI login, public results, marksheet
preview, PDF and Excel downloads, and SPA deep links).

---

## 12. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Browser console: CORS policy / no `Access-Control-Allow-Origin` | `CLIENT_URL` on Render must exactly match the browser origin (`https://…`, no trailing slash, no `www` mismatch). Add preview/custom domains to `CORS_ORIGINS`. |
| Login returns 200 but the next request is 401 | Cookies rejected: ensure `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none`, both sites are HTTPS, and the frontend calls the API with `withCredentials: true` (already configured). Confirm `VITE_API_URL` is the absolute Render URL. |
| Render logs: `Invalid production configuration` | Fill the listed variables (JWT secrets ≥ 32 chars and different, HTTPS `CLIENT_URL`, real `MONGODB_URI`, all Cloudinary vars when `STORAGE_DRIVER=cloudinary`). |
| Render logs: MongoDB connection timeout / `querySrv` | Check Atlas **Network Access** allow-list and that the password is URL-encoded; confirm the URI ends with `/wbbvet?retryWrites=true&w=majority`. |
| Health check fails (`503 database: disconnected`) | MongoDB is unreachable from Render — check Atlas allow-list/credentials. |
| Uploads disappear after redeploy | Local storage is on the ephemeral container disk. Attach a Render persistent disk, set `UPLOAD_DIR=/var/data/uploads`, and redeploy — or switch to Cloudinary (`STORAGE_DRIVER=cloudinary`). |
| Refreshing `/admin/results` gives 404 on Vercel | `frontend/vercel.json` must be in the Vercel Root Directory (`frontend`). Ensure no `vercel.json` overrides exist. |
| Frontend calls `https://<vercel-app>/api/...` (404) | `VITE_API_URL` was not set at build time. Set it to `https://<render-service>.onrender.com/api` and redeploy. |
| QR code opens `localhost:5173` | `CLIENT_URL` on Render is wrong; set it to the Vercel production URL. Existing marksheets generate the QR at request time from `CLIENT_URL`, so they update automatically. |
| PDF missing logo | Ensure `backend/assets/logo.png` is committed and the Render Root Directory is `backend`. |
| Login rate-limited (`Too many sign-in attempts`) | `authLimiter` allows 15 failed attempts per 15 minutes per IP. Wait or restart the service. |

---

## 13. Security checklist

- [ ] `.env` files are not tracked in Git (`git ls-files | grep '\.env'` shows only `.env.example`).
- [ ] Atlas password, Cloudinary keys and JWT secrets are stored only in Render/Vercel dashboards.
- [ ] JWT secrets are random, ≥ 32 characters, and different from each other.
- [ ] Atlas user has read/write access to `wbbvet` only; rotate any credential ever shared in chat.
- [ ] Default admin password (`Admin@12345`) is changed after first login; `SEED_ADMIN_PASSWORD` was strong.
- [ ] Demo data was **not** seeded in production (`npm run seed:demo` was never run).
- [ ] Public result endpoints only return `isPublished: true` and `verified: true` results.
- [ ] Backups enabled on Atlas and a restore procedure is documented.
