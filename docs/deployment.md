# CIVIIC Production Deployment Guide

This guide covers the production deployment architecture, security configuration, operational limits, and verification steps for **CIVIIC**.

---

## 1. System Architecture

CIVIIC uses a decoupled MERN + TypeScript architecture:

- **Frontend (`client/`)**: React 19 + TypeScript + Vite + Tailwind CSS + Leaflet (`react-leaflet`) deployed as a static SPA (recommended: **Vercel**).
- **Backend (`server/`)**: Node.js + Express + TypeScript REST & SSE API server deployed as a persistent Node.js web service (recommended: **Render** — single instance).
- **Database**: **MongoDB Atlas** (Replica Set M0/M10+; transactions require replica set support, which Atlas provides).
- **Maps & Geocoding**: Leaflet + OpenStreetMap tiles + backend Nominatim proxy (`/api/v1/geocoding`).
- **Media Storage**: Abstracted via `StorageProvider` (`server/src/services/storage.ts`). Currently configured with `LocalDiskStorageProvider` (ephemeral on most PaaS containers unless backed by a persistent disk or object storage).
- **Email (Deferred)**: Nodemailer SMTP integration (`server/src/services/emailService.ts`) — optional and currently on hold.

---

## 2. Frontend Hosting Instructions (Vercel)

- **Root Directory**: `client`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Node.js Version**: `20.x` or `22.x`
- **Environment Variables**:
  - `VITE_APP_NAME=CIVIIC`
  - `VITE_API_BASE_URL=/api/v1` (recommended when using Vercel rewrites) or `https://api.yourdomain.com/api/v1`

### Same-Origin Rewrite (Recommended for `SameSite=Lax` Refresh Cookies)
To keep `civiic_refresh` as `SameSite=Lax; HttpOnly; Secure` across Vercel and Render without weakening CSRF protection, `client/vercel.json` is configured with rewrites for `/api/:path*`, `/uploads/:path*`, and SPA fallback `/(.*)`. Replace `YOUR_RENDER_BACKEND_URL.onrender.com` in `client/vercel.json` with your deployed Render backend URL, and set `CLIENT_ORIGIN` on Render to your Vercel frontend origin.

---

## 3. Backend Hosting Instructions (Render)

- **Blueprint**: `render.yaml` at the repository root configures the `civiic-api` web service, `/api/v1/health/ready` health check, and a 1 GB Persistent Disk mounted at `/var/data/civiic/uploads`.
- **Root Directory**: `server`
- **Build Command**: `npm ci && npm run build`
- **Start Command**: `npm run start` (`node dist/index.js`)
- **Instance Count**: **1 instance** (required for in-memory SSE `notificationStreamManager` and in-memory Nominatim rate limiter/cache).
- **Trust Proxy**: Automatically enabled (`app.set('trust proxy', 1)`) when `NODE_ENV=production`.
- **Graceful Shutdown**: Handles `SIGINT`/`SIGTERM`, closes active SSE streams, closes HTTP server, and disconnects Mongoose cleanly (with a 10-second force-exit guard).

---

## 4. MongoDB Atlas Configuration

1. Create a dedicated production cluster/database in MongoDB Atlas (replica set enabled for atomic vote transactions).
2. Create a least-privilege database user (`readWrite` on the CIVIIC database only).
3. Restrict **Network Access** to your backend host's outbound IP addresses (never `0.0.0.0/0` in production if static outbound IPs are available).
4. Ensure Mongoose indexes are built on startup/deployment (`User`, `Department`, `Issue`, `Comment`, `Vote` compound unique `{ issueId, voterId }`, `Notification` compound `{ userId, eventKey }` / `{ userId, isRead, createdAt }`, `AuditLog`, and `RefreshSession` TTL index on `expiresAt`).
5. **Immediate Password Rotation Steps**:
   - In MongoDB Atlas -> **Database Access**, edit the previously exposed development user (or delete it and create a fresh dedicated `civiic_app` user with `readWrite` on the `civiic` database only).
   - Generate a new strong password and update `MONGODB_URI` in `server/.env` (locally) and in Render's secret manager.
   - Verify connectivity via `GET /api/v1/health/ready` -> `200 OK`.

---

## 5. Environment-Variable Checklist

Never commit `.env` files or real credentials. Set all values in the hosting provider's secret manager.

### Backend (`server`)
| Variable | Required | Production Value / Rule |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production` |
| `PORT` | Yes | Provided by host (e.g. `5000` or `10000`) |
| `CLIENT_ORIGIN` | Yes | Exact HTTPS origin of frontend (e.g. `https://civiic.yourdomain.com`) |
| `MONGODB_URI` | Yes | `mongodb+srv://...` Atlas URI with dedicated prod credentials |
| `JWT_SECRET` | Yes | Cryptographically random string, minimum 32 chars (placeholder values rejected) |
| `GEOCODING_BASE_URL` | No | Defaults to `https://nominatim.openstreetmap.org` |
| `GEOCODING_USER_AGENT` | No | Defaults to `CIVIIC/1.0 (civic-issue-reporting)` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | No (Deferred) | Leave unset while email delivery is on hold |

### Frontend (`client`)
| Variable | Required | Production Value / Rule |
| --- | --- | --- |
| `VITE_APP_NAME` | No | `CIVIIC` |
| `VITE_API_BASE_URL` | Yes | `/api/v1` (with proxy/rewrite) or `https://api.yourdomain.com/api/v1` |

---

## 6. Persistent Image Storage Requirements

- `LocalDiskStorageProvider` stores Sharp-sanitized images in `UPLOADS_DIR` (defaults to `server/uploads/`).
- **Important**: Default Render/container filesystems are **ephemeral** — uploaded images are lost on redeploy or container restart.
- **Production Configuration**: `render.yaml` mounts a Render Persistent Disk at `/var/data/civiic/uploads` and sets `UPLOADS_DIR=/var/data/civiic/uploads`, preserving `/uploads/<filename>` URLs across restarts and redeploys. Alternatively, implement an S3 / Cloudflare R2 `StorageProvider` using `server/src/services/storage.ts`.

---

## 7. Leaflet & OpenStreetMap Tile-Provider Configuration

- CIVIIC uses Leaflet with `https://tile.openstreetmap.org/{z}/{x}/{y}.png` and required OpenStreetMap attribution.
- Public OSM tile servers are subject to the [OSMF Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) and are not intended for heavy commercial/production traffic.
- If traffic grows, replace `OSM_TILE_URL` in `client/src/utils/leafletSetup.ts` with a commercial/hosted OSM tile provider (e.g. MapTiler, Stadia Maps, Thunderforest) or self-hosted tile server.

---

## 8. Nominatim Usage Limitations

- Backend `/api/v1/geocoding` enforces Nominatim's **1 request/second** policy globally via an in-memory serialized queue + 10-minute cache + custom `User-Agent`, with explicit search only (no autocomplete).
- **Single-instance limitation**: Because the rate limiter and cache are in-memory, scaling beyond 1 backend instance requires moving the rate limiter and cache to Redis or switching `GEOCODING_BASE_URL` to a dedicated commercial/self-hosted geocoding service.

---

## 9. SSE Hosting Requirements

- `GET /api/v1/notifications/stream` uses Server-Sent Events (`text/event-stream`, `X-Accel-Buffering: no`) with 25-second heartbeats and automatic client reconnect.
- Hosting must support long-lived HTTP streaming connections without buffering or aggressive <30s idle timeouts (Render Web Services support this; serverless functions like Vercel Functions do not).
- `notificationStreamManager` stores connections in memory; if scaling horizontally to multiple backend instances, introduce Redis Pub/Sub to fan out events across instances.

---

## 10. CORS & Cookie Configuration

- CORS is locked to `env.CLIENT_ORIGIN` with `credentials: true`.
- Refresh cookies use `httpOnly: true`, `secure: true` (in production), `sameSite: 'lax'`, `path: '/api/v1/auth'`, and 7-day expiry.
- CSRF protection (`verifyCookieOrigin`) validates `Origin` and `Referer` headers against `env.CLIENT_ORIGIN` on cookie-based state-changing routes.
- **Important**: If frontend and backend are hosted on *different* apex domains without a rewrite proxy, `SameSite=Lax` cookies will not be sent cross-site; deploy with a same-site domain/subdomain or Vercel rewrite proxy.

---

## 11. Health-Check Configuration

- **Liveness Probe**: `GET /api/v1/health/live` -> `200 OK`
- **Readiness Probe**: `GET /api/v1/health/ready` -> `200 OK` when MongoDB is connected, `503 Service Unavailable` when disconnected.
- **General Health**: `GET /api/v1/health` -> reports `service`, `environment`, `database` (`connected`/`disconnected`), and `timestamp` without exposing credentials.

---

## 12. Deployment Verification

1. Verify `GET /api/v1/health/ready` returns `200` with `"database": "connected"`.
2. Create initial Admin using `npm --prefix server run admin:create` (or verify existing Admin login).
3. Test Citizen registration/login, complaint submission with image upload & Leaflet location picker, Admin assignment, Staff status update, SSE real-time notification, and Profile/Password update.

---

## 13. Rollback Instructions

1. In Render / Vercel, trigger **Rollback to Previous Deploy** for the affected service.
2. Because Milestone/Phase 5 introduced no breaking MongoDB schema changes, rolling back the application container is safe without database downtime.

---

## 14. Backup & Recovery Recommendations

- Enable **MongoDB Atlas Continuous Cloud Backups** (or scheduled snapshots on M10+ clusters) with point-in-time recovery.
- Regularly verify restore drills into a staging cluster before relying on backups.
- Back up persistent image storage (Persistent Disk snapshots or S3/R2 bucket versioning).

---

## 15. Deferred SMTP Integration Steps

Outbound email delivery is implemented in `server/src/services/emailService.ts` and remains safely disabled while SMTP variables are unset. When ready to enable:
1. Provision a transactional SMTP provider (e.g., Resend, Postmark, SendGrid, AWS SES).
2. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` in the backend environment.
3. Restart the backend and verify complaint creation, assignment, status update, and resolution email delivery.
