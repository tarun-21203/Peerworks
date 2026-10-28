# PeerWork — Data Flow

## 1. Overview

PeerWork follows a consistent request path from the React frontend through the REST API and backend layers to MySQL. The same architecture is used for authentication, profiles, postings, applications, and notifications.

## 2. Standard Request Flow

```text
React Page
    ↓
Frontend Service
    ↓
Axios
    ↓
HTTP REST API
    ↓
Spring Security / JWT
    ↓
Controller
    ↓
Service
    ↓
Repository
    ↓
MySQL
```

## 3. Standard Response Flow

```text
MySQL
    ↓
Repository
    ↓
Service
    ↓
Response DTO
    ↓
Controller
    ↓
JSON Response
    ↓
Axios
    ↓
Frontend Service
    ↓
React Page
```

## 4. Authentication Data Flow

```text
Sign Up / Login
      ↓
Auth Controller
      ↓
Auth Service
      ↓
Validate credentials / Dal email
      ↓
User Repository
      ↓
MySQL user table
      ↓
JWT generated for successful login
      ↓
Frontend authentication state
```

For protected requests:

```text
React
  ↓ JWT
Spring Security
  ↓ validate token
Controller
  ↓
Service
  ↓
Repository
  ↓
MySQL
```

## 5. Posting Data Flow

### Create Posting

```text
Create Posting Page
        ↓
POST /api/v1/postings
        ↓
PostingController
        ↓
PostingService
        ↓
Authenticated user becomes poster
        ↓
PostingRepository
        ↓
posting table
        ↓
Created posting returned as JSON
        ↓
Home / My Postings updated
```

The backend determines:

- `posterId` from the authenticated user.
- `status = OPEN` for a newly created posting.
- `createdAt` from the server timestamp.

The frontend should not be trusted to provide the poster identity.

### Browse Postings

```text
Home Page
   ↓
GET /api/v1/postings
   ↓
PostingController
   ↓
PostingService
   ↓
PostingRepository
   ↓
posting table
   ↓
Open postings
   ↓
JSON list
   ↓
Home Page
```

Filters are passed as query parameters, for example:

```text
GET /api/v1/postings?domain=Software
GET /api/v1/postings?commitmentType=PART_TIME
GET /api/v1/postings?domain=Software&commitmentType=PART_TIME
```

## 6. Application Data Flow

```text
Posting Details
      ↓
POST /api/v1/postings/{postingId}/applications
      ↓
ApplicationController
      ↓
ApplicationService
      ↓
Authenticated user = applicant
      ↓
ApplicationRepository
      ↓
application table
      ↓
Status = PENDING
      ↓
Notification creation / email event
      ↓
Applicant + Poster receive relevant updates
```

## 7. Application Review Data Flow

```text
My Postings
     ↓
GET /api/v1/postings/{postingId}/applications
     ↓
ApplicationController
     ↓
Authorization: authenticated user must own posting
     ↓
ApplicationService
     ↓
ApplicationRepository
     ↓
application table
```

For acceptance:

```text
POST /api/v1/applications/{applicationId}/accept
       ↓
Verify poster ownership
       ↓
Update application status = ACCEPTED
       ↓
Update related posting/workflow as required
       ↓
Create notification
       ↓
Send email
```

For rejection:

```text
POST /api/v1/applications/{applicationId}/decline
       ↓
Verify poster ownership
       ↓
Update status = DECLINED
       ↓
Create notification
       ↓
Send email
```

## 8. Profile Data Flow

```text
Profile Page
   ↓
GET /api/v1/profile
   ↓
ProfileController
   ↓
ProfileService
   ↓
Repositories
   ↓
user + profile + interest/skill relationships
   ↓
ProfileResponse
   ↓
React Profile Page
```

Profile updates use:

```text
PUT /api/v1/profile
```

Interest and skill collections also have dedicated APIs for granular management.

## 9. Notification Data Flow

```text
Application / Matching Event
          ↓
Service Layer
          ├──────────────→ notification table
          │
          └──────────────→ Spring Boot Mail → SMTP → Email
```

The in-app notification is persisted so that users can view notification history and read/unread state.

Matching postings (US-21) follow this path when a new posting goes live:

```text
POST /api/v1/postings
      ↓
PostingService saves the OPEN posting
      ↓
PostingPublishedEvent
      ↓  after the posting is committed, in its own transaction
PostingMatchNotifier
      ↓
TagService: students whose interests or skills match the domain or skill needed
      ↓  minus the poster
notification table (type POSTING_MATCH, related_id = posting id)
      ↓
Sidebar badge: GET /api/v1/notifications/unread-count every 30 seconds
```

A failure while notifying is logged and never undoes the published posting.

## 10. Data Ownership Rules

- The authenticated user owns their profile and applications.
- A poster owns the postings they create.
- Only the posting owner can retrieve its applicant list and make accept/decline decisions.
- Admin endpoints require `ROLE_ADMIN`.
- The backend derives sensitive ownership identifiers from authenticated context whenever possible.
