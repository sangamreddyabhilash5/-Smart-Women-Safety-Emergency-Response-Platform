# SafeHer – Smart Women Safety & Emergency Response Platform

<p align="center">
  <strong>Full-Stack, Offline-First Women Safety, Live Location Sharing, Smart Journey Monitoring &amp; Emergency Response Web Application</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white" alt="Node.js Express" />
  <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white" alt="MongoDB Atlas" />
  <img src="https://img.shields.io/badge/Socket.IO-Real--Time-010101?logo=socketdotio" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/PWA-Offline%20Ready-7E22CE" alt="PWA Offline Ready" />
</p>

> **Important Safety Notice:** SafeHer is a web-based emergency assistance platform. It does **NOT** automatically dispatch police, ambulance, or government emergency services. In immediate danger, call your local emergency number directly (**India:** `112` National Emergency, `181` Women Helpline, `100` Police, `108` Ambulance).

---

## Table of Contents

- [Project Objectives](#project-objectives)
- [Live Deployment & Repository](#live-deployment--repository)
- [Technology Stack](#technology-stack)
- [Key Features](#key-features)
- [Architecture & Folder Structure](#architecture--folder-structure)
- [Local Setup & Installation](#local-setup--installation)
- [Environment Variables & External APIs](#environment-variables--external-apis)
- [API Documentation](#api-documentation)
- [Testing & Verification](#testing--verification)
- [Deployment (Vercel + Render + MongoDB Atlas)](#deployment-vercel--render--mongodb-atlas)
- [Honest Limitations of Browser-Based Safety Apps](#honest-limitations-of-browser-based-safety-apps)

---

## Project Objectives

SafeHer is designed as a production-oriented full-stack safety platform that combines:
1. **Immediate Emergency Response:** One-tap SOS incident logging, real-time Gmail alerts, WhatsApp Web/App handoff with live GPS links, direct `tel:` dialing, and optional Twilio Voice/SMS/WhatsApp automation.
2. **Offline-First Resilience:** IndexedDB storage for trusted contacts and queued SOS alerts, cellular SMS composer fallback, installable PWA support, and duplicate-safe reconnection synchronization.
3. **Real-Time Location & Route Intelligence:** Permission-gated GPS tracking via Socket.IO, road routing (km, meters, and minutes-to-reach) via OpenStreetMap + OSRM, and overdue journey monitoring.
4. **Privacy & Security by Design:** `bcryptjs` password hashing, JWT authentication, Zod request validation, role-based access control (`user` vs `admin`), revocable QR cards, and audit logging.

---

## Live Deployment & Repository

- **GitHub Repository:** https://github.com/sangamreddyabhilash5/-Smart-Women-Safety-Emergency-Response-Platform
- **Live Backend API (Vercel Serverless):** https://smart-women-safety-emergency-respon-two.vercel.app
- **Backend Health Check:** https://smart-women-safety-emergency-respon-two.vercel.app/api/health
- **Database:** MongoDB Atlas (`Cluster0`)

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router DOM, React Hook Form, Zod, Axios, Socket.IO Client, Recharts, Lucide React, `qrcode.react` |
| **Maps & Routing** | Leaflet, OpenStreetMap, Nominatim Geocoding, OSRM Road Routing, Overpass API (Nearby Safe Places) |
| **Offline & PWA** | Service Workers (`sw.js`), Web App Manifest (`manifest.json`), IndexedDB, Web Geolocation API, Battery Status API, Web Speech API |
| **Backend** | Node.js, Express.js, TypeScript, MongoDB, Mongoose, Socket.IO, JWT, `bcryptjs`, Zod, Helmet, `express-rate-limit`, Multer, `qrcode` |
| **Notifications & AI** | Nodemailer (SMTP), Twilio REST API (Voice / SMS / WhatsApp), Firebase Cloud Messaging (optional), Gemini / OpenAI API + built-in multilingual fallback |
| **Testing** | Vitest, Supertest, `mongodb-memory-server` |

---

## Key Features

### 1. Authentication & Role-Based Security
- User registration with optional primary emergency contact, 6-digit **Email OTP verification**, login, logout, and **Forgot/Reset Password** via email OTP.
- `bcryptjs` password hashing, JWT session tokens, Zod schema validation, Helmet HTTP headers, rate limiting, CORS, and recursive NoSQL operator sanitization.
- Separate `user` and `admin` roles (self-registration never grants admin access).

### 2. Emergency SOS System
- Prominent pulsing **SOS** button with GPS capture, MongoDB incident logging, status lifecycle (`active`, `acknowledged`, `resolved`, `cancelled`), and accidental cancellation confirmation.
- **Multi-channel alerting:** Real-time Socket.IO events, Nodemailer email alerts, **WhatsApp App / WhatsApp Web** handoff with live Google Maps + OpenStreetMap GPS links, direct **Call (`tel:`)** buttons, and optional server-side **Twilio Voice Call, SMS & WhatsApp**.
- Truthful delivery audit: logs `sent`, `failed`, or `not-configured` per channel and explicitly sets `emergencyServicesContacted: false`.

### 3. Offline Emergency Mode & PWA
- Automatic online/offline detection with persistent status banner.
- **IndexedDB** caches trusted contacts, last known GPS coordinates, preferences, and pending SOS events (with a one-click wipe option in Settings).
- **SMS Emergency Fallback (`sms:` URI)** pre-fills contacts, message, and GPS coordinates for user-confirmed cellular sending.
- **Automatic Reconnection Sync:** Uploads queued offline SOS events to `POST /api/sos/sync` with `clientEventId` deduplication so duplicate incidents are never created.

### 4. Live Location, Smart Journey Safety Timer & Nearby Safe Places
- **Live Location (`/location`):** Explicit GPS permission, real-time Socket.IO updates strictly scoped to authorized safety groups, exact distance in **meters/km** and **minutes-to-reach**, plus 30-day TTL location history with manual clear.
- **Smart Journey Monitor & Safety Timer (`/journey`):** Search Start & Destination addresses (or **Use My GPS**), choose `Driving` / `Walking` / `Cycling` to auto-calculate real road distance (`km` / `m`) and `mins` to reach, live countdown safety timer, and automatic **Timer Expired** confirmation modal + overdue alerts to favorite contacts when you don't arrive on time.
- **Nearby Safe Places (`/places`):** Live OpenStreetMap Overpass search for police stations, hospitals, clinics, and pharmacies with meters/minutes-to-reach and live travel mode—clearly separated from unverified community reports.

### 5. Additional Safety Modules
- **AI Safety Assistant (`/ai-assistant`):** Multilingual (**English, Telugu, Hindi**) guidance powered by Gemini/OpenAI when configured, or SafeHer's built-in offline safety playbook.
- **Fake Incoming Call (Global Header, Dashboard & SOS):** Quick caller presets (`Mom`, `Dad`, `Sister`, `Office Manager`), delay timer (`Ring Now`, `5s`, `15s`, `30s`, `1 min`), Web Audio ringtone + vibration, and **Accept / Reject** call screen.
- **Voice-Activated SOS:** Optional browser Speech Recognition phrase trigger with confirmation modal.
- **Community Safety Reports (`/reports`):** Anonymous unsafe-location reporting with map pin & optional photo, moderated by admins before publishing.
- **Revocable Emergency QR Card (`/qr-card`):** Printable QR card exposing only user-selected contacts/medical notes, with LAN-scannable local IP support and one-click token rotation.
- **Emergency Evidence Locker (`/evidence`):** Authenticated file uploads with SHA-256 integrity hashing linked to SOS incidents.
- **Admin Dashboard (`/admin`):** Platform statistics, Recharts analytics, integration health, user/incident/report management, audit logs, and CSV summary export.

---

## Architecture & Folder Structure

```text
safeher/
├── backend/
│   ├── src/
│   │   ├── config/          # env.ts, database.ts (MongoDB Atlas + optional dev memory mode)
│   │   ├── controllers/     # auth, user, contact, group, location, sos, journey, report, qr, evidence, ai, places, admin
│   │   ├── middleware/      # auth (JWT/RBAC), validate (Zod), rateLimit, upload (Multer), errorHandler
│   │   ├── models/          # 13 Mongoose schemas (User, TrustedContact, SafetyGroup, GroupMember, Location, EmergencyIncident, Journey, IncidentReport, Notification, Evidence, EmergencyQR, AuditLog, PlatformSetting)
│   │   ├── routes/          # Express REST routers
│   │   ├── services/        # emailService, telephonyService (Twilio), pushService, notificationService, aiService, placesService, journeyMonitor
│   │   ├── socket/          # JWT-authenticated Socket.IO room manager
│   │   ├── utils/           # errors, sanitize, geo, inviteCode, audit, seed
│   │   ├── validations/     # Zod request schemas
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/               # Vitest + Supertest integration suite
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── public/              # manifest.json, sw.js, icons/safeher-icon.svg
│   ├── src/
│   │   ├── components/      # common, map (Leaflet), sos (FakeCallModal, VoiceSosPanel)
│   │   ├── context/         # AuthContext, OfflineContext, ThemeContext, LanguageContext
│   │   ├── hooks/           # useBattery, useGeolocation
│   │   ├── i18n/            # English, Telugu, Hindi translations
│   │   ├── layouts/         # Responsive AppLayout sidebar & mobile drawer
│   │   ├── pages/           # Landing, auth/, user/, admin/, PublicQrPage
│   │   ├── routes/          # ProtectedRoute (RBAC)
│   │   ├── services/        # api (Axios), socket (Socket.IO Client)
│   │   ├── types/           # Shared TypeScript interfaces
│   │   └── utils/           # offlineDb (IndexedDB), sms & WhatsApp builders, geocoding/OSRM, unit tests
│   ├── vercel.json
│   ├── .env.example
│   └── package.json
├── .vscode/                 # Ready-to-run VS Code tasks
├── render.yaml              # Render backend blueprint
└── package.json             # Root convenience scripts
```

---

## Local Setup & Installation

### 1. Prerequisites
- **Node.js** 18+
- **npm** 9+
- **MongoDB Atlas** URI (or set `USE_MEMORY_DB=true` for zero-setup local testing)

### 2. Configure Environment Variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

In `backend/.env`:
- **Persistent DB (Recommended):** Set `USE_MEMORY_DB=false` and paste your `MONGODB_URI`.
- **Zero-setup Dev DB:** Set `USE_MEMORY_DB=true` (data resets on restart).

### 3. Install Dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 4. Seed Admin Account (Persistent MongoDB Mode)

```bash
npm --prefix backend run seed
```
*(Default seed credentials in `.env.example`: `admin@safeher.local` / `ChangeMe!Admin2026` — change before production.)*

### 5. Run Development Servers

Terminal 1 (Backend on `http://localhost:5000`):
```bash
npm --prefix backend run dev
```

Terminal 2 (Frontend on `http://localhost:5173`):
```bash
npm --prefix frontend run dev
```

*(On Windows PowerShell if `npm.ps1` is restricted by ExecutionPolicy, use `npm.cmd`.)*

---

## Environment Variables & External APIs

All optional external integrations report their true configuration status on `GET /api/health` and the Admin Dashboard:

| Integration | Environment Variables | Behavior Without Keys |
| :--- | :--- | :--- |
| **MongoDB Atlas** | `MONGODB_URI`, `USE_MEMORY_DB=false` | Falls back to in-memory MongoDB only in dev when `USE_MEMORY_DB=true` |
| **Nodemailer SMTP** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Reports `not-configured`; shows dev-only OTP preview outside production |
| **Twilio (Call/SMS/WhatsApp)** | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `TWILIO_WHATSAPP_FROM` | Reports `not-configured`; uses browser `tel:`, `sms:`, and WhatsApp Web/App handoff |
| **Firebase Push (FCM)** | `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` + `VITE_FIREBASE_*` | In-app Socket.IO + Email alerts remain active |
| **AI Assistant** | `GEMINI_API_KEY` or `OPENAI_API_KEY` | Uses built-in multilingual safety knowledge base (`offline-knowledge-base`) |
| **Maps & Routing** | None required | Uses OpenStreetMap, Nominatim, OSRM, and Overpass API directly |

---

## API Documentation

Base URL: `/api`

- **Health:** `GET /health`
- **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/send-verification-otp`, `POST /auth/verify-email`, `POST /auth/forgot-password`, `POST /auth/reset-password`
- **Users:** `GET /users/dashboard`, `PATCH /users/profile`, `POST /users/fcm-token`, `POST /users/battery`
- **Trusted Contacts:** `GET /contacts`, `POST /contacts`, `PUT /contacts/:id`, `PATCH /contacts/:id/verify`, `DELETE /contacts/:id`
- **Safety Groups:** `GET /groups`, `POST /groups`, `POST /groups/join`, `GET /groups/:id/members`, `PATCH /groups/:id/sharing`, `POST /groups/:id/regenerate-code`, `DELETE /groups/:id/members/:userId`, `POST /groups/:id/leave`
- **Locations:** `POST /locations/update`, `PATCH /locations/sharing`, `GET /locations/history`, `DELETE /locations/history`, `GET /locations/shared`
- **SOS & Offline Sync:** `POST /sos`, `POST /sos/sync`, `GET /sos`, `GET /sos/:id`, `PATCH /sos/:id/status`
- **Journeys:** `GET /journeys`, `POST /journeys`, `PATCH /journeys/:id/location`, `POST /journeys/:id/checkin`, `POST /journeys/:id/complete`, `POST /journeys/:id/cancel`
- **Community Reports:** `GET /reports/public`, `GET /reports/:id/image`, `GET /reports/mine`, `POST /reports`
- **Emergency QR:** `GET /qr/public/:token`, `GET /qr/me`, `PUT /qr/me`, `POST /qr/me/rotate`
- **Evidence Locker:** `GET /evidence`, `POST /evidence`, `GET /evidence/:id/download`, `DELETE /evidence/:id`
- **AI & Places:** `POST /ai/chat`, `GET /places/nearby?lat=&lng=&radius=&category=`
- **Notifications:** `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`
- **Admin (RBAC):** `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/:id`, `GET /admin/incidents`, `GET /admin/reports`, `PATCH /admin/reports/:id/moderate`, `GET /admin/audit-logs`, `GET /admin/settings`, `PUT /admin/settings`, `GET /admin/export-summary`

---

## Testing & Verification

```bash
# Backend TypeScript build & integration tests (11 tests)
npm --prefix backend run build
npm --prefix backend test

# Frontend TypeScript + Vite build & unit tests (4 tests)
npm --prefix frontend run build
npm --prefix frontend test
```

---

## Deployment (Vercel / Render + MongoDB Atlas)

### Option A: Deploy Both Frontend & Backend on Vercel (Active Setup)
1. **Database (MongoDB Atlas):** Create a free cluster, allow network access (`0.0.0.0/0`), and create a database user.
2. **Backend Project on Vercel:**
   - Import the repo with **Root Directory** = `backend` (uses [backend/vercel.json](backend/vercel.json) + [backend/api/index.ts](backend/api/index.ts)).
   - Set env vars: `NODE_ENV=production`, `USE_MEMORY_DB=false`, `MONGODB_URI`, `JWT_SECRET`, `JWT_RESET_SECRET`, `CLIENT_URL`, and optional `SMTP_*` / `TWILIO_*` / `GEMINI_API_KEY`.
3. **Frontend Project on Vercel:**
   - Import the same repo with **Root Directory** = `frontend` (Framework Preset: **Vite**).
   - Set `VITE_API_URL` and `VITE_SOCKET_URL` (as **Config**, not Sensitive) pointing to your Vercel Backend URL.

### Option B: Persistent WebSockets (Socket.IO) on Render
- If you want continuous Socket.IO live group streaming and background `setInterval` overdue checks, deploy `backend` on **Render** using [render.yaml](render.yaml) (`npm install && npm run build`, `npm start`, health check `/api/health`).

---

## Honest Limitations of Browser-Based Safety Apps

1. **No Silent SMS or WhatsApp from Browser:** Browsers cannot silently send SMS or WhatsApp messages without user confirmation (`sms:` / `whatsapp://` / `web.whatsapp.com`), unless server-side Twilio credentials are configured.
2. **No Offline Server Delivery:** Email, push, and API alerts require network connectivity. Offline SOS events are queued in IndexedDB and synced automatically on reconnection.
3. **No Background GPS/Voice When Tab Is Closed:** Standard web apps cannot continuously stream GPS or listen to the microphone after the browser is closed.
4. **Battery API Support:** `navigator.getBattery()` is exposed primarily in Chromium-based browsers.
5. **No Automated Police Dispatch:** Real emergency service dispatch requires official agency integrations; SafeHer keeps `emergencyServicesContacted: false` and provides direct `tel:112` / `tel:181` links.
