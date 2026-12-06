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

A separate email integration uses SMTP through Spring Boot Mail for account emails (verification and password reset). Everything else the user is told about arrives as an in-app notification.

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

- React 19
- TypeScript 6
- Vite 8 (dev server proxies `/api` to the backend on port 8080)
- Material UI 9
- React Router 7
- Axios (one shared instance in `src/lib/api.ts`)
- React Context API (`src/auth/AuthContext.tsx` holds the signed-in user)

### Responsibilities

The frontend is responsible for:

- Rendering application pages and reusable UI components.
- Managing navigation and protected routes.
- Collecting and validating user input before submission.
- Calling backend APIs through centralized API/service modules.
- Maintaining authentication state.
- Displaying API responses, validation errors, application states, and notifications.

### Main Pages

| Route | Page | Access |
| ----- | ---- | ------ |
| `/` | Landing page | Public |
| `/signup`, `/login` | Sign up, log in | Signed-out users |
| `/verify-email`, `/forgot-password`, `/reset-password` | Email verification and password reset | Public |
| `/postings`, `/postings/:id` | Feed and posting details (apply, message the poster) | Signed in |
| `/create-posting`, `/my-postings/:id/edit` | Create or edit a posting | Signed in |
| `/my-postings`, `/my-postings/:id/applicants` | My postings and applicant review (accept, decline, pay, review) | Signed in |
| `/my-applications` | My applications (contact details, payout details, reviews) | Signed in |
| `/my-projects`, `/applications/:applicationId/project` | Projects: booking, milestones, cancellation, dispute, completion | Signed in, project members only |
| `/messages`, `/applications/:applicationId/messages` | Conversations | Signed in, poster and applicant only |
| `/notifications` | Notifications | Signed in |
| `/profile`, `/profile/edit` | View, create or edit the profile | Signed in |
| `/admin`, `/admin/users`, `/admin/posts`, `/admin/reviews`, `/admin/disputes` (and detail pages) | Admin area | `ADMIN` role |

Route guards live in `src/auth`: `ProtectedRoute` sends signed-out users to
the login page and back afterwards, `AdminRoute` shows "Access denied" to
students, and `SuspendedSessionGuard` handles an account suspended
mid-session.

## 5. Server Layer

The backend uses Spring Boot with Java 21 and is organized into security, controller, service, and repository responsibilities.

Package map (`backend/src/main/java/ca/dal/peerwork`):

| Package | Contents |
| ------- | -------- |
| `auth`, `user` | Auth controller, request DTOs, `@DalEmail` and `@StrongPassword` validators; `User` entity and `Role` |
| `posting`, `application`, `profile`, `tag` | Postings, applications, profiles and interest/skill tags: controllers, entities, repositories, DTOs |
| `message`, `notification` | Conversations and messages; in-app notifications |
| `project` | Bookings, milestones, disputes and the project controller |
| `payment` | Payments, payout details, the `PaymentGateway` interface and `SimulatedPaymentGateway` |
| `review` | Reviews and ratings |
| `admin` | Admin controllers (users, postings, reviews, disputes) and their DTOs |
| `health` | `HealthController`: public `GET /api/v1/health` used by the deploy smoke check |
| `service` | Business logic: one service per feature (`AuthService`, `PostingService`, `ProjectService`, `PaymentService`, `DisputeService`, …) |
| `security`, `config` | `JwtService`, `JwtAuthenticationFilter`, revoked tokens; `SecurityConfig` |
| `exception`, `common` | `GlobalExceptionHandler` mapping domain exceptions to HTTP statuses; `ApiResponse` wrapper |

Database schema changes are Flyway migrations in
`backend/src/main/resources/db/migration`; Hibernate only validates the
schema (`ddl-auto: validate`).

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

`EmailService` sends exactly two emails:

- Email verification after sign-up (the link expires after 2 minutes)
- Password reset (the link expires after 1 hour)

Application, message, project, payment and admin events are delivered as
in-app notifications (`NotificationService`, `notifications` table), not
email. Locally the SMTP server is Mailpit; in production it is set through
the `MAIL_*` variables.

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
