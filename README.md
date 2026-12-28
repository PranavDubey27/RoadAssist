# RoadAssist

RoadAssist is an intelligent pothole detection and road safety platform combining on-device computer vision (YOLO11n ONNX + OpenCV.js), GPS route mapping (Leaflet + OSRM), live camera auto-reporting, voice hazard alerts, report analytics, and an admin contact inbox backed by Neon PostgreSQL.

## Features

- **Landing Page (`/`)**: Full-width black/white/yellow UI with a split chrome-**R** cinematic intro (`roadassist-intro.js`), live 3D Mercedes-Benz GLS 580 pothole avoidance scene (Three.js, `Showroom`/`Chase`/`Low` views, clearly labeled simulated telemetry).
- **Dashboard (`/dashboard`)**: Real Neon PostgreSQL KPIs (`Total`, `Needs review`, `Verified`, `Resolved`), interactive Leaflet road network map, open reports, 7-day timeline, quick actions, and recent activity.
- **Pothole Detection (`/detection`)**: Upload road images or videos, load a sample frame, run local YOLO11n inference, inspect bounding boxes/confidence/size, and save confirmed detections.
- **Live Camera (`/camera`)**: Real-time camera stream with corner-bracket overlay, inference ms telemetry, GPS lock, **Auto-save** (`>=35%`, 2+ frames, 20 m dedup), **Auto-remove fixed** (8 clear frames within 25 m), activity log, and track cleanup on exit.
- **Live Map (`/map`)**: Full Leaflet navigation workspace with `Satellite`/`Street`/`Night` layers, search, GPS locate, OSRM routes, 150 m route hazards, voice guidance, and inline Car Camera dock.
- **3D Scanner (`/scanner`)**: Interactive 360° Three.js Mercedes-Benz GLS 580 & pothole inspection view.
- **Detection Reports (`/reports`)**: Search, status filters, evidence photo viewer, full report modal (GPS accuracy + compressed photo ≤ 500 KB), and status updates (`Needs review`, `Verified`, `Resolved`, `Rejected`).
- **Driver Alerts (`/alerts`)**: Toggle spoken warnings (`en-IN`), choose advance distance (`100 m`, `150 m`, `200 m`), and test voice/visual warnings.
- **Analytics (`/analytics`)**: Real database totals, 7-day trend chart, severity distribution, average confidence, and resolution rate.
- **Contact (`/contact`) & Admin Inbox (`/inbox`)**: Public contact form with honeypot spam protection and rate limiting; admin-only inbox checking DB `role = 'admin'` on every API request.
- **Auth (`/login`)**: Email/password (`scrypt` + signed `HttpOnly` cookies) and Google OAuth 2.0 (`google-auth-library`).

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript ES modules, Leaflet, Three.js, ONNX Runtime Web, OpenCV.js
- **Backend**: Node.js (`server.mjs`), Vercel-compatible serverless handlers in `/api`
- **Database**: Neon PostgreSQL (`@neondatabase/serverless`)

## Environment Setup

1. Copy `.env.example` to `.env` (never commit `.env`):
   ```env
   DATABASE_URL=postgresql://USER:PASSWORD@HOST/neondb?sslmode=require
   AUTH_SECRET=replace-with-a-long-random-secret
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   GOOGLE_REDIRECT_URI=http://localhost:3003/auth/google/callback
   PORT=3003
   ```
2. Apply `db/schema.sql` in Neon SQL Editor (handlers also run safe `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` migrations without overwriting data).

## Google OAuth Setup

1. In [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **OAuth consent screen**, configure `RoadAssist` with scopes `openid`, `email`, `profile` and add test users if in Testing mode.
2. Under **Credentials** → **Create Credentials** → **OAuth client ID** → **Web application**:
   - **Authorized JavaScript origins**: `http://localhost:3003`
   - **Authorized redirect URIs**: `http://localhost:3003/auth/google/callback`
3. Paste the Client ID and Client Secret into `.env`. *(Email/password login continues to work even if Google OAuth credentials are empty.)*

## Promoting an Account to Admin (Neon SQL Editor)

New registrations always default to `role = 'operator'`. To grant a user access to `/inbox`, replace the email with your own registered account in Neon SQL Editor, run the query, and then **log out and log back in**:

```sql
UPDATE users
SET role = 'admin', updated_at = NOW()
WHERE LOWER(email) = LOWER('your-email@example.com')
RETURNING email, role;
```

## Run Locally on Windows

```powershell
npm install
npm run dev
```

Open **http://localhost:3003**.

## Deployment Notes

### Option A: Cloudflare Workers (Wrangler)

1. Build the Workers static assets bundle (`dist-assets/`):
   ```powershell
   npm run build
   ```
2. Test locally with Wrangler:
   ```powershell
   npx wrangler dev --port 8787
   ```
   *(For local Wrangler secrets, create a `.dev.vars` file—ignored by Git—with `DATABASE_URL`, `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI`.)*
3. Configure production secrets in Cloudflare:
   ```powershell
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put AUTH_SECRET
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   npx wrangler secret put GOOGLE_REDIRECT_URI
   ```
   Set `GOOGLE_REDIRECT_URI` to `https://<your-worker-subdomain>.workers.dev/auth/google/callback` (and add it to Google Cloud Console).
4. Deploy:
   ```powershell
   npm run cf:deploy
   ```

### Option B: Vercel

- Deploy directly on Vercel (`vercel.json` configures API functions and clean multi-page rewrites).
- Set `DATABASE_URL`, `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and production `GOOGLE_REDIRECT_URI` (`https://your-domain/auth/google/callback`) in Vercel Environment Variables.
- Keep `.env`, `.env.*`, `.dev.vars`, `node_modules/`, `dist-assets/`, `.wrangler/`, `.roadassist-local-users.json`, and `*.log` out of Git (configured in `.gitignore`).
