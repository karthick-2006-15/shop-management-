# Deployment & Backup Guide

## 1. Database Setup (MongoDB Atlas)

1. Create a free or dedicated cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write access to `thangadurai_shop_manager`.
3. Configure Network Access (allow Render outbound IPs or `0.0.0.0/0` with strong username/password).
4. Copy the connection string:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/thangadurai_shop_manager?retryWrites=true&w=majority`

### Database Backup Strategy

- **MongoDB Atlas Automated Backups**: Enable Continuous Backup / Cloud Backups in Atlas (or daily snapshot schedule on M10+ clusters; on M0 free tier, schedule weekly `mongodump` exports from a secure workstation or GitHub Actions cron).
- **Manual Backup Command**:
  ```bash
  mongodump --uri="$MONGODB_URI" --out="./backups/$(date +%Y-%m-%d)"
  ```
- **Manual Restore Command**:
  ```bash
  mongorestore --uri="$MONGODB_URI" --drop "./backups/2026-12-20"
  ```
- **Report Exports**: Owners can also export monthly Excel (`.xlsx`) and PDF reports from the **Reports** page for offline archival.

---

## 2. Backend Deployment (Render)

1. Push the repository to GitHub/GitLab.
2. In Render, click **New → Blueprint** and select the repo (uses `render.yaml`), or create a **Web Service** manually:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Set Environment Variables in Render:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your-atlas-connection-string>`
   - `JWT_SECRET=<random-64-char-hex-string>`
   - `JWT_EXPIRES_IN=7d`
   - `CORS_ORIGIN=https://<your-frontend-domain>`
   - `SEED_OWNER_NAME=Thangadurai`
   - `SEED_OWNER_USERNAME=owner`
   - `SEED_OWNER_PASSWORD=<strong-initial-password>`
4. After the first deploy, open the Render Shell (or run locally against `MONGODB_URI`) and run:
   ```bash
   npm run seed
   ```
   Sign in immediately and change the owner password in **Profile & Settings**.

---

## 3. Frontend Deployment (Netlify or Vercel)

### Option A: Vercel
1. Import the repo in Vercel and set **Root Directory** to `frontend`.
2. Framework Preset: **Vite**.
3. Build Command: `npm run build` | Output Directory: `dist`.
4. Add Environment Variable:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
5. `frontend/vercel.json` handles client-side React Router rewrites automatically.

### Option B: Netlify
1. Import the repo in Netlify with **Base directory**: `frontend`.
2. Build command: `npm run build` | Publish directory: `dist`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
4. `frontend/public/_redirects` handles SPA routing automatically.

---

## 4. Installing as a Mobile / Desktop App (PWA)

- **Android (Chrome)**: Open the deployed URL → tap the browser menu (`⋮`) → **Install app** / **Add to Home screen**.
- **iPhone (Safari)**: Open the URL in Safari → tap **Share** → **Add to Home Screen**.
- **Desktop (Chrome / Edge)**: Click the install icon in the address bar.
