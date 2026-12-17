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
# CIVIIC – Civic Issue Reporting and Grievance Management Platform

A web-based civic grievance management platform that connects citizens, municipal departments and administrators through a centralized system for reporting, tracking and resolving civic issues.

CIVIIC aims to make civic issue reporting more accessible, improve communication between citizens and departments, and provide transparency throughout the complaint resolution process.

---

## Table of Contents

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
13. [Testing and Verification](#-testing-and-verification)
14. [Screenshots and Demonstration](#-screenshots-and-demonstration)
15. [AI-Assisted Development Experience – Code0](#-ai-assisted-development-experience--code0)
16. [Code0 Development Activities](#-code0-development-activities)
17. [Future Enhancements](#-future-enhancements)
18. [Author](#-author)

---

## 📌 Project Overview

**CIVIIC** is a full-stack civic issue reporting and grievance management application developed using the MERN ecosystem with TypeScript.

The platform allows citizens to report public infrastructure and civic problems, while department staff can manage assigned complaints and update their progress. Administrators oversee departments, staff assignments and complaint management.

The application follows a role-based access control system with three primary roles:

- Citizen
- Department Staff
- Admin

## 🎯 Problem Statement

Citizens often face difficulties reporting civic problems and tracking whether their complaints have been addressed.

Traditional complaint management processes can lack transparency, centralized tracking and effective communication between citizens and responsible departments.

CIVIIC addresses these challenges by providing:

- A centralized platform for reporting civic issues.
- Department-wise complaint management.
- Transparent complaint status tracking.
- Communication between citizens and department staff.
- Administrative monitoring of complaint resolution.

## ✨ Features and Functionality

### Citizen Module
- Register and securely log in.
- Submit civic complaints with descriptions and images.
- Provide issue location information.
- Browse and track submitted complaints.
- View complaint status and updates.
- Upvote complaints.
- Add comments and participate in issue discussions.
- View complaint activity history where the timeline implementation is available.

### Department Staff Module
- Access department-specific complaint queues.
- View assigned complaints.
- Review complaint descriptions, images and authorized location details.
- Update complaint status.
- Add progress comments.
- Manage assigned grievances through the resolution workflow.

### Admin Module
- Admin dashboard with complaint statistics.
- View and manage reported complaints.
- Create and manage departments.
- Create and manage department staff.
- Assign complaints to departments and staff.
- Monitor complaint status and departmental activity.
- Access administrative issue management functionality.

### Complaint Management
- Complaint creation and tracking.
- Department and staff assignment.
- Status management.
- Comments and upvotes.
- Image upload and processing.
- Role-based complaint access.
- Activity history integration in the development version.

## 👥 User Roles

| Role | Responsibilities |
|---|---|
| Citizen | Report civic issues, upload images, track complaints, comment and upvote. |
| Department Staff | Review assigned complaints, post progress updates and manage resolution. |
| Admin | Manage departments, staff, assignments and platform-wide complaint operations. |

## 🛠️ Technology Stack

### Frontend

- React 19
- TypeScript
- Vite
- Tailwind CSS v4
- React Router
- React Leaflet
- Leaflet

### Backend

- Node.js
- Express.js
- TypeScript
- Mongoose
- Zod

### Database

- MongoDB
- MongoDB Atlas
- MongoDB Memory Server for automated testing

### Authentication and Security

- JSON Web Tokens (JWT)
- bcryptjs
- HTTP-only cookies
- Express Rate Limit
- Helmet
- CORS
- Sharp for image processing

### Testing and Development Tools

- Vitest
- Supertest
- React Testing Library
- ESLint
- TypeScript
- Git and GitHub
- Antigravity IDE
- Code0 extension (document actual usage in the AI development section)

## 🏗️ Application Architecture

CIVIIC follows a decoupled client-server architecture.

### Architecture Flow

```mermaid
flowchart TD
    A[User: Citizen / Staff / Admin] --> B[React Frontend]
    B --> C[React Router]
    C --> D[API Requests]
    D --> E[Express Backend]
    E --> F[Authentication & Authorization]
    F --> G[API Routes and Middleware]
    G --> H[Mongoose Models]
    H --> I[(MongoDB Database)]
    E --> J[Image Processing - Sharp]
    J --> K[Image Storage]
    E --> L[Response to Frontend]
    L --> B
```

### Request Flow

1. Users interact with the React frontend.
2. The frontend sends API requests to the Express backend.
3. Authentication middleware verifies user identity.
4. Authorization middleware checks role permissions.
5. Backend services process requests and interact with MongoDB through Mongoose.
6. The backend returns responses to the frontend.

During development, Vite proxies API requests to the backend running on port 5000.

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

*Note: The structure above highlights the main application areas. Refer to the repository for the complete directory structure.*

## 🗄️ Database Design

CIVIIC uses MongoDB with Mongoose for data modeling and database operations.

The project includes models for core application entities such as:

| Model | Purpose |
|---|---|
| User | Stores user accounts and role information. |
| Department | Stores municipal department information. |
| Issue | Stores civic complaints and their details. |
| Comment | Stores complaint discussions and progress updates. |
| Vote | Manages complaint upvotes. |
| Notification | Stores user notifications. |
| AuditLog | Records important application activities. |
| RefreshSession | Supports refresh-token session management. |

## ⚙️ Installation and Setup

### Prerequisites

Install the following before running the application:

- Node.js 20 or later
- npm 10 or later
- MongoDB 6 or later, or MongoDB Atlas
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/renusree-123/CIVIIC.git
cd CIVIIC
```

### 2. Install Dependencies

Run the following commands from the project root:

```powershell
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Configure Environment Variables

Create environment files from the provided examples.

**Backend:**

```powershell
Copy-Item server\.env.example server\.env
```

**Frontend:**

```powershell
Copy-Item client\.env.example client\.env
```

### 4. Configure Backend Environment

Update `server/.env` with your local configuration.

Important variables:

| Variable | Description |
|---|---|
| NODE_ENV | Application environment |
| PORT | Backend server port |
| CLIENT_ORIGIN | Frontend origin |
| MONGODB_URI | MongoDB connection string |
| JWT_SECRET | Secret used for JWT signing |
| SMTP_HOST | Optional email server host |
| SMTP_PORT | Optional email server port |
| SMTP_USER | Optional email username |
| SMTP_PASS | Optional email password |
| GEOCODING_BASE_URL | Optional geocoding service URL |
| UPLOADS_DIR | Optional persistent upload directory |

Use a strong, unique JWT secret of at least 32 characters for your environment. Never commit `.env` files or expose credentials publicly.

### 5. Configure Frontend Environment

The `client/.env.example` contains:

```env
VITE_APP_NAME=CIVIIC
VITE_API_BASE_URL=/api/v1
VITE_API_PROXY_TARGET=http://localhost:5000
```

Ensure the backend and frontend configurations match your local setup.

## ▶️ Running the Application

### Start Both Frontend and Backend

From the project root:

```powershell
npm run dev
```

### Alternatively, Run Separately

**Terminal 1 – Backend:**

```powershell
npm run dev:server
```

Backend:

```text
http://localhost:5000
```

**Terminal 2 – Frontend:**

```powershell
npm run dev:client
```

Frontend:

```text
http://localhost:5173
```

### Backend Health Check

With the backend and MongoDB running, execute:

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

The health response reports the application status and database connection status.

## 🔗 API Overview

The backend exposes REST APIs under:

```text
/api/v1
```

Main API areas include:

| Module | Functionality |
|---|---|
| Authentication | Registration, login, user information and logout |
| Issues | Complaint creation, listing, details and status management |
| Comments | Complaint discussions and progress updates |
| Votes | Complaint upvoting and removal of votes |
| Admin | Dashboard statistics, departments, staff and assignments |
| Department Staff | Department complaint queue and issue management |
| Activity | Complaint activity history, where implemented in the current version |

All protected API operations use authentication and role-based authorization where required.

## 🔐 Security Features

CIVIIC incorporates several security practices:

- Password hashing using bcryptjs.
- JWT-based authentication.
- HTTP-only refresh-token cookies.
- Role-based authorization.
- Request validation using Zod.
- Authentication rate limiting.
- Security headers using Helmet.
- Restricted cross-origin requests using CORS.
- Secure image processing using Sharp.
- Image re-encoding and metadata removal.
- Centralized error handling.
- Database-backed session management.

## 🧪 Testing and Verification

The project includes backend and frontend automated tests.

Run the following commands from the root directory.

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

These scripts execute the corresponding checks for both the backend and frontend.

## 📸 Screenshots and Demonstration
## 📸 Application Preview

<sub>Screenshots of the CIVIIC frontend with sample demo data.</sub>

<p align="center">
  <img src="docs/admin-dashboard.png" alt="Admin analytics dashboard" width="100%"/>
  <br/><sub><b>Admin dashboard</b>: platform-wide counts, resolution rate and monthly complaint trends</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/landing-page.png" alt="CIVIIC landing page" width="100%"/>
      <br/><sub><b>Landing page</b>: hero section with live backend status</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/citizen-dashboard.png" alt="Citizen dashboard" width="100%"/>
      <br/><sub><b>Citizen dashboard</b>: complaint counts, status overview and recent reports</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/login.png" alt="Sign in page" width="100%"/>
      <br/><sub><b>Sign in</b>: one login for citizens, staff and admins</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/register.png" alt="Registration page" width="100%"/>
      <br/><sub><b>Register</b>: citizens create their own account</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/report-issue.png" alt="Report an issue form" width="100%"/>
      <br/><sub><b>Report an issue</b>: title, description, category, priority and location</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/notifications.png" alt="Notifications dropdown" width="100%"/>
      <br/><sub><b>Notifications</b>: live updates in the navbar dropdown</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/issue-details.png" alt="Issue details page" width="100%"/>
      <br/><sub><b>Issue details</b>: status, priority, votes and location</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/admin-assign-issue.png" alt="Admin assigning a complaint" width="100%"/>
      <br/><sub><b>Assign complaint</b>: admin routes it to a department and staff member</sub>
    </td>
  </tr>
  <tr>

    <td width="30%" align="center">
      <img src="docs/staff-dashboard.png" alt="Department staff dashboard" width="100%"/>
      <br/><sub><b>Staff dashboard</b>: department queue and work assigned to you</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/staff-issues.png" alt="Department complaint queue" width="100%"/>
      <br/><sub><b>Department queue</b>: search and filter the department's complaints</sub>
    </td>
    <td width="30%" align="center">
      <img src="docs/admin-issues.png" alt="Admin issue management table" width="100%"/>
      <br/><sub><b>Issue management</b>: every complaint with filters and pagination</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/admin-departments.png" alt="Department management page" width="100%"/>
      <br/><sub><b>Departments</b>: contact details, SLA hours and status</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/admin-staff.png" alt="Staff management page" width="100%"/>
      <br/><sub><b>Staff management</b>: accounts, departments and status</sub>
    </td>
  </tr>
</table>
# 🤖 AI DEVELOPMENT EXPERIENCE – CODE0

During the development of CIVIIC, I used Code0 (CodeZero), an AI-powered VS Code extension, to understand the existing codebase, review application architecture, analyze backend security, identify potential vulnerabilities and improve implementation quality.

I used Code0 as a development assistant rather than blindly accepting its suggestions. I independently reviewed the source code, checked the recommendations against the actual implementation and verified important changes using automated tests and application behavior.

The following five activities demonstrate how Code0 supported my development workflow.

---

## Activity 1: Understanding Project Architecture and Development Planning

### Objective

To understand the overall CIVIIC application architecture and organize the implementation into structured development milestones.

### 1. Prompt Given to Code0

```text
I am developing a full-stack application called CIVIIC –
Civic Issue Reporting and Grievance Management Platform.

The application uses:
- Frontend: React, TypeScript, Vite and Tailwind CSS.
- Backend: Node.js, Express.js and TypeScript.
- Database: MongoDB with Mongoose.
- Authentication: JWT and role-based authorization.

The application has three roles:
1. Citizen
2. Department Staff
3. Admin

Citizens can report civic issues, upload images, track
complaints, comment and upvote issues.

Department Staff can view assigned complaints, update
their status and post progress updates.

Admins can manage departments, staff members and
complaint assignments.

Please inspect the existing repository and help me:

1. Understand the current project architecture.
2. Identify the responsibilities of the frontend,
   backend and database.
3. Identify the important modules and their dependencies.
4. Suggest a milestone-based development plan.
5. Identify missing functionality and possible technical risks.
6. Recommend an implementation order.

Important:
- Analyze the existing repository before suggesting changes.
- Do not rebuild the application.
- Do not introduce unrelated project-management features.
- Keep the three existing user roles unchanged.
```

### 2. Code0 AI Response

Code0 helped organize the application into major functional areas:

**Frontend architecture**
- React pages and reusable components.
- Authentication context and protected routes.
- API service layer for backend communication.
- Separate dashboards based on user roles.

**Backend architecture**
- Express application and REST API routes.
- Authentication and authorization middleware.
- Mongoose database models.
- Validation and centralized error handling.
- Business logic for complaint management.

**Database architecture**
- User management.
- Department management.
- Complaint records.
- Comments and votes.
- Notifications and audit logs.

It also helped organize development into milestones, including repository setup, database models, authentication, complaint management, role-based functionality, administrative functionality and additional improvements.

### 3. Independent Verification

I independently:

- Inspected the existing `client` and `server` directories.
- Reviewed the application entry points and route structure.
- Checked the Mongoose models and their relationships.
- Verified that the three required roles were represented.
- Compared the proposed milestones with the actual project requirements.

I also corrected suggestions that introduced unrelated project-management concepts because CIVIIC is a civic grievance management application.

### 4. Final Outcome

The architecture review helped establish a structured implementation roadmap and clarified the responsibilities of the major application modules.

**What I learned:** How to divide a full-stack application into frontend, backend, database and authentication layers, and how to implement a large project incrementally.

---

## Activity 2: Backend Security and Role-Based Authorization Review

### Objective

To review the backend complaint management APIs and identify authorization weaknesses that could allow users to access complaints or perform actions outside their permissions.

### 1. Prompt Given to Code0

```text
I want you to perform a detailed security review of my
CIVIIC backend.

Please inspect the existing Express routes, controllers,
middleware and Mongoose models.

Focus on the following areas:

1. Issue ownership:
   Can a citizen access or modify another citizen's
   private complaint?

2. Admin assignments:
   Can an administrator assign complaints to departments
   and staff members correctly?

3. Department authorization:
   Can department staff access complaints belonging
   to another department?

4. Status transitions:
   Are invalid complaint status transitions prevented?

5. Upvote functionality:
   Can a user vote multiple times for the same complaint?

6. Comments:
   Are comment permissions correctly restricted?

7. Image uploads:
   Are uploaded files validated securely?

8. Location privacy:
   Are exact complaint locations exposed to unauthorized users?

9. Error handling:
   Are sensitive internal errors or database details
   exposed to API clients?

For every issue you identify, provide:

- Relevant file and function.
- Description of the potential weakness.
- A realistic scenario.
- Why it is a security concern.
- A recommended fix.

Do not modify files yet. First provide a review
based on the existing implementation.
```

### 2. Code0 AI Response

Code0 helped structure the security review around important backend operations.

The review focused on:

| Area | Security concern to investigate |
|---|---|
| Issue ownership | Unauthorized access to another citizen's complaint |
| Department authorization | Staff accessing unrelated department complaints |
| Admin assignment | Invalid department or staff assignment |
| Status transitions | Invalid or unauthorized status changes |
| Upvotes | Duplicate votes and inconsistent vote counts |
| Comments | Unauthorized comments or progress updates |
| Image uploads | Invalid file content and unsafe file handling |
| Location privacy | Exposure of exact location information |
| Error handling | Exposure of internal application details |

The review emphasized that authentication alone is not sufficient. Each protected operation must also check the user's role, ownership and department permissions.

### 3. Independent Verification

I reviewed the actual backend implementation, particularly:

- Authentication middleware.
- Role-based authorization middleware.
- Issue routes and controllers.
- Department and staff assignment logic.
- Comment and vote operations.
- Image upload middleware.
- Issue response formatting.

I checked whether authorization was enforced at the backend rather than relying only on frontend route protection.

### 4. Final Outcome

The review provided a structured security checklist for the backend and helped identify areas requiring stronger ownership checks, department restrictions, validation and privacy protection.

**What I learned:** The difference between authentication and authorization, why backend permission checks are necessary, and how to review security-sensitive API operations.

---

## Activity 3: Independent Security Review and Vulnerability Analysis

### Objective

To identify potential security and reliability weaknesses through an additional review of the CIVIIC backend.

### 1. Prompt Given to Code0

```text
I want to conduct an additional security review of
my CIVIIC backend.

Please inspect the existing implementation and identify
potential vulnerabilities or reliability issues.

Pay special attention to:

1. Environment configuration:
   Are insecure default secrets or production
   configurations possible?

2. Image upload security:
   Is checking the file extension and MIME type sufficient?
   Can invalid image content be uploaded?

3. Database concurrency:
   Can simultaneous voting requests create inconsistent
   vote counts?

4. Concurrent updates:
   Can two users update the same complaint and overwrite
   each other's changes?

5. Location privacy:
   Can public users access exact complaint coordinates
   or private address information?

6. Department authorization:
   Are department-level access restrictions enforced
   consistently?

7. Error handling:
   Can internal errors expose sensitive information?

For every finding, classify its severity and explain:

- The affected component.
- The possible attack or failure scenario.
- The reason the existing implementation is insufficient.
- A recommended solution.
- How the fix can be tested.

Do not assume a vulnerability exists without checking
the actual source code.
```

### 2. Code0 AI Response

The review process identified several areas that required closer inspection.

The important findings and improvement directions included:

**Environment configuration**
- Avoid insecure default production secrets.
- Require important environment variables.
- Reject known development or placeholder secrets in production.

**Image upload security**
- Do not trust the uploaded file extension alone.
- Validate actual image content.
- Re-encode images and remove unnecessary metadata.

**Vote concurrency**
- Consider database transactions to maintain consistency.
- Prevent duplicate voting through database constraints.

**Concurrent complaint updates**
- Prevent one update from silently overwriting another.
- Return a conflict response when the complaint has changed.

**Location privacy**
- Avoid exposing precise location information to public users.
- Return only the location details permitted for each role.

### 3. Independent Verification

I checked the recommendations against the existing implementation and inspected:

- Environment validation in `env.ts`.
- Image processing in `imageProcessor.ts`.
- Upload handling in `upload.ts`.
- Vote model and vote service logic.
- Issue update operations.
- Public and private issue response formatting.

I also distinguished between actual weaknesses and suggestions that required additional evidence before being treated as vulnerabilities.

### 4. Final Outcome

The review resulted in a prioritized list of security and reliability improvements.

It helped me understand that security reviews should consider not only unauthorized access but also invalid input, concurrent requests, data integrity and information privacy.

**What I learned:** How to evaluate application security beyond basic JWT authentication and how to prioritize vulnerabilities based on their potential impact.

---

## Activity 4: Implementing Backend Security Improvements

### Objective

To improve backend security and reliability based on the issues identified during the review process.

### 1. Prompt Given to Code0

```text
Based on the previous security review of CIVIIC,
help me evaluate improvements to the existing backend.

I want to strengthen the following areas:

1. Environment validation:
   Remove insecure defaults and validate required
   production environment variables.

2. Image processing:
   Validate uploaded image content using Sharp.
   Reject MIME mismatches.
   Re-encode accepted images and remove metadata.

3. Vote consistency:
   Prevent duplicate votes and maintain consistent
   vote counts during concurrent requests.

4. Concurrent updates:
   Prevent lost updates when multiple users modify
   the same complaint.

5. Location privacy:
   Ensure public complaint responses do not expose
   exact location or private user information.

Before suggesting code:

- Inspect the existing implementation.
- Identify the exact files that need changes.
- Reuse the existing architecture.
- Avoid unnecessary dependencies.
- Explain the purpose of each recommended change.
- Include relevant test cases.

Do not remove existing functionality.
```

### 2. Code0 AI Response

Code0 helped identify implementation approaches for the requested improvements.

| Area | Recommended approach |
|---|---|
| Environment validation | Use schema-based validation and reject insecure production values. |
| Image security | Decode and re-encode images using Sharp. |
| Vote consistency | Use database transactions and unique constraints. |
| Concurrent updates | Use version-based conditional updates. |
| Location privacy | Format responses according to user role. |

It also emphasized the importance of testing security changes to avoid breaking existing complaint management functionality.

### 3. Independent Verification

The following improvements were subsequently implemented and checked in the development codebase:

**Environment validation**
- Required `NODE_ENV` and `JWT_SECRET`.
- Removed insecure defaults.
- Added production validation for placeholder secrets.

**Image security**
- Added Sharp-based image processing.
- Validated image content and MIME type.
- Re-encoded images and removed metadata.
- Used UUID-based filenames.

**Vote consistency**
- Improved vote operations using MongoDB transactions.
- Used database constraints to prevent duplicate votes.

**Concurrent updates**
- Added version-based concurrency handling.
- Returned conflict responses for outdated updates.

**Location privacy**
- Restricted exact location information in public responses.
- Applied role-aware response formatting.

### 4. Final Outcome

Several important security and reliability improvements were incorporated into the CIVIIC backend and supported by automated tests.

**What I learned:** How to translate security review findings into practical backend improvements involving environment configuration, image processing, database transactions and concurrency control.

---

## Activity 5: Complaint Activity Timeline and Automated Testing

### Objective

To improve complaint transparency by providing a chronological history of important complaint-related activities.

### 1. Prompt Given to Code0

```text
I want to implement a Complaint Activity Timeline
in my existing CIVIIC application.

The application already has an AuditLog model.

Please inspect the existing AuditLog model, issue
management APIs and frontend issue details pages.

The timeline should display important events such as:

1. Complaint submitted.
2. Department assigned.
3. Staff member assigned.
4. Complaint status changed.
5. Department staff posted a progress update.
6. Complaint marked as resolved.
7. Complaint reopened.

Backend requirements:

- Reuse the existing AuditLog model.
- Add an activity API for individual complaints.
- Return activities in chronological order.
- Do not expose internal security audit events.
- Do not expose private user information.
- Enforce authentication and department-level authorization.

Frontend requirements:

- Create a reusable ComplaintActivityTimeline component.
- Display event descriptions, actor information and timestamps.
- Include loading, empty and error states.
- Add the timeline to Citizen, Admin and Staff issue details pages.

Testing requirements:

- Test activity creation and retrieval.
- Test chronological ordering.
- Test role-based access.
- Test invalid and missing complaint IDs.
- Test frontend timeline states.

Inspect the existing project before making changes.
Do not rebuild existing pages or duplicate functionality.
```

### 2. Code0 AI Response

The AI-assisted development and review workflow helped organize the feature into backend and frontend responsibilities.

**Backend suggestions**
- Reuse the existing AuditLog model.
- Create a safe activity formatting function.
- Filter internal security events.
- Enforce complaint access permissions.
- Return activity items in chronological order.

**Frontend suggestions**
- Build a reusable timeline component.
- Display event icons and descriptions.
- Format timestamps for readability.
- Support loading, empty and error states.
- Refresh the timeline after relevant complaint actions.

**Testing suggestions**
- Test activity retrieval.
- Test role-based access.
- Test invalid IDs and missing complaints.
- Test chronological event ordering.
- Test the frontend component and page integrations.

### 3. Independent Verification

The implemented feature was verified through automated checks.

**Backend verification**
- Tested activity API access.
- Checked chronological ordering.
- Tested exclusion of internal audit events.
- Checked unauthorized and department-restricted access.
- Tested invalid and missing complaint IDs.

**Frontend verification**
- Tested the reusable timeline component.
- Tested loading, empty and error states.
- Updated issue details page tests.
- Checked integration with Citizen, Admin and Staff pages.

**Project verification**

| Check | Reported Result |
|---|---|
| Type checking | Passed |
| Linting | Passed |
| Production build | Passed |
| Backend tests | 100 passed |
| Frontend tests | 61 passed |
| Total tests | 161 passed |

### 4. Final Outcome

The Complaint Activity Timeline was implemented in the local development version using the existing AuditLog model.

It provides a chronological view of important complaint events and improves transparency for citizens, administrators and department staff.

The feature was integrated into the three issue details views and passed the reported automated verification checks.

**What I learned:** How audit logs can be reused to create user-facing activity histories, how to design reusable React components and how to test role-based backend functionality.

---
### Code0 in action

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/code0-activity-1.png" alt="Code0 activity 1" width="100%"/>
      <br/><sub><b>Activity 1</b>: architecture and development planning with Code0</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/code0-activity-2.png" alt="Code0 activity 2" width="100%"/>
      <br/><sub><b>Activity 2</b>: backend security and authorization review</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/code0-activity-3.png" alt="Code0 activity 3" width="100%"/>
      <br/><sub><b>Activity 3</b>: independent security review and vulnerability analysis</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/code0-activity-4.png" alt="Code0 activity 4" width="100%"/>
      <br/><sub><b>Activity 4</b>: backend security improvements</sub>
    </td>
  </tr>
</table>

## Overall Learning from Code0

Using Code0 during CIVIIC development helped me improve my understanding of:

- Full-stack application architecture.
- Backend API organization.
- Authentication and role-based authorization.
- Security review and vulnerability identification.
- MongoDB transactions and concurrency handling.
- Secure image upload processing.
- Audit logging and activity tracking.
- Automated testing and independent verification.

**My key takeaway:** AI-assisted development is most effective when suggestions are treated as recommendations, checked against the actual codebase and validated through testing rather than accepted without review.
## 🚀 Future Enhancements

Potential improvements planned for future development include:

- Advanced notification center.
- SLA monitoring and deadline alerts.
- Advanced complaint analytics and reporting.
- Resolution evidence uploads.
- Citizen feedback and complaint reopening.
- Duplicate complaint suggestions.
- Improved search and filtering.
- Additional production monitoring and deployment improvements.

These items should be treated as planned enhancements unless they have been implemented and verified.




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
