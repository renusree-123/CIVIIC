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
