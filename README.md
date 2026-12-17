# CIVIIC

CIVIIC is a civic issue and grievance management platform built with React, TypeScript, Vite, Tailwind CSS, Node.js, and Express.

## Platform Roles

- **Citizen**: Reports civic issues, tracks grievance resolution status, and receives transparent updates.
- **Department Staff**: Reviews assigned municipal grievances, updates field progress, and resolves departmental issues.
- **Admin**: Oversees departments, manages platform governance, and monitors city-wide service metrics.

## Repository Structure

```text
CIVIIC/
├── client/          # React + TypeScript + Vite + Tailwind CSS frontend
├── server/          # Node.js + Express + TypeScript backend API
├── docs/            # Architecture and technical documentation
├── .gitignore
└── package.json     # Root scripts for PowerShell and CI
```

## Prerequisites

- Node.js 20+ (tested on Node v24)
- npm 10+
- MongoDB 6+ (local MongoDB Community Server or a MongoDB Atlas connection URI)

## Setup (PowerShell)

1. Install dependencies for root, server, and client:

```powershell
npm install
npm --prefix server install
npm --prefix client install
```

2. Create local environment files from the examples:

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

3. Configure MongoDB in `server\.env`:

Set `MONGODB_URI` to your local MongoDB instance (default `mongodb://127.0.0.1:27017/civiic`) or your MongoDB Atlas URI. The server connects to MongoDB before starting Express. Note: tests use `mongodb-memory-server` and do not require an external MongoDB instance.

## Running in Development (PowerShell)

Start both the backend (`http://localhost:5000`) and frontend (`http://localhost:5173`) together:

```powershell
npm run dev
```

Or run them in separate PowerShell terminals:

```powershell
# Terminal 1: Backend API
npm run dev:server

# Terminal 2: Frontend Vite dev server (proxies /api -> http://localhost:5000)
npm run dev:client
```

## Verification Scripts

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
```

## Health Check

With MongoDB and the backend running, visit or request:

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

The JSON response includes `"database": "connected"` when MongoDB is connected (or `"disconnected"` otherwise).
