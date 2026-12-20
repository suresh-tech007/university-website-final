# Deployment Guide

This guide covers deploying the WBBVET University platform to production. The recommended setup is a
single Linux server (Ubuntu 22.04/24.04 LTS) running:

- **Nginx** — serves the built React app (`frontend/dist`) and reverse-proxies `/api` and `/uploads` to the API.
- **Node.js + PM2** — runs the Express API (`backend/src/server.js`) on `127.0.0.1:5000`.
- **MongoDB Atlas** (or a self-hosted MongoDB) for the database.
- **Cloudinary** for uploaded files (recommended) or local disk with a persistent backup.
- **Let's Encrypt (Certbot)** for HTTPS.

Because the site and API are served from the **same origin** (`https://wbbvet.example.edu`), cookies are
first-party and no CORS configuration is needed.

- [1. Pre-deployment checklist](#1-pre-deployment-checklist)
- [2. Server preparation](#2-server-preparation)
- [3. Database (MongoDB Atlas)](#3-database-mongodb-atlas)
- [4. File storage (Cloudinary)](#4-file-storage-cloudinary)
- [5. Deploy the backend](#5-deploy-the-backend)
- [6. Build and deploy the frontend](#6-build-and-deploy-the-frontend)
- [7. Configure Nginx](#7-configure-nginx)
- [8. Enable HTTPS](#8-enable-https)
- [9. Database seeding in production](#9-database-seeding-in-production)
- [10. Alternative: separate frontend and API hosts](#10-alternative-separate-frontend-and-api-hosts)
- [11. Updates and rollbacks](#11-updates-and-rollbacks)
- [12. Monitoring, logs and backups](#12-monitoring-logs-and-backups)
- [13. Production security checklist](#13-production-security-checklist)

---

## 1. Pre-deployment checklist

- [ ] Domain name pointed at the server (A/AAAA records).
- [ ] MongoDB Atlas cluster created with a dedicated database user and IP allow-list.
- [ ] Cloudinary account created (cloud name, API key, API secret).
- [ ] Strong random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` generated.
- [ ] Strong `SEED_ADMIN_PASSWORD` chosen (never keep `Admin@12345`).
- [ ] Frontend builds successfully locally: `cd frontend && npm run build`.
- [ ] Backend tests pass locally: `cd backend && npm test`.
- [ ] Demo data is **not** seeded in production.

---

## 2. Server preparation

```bash
# As root / sudo user on Ubuntu 22.04 or 24.04
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y curl git nginx ufw

# Node.js 22 LTS (NodeSource)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v && npm -v

# PM2 process manager
sudo npm install -g pm2

# Firewall: allow SSH, HTTP, HTTPS
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable
```

Create a dedicated application user and directory:

```bash
sudo adduser --system --group --home /var/www/wbbvet wbbvet
sudo mkdir -p /var/www/wbbvet
sudo chown -R wbbvet:wbbvet /var/www/wbbvet
```

Upload or clone the project into `/var/www/wbbvet` (for example `git clone <repo> /var/www/wbbvet` or
`rsync` from your machine, excluding `node_modules`).

---

## 3. Database (MongoDB Atlas)

1. Create a cluster (M10+ recommended for production; M0 works for staging/small deployments).
2. **Database Access** → create a user with read/write access to the `wbbvet` database.
3. **Network Access** → allow only the production server's public IP.
4. Copy the SRV connection string and append the database name `wbbvet` before the query string:

   ```
   mongodb+srv://wbbvet_user:<password>@cluster0.xxxxx.mongodb.net/wbbvet?retryWrites=true&w=majority
   ```

5. After the first deployment run, confirm the unique indexes exist in **Atlas → Collections → Indexes**
   (see [`DATABASE_SETUP.md`](DATABASE_SETUP.md#5-collections-and-indexes)). In production Mongoose
   `autoIndex` is disabled; create indexes once by temporarily running with `NODE_ENV=development` or by
   calling `syncIndexes()` for all models in a one-off script.

---

## 4. File storage (Cloudinary)

Local disk storage works in production only if `backend/uploads` is persistent and backed up, and the app
is served from a single server. For most deployments Cloudinary is recommended:

1. Create a Cloudinary account and note the **Cloud name**, **API Key** and **API Secret** from the dashboard.
2. Set in `backend/.env`:

   ```env
   STORAGE_DRIVER=cloudinary
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=123456789012345
   CLOUDINARY_API_SECRET=your-api-secret
   CLOUDINARY_FOLDER=wbbvet
   ```

Uploads (student photos/documents, notices, documents, gallery, people, avatars, syllabus files) are then
stored in Cloudinary, and replacing/deleting records also deletes the remote asset.

---

## 5. Deploy the backend

```bash
cd /var/www/wbbvet/backend
npm ci --omit=dev
cp .env.example .env
nano .env
```

Production `backend/.env` example:

```env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://wbbvet_user:password@cluster0.xxxxx.mongodb.net/wbbvet?retryWrites=true&w=majority
CLIENT_URL=https://wbbvet.example.edu
API_PUBLIC_URL=https://wbbvet.example.edu

JWT_ACCESS_SECRET=<64+ random hex characters>
JWT_REFRESH_SECRET=<different 64+ random hex characters>
ACCESS_TOKEN_TTL=30m
REFRESH_TOKEN_TTL=7d
COOKIE_SECURE=true
COOKIE_SAME_SITE=lax

STORAGE_DRIVER=cloudinary
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=your-api-secret
CLOUDINARY_FOLDER=wbbvet
MAX_UPLOAD_MB=10

SEED_ADMIN_NAME=Registrar
SEED_ADMIN_EMAIL=admin@wbbvet.example.edu
SEED_ADMIN_PASSWORD=<strong password>
PUBLIC_RESULTS_ENABLED=true
```

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Protect the env file and create the uploads directory:

```bash
chmod 600 .env
mkdir -p uploads && chown -R wbbvet:wbbvet uploads
```

### PM2 process file

Create `/var/www/wbbvet/backend/ecosystem.config.cjs`:

```js
module.exports = {
  apps: [
    {
      name: 'wbbvet-api',
      script: 'src/server.js',
      cwd: '/var/www/wbbvet/backend',
      instances: 1,                 // keep 1 instance (in-memory grade cache, rate limits)
      exec_mode: 'fork',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '400M',
      out_file: '/var/log/wbbvet/api-out.log',
      error_file: '/var/log/wbbvet/api-error.log',
      time: true,
    },
  ],
};
```

```bash
sudo mkdir -p /var/log/wbbvet && sudo chown wbbvet:wbbvet /var/log/wbbvet
sudo -u wbbvet pm2 start ecosystem.config.cjs
sudo -u wbbvet pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u wbbvet --hp /var/www/wbbvet
```

Check it is running:

```bash
curl http://127.0.0.1:5000/api/health
```

> The API only listens on port 5000 and is reached through Nginx; do not expose port 5000 in the firewall.

---

## 6. Build and deploy the frontend

On the server (or on your build machine, then copy `dist/`):

```bash
cd /var/www/wbbvet/frontend
npm ci
printf 'VITE_API_URL=/api\n' > .env.production
npm run build
```

The production bundle is written to `/var/www/wbbvet/frontend/dist`. Nginx serves this directory directly.

> `VITE_API_URL` is baked in at build time. Keep it as `/api` when the frontend and API share a domain
> through Nginx. Only change it if the API lives on a different origin (see section 10).

---

## 7. Configure Nginx

Create `/etc/nginx/sites-available/wbbvet`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name wbbvet.example.edu;

    root /var/www/wbbvet/frontend/dist;
    index index.html;

    # Allow large uploads (must be >= MAX_UPLOAD_MB)
    client_max_body_size 15m;

    # Security headers (API also sets Helmet headers)
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml font/woff2;

    # Long-term caching for hashed build assets
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # Static files shipped from /public (logo etc.)
    location ~* \.(?:png|jpg|jpeg|webp|svg|ico|woff2?)$ {
        expires 30d;
        add_header Cache-Control "public";
        try_files $uri =404;
    }

    # API reverse proxy
    location /api/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
    }

    # Locally stored uploads (only needed when STORAGE_DRIVER=local)
    location /uploads/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        expires 7d;
    }

    # React Router — every unknown path serves index.html
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Enable and reload:

```bash
sudo ln -s /etc/nginx/sites-available/wbbvet /etc/nginx/sites-enabled/wbbvet
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

---

## 8. Enable HTTPS

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d wbbvet.example.edu --redirect --agree-tos -m admin@wbbvet.example.edu
sudo systemctl status certbot.timer    # automatic renewal
```

Certbot rewrites the Nginx config to listen on 443 and redirect HTTP → HTTPS. Verify:

- `https://wbbvet.example.edu` loads the public website.
- `https://wbbvet.example.edu/api/health` returns `{"success":true,...}`.
- Sign in at `/admin/login` — the browser should show `Secure; HttpOnly; SameSite=Lax` cookies.

> `COOKIE_SECURE=true` requires HTTPS. Make sure `CLIENT_URL` and `API_PUBLIC_URL` use `https://`.

---

## 9. Database seeding in production

Run once, from `/var/www/wbbvet/backend`:

```bash
sudo -u wbbvet npm run seed
```

This creates the grading scale, website pages, important links and the Super Admin account from
`SEED_ADMIN_*`. **Do not run `npm run seed:demo` in production.**

After seeding, open `https://wbbvet.example.edu/admin/login`, sign in with the seeded Super Admin, change
the password under **My Profile**, and then build out real content (courses, centres, subjects, staff
accounts, notices, documents, pages).

---

## 10. Alternative: separate frontend and API hosts

> **Vercel + Render:** a complete, step-by-step guide with exact settings, environment variables,
> CORS/cookie configuration and verification commands is in
> [`DEPLOYMENT_VERCEL_RENDER.md`](DEPLOYMENT_VERCEL_RENDER.md).

You can host the static frontend on a CDN (Netlify, Vercel, CloudFront, GitHub Pages) and the API on a
separate host (Render, Railway, Fly.io, a VPS). In that case:

**Backend**

```env
CLIENT_URL=https://www.wbbvet.example.edu       # exact frontend origin (no trailing slash)
API_PUBLIC_URL=https://api.wbbvet.example.edu
COOKIE_SECURE=true
COOKIE_SAME_SITE=none                            # required for cross-site cookies
```

- The frontend origin must match `CLIENT_URL` exactly (CORS allow-list + credentials).
- Both sites must use HTTPS, otherwise `SameSite=None; Secure` cookies are rejected by browsers.

**Frontend**

Build with the full API URL:

```env
VITE_API_URL=https://api.wbbvet.example.edu/api
```

```bash
npm run build
```

Deploy `frontend/dist` to your static host with an SPA fallback (`/* → /index.html`, status 200).
`public/_redirects` (Netlify) or `vercel.json` rewrites can be used for this. Student photos and locally
stored uploads resolve against `API_PUBLIC_URL`, so they keep working across origins.

> Cross-site cookies are increasingly restricted by browsers (Safari ITP, Chrome third-party cookie
> changes). The same-origin Nginx setup in sections 7–8 is strongly recommended for production.

---

## 11. Updates and rollbacks

```bash
cd /var/www/wbbvet
git pull                     # or rsync the new release

# Backend
cd backend
npm ci --omit=dev
sudo -u wbbvet pm2 reload wbbvet-api
curl -s http://127.0.0.1:5000/api/health

# Frontend
cd ../frontend
npm ci
npm run build
sudo nginx -t && sudo systemctl reload nginx
```

- Nginx serves the new `dist/` immediately; hashed assets are immutable so users do not see stale JS.
- Database schema changes should be backward compatible. Take a backup/snapshot before deploying major
  releases.
- **Rollback:** check out the previous release (`git checkout <previous-tag>`), rebuild, and
  `pm2 reload wbbvet-api`. Restore the database from backup only if a migration requires it.

---

## 12. Monitoring, logs and backups

| What | Where / how |
| --- | --- |
| API process | `pm2 status`, `pm2 logs wbbvet-api`, `/var/log/wbbvet/api-*.log` |
| Nginx access/error | `/var/log/nginx/access.log`, `/var/log/nginx/error.log` |
| Application audit trail | Admin → **Activity Logs** (`activitylogs` collection) |
| Database backups | Atlas continuous/cloud backups, or scheduled `mongodump` via cron |
| Uploads backup | Cloudinary (managed) or snapshot/rsync `backend/uploads` |
| Uptime | External monitor on `GET /api/health` (expects HTTP 200) |

Simple health-check cron (optional):

```bash
*/5 * * * * curl -fsS https://wbbvet.example.edu/api/health >/dev/null || echo "API down" | mail -s "WBBVET API down" admin@wbbvet.example.edu
```

---

## 13. Production security checklist

- [ ] `NODE_ENV=production`, `COOKIE_SECURE=true`, HTTPS enforced with auto-renewing certificates.
- [ ] Long random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`; `backend/.env` permissions `600`.
- [ ] Default Super Admin password changed; demo accounts/data absent.
- [ ] MongoDB Atlas user has least privilege; network access restricted to the server IP.
- [ ] Cloudinary credentials stored only in `backend/.env` (never in the frontend).
- [ ] Server firewall allows only SSH, HTTP and HTTPS; port 5000 is not publicly reachable.
- [ ] Unique indexes verified in MongoDB.
- [ ] Database and uploads backups scheduled and restore tested.
- [ ] `npm test` passes for the release being deployed.
- [ ] **Email delivery:** no SMTP provider is bundled. The forgot-password flow logs reset links on the
      server (and only returns them in non-production). Before relying on self-service password resets,
      integrate an email provider in `backend/src/controllers/authController.js` (`forgotPassword`).
- [ ] Optional: lower `authLimiter` / `publicResultLimiter` thresholds in `backend/src/middleware/rateLimit.js`
      if you expect heavy traffic or abuse; `trust proxy` is already enabled so client IPs are read correctly
      behind Nginx.
