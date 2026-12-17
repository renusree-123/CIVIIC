<div align="center">

# CIVIIC

### Civic Issue Reporting and Grievance Management Platform

**A full-stack civic grievance platform built with React, TypeScript, Node.js, Express and MongoDB.**

Citizens report local problems, admins route them to the right department, and staff work them through to resolution, with every step visible along the way.

<br/>

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-7-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-1.9-199900?style=for-the-badge&logo=leaflet&logoColor=white)

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-4-3E67B1?style=for-the-badge&logo=zod&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![Vitest](https://img.shields.io/badge/Tested_with-Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)

![Status](https://img.shields.io/badge/Status-Under_Development-orange?style=flat-square)
![License](https://img.shields.io/badge/License-Not_specified-lightgrey?style=flat-square)

[Overview](#-project-overview) · [Screenshots](#-application-preview) · [Features](#-key-features) · [Setup](#-installation-and-setup) · [API](#-api-overview) · [Architecture](#-system-architecture)

</div>

---

## 📌 Table of Contents

1. [Project Overview](#-project-overview)
2. [Problem Statement](#-problem-statement)
3. [Application Preview](#-application-preview)
4. [Key Features](#-key-features)
5. [User Roles and Permissions](#-user-roles-and-permissions)
6. [Technology Stack](#-technology-stack)
7. [System Architecture](#-system-architecture)
8. [Project Structure](#-project-structure)
9. [Application Workflow](#-application-workflow)
10. [Installation and Setup](#-installation-and-setup)
11. [Environment Variables](#-environment-variables)
12. [Running the Application](#-running-the-application)
13. [Available Scripts](#-available-scripts)
14. [API Overview](#-api-overview)
15. [Database Design](#-database-design)
16. [Authentication and Security](#-authentication-and-security)
17. [Testing and Verification](#-testing-and-verification)
18. [Deployment Architecture](#-deployment-architecture)
19. [AI-Assisted Development with Code0](#-ai-assisted-development-with-code0)
20. [Future Enhancements](#-future-enhancements)
21. [Contributing](#-contributing)
22. [License](#-license)
23. [Author](#-author)
24. [Project Information](#-project-information)

---

## 🎯 Project Overview

CIVIIC is a role-based civic issue reporting and grievance management application built on the MERN stack with TypeScript. It gives citizens, municipal departments and administrators one shared place to report, assign, track and resolve public problems such as:

- Damaged roads and potholes
- Streetlight failures
- Water supply problems
- Public sanitation issues
- Other civic infrastructure problems

How it works in short:

- A **citizen** reports a problem with a description, photos and a location picked on a map.
- An **admin** assigns it to a department and, optionally, a specific staff member.
- **Department staff** update the status and post progress notes while they work on it.
- Everyone involved gets **real-time notifications**, and every complaint keeps an **activity timeline** of what happened and when.

The project is a TypeScript monorepo with a React single-page app in `client/` and an Express REST API in `server/`, backed by MongoDB.

---

## ❗ Problem Statement

Traditional civic complaint systems make it hard for citizens to report problems, follow up on them, or reach the department responsible. Common pain points are:

- No central place to log and manage complaints
- No easy way to see where a complaint stands
- Slow communication between citizens and departments
- Little transparency in how complaints are handled
- No clear view of how each department is performing

CIVIIC tackles these with a single digital platform that offers complaint tracking, department-wise assignment, role-based access, live notifications and a full activity history for every complaint.

---

## 📸 Application Preview

<!-- Replace each image in docs/screenshots/ with a real screenshot using the same file name. See docs/screenshots/README.md for the checklist. -->

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/landing-page.png" alt="CIVIIC landing page" width="100%"/>
      <br/><sub><b>Landing page</b>: platform overview with a live API status card</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/citizen-dashboard.png" alt="Citizen dashboard" width="100%"/>
      <br/><sub><b>Citizen dashboard</b>: status summary of your complaints and quick actions</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/report-issue.png" alt="Report an issue form" width="100%"/>
      <br/><sub><b>Report an issue</b>: category, priority, photos and a location picked on the map</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/issue-details.png" alt="Issue details page" width="100%"/>
      <br/><sub><b>Issue details</b>: photos, status, upvotes, comments and location</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/activity-timeline.png" alt="Complaint activity timeline" width="100%"/>
      <br/><sub><b>Activity timeline</b>: every complaint event in chronological order</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/notifications.png" alt="Notifications dropdown" width="100%"/>
      <br/><sub><b>Notifications</b>: real-time updates delivered over Server-Sent Events</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/admin-dashboard.png" alt="Admin dashboard" width="100%"/>
      <br/><sub><b>Admin dashboard</b>: platform-wide counts, breakdowns and monthly trends</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/admin-assign-issue.png" alt="Admin assigning an issue" width="100%"/>
      <br/><sub><b>Issue assignment</b>: admin routes a complaint to a department and staff member</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/staff-dashboard.png" alt="Department staff dashboard" width="100%"/>
      <br/><sub><b>Staff dashboard</b>: department queue and issues assigned to you</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/map-view.png" alt="Issues map view" width="100%"/>
      <br/><sub><b>Map view</b>: issues plotted on OpenStreetMap for admins and staff</sub>
    </td>
  </tr>
</table>

---

## ✨ Key Features

### Citizen module

- Register, sign in and manage your profile and password.
- Report a complaint with a title, description, **7 categories** (roads, water, electricity, sanitation, public safety, parks, other) and **4 priority levels** (low, medium, high, critical).
- Attach **up to 5 photos** (JPG, PNG or WebP, 5 MB each).
- Pick the location on a **Leaflet + OpenStreetMap** map: search an address, click the map, drag the marker or use your current location. The address fills in automatically.
- Track your own complaints from **My Complaints** and a dashboard with status counts.
- Browse **public complaints** with category and status filters.
- **Upvote** complaints (one vote per citizen) and remove the vote again.
- **Comment** on complaints and follow their **activity timeline**.

### Department staff module

- Department-specific **complaint queue** with an **"assigned to me"** filter.
- **Table view and map view** of the queue, with search and filters.
- Full complaint details, photos and exact location for complaints in their department.
- **Update the status** along the allowed workflow and **post progress notes**, which show up in the timeline.

### Admin module

- **Analytics dashboard**: total complaints, counts by status, priority, category and department, a 12-month trend, resolution rate and average resolution time.
- **All complaints** in a searchable, filterable table or on a map.
- **Assign** complaints to a department and an optional staff member, with checks that the department is active and the staff member belongs to it.
- **Manage departments**: create, edit and deactivate, with contact details and SLA hours. A department with active staff can't be deactivated.
- **Manage staff accounts**: create, edit, move between departments and deactivate. Deactivating someone ends all of their sessions.

### Complaint management and notifications

- **Activity timeline** built from the audit log: created, assigned, status changed, staff update.
- **In-app notifications** with unread count, mark as read and mark all as read.
- **Live delivery over Server-Sent Events (SSE)** with heartbeats and automatic reconnect.
- **Location privacy**: anonymous and unrelated viewers only see the ward and coordinates rounded to about 1 km. The full address and exact pin are shown only to the reporter, the responsible staff and admins.
- **Conflict-safe updates**: if two people change the same complaint at once, the second gets a clear `409 Conflict` instead of silently overwriting the first.

### Security and reliability

- JWT authentication with short-lived access tokens and rotating refresh sessions
- Role-based authorization on every protected route
- Password hashing, request validation and rate-limited login
- Image verification and re-encoding with Sharp, which also strips metadata such as GPS tags
- Transaction-based voting, health checks, central error handling and graceful shutdown

### Implementation status

| Area | Status | Notes |
| --- | --- | --- |
| Email notifications (Nodemailer) | **Deferred** | Code is in place but stays off unless the `SMTP_*` variables are set |
| Comment moderation | **API only** | Admins have a delete endpoint; there is no button in the UI yet |
| Department SLA hours | **Partial** | Stored and editable; not yet used for overdue alerts |
| `rejected` status | **Not exposed** | Defined in the Issue schema, but the workflow doesn't allow moving a complaint to it |
| Cloud image storage | **Not implemented** | Images are saved to local disk through a swappable `StorageProvider` interface |

---

## 👥 User Roles and Permissions

| Capability | Citizen | Department Staff | Admin |
| --- | :---: | :---: | :---: |
| Create an account through public sign-up | ✅ | — | — |
| Report complaints with photos and map location | ✅ | — | — |
| Browse public complaints and upvote | ✅ | — | — |
| Track own complaints and their timeline | ✅ | — | — |
| Comment on complaints | ✅ | ✅ ¹ | ✅ |
| Work the department queue | — | ✅ | — |
| Update complaint status | — | ✅ ¹ | ✅ |
| View all complaints (table and map) | — | — | ✅ |
| Assign complaints to departments and staff | — | — | ✅ |
| Manage departments and staff accounts | — | — | ✅ |
| Analytics dashboard | — | — | ✅ |
| Real-time notifications, profile and password | ✅ | ✅ | ✅ |

¹ Only for complaints in the staff member's own department or assigned to them directly.

**How accounts are created:** citizens sign up themselves (public sign-up always creates a citizen account), admins create staff accounts from the Staff page, and the first admin is created with a one-time script.

The backend enforces roles with an `authorize(...)` middleware, and the frontend's `ProtectedRoute` sends each user to the dashboard for their role.

---

## 🧰 Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript 5.7, Vite 6, Tailwind CSS 4, React Router 7, Leaflet 1.9 + React Leaflet 5, Zod 4 |
| **Backend** | Node.js 20+, Express 4.21, TypeScript 5.7, Mongoose 9, Zod 4, Multer, Sharp 0.35, Nodemailer (deferred) |
| **Database** | MongoDB / MongoDB Atlas, mongodb-memory-server for automated tests |
| **Auth and security** | JSON Web Tokens, bcryptjs, HTTP-only cookies, Helmet, CORS, express-rate-limit |
| **Maps and geocoding** | OpenStreetMap tiles, Nominatim (through a rate-limited backend proxy) |
| **Testing** | Vitest 3, Supertest 7, React Testing Library 16, jsdom |
| **Code quality** | ESLint 9 + typescript-eslint, TypeScript strict mode |
| **Development tools** | Git and GitHub, Google Antigravity IDE, Code0 VS Code extension, tsx, concurrently |

---

## 🧩 System Architecture

```mermaid
flowchart LR
    subgraph Users
        C[Citizen]
        S[Department Staff]
        A[Admin]
    end

    subgraph Frontend["React frontend (Vite + TypeScript)"]
        UI[Pages and role-based routes]
        MAP[Leaflet maps]
        BELL[Notification bell]
    end

    subgraph Backend["Express REST API at /api/v1"]
        MW["Helmet, CORS, rate limiting,<br/>Zod validation"]
        AUTH["JWT authentication and<br/>role authorization"]
        ROUTES["Routes: auth, issues, admin,<br/>notifications, geocoding, health"]
        IMG["Multer + Sharp<br/>image processing"]
        SSE[SSE stream manager]
    end

    DB[(MongoDB)]
    FS[("Upload storage<br/>local disk")]
    OSM[OpenStreetMap tiles]
    NOM[Nominatim geocoding]
    SMTP["SMTP email<br/>(deferred)"]

    C & S & A --> UI
    UI -->|"HTTPS + Bearer token"| MW --> AUTH --> ROUTES
    ROUTES --> DB
    ROUTES --> IMG --> FS
    ROUTES -->|"rate-limited proxy"| NOM
    MAP --> OSM
    ROUTES --> SSE -->|"text/event-stream"| BELL
    ROUTES -.->|"only when configured"| SMTP
```

**Request flow**

1. Users open the React app. In development, Vite proxies `/api` and `/uploads` to the API; in production, Vercel rewrites do the same.
2. Express applies Helmet, CORS (locked to `CLIENT_ORIGIN`), JSON parsing (1 MB limit) and cookie parsing.
3. Authentication middleware checks the JWT, and authorization middleware checks the user's role.
4. Zod validates the input, then the route reads or writes MongoDB through Mongoose.
5. Complaint changes are written to the audit log and trigger notifications, which are pushed live over SSE.
6. The API responds with `{ "status": "ok", "data": ... }`, or `{ "status": "error", "message": ... }` from the central error handler.

---

## 📁 Project Structure

```text
CIVIIC/
├── client/                         # React + TypeScript frontend (Vite)
│   ├── src/
│   │   ├── __tests__/              # Vitest + React Testing Library tests
│   │   ├── components/             # Layout, navbar, maps, notification bell, activity timeline
│   │   ├── config/env.ts           # Zod-validated client environment
│   │   ├── context/                # AuthContext: session bootstrap, login, logout
│   │   ├── hooks/useAuth.ts
│   │   ├── pages/
│   │   │   ├── admin/              # Dashboard, issues, issue details, departments, staff
│   │   │   ├── citizen/            # Dashboard, report issue, my issues, public issues, details
│   │   │   ├── staff/              # Dashboard, department issues, issue details
│   │   │   └── *.tsx               # Home, login, register, profile
│   │   ├── services/               # api.ts (fetch wrapper, token refresh, SSE), geocoding.ts
│   │   ├── types/                  # Shared TypeScript types
│   │   ├── utils/                  # Formatters and Leaflet setup
│   │   ├── App.tsx                 # Route table and role guards
│   │   └── main.tsx
│   ├── .env.example
│   ├── vercel.json                 # Vercel rewrites (API proxy + SPA fallback)
│   └── vite.config.ts              # Dev server and /api, /uploads proxy
├── server/                         # Express + TypeScript API
│   ├── src/
│   │   ├── __tests__/              # Vitest + Supertest + mongodb-memory-server
│   │   ├── config/                 # env.ts (Zod) and database.ts (Mongoose)
│   │   ├── middleware/             # auth, csrf, errorHandler, rateLimiter, upload, validate
│   │   ├── models/                 # User, Department, Issue, Comment, Vote, Notification, RefreshSession, AuditLog
│   │   ├── routes/                 # auth, issues, admin, notifications, geocoding, health
│   │   ├── schemas/                # Zod request schemas
│   │   ├── scripts/                # createInitialAdmin.ts
│   │   ├── services/               # storage, imageProcessor, notifications, SSE, geocoding, email, votes
│   │   ├── utils/                  # Auth helpers, issue formatting, email templates
│   │   ├── app.ts                  # Express app and middleware
│   │   └── index.ts                # Startup and graceful shutdown
│   └── .env.example
├── docs/
│   ├── architecture.md
│   ├── deployment.md               # Detailed production deployment guide
│   └── screenshots/                # Images used in this README
├── render.yaml                     # Render Blueprint for the API
├── package.json                    # Root scripts: dev, build, typecheck, lint, test
└── README.md
```

---

## 🔄 Application Workflow

### From report to resolution

```mermaid
sequenceDiagram
    autonumber
    actor Citizen
    participant UI as React frontend
    participant API as Express API
    participant DB as MongoDB
    actor Admin
    actor Staff as Department Staff

    Citizen->>UI: Fill in the form, pick a location, attach photos
    UI->>API: POST /api/v1/issues (multipart form)
    API->>API: Validate with Zod, verify and re-encode images with Sharp
    API->>DB: Save issue with status open and write audit log
    API-->>Admin: New issue notification (in-app and SSE)
    Admin->>API: PATCH /api/v1/issues/:id/assign
    API->>DB: Set department and assignee, write audit log
    API-->>Staff: Issue assigned notification
    API-->>Citizen: Assigned to department notification
    Staff->>API: PATCH /api/v1/issues/:id/status to in_progress
    Staff->>API: POST /api/v1/issues/:id/comments with a progress note
    API-->>Citizen: Status change and staff update notifications
    Staff->>API: PATCH /api/v1/issues/:id/status to resolved
    API-->>Citizen: Complaint resolved notification
    Admin->>API: PATCH /api/v1/issues/:id/status to closed
    Note over Citizen,UI: Citizens can upvote and comment along the way. Only admins can comment after an issue is closed.
```

### Complaint status lifecycle

```mermaid
stateDiagram-v2
    [*] --> open: Citizen reports
    open --> in_progress
    open --> resolved
    open --> closed
    in_progress --> resolved
    in_progress --> closed
    resolved --> closed
    resolved --> in_progress: Reopened
    closed --> [*]
```

Staff and admins move complaints through these states. Any other transition is rejected with `400 Bad Request`, and the error lists the allowed next states.

### Who gets notified

| Event | Recipients |
| --- | --- |
| Complaint created | All active admins |
| Complaint assigned | The assigned staff member, other staff in the new department, and the citizen who reported it |
| Status changed | The citizen who reported it and the assigned staff member |
| Comment or progress note | The reporter and the assigned staff member. If a citizen comments on a complaint that has a department but no assignee, that department's staff are notified instead. Authors are never notified of their own comments |

---

## 🔧 Installation and Setup

### Prerequisites

- **Node.js 20 or newer** and **npm 10 or newer**
- **Git**
- **MongoDB**: a MongoDB Atlas cluster (recommended) or a local MongoDB server

> [!IMPORTANT]
> Upvotes use MongoDB **transactions**, which only work on a replica set. Atlas clusters are replica sets out of the box. A plain standalone local `mongod` runs everything except upvoting, so for local development use Atlas or start MongoDB as a single-node replica set (Option B below).

All commands are for **Windows PowerShell** and run from the repository root.

### 1. Clone the repository

```powershell
git clone https://github.com/renusree-123/CIVIIC.git
Set-Location CIVIIC
```

### 2. Install dependencies

```powershell
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Create local environment files

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Both `.env` files are already in `.gitignore`. Never upload them, database credentials or JWT secrets to GitHub.

### 4. Configure MongoDB

Open `server\.env` and set `MONGODB_URI`.

**Option A: MongoDB Atlas (recommended)**

1. Create a cluster and a database user with `readWrite` access to a `civiic` database.
2. Add your IP address under **Network Access**.
3. Copy the connection string from **Connect → Drivers** into `MONGODB_URI`. It looks like `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/civiic`.

**Option B: Local MongoDB as a single-node replica set**

```powershell
# Terminal 1: start mongod as a replica set
New-Item -ItemType Directory -Force -Path C:\data\civiic-rs | Out-Null
mongod --replSet rs0 --dbpath C:\data\civiic-rs --port 27017

# Terminal 2: initialise the replica set (only once)
mongosh --eval "rs.initiate()"
```

Then set `MONGODB_URI` to `mongodb://127.0.0.1:27017/civiic?replicaSet=rs0`. If MongoDB already runs as a Windows service, stop it first or use another port.

### 5. Set a JWT secret

`JWT_SECRET` must be at least 32 characters. The sample value in `.env.example` is for local development only, and the server refuses to start in production with it. Generate a strong one with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 🔑 Environment Variables

Both apps validate their environment with Zod at startup. A missing or invalid required value stops startup with an error that names the variable without printing its value.

### Server (`server/.env`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `NODE_ENV` | Yes | — | `development`, `test` or `production` |
| `PORT` | No | `5000` | Port the API listens on |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Exact frontend origin, used for CORS and the CSRF check |
| `MONGODB_URI` | No | `mongodb://127.0.0.1:27017/civiic` | MongoDB connection string |
| `JWT_SECRET` | Yes | — | Signing secret, at least 32 characters; placeholder values are rejected in production |
| `UPLOADS_DIR` | No | `server/uploads` | Folder for processed images |
| `GEOCODING_BASE_URL` | No | `https://nominatim.openstreetmap.org` | Nominatim-compatible geocoding service |
| `GEOCODING_USER_AGENT` | No | `CIVIIC/1.0 (civic-issue-reporting)` | User-Agent sent to the geocoding service |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | No | — | Email settings. Leave unset to keep email off (deferred) |

### Client (`client/.env`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `VITE_APP_NAME` | No | `CIVIIC` | App name shown in the UI |
| `VITE_API_BASE_URL` | No | `/api/v1` | Base URL for API calls |
| `VITE_API_PROXY_TARGET` | No | `http://localhost:5000` | Where the Vite dev server forwards `/api` and `/uploads` |

---

## 💻 Running the Application

### Start both apps

```powershell
npm run dev
```

| App | URL |
| --- | --- |
| Frontend (Vite) | http://localhost:5173 |
| API (Express) | http://localhost:5000/api/v1 |

If port 5173 is busy, Vite moves to the next free port (5174, 5175, ...) and prints the URL in the terminal.

### Or run them in separate terminals

```powershell
# Terminal 1: API in watch mode
npm run dev:server

# Terminal 2: frontend dev server
npm run dev:client
```

### Create the first admin account

```powershell
npm --prefix server run admin:create
```

This creates a default admin account if none exists. The default login details are in `server/src/scripts/createInitialAdmin.ts`. **Sign in and change that password straight away** from the Profile page, then create departments and staff accounts from the admin pages.

### Check the API

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

The response includes `"database": "connected"` once MongoDB is reachable.

---

## 📜 Available Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API and the frontend together |
| `npm run dev:server` / `npm run dev:client` | Runs only the API or only the frontend |
| `npm run build` | Builds the server, then the client |
| `npm run typecheck` | Type-checks both apps |
| `npm run lint` | Runs ESLint on both apps |
| `npm run test` | Runs the server tests, then the client tests |
| `npm --prefix server run start` | Runs the compiled API (`node dist/index.js`) |
| `npm --prefix server run admin:create` | Creates the initial admin account |
| `npm --prefix client run preview` | Serves the client production build locally |

---

## 🔗 API Overview

All endpoints live under **`/api/v1`**. Protected endpoints expect an `Authorization: Bearer <access token>` header. Click a group to expand it.

<details>
<summary><b>Health</b>: 3 endpoints</summary>

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | Service name, environment and database status |
| GET | `/health/live` | Public | Liveness check |
| GET | `/health/ready` | Public | `200` when MongoDB is connected, `503` otherwise |

</details>

<details>
<summary><b>Authentication</b> (<code>/auth</code>): 7 endpoints</summary>

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public, rate-limited | Creates a citizen account and starts a session |
| POST | `/auth/login` | Public, rate-limited | Signs in with email and password |
| POST | `/auth/refresh` | Refresh cookie | Rotates the refresh session and returns a new access token |
| POST | `/auth/logout` | Token and/or cookie | Revokes the access token and refresh session |
| GET | `/auth/me` | Authenticated | Current user's profile |
| PATCH | `/auth/me` | Authenticated | Updates name and phone number |
| PATCH | `/auth/password` | Authenticated | Changes the password and signs out other sessions |

</details>

<details>
<summary><b>Issues</b> (<code>/issues</code>): 15 endpoints</summary>

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/issues` | Authenticated | Creates a complaint (`multipart/form-data`, up to 5 files in `images`) |
| GET | `/issues` | Public | Paginated list with `status`, `category`, `priority`, `departmentId` and `search` filters |
| GET | `/issues/my` | Authenticated | Complaints reported by the current user |
| GET | `/issues/my/stats` | Authenticated | Status counts for the current user's complaints |
| GET | `/issues/department` | Staff, Admin | Department queue (supports `assignedToMe=true`) |
| GET | `/issues/department/stats` | Staff, Admin | Queue and "assigned to me" statistics |
| GET | `/issues/:id` | Public | Complaint details (location detail depends on who is asking) |
| GET | `/issues/:id/activity` | Authenticated | Activity timeline |
| PATCH | `/issues/:id/assign` | Admin | Assigns a department and optional staff member |
| PATCH | `/issues/:id/status` | Staff ¹, Admin | Moves the complaint to an allowed next status |
| POST | `/issues/:id/upvote` | Citizen | Adds an upvote |
| DELETE | `/issues/:id/upvote` | Citizen | Removes the upvote |
| GET | `/issues/:id/comments` | Public | Comments in chronological order |
| POST | `/issues/:id/comments` | Authenticated ¹ | Adds a comment or progress note |
| DELETE | `/issues/:id/comments/:commentId` | Admin | Removes a comment (moderation) |

¹ Staff are limited to complaints in their department or assigned to them.

</details>

<details>
<summary><b>Notifications</b> (<code>/notifications</code>): 4 endpoints</summary>

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/notifications` | Authenticated | Paginated list with unread count (supports `unreadOnly=true`) |
| GET | `/notifications/stream` | Authenticated | Server-Sent Events stream for live notifications |
| PATCH | `/notifications/:id/read` | Authenticated | Marks one notification as read |
| PATCH | `/notifications/read-all` | Authenticated | Marks all notifications as read |

</details>

<details>
<summary><b>Geocoding</b> (<code>/geocoding</code>): 2 endpoints</summary>

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/geocoding/search?q=` | Authenticated | Address search through Nominatim |
| GET | `/geocoding/reverse?lat=&lng=` | Authenticated | Address lookup for a map point |

</details>

<details>
<summary><b>Admin</b> (<code>/admin</code>): 7 endpoints</summary>

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/admin/stats` | Admin | Platform-wide statistics and 12-month trend |
| GET | `/admin/departments` | Admin | Lists departments |
| POST | `/admin/departments` | Admin | Creates a department |
| PATCH | `/admin/departments/:id` | Admin | Updates or deactivates a department |
| GET | `/admin/staff` | Admin | Lists staff accounts |
| POST | `/admin/staff` | Admin | Creates a staff account |
| PATCH | `/admin/staff/:id` | Admin | Updates, moves or deactivates a staff account |

</details>

Uploaded images are served at `GET /uploads/<filename>`.

---

## 💾 Database Design

CIVIIC stores its data in eight MongoDB collections, defined as Mongoose models in `server/src/models/`.

```mermaid
erDiagram
    DEPARTMENT |o--o{ USER : "employs staff"
    USER ||--o{ ISSUE : reports
    USER |o--o{ ISSUE : "is assigned"
    DEPARTMENT |o--o{ ISSUE : handles
    ISSUE ||--o{ COMMENT : has
    USER ||--o{ COMMENT : writes
    ISSUE ||--o{ VOTE : receives
    USER ||--o{ VOTE : casts
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ REFRESH_SESSION : owns
    USER ||--o{ AUDIT_LOG : performs

    USER {
        ObjectId _id PK
        string email UK
        string role
        ObjectId departmentId FK
        boolean isActive
    }
    ISSUE {
        ObjectId _id PK
        string title
        string category
        string status
        string priority
        object location
        ObjectId creatorId FK
        ObjectId assigneeId FK
        ObjectId departmentId FK
        number voteCount
    }
```

| Collection | Stores | Notable rules and indexes |
| --- | --- | --- |
| `users` | Accounts, credentials and roles | Unique email; password hash hidden from queries by default |
| `departments` | Department details and configuration | Unique name and code; `slaHours` defaults to 72 |
| `issues` | Complaints, locations, photos and status | Up to 5 images; indexes on status, priority, date, creator, assignee, department and category |
| `comments` | Comments and staff progress notes | 1–2000 characters; indexed by complaint and date |
| `votes` | Citizen upvotes | Unique `(issueId, voterId)`, so one vote per citizen per complaint |
| `notifications` | In-app notifications | Unique `(userId, eventKey)` drops duplicates |
| `refreshsessions` | Refresh-token sessions | Only a SHA-256 hash of the token is stored; expired sessions are removed by a TTL index |
| `auditlogs` | Complaint management events | Powers the activity timeline |

**Allowed values:** categories `roads`, `water`, `electricity`, `sanitation`, `public_safety`, `parks`, `other`; priorities `low`, `medium`, `high`, `critical`; workflow statuses `open`, `in_progress`, `resolved`, `closed`.

---

## 🔐 Authentication and Security

### Sessions

| Piece | How it works |
| --- | --- |
| Passwords | Hashed with bcryptjs (12 salt rounds); minimum 8 characters |
| Access token | JWT valid for **15 minutes**, sent as a Bearer token and kept in memory only (never in `localStorage`) |
| Refresh token | JWT valid for **7 days** in an `HttpOnly` cookie (`SameSite=Lax`, `Secure` in production, scoped to `/api/v1/auth`), signed with a separate derived key |
| Rotation | Every refresh replaces the session. Reusing an old refresh token revokes all of that user's sessions |
| Silent refresh | On a `401`, the client refreshes once and retries; parallel refreshes are merged into one call |
| Logout and password change | Logout revokes the current tokens; a password change signs out every other session |

### Other protections

- **Authorization**: role checks on every protected route, department and assignment checks for staff, and public sign-up locked to the citizen role.
- **CSRF check**: cookie-based auth routes verify that `Origin` or `Referer` matches `CLIENT_ORIGIN`.
- **Rate limiting**: 20 login or registration attempts per 15 minutes per IP.
- **HTTP hardening**: Helmet security headers, CORS limited to `CLIENT_ORIGIN`, and a 1 MB JSON body limit.
- **Validation**: Zod for environment, bodies and query strings; ObjectId checks; escaped regex for search; insecure production config is rejected at startup.
- **Image uploads**: type and size limits, real image decoding with Sharp, a check that the content matches the declared type, re-encoding with all metadata removed, UUID file names, and cleanup of partial writes.
- **Data safety**: transactions for votes, version checks for assignment and status changes, and privacy-aware responses that hide exact locations and internal IDs from the public.
- **Safe errors and logs**: production errors hide internal details, and request logs never record headers, cookies or bodies.

---

## 🧪 Testing and Verification

```powershell
npm run typecheck   # TypeScript checks for both apps
npm run lint        # ESLint for both apps
npm run test        # server tests, then client tests
npm run build       # production build for both apps
```

### Latest verification (December 2026)

| Check | Result |
| --- | --- |
| Type checking (server + client) | ✅ Passed |
| Linting (server + client) | ✅ Passed |
| Production build (server + client) | ✅ Passed |
| Client tests | ✅ 81 passed across 17 test files |
| Server tests | 23 test files; run `npm --prefix server run test` for the current count |

### What the tests cover

- **Server** (Vitest, Supertest, mongodb-memory-server): registration, login, refresh rotation and reuse detection, logout, profile and password changes; complaint creation, listing, privacy rules, activity timeline and concurrent updates; upvotes, comments and department access rules; image upload security; admin departments, staff and statistics; notifications, the SSE stream and mocked email; geocoding, health checks and environment validation.
- **Client** (Vitest, React Testing Library, jsdom): routing and auth guards, citizen, staff and admin pages, Leaflet map components, the notification bell and SSE handling, the activity timeline and admin API helpers.

> [!NOTE]
> Server tests run against an in-memory MongoDB (a replica set for the transaction tests), so they don't need your own database. The first run downloads a MongoDB binary and needs internet access.

---

## 🌐 Deployment Architecture

The repository includes deployment configuration for the setup below. No public demo URL is listed yet.

```mermaid
flowchart LR
    B[Browser] -->|HTTPS| V["Vercel<br/>static React build"]
    V -->|"rewrites /api and /uploads"| R["Render web service<br/>Express API, single instance"]
    R --> M[("MongoDB Atlas")]
    R --> D[("Persistent disk<br/>/var/data/civiic/uploads")]
    R -->|"geocoding"| N[Nominatim]
    B -->|"map tiles"| O[OpenStreetMap]
```

| Part | Platform | Configuration |
| --- | --- | --- |
| Frontend | Vercel | Root `client`, build `npm run build`, output `dist`; `client/vercel.json` rewrites `/api` and `/uploads` to the backend so the refresh cookie stays same-site |
| Backend | Render | `render.yaml`: root `server`, build `npm ci && npm run build`, start `npm run start`, health check `/api/v1/health/ready`, 1 GB disk for uploads |
| Database | MongoDB Atlas | Replica set, least-privilege user, IP allow-list |

**Before deploying**

- Replace `YOUR_RENDER_BACKEND_URL` in `client/vercel.json`, and set `CLIENT_ORIGIN` on the backend to the exact Vercel URL.
- Run the API as **one instance**: SSE connections, the geocoding limiter and the token revocation list live in memory.
- Render's Free instance type [doesn't support persistent disks](https://render.com/docs/free), so uploaded images would be lost on restarts and redeploys.

Full details are in [`docs/deployment.md`](docs/deployment.md).

---

## 🤖 AI-Assisted Development with Code0

Code0 (CodeZero), a VS Code extension, was used during development as an AI assistant for understanding the architecture, reviewing the backend, spotting possible security weaknesses and comparing implementation approaches.

It was treated as an assistant, not a source of truth. Its suggestions were checked against the actual source code, and important recommendations were confirmed through code inspection, automated tests and the app's behaviour.

**Workflow**

1. Use Code0 to understand the project requirements and architecture.
2. Review the backend and security-sensitive operations with it.
3. Compare its findings with a separate security review.
4. Weigh suggested changes against the existing codebase.
5. Verify every change with tests and technical checks.

### 1. Architecture and development planning

- **Task:** Asked Code0 to study the requirements and draft a structured implementation plan covering architecture, user roles, backend modules, frontend features and milestones.
- **How it helped:** Analysed the requirements, proposed a milestone-based approach, identified the main components and their dependencies, and broke the work into smaller stages.
- **Verification:** Compared the proposed architecture with the real requirements, confirmed support for the Citizen, Department Staff and Admin roles, removed suggestions that brought in unrelated project-management concepts, and reviewed the final plan against the actual code structure.
- **Outcome:** A clearer development roadmap and well-defined responsibilities for each module.

### 2. Backend security and authorization review

- **Task:** Asked Code0 to review complaint management with a focus on ownership, admin assignment, department authorization, staff access limits, status transitions, upvotes, comment permissions, image uploads, location privacy and production error handling.
- **How it helped:** Helped inspect the backend and organise the review around authentication, authorization, validation and sensitive operations.
- **Verification:** Inspected the Express routes and authorization middleware, department and staff access checks, ownership rules, image-upload validation and privacy-aware response formatting.
- **Outcome:** A checklist of security-sensitive areas for backend hardening.

### 3. Independent security review and vulnerability analysis

- **Task:** Used Code0 alongside a separate security reviewer assessment to look for vulnerabilities.
- **How it helped:** Pointed to possible weaknesses in environment configuration, image validation, vote-count concurrency, concurrent complaint updates, department-level authorization, location privacy and error handling.
- **Verification:** Every finding was checked against the relevant configuration, image-processing, voting, complaint-management and authorization code instead of being accepted automatically.
- **Outcome:** A security improvement checklist that guided the hardening work.

### 4. Backend security improvements

- **Task:** Used the review findings to improve the existing backend.
- **Changes made:**
  - Rejected insecure default secrets in production and strengthened environment validation
  - Decoded, validated and re-encoded uploaded images with Sharp, removing all metadata
  - Moved vote operations into database transactions
  - Added protection against concurrent complaint updates
  - Tightened privacy-aware complaint responses
- **Verification:** Source-code review and the related automated tests.
- **Outcome:** Better security and reliability across the backend.

### 5. Complaint activity timeline and testing

- **Task:** Built the Complaint Activity Timeline, which shows the important events of a complaint in chronological order.
- **How it helped:** Supported the review of audit events, activity formatting, access restrictions and test requirements.
- **Verification:** Backend activity API integration tests, role-based access tests, chronological ordering checks, exclusion of internal audit events, frontend timeline component tests, plus type checking, linting and a production build. At the end of this phase the reported results were 100 backend and 61 frontend tests passing.
- **Outcome:** A reusable timeline component, now part of the Citizen, Department Staff and Admin complaint details pages.

---

## 🚀 Future Enhancements

These are planned and **not** part of the current build.

**Product**

- SLA monitoring with overdue alerts, using each department's `slaHours`
- Resolution evidence: let staff attach photos when resolving a complaint
- Citizen feedback after resolution and citizen-requested reopening
- Duplicate complaint detection
- A public complaints map for citizens, using the approximate coordinates the API already returns
- Search on the citizen public complaints page
- Admin reports with date ranges and export
- A full notifications page with history and filters
- Email notifications, by configuring an SMTP provider (the sending code already exists)
- Admin comment moderation in the UI, and a rejection flow with a reason

**Engineering**

- Cloud image storage (for example S3 or Cloudflare R2) behind the existing `StorageProvider` interface
- Redis for SSE fan-out and rate limiting, so the API can run on several instances
- Password reset and email verification
- Initial admin credentials from environment variables instead of script defaults
- Frontend code-splitting (the production bundle is currently over 500 kB)
- A CI pipeline running typecheck, lint, tests and build on every pull request, plus production monitoring

---

## 🤝 Contributing

1. Fork the repository and create a branch from `main`:
   ```powershell
   git checkout -b feature/short-description
   ```
2. Keep each change focused on one thing.
3. Make sure everything passes:
   ```powershell
   npm run typecheck
   npm run lint
   npm run test
   npm run build
   ```
4. Open a pull request that explains what changed and why.

Please never commit `.env` files, credentials or files from `server/uploads/`.

---

## 📄 License

No license has been chosen for this project yet, so all rights are reserved by default. Add a `LICENSE` file (for example MIT) if you want others to use or build on the code.

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

---

## 👤 Author

**Renusree Pathipati**

- GitHub: [renusree-123](https://github.com/renusree-123)
- Repository: [CIVIIC](https://github.com/renusree-123/CIVIIC)

---

## 📋 Project Information

| Detail | Information |
| --- | --- |
| Project name | CIVIIC |
| Project type | Full-stack web application |
| Domain | Civic issue reporting and grievance management |
| Frontend | React + TypeScript + Vite |
| Backend | Node.js + Express + TypeScript |
| Database | MongoDB |
| Architecture | Client-server (REST API + SSE) |
| Development status | Under development |

<div align="center">

**CIVIIC: making civic issue reporting more transparent, accessible and accountable.**

</div>
