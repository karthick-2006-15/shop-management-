# FlareLax Deployment & Backup Guide — Thangadurai Shop Manager

This guide covers deploying **Thangadurai Bakery – Shop Manager** on **FlareLax** with **MongoDB Atlas**.

---

## 1. FlareLax Compatibility Overview

FlareLax supports two Node.js/React deployment models:

1. **FlareLax App Hosting (GitHub-integrated PaaS)**:
   - Supports Node.js, React, and Static Sites directly from GitHub with custom build/start commands, environment variables, preview URLs, custom domains, and automatic HTTPS/SSL.
   - **Frontend (`frontend/`)** can run either as a static Vite build (`dist/`) or via its built-in zero-dependency SPA server (`frontend/server.mjs` via `npm start`) for guaranteed React Router fallback on route refresh and strict PWA cache headers (`sw.js` / `manifest.webmanifest`).
   - **Backend (`backend/`)** compiles TypeScript (`npm run build`) and runs `node dist/server.js` (`npm start`).
2. **FlareLax Cloud / Ryzen VPS (Ubuntu/Debian Linux)**:
   - Full root SSH access using Node.js 20+, PM2 (`deploy/ecosystem.config.cjs`), Nginx (`deploy/nginx-flarelax-vps.conf.example`), and Certbot (Let's Encrypt SSL).

> **Note on Monorepo Root Directory**: If your FlareLax App Hosting dashboard supports a Root/Base Directory field, set `frontend` for the Frontend app and `backend` for the Backend app. If it runs commands from the repository root, use `npm --prefix frontend ...` and `npm --prefix backend ...` commands shown below.

---

## 2. Database Setup (MongoDB Atlas — Production)

1. Create a dedicated **production** cluster/database in [MongoDB Atlas](https://www.mongodb.com/atlas) (separate from any development database).
2. Create a database user with strong credentials and read/write permissions only on `thangadurai_shop_manager`.
3. Configure **Network Access** in MongoDB Atlas:
   - On **FlareLax VPS**: add your FlareLax VPS dedicated IPv4 address.
   - On **FlareLax App Hosting**: add FlareLax's outbound IP addresses (available from FlareLax Support / dashboard) or use restricted TLS + strong DB credentials if dynamic outbound IPs are used.
4. Copy your production connection string (`MONGODB_URI`).

### Database Backup & Restore Strategy

- **Automated Backups**: Enable Atlas Cloud Backups / automated snapshots on your production cluster (or schedule encrypted `mongodump` exports to off-site storage if using M0).
- **Manual Backup**:
  ```bash
  mongodump --uri="$MONGODB_URI" --out="./backups/$(date +%Y-%m-%d)"
  ```
- **Manual Restore**:
  ```bash
  mongorestore --uri="$MONGODB_URI" --drop "./backups/2026-12-20"
  ```
- **Accounting Archival**: Export monthly `.xlsx` and `.pdf` reports from the **Reports** page regularly.

---

## 3. Deploying on FlareLax App Hosting

You can deploy either as **One Single Full-Stack Node.js App** (simplest — avoids CORS & separate API domains) or **Two Separate Apps** (Frontend + Backend).

### Option 1: Single Full-Stack App on FlareLax (Recommended if deploying 1 app at `shop-management.flarelax.space`)

The root [package.json](../package.json) builds both `backend` and `frontend`, and Express serves `frontend/dist` for all non-`/api` routes:

- **Build Command**: `npm run build`
- **Start Command**: `npm start`
- **Environment Variables**:
  - `NODE_ENV=production`
  - `MONGODB_URI=<your-production-mongodb-atlas-uri>`
  - `JWT_SECRET=<random-32+-char-secret>`
  - `JWT_EXPIRES_IN=7d`
  - `FRONTEND_URL=https://shop-management.flarelax.space`
  - `SEED_OWNER_NAME=Thangadurai`
  - `SEED_OWNER_USERNAME=owner`
  - `SEED_OWNER_PASSWORD=<strong-initial-password>`
- Run `npm run seed` once (or `npm --prefix backend run seed`) to create the owner user in MongoDB Atlas.

### Option 2: Two Separate Apps on FlareLax (`your-domain.com` + `api.your-domain.com`)

### A. Backend Service (`api.your-domain.com`)

1. Connect your GitHub repository in the **FlareLax Client Area** → App Hosting (branch: `main`).
2. Configure Root Directory (if supported) to `backend`:
   - **Build Command**: `npm install --include=dev && npm run build`
     *(If FlareLax runs from repo root: `npm --prefix backend install --include=dev && npm --prefix backend run build`)*
   - **Start Command**: `npm start`
     *(If FlareLax runs from repo root: `npm --prefix backend start`)*
   - **Health Check Path**: `/api/health`
3. Configure **Environment Variables** in FlareLax:
   - `NODE_ENV=production`
   - `PORT=5000` *(or leave FlareLax's assigned port if injected automatically)*
   - `MONGODB_URI=<your-production-mongodb-atlas-uri>`
   - `JWT_SECRET=<random-64-char-secret>`
   - `JWT_EXPIRES_IN=7d`
   - `FRONTEND_URL=https://your-domain.com`
   - `SEED_OWNER_NAME=Thangadurai`
   - `SEED_OWNER_USERNAME=owner`
   - `SEED_OWNER_PASSWORD=<strong-initial-password>`
4. Deploy and verify `GET https://<backend-preview-or-domain>/api/health` returns:
   `{"success":true,"data":{"status":"ok","database":"connected",...}}`
5. Seed the initial owner user **once** (via FlareLax shell/console or locally pointing `MONGODB_URI` to production Atlas):
   ```bash
   cd backend
   npm run seed
   ```
   Log in immediately as `owner` and change the password in **Profile & Settings**.

### B. Frontend App (`your-domain.com`)

1. Create a second App Hosting project in FlareLax connected to the same GitHub repository (branch: `main`), root directory `frontend`:
   - **Build Command**: `npm install --include=dev && npm run build`
     *(From repo root: `npm --prefix frontend install --include=dev && npm --prefix frontend run build`)*
   - **Start Command** (for Node/SPA mode using `frontend/server.mjs`): `npm start`
     *(From repo root: `npm --prefix frontend start`)*
   - **Static Output Directory** (if using FlareLax Static Site mode instead of `npm start`): `dist` *(ensure SPA rewrite fallback to `index.html` is enabled in FlareLax / server config so refreshing routes like `/income` or `/closing` works)*.
2. Configure **Environment Variables** in FlareLax **before** building (Vite embeds `VITE_*` at build time):
   - `VITE_API_BASE_URL=https://api.your-domain.com/api`
   - `PORT=3000` *(if running `frontend/server.mjs`)*

---

## 4. Alternative: Deploying on FlareLax Cloud / Ryzen VPS

1. SSH into your FlareLax VPS, install Node.js 20+, Nginx, Certbot, and PM2 (`npm i -g pm2`).
2. Clone the repository into `/var/www/shop-manager`.
3. Create `backend/.env` and `frontend/.env` from `.env.example` files with production values.
4. Build both apps:
   ```bash
   cd /var/www/shop-manager/backend && npm install --include=dev && npm run build && npm run seed
   cd /var/www/shop-manager/frontend && npm install --include=dev && npm run build
   ```
5. Start services with PM2:
   ```bash
   cd /var/www/shop-manager
   pm2 start deploy/ecosystem.config.cjs
   pm2 save
   pm2 startup
   ```
6. Copy `deploy/nginx-flarelax-vps.conf.example` to `/etc/nginx/sites-available/shop-manager`, replace domain names, enable the site, and provision SSL:
   ```bash
   sudo certbot --nginx -d your-domain.com -d api.your-domain.com
   ```

---

## 5. Custom Domains, DNS & SSL/HTTPS

1. In the **FlareLax Dashboard**, attach your custom domains:
   - Frontend: `https://your-domain.com`
   - Backend: `https://api.your-domain.com`
2. Obtain the **actual DNS target values** (`A` record IPv4 or `CNAME` target) shown inside your FlareLax Client Area (never guess DNS values).
3. Add those records at your domain registrar / DNS provider.
4. Confirm SSL/HTTPS certificates are active on both domains and verify `FRONTEND_URL=https://your-domain.com` matches the exact frontend origin (`https://`, no trailing slash).

---

## 6. Post-Deployment Verification Checklist

1. `https://your-domain.com` loads over HTTPS with no mixed-content errors.
2. Refreshing `https://your-domain.com/income`, `/expenses`, `/bills`, `/reports`, `/closing`, and `/settings` loads cleanly without 404s.
3. `GET https://api.your-domain.com/api/health` returns `200 OK` with `"database": "connected"` and no exposed secrets.
4. Owner login and Staff login both work; Staff cannot access `/bills`, `/reports`, `/closing`, `/users`, or `/audit` (`403`).
5. Income, Expense, Credit repayment, Monthly Bill payment, Daily Closing, and Reports persist in MongoDB Atlas across redeployments.
6. PWA installs cleanly on Android/iOS/Desktop and shows `Thangadurai Shop Manager`.
