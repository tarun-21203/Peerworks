# PeerWork — Application Architecture

## 1. Purpose

This document defines the technical architecture for PeerWork. It describes the frontend, REST API, backend layers, database, authentication/security, email service, and the way these components interact.

## 2. High-Level Architecture

![PeerWork Architecture](images/peerwork-application-architecture.png)

PeerWork is organized into three primary application layers:

```text
┌──────────────────────────────────────┐
│ Client Layer                         │
│ React + TypeScript                   │
│ Pages / Components / Services / Auth │
└──────────────────┬───────────────────┘
                   │ HTTPS + JSON + JWT
                   ▼
┌──────────────────────────────────────┐
│ Server Layer                         │
│ Spring Boot + Java 21                │
│ Security → Controller → Service      │
│                 → Repository         │
└──────────────────┬───────────────────┘
                   │ JPA / Hibernate
                   ▼
┌──────────────────────────────────────┐
│ Database Layer                       │
│ MySQL 8                              │
└──────────────────────────────────────┘
```

A separate email integration uses SMTP through Spring Boot Mail for system-generated email notifications.

## 3. Fundamental Request Rule

Every feature should follow:

```text
React
  ↓
REST API
  ↓
Controller
  ↓
Service
  ↓
Repository
  ↓
MySQL
```

The response follows the reverse direction:

```text
MySQL
  ↓
Repository
  ↓
Service
  ↓
DTO
  ↓
Controller
  ↓
JSON Response
  ↓
Axios
  ↓
React
```

The Service layer is responsible for the actual business logic.

## 4. Client Layer

### Technology

- React
- TypeScript
- Vite
- Material UI
- React Router
- Axios
- React Context API

### Responsibilities

The frontend is responsible for:

- Rendering application pages and reusable UI components.
- Managing navigation and protected routes.
- Collecting and validating user input before submission.
- Calling backend APIs through centralized API/service modules.
- Maintaining authentication state.
- Displaying API responses, validation errors, application states, and notifications.

### Main Pages

- Landing / Authentication
- Login
- Sign Up
- Home / All Active Postings
- Posting Details
- Apply to Posting
- My Applications
- My Postings
- Profile
- Notifications

## 5. Server Layer

The backend uses Spring Boot with Java 21 and is organized into security, controller, service, and repository responsibilities.

### Security Layer

Responsible for:

- JWT authentication
- Request authentication
- Role-based authorization
- Protected endpoint filtering
- Access control for student/admin operations

### Controller Layer

Responsible for:

- Receiving HTTP requests
- Request DTO validation
- Calling the appropriate service
- Returning HTTP responses

Controllers should not contain core business logic.

### Service Layer

Responsible for:

- Business rules
- Authorization checks
- Cross-entity validation
- Transaction boundaries
- Application workflow
- Notification creation
- Triggering email notifications

### Repository Layer

Responsible for:

- Database queries
- Entity persistence
- Entity updates
- Entity retrieval

Spring Data JPA/Hibernate is used between the repository layer and MySQL.

## 6. Email Service

Spring Boot Mail communicates with an SMTP server to send system-generated emails.

Examples include:

- Application submitted
- Application accepted
- Application declined
- New matching opportunity notification
- Other system notification events defined by the application

Email sending is a backend service responsibility. Frontend pages do not communicate directly with SMTP.

## 7. Authentication and Authorization

PeerWork uses JWT-based authentication.

### Authentication Flow

```text
User Login
   ↓
Spring Security
   ↓
Credentials validated
   ↓
JWT generated
   ↓
Frontend stores authentication state
   ↓
Axios attaches JWT to protected requests
   ↓
Spring Security validates JWT
   ↓
Controller
```

### Authorization

Authentication answers:

> Who are you?

Authorization answers:

> Are you allowed to perform this operation?

Authorization must be enforced on the backend.

Examples:

```text
PUT /api/v1/postings/101
        ↓
Is authenticated user the owner?
        ↓
YES → Allow
NO  → 403 Forbidden
```

```text
GET /api/v1/postings/101/applications
        ↓
Is authenticated user the poster?
        ↓
YES → Allow
NO  → 403 Forbidden
```

```text
GET /api/v1/admin/users
        ↓
ROLE_ADMIN?
        ↓
YES → Allow
NO  → 403 Forbidden
```

## 8. DTO Boundary

JPA entities should not be returned directly from controllers.

### Request direction

```text
Request DTO
    ↓
Controller
    ↓
Service
    ↓
Entity
```

### Response direction

```text
Entity
    ↓
Service
    ↓
Response DTO
    ↓
Controller
    ↓
JSON
```

This keeps persistence models separated from the public API contract.

## 9. Frontend API Boundary

React pages should not contain direct Axios calls.

Recommended flow:

```text
PostingDetails.tsx
        ↓
postingService.getPostingById(id)
        ↓
api.ts
        ↓
GET /api/v1/postings/{id}
```

The shared Axios/API configuration centralizes:

- Base URL
- JWT handling
- Common headers
- Error handling
- Response handling

## 10. Architecture Rules

1. Controllers coordinate; they do not implement business logic.
2. Services own business rules and workflows.
3. Repositories own persistence operations.
4. DTOs define API boundaries.
5. Frontend pages call service modules rather than Axios directly.
6. Protected APIs require JWT authentication.
7. Authorization is enforced server-side.
8. User IDs and ownership information should be derived from authenticated context where applicable, not trusted from the client request body.
