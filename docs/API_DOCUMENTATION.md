# PeerWork — REST API Documentation

## 1. API Architecture

PeerWork uses a RESTful API between the React frontend and Spring Boot backend.

```text
React + TypeScript
        │
        │ HTTPS / JSON / JWT
        ▼
Spring Boot REST API
        │
        ├── Security
        ├── Controller
        ├── Service
        └── Repository
        │
        ▼
      MySQL
```

Standard request flow:

```text
Frontend → Axios → REST Endpoint → Controller → Service → Repository → Database
```

Standard response flow:

```text
Database → Repository → Service → DTO → Controller → JSON → Axios → Frontend
```

## 2. Base URL and Versioning

All APIs use:

```text
/api/v1
```

Development:

```text
http://localhost:8080/api/v1
```

API versioning allows future changes without immediately breaking existing clients.

## 3. REST Conventions

| Method | Purpose |
|---|---|
| `GET` | Retrieve data |
| `POST` | Create data |
| `PUT` | Update an existing resource |
| `PATCH` | Partial update when required |
| `DELETE` | Remove data |

Use resource-based URLs.

```text
GET  /api/v1/postings
POST /api/v1/postings
GET  /api/v1/postings/{id}
PUT  /api/v1/postings/{id}
```

Avoid action-style URLs such as `/getAllPostings` or `/createNewPosting`.

## 4. Authentication APIs

### Register

```http
POST /api/v1/auth/register
```

Request:

```json
{
  "name": "Student Name",
  "email": "student@dal.ca",
  "password": "password"
}
```

Backend responsibilities:

- Validate the Dal email requirement.
- Check whether the email already exists.
- Hash the password.
- Create the user.
- Return the appropriate response.

### Login

```http
POST /api/v1/auth/login
```

Request:

```json
{
  "email": "student@dal.ca",
  "password": "password"
}
```

Response:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "JWT_TOKEN",
    "user": {
      "id": 1,
      "name": "Student Name",
      "email": "student@dal.ca",
      "role": "STUDENT"
    }
  }
}
```

### Logout

```http
POST /api/v1/auth/logout
```

The frontend clears its authentication state/token.

## 5. Profile APIs

### Get Current User Profile

```http
GET /api/v1/profile
```

The authenticated user's ID is obtained from the JWT. The frontend should not need to send its own user ID.

### Update Profile

```http
PUT /api/v1/profile
```

Example request:

```json
{
  "name": "Student Name",
  "department": "Computer Science",
  "bio": "Software engineering student",
  "interests": [
    "Machine Learning",
    "Web Development"
  ],
  "skills": [
    "Java",
    "React",
    "Python"
  ]
}
```

## 6. Interest APIs

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/interests` | Get available interests |
| `POST` | `/api/v1/profile/interests` | Add an interest to current profile |
| `DELETE` | `/api/v1/profile/interests/{interestId}` | Remove an interest |

Add interest:

```json
{
  "interestId": 1
}
```

## 7. Skill APIs

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/skills` | Get available skills |
| `POST` | `/api/v1/profile/skills` | Add a skill to current profile |
| `DELETE` | `/api/v1/profile/skills/{skillId}` | Remove a skill |
``

Add skill:

```json
{
  "skillId": 3
}
```

## 8. Posting APIs

Base resource:

```text
/api/v1/postings
```

### Get All Open Postings

```http
GET /api/v1/postings
```

Default behavior returns postings with:

```text
status = OPEN
```

### Filter Postings

```http
GET /api/v1/postings?domain=Software
GET /api/v1/postings?commitmentType=PART_TIME
GET /api/v1/postings?domain=Software&commitmentType=PART_TIME
```

### Get Posting Details

```http
GET /api/v1/postings/{postingId}
```

### Create Posting

```http
POST /api/v1/postings
```

Request:

```json
{
  "title": "Website Development Help",
  "description": "Need help developing a React website.",
  "skillNeeded": "React",
  "domain": "Software",
  "timeCommitment": "10 hours/week",
  "commitmentType": "PART_TIME",
  "compensation": 20.00
}
```

The backend determines:

```text
posterId = authenticated user
status   = OPEN
createdAt = current server timestamp
```

The frontend must not be trusted to provide the poster identity.

### Get Current User's Postings

```http
GET /api/v1/postings/my
```

### Update Posting

```http
PUT /api/v1/postings/{postingId}
```

Only the owner of the posting can update it.

## 9. Application APIs

### Apply to Posting

```http
POST /api/v1/postings/{postingId}/applications
```

Request:

```json
{
  "shortNote": "I have experience with React and would like to work on this project."
}
```

The backend determines:

```text
applicantId = authenticated user
postingId   = URL parameter
status      = PENDING
```

### Get Current User's Applications

```http
GET /api/v1/applications/my
```

This endpoint powers the My Applications page.

### Get Applicants for a Posting

```http
GET /api/v1/postings/{postingId}/applications
```

Only the posting owner can access this endpoint.

### Accept Application

```http
PUT /api/v1/applications/{applicationId}/accept
```

### Decline Application

```http
PUT /api/v1/applications/{applicationId}/decline
```

The backend must verify that the authenticated user owns the posting associated with the application.

## 10. Notification APIs

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/notifications` | Get notifications |
| `PUT` | `/api/v1/notifications/{notificationId}/read` | Mark one notification as read |
| `PUT` | `/api/v1/notifications/read-all` | Mark all notifications as read |

## 11. Admin APIs

All admin APIs require:

```text
ROLE_ADMIN
```

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/admin/users` | View all users |
| `GET` | `/api/v1/admin/postings` | View all postings |
| `GET` | `/api/v1/admin/dashboard` | Dashboard statistics |

Example dashboard response data:

```json
{
  "totalUsers": 250,
  "totalPostings": 80,
  "openPostings": 42,
  "totalApplications": 310,
  "totalMatches": 35
}
```

## 12. Complete API Map

```text
/api/v1
│
├── auth
│   ├── POST /register
│   ├── POST /login
│   └── POST /logout
│
├── profile
│   ├── GET /
│   ├── PUT /
│   ├── POST /interests
│   ├── DELETE /interests/{id}
│   ├── POST /skills
│   └── DELETE /skills/{id}
│
├── interests
│   └── GET /
│
├── skills
│   └── GET /
│
├── postings
│   ├── GET /
│   ├── POST /
│   ├── GET /my
│   ├── GET /{id}
│   ├── PUT /{id}
│   └── /{id}/applications
│       ├── POST /
│       └── GET /
│
├── applications
│   ├── GET /my
│   ├── PUT /{id}/accept
│   └── PUT /{id}/decline
│
├── notifications
│   ├── GET /
│   ├── PUT /{id}/read
│   └── PUT /read-all
│
└── admin
    ├── GET /users
    ├── GET /postings
    └── GET /dashboard
```

## 13. Authentication for Protected APIs

Every protected request uses:

```http
Authorization: Bearer <JWT>
```

Example:

```http
GET /api/v1/profile
Authorization: Bearer eyJhbGciOi...
```

## 14. Authorization Rules

### Posting Ownership

```text
User
 ↓
PUT /postings/101
 ↓
Is user the owner of posting 101?
 ├── YES → Allow
 └── NO  → 403 Forbidden
```

### Applicant Access

```text
User
 ↓
GET /postings/101/applications
 ↓
Is user the poster?
 ├── YES → Allow
 └── NO  → 403 Forbidden
```

### Admin Access

```text
User
 ↓
GET /admin/users
 ↓
ROLE_ADMIN?
 ├── YES → Allow
 └── NO  → 403 Forbidden
```

## 15. Standard Response Format

### Success

```json
{
  "success": true,
  "message": "Posting created successfully",
  "data": {
    "id": 101,
    "title": "Website Development Help"
  }
}
```

### Error

```json
{
  "success": false,
  "message": "Posting not found",
  "errorCode": "POSTING_NOT_FOUND"
}
```

### Validation Error

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "title": "Title is required",
    "compensation": "Compensation must be greater than 0"
  }
}
```

## 16. HTTP Status Codes

| Status | Meaning |
|---:|---|
| `200` | Successful GET / PUT |
| `201` | Successful POST / resource created |
| `204` | Successful DELETE / no response body |
| `400` | Invalid request data |
| `401` | Missing or invalid JWT |
| `403` | Authenticated but not authorized |
| `404` | Resource does not exist |
| `409` | Duplicate/conflicting operation |
| `500` | Unexpected server error |

## 17. Backend API Layer Structure

Every API feature follows:

```text
Controller
    ↓
Service
    ↓
Repository
    ↓
Entity
    ↓
MySQL
```

Example:

```text
POST /api/v1/postings
        ↓
PostingController
        ↓
PostingService
        ↓
PostingRepository
        ↓
Posting
        ↓
MySQL
```

### Controller

Responsible for:

- Receiving HTTP requests
- Validating request DTOs
- Calling services
- Returning HTTP responses

### Service

Responsible for:

- Business rules
- Authorization checks
- Multi-entity validation
- Transactions
- Calling repositories
- Triggering notifications

### Repository

Responsible for:

- Database queries
- Saving entities
- Updating entities
- Retrieving entities

## 18. DTO Rule

Do not return JPA entities directly from controllers.

```text
CreatePostingRequest
        ↓
PostingController
        ↓
PostingService
        ↓
Posting entity
```

Response:

```text
Posting entity
        ↓
PostingService
        ↓
PostingResponse
        ↓
PostingController
        ↓
JSON
```

## 19. Frontend API Rule

React pages should not directly contain Axios calls.

```text
PostingDetails.tsx
        ↓
postingService.getPostingById(id)
        ↓
api.ts
        ↓
GET /api/v1/postings/{id}
```

Centralize the following inside the shared Axios/API configuration:

- Base URL
- JWT handling
- Common headers
- Error handling
- Response handling
