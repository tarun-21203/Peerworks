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

Sign-up and email verification:

```text
POST /api/v1/auth/register
      ↓
AuthController → AuthService
      ↓
Validate @dal.ca email and password strength; reject a registered email
      ↓
users table (email_verified = false, BCrypt password_hash)
      ↓
verification_tokens table (single-use token, expires after 2 minutes)
      ↓
EmailService → Spring Boot Mail → SMTP → link to /verify-email?token=…
      ↓
POST /api/v1/auth/verify → token consumed, email_verified = true
```

Login:

```text
POST /api/v1/auth/login
      ↓
AuthController → AuthService
      ↓
Check password, verified email and suspension
      ↓
JWT signed with JWT_SECRET (contains a unique id, the jti)
      ↓
Frontend stores the token and attaches it to every request
```

Logout stores the token's `jti` in `revoked_tokens`, so the token is refused
from then on. A forgotten password follows the same pattern as verification:
`password_reset_tokens` holds a single-use token valid for 1 hour, emailed as
a link to `/reset-password`.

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
NEW_APPLICATION notification for the poster
      ↓
Poster sees it in Notifications and the sidebar badge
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
Posting status = FILLED; every other PENDING application = DECLINED
       ↓
APPLICATION_ACCEPTED notification for the accepted applicant
APPLICATION_NOT_SELECTED notification for each automatically declined one
```

For rejection:

```text
POST /api/v1/applications/{applicationId}/decline
       ↓
Verify poster ownership
       ↓
Update status = DECLINED
       ↓
APPLICATION_NOT_SELECTED notification for the applicant
```

## 8. Profile Data Flow

```text
Profile Page
   ↓
GET /api/v1/profile/me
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

A new profile is created with `POST /api/v1/profile` and updated with:

```text
PUT /api/v1/profile/me
```

The shared interest and skill lists come from `GET /api/v1/tags`; custom tags
are added with `POST /api/v1/tags/interests` and `POST /api/v1/tags/skills`.

## 9. Notification Data Flow

```text
Application / Matching Event
          ↓
Service Layer
          ↓
notifications table (type, message, related_id, is_read)
          ↓
GET /api/v1/notifications, GET /api/v1/notifications/unread-count
```

Notifications are in-app only. The persisted row keeps the history and the
read/unread state. Email is used only for account verification and password
reset (section 4).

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

## 10. Project, Payment and Dispute Data Flow

```text
Accepted application
      ↓
POST /api/v1/applications/{id}/bookings      (poster: scope, due date, optional amount)
      ↓  bookings table, status PROPOSED → BOOKING_PROPOSED notification
POST /api/v1/bookings/{id}/confirm           (applicant)
      ↓  status CONFIRMED (shown as IN_PROGRESS)
POST /api/v1/payments                        (poster pays; SimulatedPaymentGateway charges)
      ↓  payments table, status HELD
Milestones: add → done → confirm or send back (milestones table)
      ↓
POST /api/v1/applications/{id}/complete      (poster; all milestones complete)
      ↓  booking COMPLETED, applications.completed_at set
PaymentService releases: HELD → RELEASED     (applicant needs payout_details)
      ↓  PAYMENT_RELEASED notification for both
Reviews: POST /api/v1/reviews/applications/{id}  (each side once)
```

Other endings of a project:

- **Cancel by agreement:** `cancellation` → `cancellation/agree` sets the
  booking `CANCELLED` and a `HELD` payment becomes `REFUNDED`.
- **Dispute:** `bookings/{id}/dispute` sets `IN_DISPUTE` and freezes the
  payment. An administrator's `admin/disputes/{bookingId}/resolve` either
  releases it (booking `COMPLETED`) or refunds it (booking `CANCELLED`).

A payment leaves `HELD` exactly once, either released or refunded.

## 11. Data Ownership Rules

- The authenticated user owns their profile and applications.
- A poster owns the postings they create.
- Only the posting owner can retrieve its applicant list and make accept/decline decisions.
- Admin endpoints require `ROLE_ADMIN`.
- The backend derives sensitive ownership identifiers from authenticated context whenever possible.
