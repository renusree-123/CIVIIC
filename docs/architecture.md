# CIVIIC Architecture (Milestone 1)

## Overview

CIVIIC follows a decoupled client-server architecture:

- **Frontend (`client/`)**: React 19 + TypeScript + Vite + Tailwind CSS v4.
- **Backend (`server/`)**: Node.js + Express + TypeScript with Zod environment validation.

## Core User Roles

CIVIIC is designed around three distinct roles:

1. **Citizen**: Submits civic issues and grievances, views status updates, and tracks resolution timelines.
2. **Department Staff**: Operates within an assigned municipal department to triage, investigate, and resolve grievances.
3. **Admin**: Manages departments, staff assignments, system configuration, and platform-wide oversight.

## Request & Proxy Flow

During local development:

1. Browser requests `http://localhost:5173/api/v1/health`.
2. Vite's dev server proxy forwards `/api/*` requests to `http://localhost:5000` (configurable via `VITE_API_PROXY_TARGET`).
3. Express processes the request through:
   - `helmet()` for security headers
   - `cors()` restricted to `CLIENT_ORIGIN`
   - `express.json()` for JSON body parsing
   - Route handlers mounted under `/api/v1/*`
   - `notFoundHandler` and centralized `errorHandler`

## Environment Configuration

Both `server/` and `client/` validate their environment variables at startup using **Zod**:

- `server/src/config/env.ts`: Validates `NODE_ENV`, `PORT`, and `CLIENT_ORIGIN`.
- `client/src/config/env.ts`: Validates `VITE_APP_NAME` and `VITE_API_BASE_URL`.

Invalid or missing required configuration fails fast with clear error messages.
