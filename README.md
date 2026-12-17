# CIVIIC – Civic Issue Reporting and Grievance Management Platform

**A full-stack civic grievance management platform built using React, TypeScript, Node.js, Express.js and MongoDB.**

CIVIIC provides a centralized platform where citizens can report civic issues, track complaints and communicate with responsible departments. Department staff can manage assigned complaints and update their progress, while administrators manage departments, staff and complaint assignments.

The goal is to improve transparency, accountability and efficiency in civic grievance management.

---

## 📌 Table of Contents

1. [Project Overview](#-project-overview)
2. [Problem Statement](#-problem-statement)
3. [Features and Functionality](#-features-and-functionality)
4. [User Roles](#-user-roles)
5. [Technology Stack](#-technology-stack)
6. [Application Architecture](#-application-architecture)
7. [Project Structure](#-project-structure)
8. [Database Design](#-database-design)
9. [Installation and Setup](#-installation-and-setup)
10. [Running the Application](#-running-the-application)
11. [API Overview](#-api-overview)
12. [Security Features](#-security-features)
13. [Testing](#-testing)
14. [Screenshots and Demonstration](#-screenshots-and-demonstration)
15. [AI Development Experience – Code0](#-ai-development-experience--code0)
16. [Code0 Development Activities](#-code0-development-activities)
17. [Future Enhancements](#-future-enhancements)
18. [Author](#-author)

---

## 🎯 Project Overview

CIVIIC is a role-based civic issue reporting and grievance management application developed using the MERN stack with TypeScript.

Citizens can report issues such as:

- Damaged roads and potholes.
- Streetlight failures.
- Water supply problems.
- Public sanitation issues.
- Other civic infrastructure problems.

Once a complaint is submitted, administrators can assign it to the appropriate department and staff member. Department staff can review the complaint, post progress updates and change its status.

The application provides different dashboards and permissions for Citizens, Department Staff and Admins.

## ❗ Problem Statement

Traditional civic complaint systems often make it difficult for citizens to report public problems, track complaint progress and communicate with responsible departments.

Common challenges include:

- Lack of centralized complaint management.
- Difficulty tracking complaint status.
- Delayed communication between citizens and departments.
- Limited transparency in complaint handling.
- Difficulty monitoring departmental performance.

CIVIIC addresses these challenges through a centralized digital platform with complaint tracking, department-wise assignment, role-based access and activity monitoring.

## ✨ Features and Functionality

### 1. Citizen Module

- Citizen registration and login.
- Submit civic complaints with title and description.
- Upload complaint images.
- Provide issue location information.
- View and track submitted complaints.
- Browse public complaints.
- Upvote and remove votes on complaints.
- Add comments to complaint discussions.
- View complaint status and progress.
- Access complaint activity history where the Activity Timeline implementation is deployed.

### 2. Department Staff Module

- Secure department staff login.
- Department-specific complaint queue.
- View assigned complaints.
- Review complaint descriptions and uploaded images.
- Access authorized complaint location details.
- Update complaint status.
- Post progress comments.
- Manage assigned grievances through the resolution workflow.

### 3. Admin Module

- Administrative dashboard.
- View complaint statistics.
- Manage reported complaints.
- Create and manage departments.
- Create and manage department staff.
- Assign complaints to departments.
- Assign complaints to staff members.
- Update and monitor complaint status.
- Review complaint activity and management history.

### 4. Complaint Management

- Complaint creation and tracking.
- Department and staff assignment.
- Complaint status management.
- Upvoting and comments.
- Image uploads with validation and processing.
- Role-based access to complaint information.
- Activity history integration.

### 5. Security and Reliability

- JWT-based authentication.
- Refresh-token rotation and session management.
- Role-based authorization.
- Password hashing.
- Request validation.
- Secure image processing.
- Protected complaint operations.
- Concurrent update protection.

---

## 👥 User Roles

| Role | Responsibilities |
|---|---|
| Citizen | Report civic issues, upload images, track complaints, comment and upvote. |
| Department Staff | View assigned complaints, update status and post progress updates. |
| Admin | Manage departments, staff, assignments and overall complaint operations. |

Each role has separate permissions to ensure users can access only the functionality and information authorized for them.

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| React | User interface development |
| TypeScript | Type safety |
| Vite | Development server and build tool |
| Tailwind CSS v4 | Styling and responsive UI |
| React Router | Application navigation |
| React Leaflet / Leaflet | Map-related frontend functionality |

### Backend

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | REST API development |
| TypeScript | Backend type safety |
| Mongoose | MongoDB object modeling |
| Zod | Request and environment validation |

### Database

- MongoDB
- MongoDB Atlas
- MongoDB Memory Server for automated tests

### Authentication and Security

- JSON Web Tokens (JWT)
- bcryptjs
- HTTP-only cookies
- Express Rate Limit
- Helmet
- CORS
- Sharp

### Testing and Development

- Vitest
- Supertest
- React Testing Library
- ESLint
- TypeScript
- Git and GitHub
- Google Antigravity IDE
- Code0 VS Code Extension

---

## 🏗️ Application Architecture

CIVIIC follows a client-server architecture with a React frontend, Express REST API and MongoDB database.

### Architecture Diagram

```mermaid
flowchart TD
    A[Users] --> B{User Role}

    B --> C[Citizen]
    B --> D[Department Staff]
    B --> E[Admin]

    C --> F[React Frontend]
    D --> F
    E --> F

    F --> G[REST API Requests]
    G --> H[Express.js Backend]

    H --> I[Authentication Middleware]
    I --> J[Role-Based Authorization]
    J --> K[API Routes and Services]

    K --> L[Mongoose Models]
    L --> M[(MongoDB Database)]

    K --> N[Sharp Image Processing]
    N --> O[Image Storage]

    H --> P[API Response]
    P --> F
```

### Application Flow

1. Users access the application through the React frontend.
2. The frontend communicates with the backend through REST APIs.
3. Authentication middleware verifies the user's identity.
4. Authorization middleware checks the user's role and permissions.
5. Backend routes and services process the request.
6. Mongoose communicates with MongoDB.
7. The backend returns the result to the frontend.

---

## 📁 Project Structure

```text
CIVIIC/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── contexts/
│   │   ├── hooks/
│   │   └── config/
│   │
│   ├── public/
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── index.ts
│   │
│   ├── .env.example
│   └── package.json
│
├── docs/
│   └── architecture.md
│
├── package.json
├── package-lock.json
├── render.yaml
└── README.md
```

---

## 🗄️ Database Design

CIVIIC uses MongoDB and Mongoose to store application data.

The main data models include:

| Model | Description |
|---|---|
| User | Stores user account details, credentials and roles. |
| Department | Stores department information and configuration. |
| Issue | Stores civic complaints, descriptions, locations and status. |
| Comment | Stores comments and complaint progress updates. |
| Vote | Manages citizen upvotes on complaints. |
| Notification | Stores notifications associated with users. |
| AuditLog | Records important application activities. |
| RefreshSession | Manages refresh-token sessions. |

### Important Relationships

- A citizen can report multiple issues.
- An issue can contain multiple comments.
- Citizens can vote on issues.
- Departments can manage multiple issues.
- Department staff can be assigned to complaints.
- Audit logs record important complaint management events.
- Refresh sessions are associated with authenticated users.

---

## ⚙️ Installation and Setup

### Prerequisites

Install the following:

- Node.js 20 or later.
- npm.
- MongoDB Atlas account or local MongoDB installation.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/renusree-123/CIVIIC.git

cd CIVIIC
```

### 2. Install Dependencies

From the project root:

```powershell
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Configure Environment Variables

Create the backend environment file:

```powershell
Copy-Item server/.env.example server/.env
```

Create the frontend environment file:

```powershell
Copy-Item client/.env.example client/.env
```

### 4. Backend Configuration

Configure the variables provided in `server/.env.example`.

Important backend settings include:

| Variable | Description |
|---|---|
| NODE_ENV | Application environment |
| PORT | Backend server port |
| CLIENT_ORIGIN | Frontend application origin |
| MONGODB_URI | MongoDB connection string |
| JWT_SECRET | Secret used for JWT signing |

Additional optional configuration may be present in the environment example.

Use a strong, unique JWT secret of at least 32 characters.

**Never upload `.env` files, database credentials or JWT secrets to GitHub.**

### 5. Frontend Configuration

Configure the variables provided in `client/.env.example`.

The frontend uses Vite environment variables for application configuration and API communication.

---

## ▶️ Running the Application

### Start Both Applications

From the root project directory:

```powershell
npm run dev
```

### Run the Backend Separately

Open a terminal:

```powershell
npm run dev:server
```

Backend development server:

```text
http://localhost:5000
```

### Run the Frontend Separately

Open another terminal:

```powershell
npm run dev:client
```

Frontend development server:

```text
http://localhost:5175
```

The frontend development port may vary depending on Vite configuration and port availability.

### Backend Health Check

After starting the backend and connecting MongoDB, test:

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

The health endpoint reports application and database connection status.

---

## 🔗 API Overview

The backend REST API uses the base path:

```text
/api/v1
```

The main API modules include:

| Module | Functionality |
|---|---|
| Authentication | Registration, login, current user and logout |
| Issues | Create, list, view and manage complaints |
| Comments | Add and retrieve complaint comments |
| Votes | Upvote and remove votes |
| Admin | Dashboard statistics, department and staff management |
| Department Staff | Department queue and assigned complaint management |
| Activity | Complaint activity history, where implemented in the deployed version |

Protected endpoints require authentication and enforce role-based permissions.

---

## 🔐 Security Features

Security was considered throughout the application development process.

### Authentication

- Password hashing using bcryptjs.
- JWT-based authentication.
- Short-lived access tokens.
- HTTP-only refresh-token cookies.
- Refresh-token rotation.
- Refresh-session revocation.
- Logout and token revocation support.

### Authorization

- Citizen, Department Staff and Admin roles.
- Protected routes and API endpoints.
- Department and staff assignment checks.
- Restricted access to complaint information.

### Input and Environment Validation

- Zod request validation.
- Environment variable validation.
- Rejection of insecure production configuration.
- Centralized error handling.

### Image Upload Security

- Image type and size restrictions.
- Image decoding and validation using Sharp.
- Image re-encoding.
- EXIF and metadata removal.
- UUID-based filenames.
- Cleanup of partial file writes.

### Database and API Security

- Helmet security headers.
- CORS configuration.
- Authentication rate limiting.
- Protected database operations.
- Transaction-based voting operations.
- Concurrent update protection.
- Privacy-aware complaint response formatting.

---

## 🧪 Testing and Verification

CIVIIC uses automated testing to verify backend and frontend functionality.

### Type Checking

```powershell
npm run typecheck
```

### Linting

```powershell
npm run lint
```

### Automated Tests

```powershell
npm run test
```

### Production Build

```powershell
npm run build
```

### Phase 1 Verification

The Complaint Activity Timeline implementation was reported to pass:

| Verification | Result |
|---|---|
| Type checking | Passed |
| Linting | Passed |
| Production build | Passed |
| Backend tests | 100 passed |
| Frontend tests | 61 passed |
| Total automated tests | 161 passed |

These results are from the local Phase 1 development verification. Run the checks again against the latest repository version before submission.

---

## 📸 Screenshots and Demonstration

Screenshots should be added to a `docs/screenshots/` directory.

Suggested screenshots:

| Screenshot | Description |
|---|---|
| Home Page | CIVIIC landing page |
| Citizen Dashboard | Citizen complaint overview |
| Report Complaint | Complaint submission form |
| Admin Dashboard | Administrative dashboard |
| Department Staff Dashboard | Department complaint queue |
| Complaint Details | Complaint information and status |
| Activity Timeline | Complaint activity history |

After adding actual screenshot files, display them using:

```markdown
![CIVIIC Home Page](docs/screenshots/home.png)

![Citizen Dashboard](docs/screenshots/citizen-dashboard.png)

![Admin Dashboard](docs/screenshots/admin-dashboard.png)

![Department Staff Dashboard](docs/screenshots/staff-dashboard.png)

![Complaint Activity Timeline](docs/screenshots/activity-timeline.png)
```

Only add screenshots that exist in the public repository.

**Repository:** https://github.com/renusree-123/CIVIIC

---

## 🤖 AI Development Experience – Code0

During CIVIIC development, Code0 (CodeZero), the VS Code extension, was used as an AI-assisted development tool for understanding the application architecture, reviewing backend implementation, identifying potential security weaknesses and evaluating development approaches.

Code0 was used as an assistant rather than an unquestioned source of truth.

Its suggestions and findings were reviewed against the actual source code. Important recommendations were independently checked through code inspection, automated tests and application behavior.

The development workflow involved:

1. Asking Code0 to understand the project requirements and architecture.
2. Using it to review backend implementation and security-sensitive operations.
3. Comparing its findings with a separate security review.
4. Evaluating suggested improvements against the existing codebase.
5. Verifying implemented changes through tests and technical checks.

### Code0 Development Activities

#### 1. Project Architecture and Development Planning

**Prompt / Task:**

Asked Code0 to inspect the project requirements and prepare a structured implementation plan for CIVIIC, including application architecture, user roles, backend modules, frontend functionality and development milestones.

**How Code0 Assisted:**

- Helped analyze the overall application requirements.
- Suggested a milestone-based development approach.
- Identified major application components and dependencies.
- Helped organize implementation work into smaller development stages.

**Independent Verification:**

- Compared the proposed architecture with the actual project requirements.
- Checked that the system supported Citizen, Department Staff and Admin roles.
- Corrected suggestions that introduced unrelated project-management concepts.
- Reviewed the final architecture against the existing application structure.

**Outcome:**

Established a more structured development roadmap for CIVIIC and clarified the responsibilities of its major application modules.

#### 2. Backend Security and Authorization Review

**Prompt / Task:**

Asked Code0 to review backend issue-management functionality, focusing on:

- Issue ownership.
- Admin assignments.
- Department authorization.
- Staff access restrictions.
- Complaint status transitions.
- Upvote operations.
- Comment permissions.
- Image uploads.
- Location privacy.
- Production error handling.

**How Code0 Assisted:**

Code0 helped inspect the backend implementation and identify areas that required additional security review.

It helped organize the review around authentication, authorization, data validation and sensitive complaint operations.

**Independent Verification:**

- Inspected Express routes and authorization middleware.
- Reviewed department and staff access checks.
- Checked issue ownership restrictions.
- Examined image-upload validation and privacy-related response formatting.
- Compared recommendations against actual application behavior.

**Outcome:**

Identified security-sensitive areas requiring closer inspection and created a checklist for backend security improvements.

#### 3. Independent Security Review and Vulnerability Analysis

**Prompt / Task:**

Used Code0 to inspect the backend security implementation and requested a separate Security Reviewer assessment to evaluate potential vulnerabilities.

**How Code0 Assisted:**

The review process helped identify potential weaknesses in:

- Environment configuration.
- Image validation.
- Vote-count concurrency.
- Concurrent issue updates.
- Department-level authorization.
- Location privacy.
- Error handling.

**Independent Verification:**

Reviewed the findings against the source code instead of accepting them automatically.

Checked the relevant configuration, image-processing, voting, issue-management and authorization logic.

**Outcome:**

Produced a security improvement checklist that guided subsequent backend hardening work.

#### 4. Backend Security Improvements

**Prompt / Task:**

Used the security findings as guidance while improving the existing backend implementation.

**How Code0 Assisted:**

Code0's review findings helped identify areas where the implementation needed stronger validation, authorization and concurrency handling.

**Independent Verification:**

The subsequent implementation work included:

- Removing insecure default production secrets.
- Adding stronger environment validation.
- Using Sharp to decode, validate and sanitize uploaded images.
- Removing image metadata during re-encoding.
- Improving vote operations with database transactions.
- Adding concurrent update protection.
- Strengthening privacy-aware issue responses.

These changes were checked through source-code review and relevant automated tests.

**Outcome:**

Improved backend security and reliability by addressing several issues identified during the review process.

#### 5. Complaint Activity Timeline and Testing

**Prompt / Task:**

Used AI-assisted development and review to work on the Complaint Activity Timeline, which presents important complaint events in chronological order.

**How Code0 Assisted:**

The development and review workflow involved examining audit events, activity formatting, access restrictions and testing requirements.

**Independent Verification:**

The implemented Phase 1 functionality was checked through:

- Backend activity API integration tests.
- Role-based access tests.
- Chronological ordering checks.
- Exclusion of internal security audit events.
- Frontend timeline component tests.
- Type checking, linting and production build.

The reported Phase 1 test results were 100 backend tests and 61 frontend tests passed.

**Outcome:**

A reusable Complaint Activity Timeline was integrated into the Citizen, Admin and Department Staff issue details pages in the local development version.

---

## 🚀 Future Enhancements

The following features are planned improvements and should not be confused with already completed functionality:

- Centralized notification center.
- SLA monitoring and deadline alerts.
- Advanced interactive complaint map.
- Resolution evidence uploads.
- Citizen feedback and complaint reopening.
- Duplicate complaint detection.
- Advanced administrative analytics and reporting.
- Advanced search and complaint tracking.
- Additional production deployment and monitoring improvements.

---

## 👩‍💻 Author

**Renusree Pathipati**

- GitHub: [renusree-123](https://github.com/renusree-123)
- Project Repository: [CIVIIC](https://github.com/renusree-123/CIVIIC)

---

## 📄 Project Information

| Detail | Information |
|---|---|
| Project Name | CIVIIC |
| Project Type | Full-Stack Web Application |
| Domain | Civic Issue Reporting and Grievance Management |
| Frontend | React + TypeScript |
| Backend | Node.js + Express.js + TypeScript |
| Database | MongoDB |
| Architecture | Client-Server |
| Development Status | Under Development |

**CIVIIC – Making civic issue reporting more transparent, accessible and accountable.**
<div align="center">

# CIVIIC

### Civic Issue Reporting and Management Platform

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

![License](https://img.shields.io/badge/License-Not_specified-lightgrey?style=flat-square)

[Overview](#project-overview) · [Preview](#application-preview) · [Features](#key-features) · [Setup](#installation-and-setup) · [API](#api-overview) · [Architecture](#system-architecture)

</div>

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Application Preview](#application-preview)
3. [Key Features](#key-features)
4. [User Roles and Permissions](#user-roles-and-permissions)
5. [Technology Stack](#technology-stack)
6. [System Architecture](#system-architecture)
7. [Project Folder Structure](#project-folder-structure)
8. [Application Workflow](#application-workflow)
9. [Installation and Setup](#installation-and-setup)
10. [Environment Variables](#environment-variables)
11. [Running the Application Locally](#running-the-application-locally)
12. [Available Scripts](#available-scripts)
13. [API Overview](#api-overview)
14. [Database Design](#database-design)
15. [Authentication and Security](#authentication-and-security)
16. [Testing and Code Quality](#testing-and-code-quality)
17. [Deployment Architecture](#deployment-architecture)
18. [Future Improvements](#future-improvements)
19. [Contributing](#contributing)
20. [License](#license)
21. [Author](#author)

---

## Project Overview

Potholes, broken streetlights, overflowing drains and missed garbage pickups usually get reported through phone calls or paper forms, and the person who reported them rarely hears back. CIVIIC puts that whole process in one place.

- A **citizen** reports a problem with a description, photos and a location picked on a map.
- An **admin** reviews it and assigns it to a municipal department and, optionally, a specific staff member.
- **Department staff** update the status and post progress notes as they work on it.
- Everyone involved gets **real-time notifications**, and each complaint keeps a **timeline** of what happened and when.

The project is a TypeScript monorepo with a React single-page app in `client/` and an Express REST API in `server/`, backed by MongoDB.

---

## Application Preview

> [!NOTE]
> The images below are placeholders until real screenshots are added. See [`docs/screenshots/README.md`](docs/screenshots/README.md) for the capture checklist.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/landing-page.png" alt="CIVIIC landing page" width="100%"/>
      <br/><sub><b>Landing page</b>: overview of the platform with a live API status card</sub>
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
      <br/><sub><b>Issue details</b>: photos, upvotes, comments and the activity timeline</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/map-view.png" alt="Issues map view" width="100%"/>
      <br/><sub><b>Map view</b>: issues plotted on OpenStreetMap for admins and staff</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/admin-dashboard.png" alt="Admin dashboard" width="100%"/>
      <br/><sub><b>Admin dashboard</b>: platform-wide counts, breakdowns and monthly trends</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/staff-dashboard.png" alt="Department staff dashboard" width="100%"/>
      <br/><sub><b>Staff dashboard</b>: department queue and issues assigned to you</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/notifications.png" alt="Notifications dropdown" width="100%"/>
      <br/><sub><b>Notifications</b>: real-time updates delivered over Server-Sent Events</sub>
    </td>
  </tr>
</table>

---

## Key Features

### Reporting issues

- Report form with title, description, **7 categories** (roads, water, electricity, sanitation, public safety, parks, other) and **4 priority levels** (low, medium, high, critical).
- Attach **up to 5 photos** (JPG, PNG or WebP, 5 MB each). Every image is decoded and re-encoded on the server with **Sharp**, which also strips EXIF data such as GPS tags.
- Pick a location with **Leaflet + OpenStreetMap**: search an address, click the map, drag the marker or use the browser's current location. The address is filled in through reverse geocoding.
- Geocoding goes through a backend proxy for **Nominatim** that keeps to 1 request per second and caches results for 10 minutes.

### Tracking and community participation

- **My complaints** list and a dashboard with status counts for the citizen's own reports.
- **Public issues** list with category and status filters and pagination.
- **Upvotes**, limited to one per citizen per issue and recorded in a MongoDB transaction so the count stays correct.
- **Comments** on issues. Staff comments are logged as progress updates in the timeline.
- **Activity timeline** built from the audit log: created, assigned, status changed, staff update.
- **Location privacy**: anonymous and unrelated viewers only see the ward and coordinates rounded to about 1 km. The full address and exact pin are shown only to the reporter, the responsible staff and admins.

### Department workflow

- Department queue with an **"assigned to me"** filter, table view and **map view**.
- Status updates follow a fixed set of allowed transitions (see [Application Workflow](#application-workflow)).
- Issue assignment and status changes use version checks, so two people editing the same issue get a clear `409 Conflict` instead of silently overwriting each other.

### Administration and analytics

- **Admin dashboard** with total issues, counts by status, priority, category and department, a 12-month trend, resolution rate and average resolution time, all computed with MongoDB aggregation.
- **Department management**: create, edit and deactivate departments, each with contact details and an SLA value in hours. A department with active staff can't be deactivated.
- **Staff management**: create, edit and deactivate staff accounts. Deactivating a staff member ends all of their sessions.
- **Assignment** to a department and optional staff member, with checks that the department is active and the staff member belongs to it.

### Notifications

- In-app notifications with unread count, mark as read and mark all as read.
- **Real-time delivery with Server-Sent Events (SSE)**, 25-second heartbeats and automatic reconnect with backoff on the client.
- Duplicate events are filtered with a unique key per user and event.

### Platform

- Health endpoints for general status, liveness and readiness.
- Centralised error handling with consistent JSON error responses.
- Zod validation of environment variables at startup, plus request bodies and query strings.
- Graceful shutdown that closes SSE streams, the HTTP server and the database connection.

### Implementation status

| Area | Status | Notes |
| --- | --- | --- |
| Email notifications (Nodemailer) | **Deferred** | Code is in place but stays off unless the `SMTP_*` variables are set. |
| Comment moderation | **API only** | `DELETE /issues/:id/comments/:commentId` exists for admins; there is no UI button yet. |
| Department SLA hours | **Partial** | Stored and editable per department; not yet used for overdue alerts. |
| `rejected` status | **Not exposed** | Defined in the Issue schema, but the status workflow does not allow moving an issue to it. |
| Cloud image storage | **Not implemented** | Images are stored on local disk through a `StorageProvider` interface that can be swapped out later. |

---

## User Roles and Permissions

CIVIIC has three roles. The backend enforces them with an `authorize(...)` middleware on every protected route, and the frontend uses a `ProtectedRoute` component to send users to the dashboard for their role.

| Capability | Citizen | Department Staff | Admin |
| --- | :---: | :---: | :---: |
| Create an account through the public sign-up form | ✅ | — | — |
| Report issues with photos and a map location | ✅ | — | — |
| Browse public issues and upvote | ✅ | — | — |
| View own complaints and their timeline | ✅ | — | — |
| Comment on issues | ✅ | ✅ ¹ | ✅ |
| View the department queue and "assigned to me" | — | ✅ | — |
| Update issue status | — | ✅ ¹ | ✅ |
| View all issues (table and map) | — | — | ✅ |
| Assign issues to a department and staff member | — | — | ✅ |
| Manage departments | — | — | ✅ |
| Create, edit and deactivate staff accounts | — | — | ✅ |
| Platform analytics dashboard | — | — | ✅ |
| Real-time notifications | ✅ | ✅ | ✅ |
| Edit profile and change password | ✅ | ✅ | ✅ |

¹ Only for issues in the staff member's own department or assigned to them directly.

**How accounts are created**

- **Citizens** sign up themselves. Public registration always creates a citizen account, whatever the request body says.
- **Department staff** are created by an admin from the Staff page.
- **The first admin** is created with the `admin:create` script (see [Running the Application Locally](#running-the-application-locally)).

---

## Technology Stack

| Layer | Technology | Version | Used for |
| --- | --- | --- | --- |
| Frontend | React | 19 | UI |
| | TypeScript | 5.7 | Static typing (strict mode) |
| | Vite | 6 | Dev server, proxy and production build |
| | Tailwind CSS | 4 | Styling (via `@tailwindcss/vite`) |
| | React Router | 7 | Routing and role-based route guards |
| | Leaflet / React Leaflet | 1.9 / 5 | Location picker, issue maps and markers |
| | Zod | 4 | Validating client environment config |
| Backend | Node.js | 20+ | Runtime |
| | Express | 4.21 | REST API and SSE endpoint |
| | TypeScript | 5.7 | Static typing (strict mode) |
| | Mongoose | 9 | MongoDB models, indexes and queries |
| | Zod | 4 | Environment, body and query validation |
| | jsonwebtoken | 9 | Access and refresh tokens |
| | bcryptjs | 2.4 | Password hashing |
| | Multer | 1.4 | Multipart uploads (kept in memory) |
| | Sharp | 0.35 | Image verification, re-encoding and metadata removal |
| | Helmet, cors, cookie-parser, express-rate-limit | — | HTTP security middleware |
| | Nodemailer | 10 | SMTP email (deferred) |
| Database | MongoDB | — | Primary data store (MongoDB Atlas recommended) |
| Testing | Vitest | 3 | Test runner for client and server |
| | Supertest | 7 | HTTP tests for the API |
| | mongodb-memory-server | 10 | In-memory MongoDB for server tests |
| | React Testing Library + jest-dom | 16 / 6 | Component and page tests (jsdom) |
| Tooling | ESLint + typescript-eslint | 9 / 8 | Linting |
| | tsx | 4 | Running the API in watch mode |
| | concurrently | 9 | Running client and server together |
| External | OpenStreetMap tiles, Nominatim | — | Map tiles and geocoding |

Versions are the major/minor ranges declared in the `package.json` files.

---

## System Architecture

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

**How a request travels**

1. The browser loads the React app. In development, Vite proxies `/api` and `/uploads` to the API on port 5000. In production, Vercel rewrites do the same job.
2. Express runs each request through Helmet, CORS (locked to `CLIENT_ORIGIN`), JSON parsing (1 MB limit) and cookie parsing.
3. Protected routes check the JWT access token and the user's role, then validate the input with Zod.
4. Route handlers read and write MongoDB through Mongoose, write an audit log entry for issue changes, and create notifications.
5. New notifications are pushed straight away to any open SSE connection that user has.
6. Errors go to one central handler that returns `{ "status": "error", "message": "..." }`.

Uploaded images are served as static files from `/uploads/<uuid>.<ext>`.

---

## Project Folder Structure

```text
CIVIIC/
├── client/                         # React + TypeScript frontend (Vite)
│   ├── src/
│   │   ├── __tests__/              # Vitest + React Testing Library tests
│   │   ├── components/             # Layout, navbar, sidebar, maps, notification bell, timeline, UI parts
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
│   ├── vite.config.ts              # Dev server and /api, /uploads proxy
│   └── vitest.config.ts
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
│   ├── .env.example
│   └── vitest.config.ts
├── docs/
│   ├── architecture.md
│   ├── deployment.md               # Detailed production deployment guide
│   └── screenshots/                # Images used in this README
├── render.yaml                     # Render Blueprint for the API
├── package.json                    # Root scripts: dev, build, typecheck, lint, test
└── README.md
```

---

## Application Workflow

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

### Issue status lifecycle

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

Both staff and admins move issues through these states. Any other transition is rejected with `400 Bad Request`, and the error message lists the allowed next states.

### Who gets notified

| Event | Recipients |
| --- | --- |
| Issue created | All active admins |
| Issue assigned | The assigned staff member, other staff in the new department, and the citizen who reported it |
| Status changed | The citizen who reported it and the assigned staff member |
| Comment or staff progress note | The citizen who reported it and the assigned staff member. If a citizen comments on an issue that has a department but no assignee, that department's staff are notified instead. The author is never notified of their own comment |

---

## Installation and Setup

### Prerequisites

- **Node.js 20 or newer** and **npm 10 or newer**
- **Git**
- **MongoDB**, either a MongoDB Atlas cluster (recommended) or a local MongoDB server

> [!IMPORTANT]
> Upvotes use MongoDB **transactions**, and transactions only work on a replica set. MongoDB Atlas clusters are replica sets out of the box. A plain standalone local `mongod` runs everything else, but upvoting will fail. For local development, either use Atlas or start MongoDB as a single-node replica set (shown below).

All commands below are for **Windows PowerShell** and are run from the repository root unless stated otherwise.

### 1. Clone the repository

```powershell
git clone https://github.com/renusree-123/CIVIIC.git
Set-Location CIVIIC
```

### 2. Install dependencies

The root, server and client each have their own `package.json`.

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

Both `.env` files are already listed in `.gitignore`. Keep it that way.

### 4. Configure MongoDB

Open `server\.env` and set `MONGODB_URI`.

**Option A: MongoDB Atlas (recommended)**

1. Create a cluster and a database user with `readWrite` access to a `civiic` database.
2. Add your IP address under **Network Access**.
3. Copy the connection string from **Connect → Drivers** into `MONGODB_URI`. It has the form `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/civiic`.

**Option B: Local MongoDB as a single-node replica set**

```powershell
# Terminal 1: start mongod as a replica set (the data folder must exist)
New-Item -ItemType Directory -Force -Path C:\data\civiic-rs | Out-Null
mongod --replSet rs0 --dbpath C:\data\civiic-rs --port 27017

# Terminal 2: initialise the replica set once
mongosh --eval "rs.initiate()"
```

Then use `mongodb://127.0.0.1:27017/civiic?replicaSet=rs0` as `MONGODB_URI`.

If MongoDB is already running as a Windows service, stop it first or point the commands above at a different port.

### 5. Set a JWT secret

`JWT_SECRET` must be at least 32 characters. The value in `.env.example` works for local development only; the server refuses to start in production with that placeholder. To generate a strong secret:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Paste the output into `JWT_SECRET` in `server\.env`.

---

## Environment Variables

The server and client validate their environment with Zod when they start. A missing or invalid required value stops startup with an error that names the variable but never prints its value.

### Server (`server/.env`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `NODE_ENV` | Yes | — | `development`, `test` or `production` |
| `PORT` | No | `5000` | Port the API listens on |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Exact frontend origin, used for CORS and the CSRF origin check |
| `MONGODB_URI` | No | `mongodb://127.0.0.1:27017/civiic` | MongoDB connection string (`mongodb://` or `mongodb+srv://`) |
| `JWT_SECRET` | Yes | — | Signing secret, at least 32 characters. Known placeholder values are rejected in production |
| `UPLOADS_DIR` | No | `server/uploads` | Folder where processed images are saved |
| `GEOCODING_BASE_URL` | No | `https://nominatim.openstreetmap.org` | Nominatim-compatible geocoding service |
| `GEOCODING_USER_AGENT` | No | `CIVIIC/1.0 (civic-issue-reporting)` | User-Agent sent to the geocoding service |
| `SMTP_HOST` | No | — | SMTP server. Leave unset to keep email off (deferred) |
| `SMTP_PORT` | No | `587` | SMTP port |
| `SMTP_SECURE` | No | `false` | `true` for implicit TLS |
| `SMTP_USER` / `SMTP_PASS` | No | — | SMTP credentials; set both or neither |
| `SMTP_FROM` | No | — | Sender address for outgoing email |

### Client (`client/.env`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `VITE_APP_NAME` | No | `CIVIIC` | App name shown in the UI |
| `VITE_API_BASE_URL` | No | `/api/v1` | Base URL for API calls. Keep `/api/v1` when using the Vite proxy or Vercel rewrites |
| `VITE_API_PROXY_TARGET` | No | `http://localhost:5000` | Where the Vite dev server forwards `/api` and `/uploads` |

> [!CAUTION]
> Never commit `.env` files, connection strings, passwords or secrets. In production, set these values in your hosting provider's secret settings.

---

## Running the Application Locally

### Start everything

```powershell
npm run dev
```

This starts both apps with `concurrently`:

| App | URL |
| --- | --- |
| Frontend (Vite) | http://localhost:5173 |
| API (Express) | http://localhost:5000/api/v1 |

### Or run them in separate terminals

```powershell
# Terminal 1: API in watch mode
npm run dev:server

# Terminal 2: frontend dev server
npm run dev:client
```

### Create the first admin account

Run this once, after MongoDB is configured:

```powershell
npm --prefix server run admin:create
```

The script creates a default admin account if one doesn't exist yet; the default login details are defined in `server/src/scripts/createInitialAdmin.ts`. **Sign in and change that password straight away** from the Profile page. After that, create departments and staff accounts from the admin pages, and register a citizen account through the sign-up page.

### Check that the API is healthy

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

The response includes `"database": "connected"` once MongoDB is reachable.

---

## Available Scripts

### Root (`package.json`)

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API and the frontend together |
| `npm run dev:server` | Runs only the API (`tsx watch`) |
| `npm run dev:client` | Runs only the Vite dev server |
| `npm run build` | Builds the server, then the client |
| `npm run typecheck` | Type-checks the server and the client |
| `npm run lint` | Runs ESLint on the server and the client |
| `npm run test` | Runs the server tests, then the client tests |

### Server (`server/package.json`)

| Command | What it does |
| --- | --- |
| `npm --prefix server run dev` | Starts the API with `tsx watch src/index.ts` |
| `npm --prefix server run build` | Compiles TypeScript to `server/dist` |
| `npm --prefix server run start` | Runs the compiled API (`node dist/index.js`) |
| `npm --prefix server run typecheck` | `tsc --noEmit` |
| `npm --prefix server run lint` | `eslint src` |
| `npm --prefix server run test` | `vitest run` |
| `npm --prefix server run admin:create` | Creates the initial admin account |

### Client (`client/package.json`)

| Command | What it does |
| --- | --- |
| `npm --prefix client run dev` | Starts the Vite dev server on port 5173 |
| `npm --prefix client run build` | Type-checks (`tsc -b`) and builds to `client/dist` |
| `npm --prefix client run preview` | Serves the production build locally |
| `npm --prefix client run typecheck` | `tsc -b --noEmit` |
| `npm --prefix client run lint` | `eslint src` |
| `npm --prefix client run test` | `vitest run` |

---

## API Overview

All endpoints live under **`/api/v1`**. Successful responses look like `{ "status": "ok", "data": { ... } }` and errors look like `{ "status": "error", "message": "..." }`. Protected endpoints expect an `Authorization: Bearer <access token>` header.

<details>
<summary><b>Health</b>: 3 endpoints</summary>

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | Service name, environment, database status and timestamp |
| GET | `/health/live` | Public | Liveness check |
| GET | `/health/ready` | Public | `200` when MongoDB is connected, `503` otherwise |

</details>

<details>
<summary><b>Authentication</b> (<code>/auth</code>): 7 endpoints</summary>

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public, rate-limited | Creates a citizen account, returns an access token and sets the refresh cookie |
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
| POST | `/issues` | Authenticated | Creates an issue (`multipart/form-data`, up to 5 files in the `images` field) |
| GET | `/issues` | Public | Paginated list with `page`, `limit`, `status`, `category`, `priority`, `departmentId` and `search` filters |
| GET | `/issues/my` | Authenticated | Issues reported by the current user |
| GET | `/issues/my/stats` | Authenticated | Status counts for the current user's issues |
| GET | `/issues/department` | Staff, Admin | Department queue (supports `assignedToMe=true`) |
| GET | `/issues/department/stats` | Staff, Admin | Queue and "assigned to me" statistics |
| GET | `/issues/:id` | Public | Issue details (location detail depends on who is asking) |
| GET | `/issues/:id/activity` | Authenticated | Activity timeline from the audit log |
| PATCH | `/issues/:id/assign` | Admin | Assigns a department and optional staff member |
| PATCH | `/issues/:id/status` | Staff ¹, Admin | Moves the issue to an allowed next status |
| POST | `/issues/:id/upvote` | Citizen | Adds an upvote |
| DELETE | `/issues/:id/upvote` | Citizen | Removes the upvote |
| GET | `/issues/:id/comments` | Public | Comments in chronological order |
| POST | `/issues/:id/comments` | Authenticated ¹ | Adds a comment or staff progress note |
| DELETE | `/issues/:id/comments/:commentId` | Admin | Removes a comment (moderation) |

¹ Staff are limited to issues in their department or assigned to them.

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
| GET | `/admin/departments` | Admin | List departments |
| POST | `/admin/departments` | Admin | Create a department |
| PATCH | `/admin/departments/:id` | Admin | Update or deactivate a department |
| GET | `/admin/staff` | Admin | List staff accounts |
| POST | `/admin/staff` | Admin | Create a staff account |
| PATCH | `/admin/staff/:id` | Admin | Update, move or deactivate a staff account |

</details>

Uploaded images are served at `GET /uploads/<filename>` (outside `/api/v1`).

---

## Database Design

CIVIIC uses eight MongoDB collections, defined as Mongoose models in `server/src/models/`.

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
        string name
        string email UK
        string passwordHash
        string role
        ObjectId departmentId FK
        boolean isActive
    }
    DEPARTMENT {
        ObjectId _id PK
        string name UK
        string code UK
        string description
        number slaHours
        boolean isActive
    }
    ISSUE {
        ObjectId _id PK
        string title
        string description
        string category
        string status
        string priority
        object location
        array images
        ObjectId creatorId FK
        ObjectId assigneeId FK
        ObjectId departmentId FK
        number voteCount
    }
    COMMENT {
        ObjectId _id PK
        ObjectId issueId FK
        ObjectId authorId FK
        string content
    }
    VOTE {
        ObjectId _id PK
        ObjectId issueId FK
        ObjectId voterId FK
    }
    NOTIFICATION {
        ObjectId _id PK
        ObjectId userId FK
        string type
        string subject
        ObjectId issueId FK
        string eventKey
        boolean isRead
    }
    REFRESH_SESSION {
        ObjectId _id PK
        ObjectId userId FK
        string tokenHash UK
        date expiresAt
        date revokedAt
    }
    AUDIT_LOG {
        ObjectId _id PK
        string action
        string targetType
        ObjectId targetId
        ObjectId actorId FK
        object changes
    }
```

| Collection | Purpose | Notable rules and indexes |
| --- | --- | --- |
| `users` | All accounts | Unique email; role is `citizen`, `department_staff` or `admin`; password hash excluded from queries by default |
| `departments` | Municipal departments | Unique name and code (code stored in upper case); `slaHours` defaults to 72 |
| `issues` | Reported problems | Title 5–160 chars, description 10–5000 chars, at most 5 images; location holds address, ward, latitude and longitude; indexes on status/priority/date, creator, assignee, department and category |
| `comments` | Comments and staff progress notes | 1–2000 chars; indexed by issue and date |
| `votes` | Upvotes | Unique `(issueId, voterId)` pair, so one vote per citizen per issue |
| `notifications` | In-app notifications | Unique `(userId, eventKey)` to drop duplicates; index on `(userId, isRead, createdAt)` |
| `refreshsessions` | Refresh token sessions | Stores only a SHA-256 hash of the token; TTL index removes expired sessions automatically |
| `auditlogs` | History of issue changes and moderation | Indexed by target and date, and by actor and date; feeds the activity timeline |

**Allowed values**

- Categories: `roads`, `water`, `electricity`, `sanitation`, `public_safety`, `parks`, `other`
- Priorities: `low`, `medium`, `high`, `critical`
- Statuses used by the workflow: `open`, `in_progress`, `resolved`, `closed`

All collections have automatic `createdAt` and `updatedAt` timestamps.

---

## Authentication and Security

### Session model

| Piece | How it works |
| --- | --- |
| Passwords | Hashed with bcryptjs (12 salt rounds); minimum 8 characters |
| Access token | JWT valid for **15 minutes**, sent as a Bearer token. The client keeps it in memory only, never in `localStorage` or `sessionStorage` |
| Refresh token | JWT valid for **7 days** in an `HttpOnly` cookie named `civiic_refresh` (`SameSite=Lax`, `Secure` in production, scoped to `/api/v1/auth`). It is signed with a separate key derived from `JWT_SECRET` |
| Refresh sessions | Stored in MongoDB as SHA-256 hashes and **rotated on every refresh**. Reusing an old refresh token revokes all of that user's sessions |
| Silent refresh | When a request gets `401`, the client refreshes once and retries. Parallel refreshes are merged into one call so rotation can't race |
| Logout | Revokes the current access token (by its `jti`) and the refresh session, and clears the cookie |
| Password change | Revokes every refresh session for the user, then issues a fresh one for the current device |
| Deactivation | Deactivated users can't sign in, and deactivating a staff account revokes their sessions |

### Other protections

- **Role-based access control** on every protected route, plus route guards in the React app.
- **CSRF check**: cookie-based, state-changing auth routes verify that `Origin` or `Referer` matches `CLIENT_ORIGIN`.
- **Rate limiting**: login and registration allow 20 requests per 15 minutes per IP.
- **Helmet** security headers, **CORS** restricted to `CLIENT_ORIGIN`, and a **1 MB** JSON body limit.
- **Input validation** with Zod for bodies and query strings, ObjectId checks on route parameters, and escaped regular expressions for text search.
- **Upload hardening**: extension and MIME allow-lists, 5 files and 5 MB per file, real image decoding with Sharp, a check that the content matches the declared type, re-encoding with all metadata removed, random UUID file names, and cleanup of saved files if the request fails.
- **Privacy**: public views show approximate location only and hide internal user and department IDs.
- **Safe concurrency**: version checks on assignment and status changes, and transactions plus a unique index for votes.
- **Safe errors and logs**: production error responses hide internal messages, and request logs record only method, path, status and duration (no headers, cookies or bodies).
- **Production config checks**: known development JWT secrets are rejected when `NODE_ENV=production`, and `trust proxy` is enabled so rate limiting sees real client IPs behind a reverse proxy.

---

## Testing and Code Quality

```powershell
npm run test        # server tests, then client tests
npm run typecheck   # tsc for both apps
npm run lint        # ESLint for both apps
npm run build       # production build for both apps
```

**Server tests** (`server/src/__tests__/`) use Vitest, Supertest and `mongodb-memory-server`, so they don't need your own MongoDB. Tests that touch upvotes start an in-memory replica set to support transactions. They cover:

- Registration, login, refresh rotation and reuse detection, logout, profile and password changes
- Issue creation, listing, privacy rules, activity timeline and concurrent updates
- Upvotes, comments and department-level access rules
- Image upload security and the storage provider
- Admin departments, staff, lookups and statistics
- Notifications, the SSE stream and (mocked) email delivery
- Geocoding proxy, health endpoints, environment validation and database connection

**Client tests** (`client/src/__tests__/`) use Vitest, React Testing Library and jsdom. They cover routing and auth guards, the citizen, staff and admin pages, the Leaflet map components, the notification bell and SSE handling, the activity timeline and the admin API helpers.

> [!NOTE]
> The first server test run downloads a MongoDB binary for `mongodb-memory-server`, so it needs internet access.

**Code quality**

- TypeScript `strict` mode in both apps (the client also flags unused locals and parameters).
- ESLint 9 flat config with `typescript-eslint`, plus React Hooks rules on the client.
- No CI workflow is set up yet; run the four commands above before opening a pull request.

---

## Deployment Architecture

The repository includes configuration for this setup. No public demo URL is listed here.

```mermaid
flowchart LR
    B[Browser] -->|HTTPS| V["Vercel<br/>static React build"]
    V -->|"rewrites /api and /uploads"| R["Render web service<br/>Express API, single instance"]
    R --> M[("MongoDB Atlas")]
    R --> D[("Persistent disk<br/>/var/data/civiic/uploads")]
    R -->|"geocoding"| N[Nominatim]
    B -->|"map tiles"| O[OpenStreetMap]
```

| Part | Where | Config |
| --- | --- | --- |
| Frontend | Vercel | Root `client`, build `npm run build`, output `dist`. `client/vercel.json` rewrites `/api/*` and `/uploads/*` to the backend so the refresh cookie stays same-site |
| Backend | Render | `render.yaml` defines the `civiic-api` service: root `server`, build `npm ci && npm run build`, start `npm run start`, health check `/api/v1/health/ready`, and a 1 GB disk for uploads |
| Database | MongoDB Atlas | Replica set (needed for vote transactions), least-privilege user, IP allow-list |

**Things to know before deploying**

- Replace `YOUR_RENDER_BACKEND_URL` in `client/vercel.json` with the real backend URL, and set `CLIENT_ORIGIN` on the backend to the exact Vercel origin.
- Run the API as **one instance**. SSE connections, the geocoding rate limiter and cache, and the access-token revocation list are all kept in memory.
- The host must allow long-lived HTTP connections for the SSE stream, which rules out serverless functions for the API.
- Render's Free instance type [doesn't support persistent disks](https://render.com/docs/free), so uploaded images would be lost on every restart, redeploy or spin-down. It also spins down after 15 minutes without traffic and blocks the usual SMTP ports.

The full checklist, including secret rotation, backups and rollback, is in [`docs/deployment.md`](docs/deployment.md).

---

## Future Improvements

These are not implemented yet:

- **Cloud object storage** (for example S3 or Cloudflare R2) behind the existing `StorageProvider` interface, so images don't depend on a server disk.
- **Redis** for SSE fan-out, geocoding rate limiting and caching, and token revocation, so the API can run on more than one instance.
- **Turn on email notifications** by configuring an SMTP provider; the sending code and templates already exist.
- **SLA tracking**: use each department's `slaHours` to flag overdue issues on the dashboards.
- **Comment moderation UI** for admins, on top of the existing delete endpoint.
- **Rejection flow** with a reason, using the `rejected` status that the schema already defines.
- **Initial admin credentials from environment variables** instead of defaults in the seed script.
- **Password reset and email verification.**
- **Public issues map for citizens**, using the approximate coordinates the API already returns.
- **Code-splitting** the frontend, since the production build currently produces a bundle over 500 kB.
- **CI pipeline** (for example GitHub Actions) running typecheck, lint, tests and build on every pull request.

---

## Contributing

Contributions are welcome.

1. Fork the repository and create a branch from `main`:
   ```powershell
   git checkout -b feature/short-description
   ```
2. Make your changes and keep them focused on one thing.
3. Check that everything passes:
   ```powershell
   npm run typecheck
   npm run lint
   npm run test
   npm run build
   ```
4. Commit with a clear message and open a pull request that explains what changed and why.

Please never commit `.env` files, credentials or files from `server/uploads/`.

---

## License

No license has been specified for this project yet, so by default all rights are reserved by the author. If you want others to use, modify or share the code, add a `LICENSE` file (for example MIT or Apache-2.0).

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

---

## Author

**K Chetan Varun**

<!-- Add your GitHub, LinkedIn and email links here, for example:
- GitHub: https://github.com/<your-username>
- LinkedIn: https://www.linkedin.com/in/<your-profile>
-->

Repository: [github.com/renusree-123/CIVIIC](https://github.com/renusree-123/CIVIIC)

<div align="center">
<sub>If you find this project useful, consider giving it a star.</sub>
</div>
