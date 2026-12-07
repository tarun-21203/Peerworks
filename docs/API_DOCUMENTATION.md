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

### Health Check

```http
GET /api/v1/health
```

Public, no token needed. It answers `200` with:

```json
{ "status": "UP" }
```

The CI `deploy` job calls it on each VM after restarting the API, and again
through the public URL, to confirm the deploy worked (see
[DEPLOYMENT.md](DEPLOYMENT.md#verifying)). The JWT filter skips this path,
so a stray or expired `Authorization` header does not turn it into a `401`.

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
  "password": "Str0ng!Pass1"
}
```

Backend responsibilities:

- Validate the Dal email requirement (`AUTH_EMAIL_DOMAIN`, default `dal.ca`).
- Validate the name: required, at most 255 characters.
- Validate the password: at least 10 characters with upper- and lowercase
  letters, a digit and a symbol.
- Check whether the email already exists (`409` if it does).
- Hash the password with BCrypt.
- Create the user unverified and email a verification link.

Response `201`:

```json
{ "message": "Account created. Please check your Dal email to verify your address." }
```

### Verify Email and Resend the Link

```http
POST /api/v1/auth/verify
POST /api/v1/auth/resend-verification
```

`verify` takes `{ "token": "…" }`, the token from the emailed
`/verify-email?token=…` link. A valid token marks the email verified and is
consumed; an expired, used or unknown token gets `400`. Links expire after
`AUTH_VERIFICATION_TTL_MINUTES` (default 2).

`resend-verification` takes `{ "email": "student@dal.ca" }`, consumes any
outstanding tokens and sends a fresh link. It always answers `200` with the
same message, so it cannot be used to find out which emails are registered.

### Forgot and Reset Password

```http
POST /api/v1/auth/forgot-password
POST /api/v1/auth/reset-password
```

`forgot-password` takes `{ "email": "student@dal.ca" }` and emails a reset
link to `/reset-password?token=…`, valid for 1 hour. Like resend, it always
answers `200` with the same message.

`reset-password` takes `{ "token": "…", "newPassword": "…" }`. The new
password follows the same strength rule as registration. An invalid or
expired token gets `400`.

All six endpoints above (register, verify, resend, login, forgot, reset) are
public, as are `GET /api/v1/postings`, `GET /api/v1/postings/{id}` and
`GET /api/v1/health`; every other endpoint needs a JWT.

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
  "accessToken": "JWT_TOKEN",
  "tokenType": "Bearer",
  "user": {
    "id": 1,
    "name": "Student Name",
    "email": "student@dal.ca",
    "role": "STUDENT",
    "emailVerified": true,
    "profileComplete": false
  }
}
```

`profileComplete` is `true` once the user has an active profile (department
and at least one interest, see Profile APIs).

A suspended account (US-46) gets `403 Forbidden` once the password is
correct; a wrong password still gets the usual `401`, so suspension is never
revealed to someone without the password. `adminEmails` lists every
administrator to contact, and `reason` is the reason the administrator gave
when suspending:

```json
{
  "timestamp": "2026-11-18T22:00:00Z",
  "status": 403,
  "error": "Forbidden",
  "message": "Your account has been suspended. Please contact admin.",
  "path": "/api/v1/auth/login",
  "code": "ACCOUNT_SUSPENDED",
  "adminEmails": ["chauhan@dal.ca", "tarun@dal.ca"],
  "reason": "Spam postings"
}
```

### Current User

```http
GET /api/v1/auth/me
```

Returns the signed-in user in the same shape as `user` above. The frontend
calls it on page load and again after saving a profile.

### Logout

```http
POST /api/v1/auth/logout
```

The token's `jti` is stored in `revoked_tokens`, so the same token gets `401`
from then on, even before it expires. The frontend clears its
authentication state.

## 5. Profile APIs

All profile endpoints need a valid JWT. The user is taken from the token, so
the frontend never sends its own user ID.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/profile/me` | Get the current user's profile (`404` if none exists yet) |
| `POST` | `/api/v1/profile` | Create the current user's profile (`201`) |
| `PUT` | `/api/v1/profile/me` | Update the current user's profile |

Create and update take the same body:

```json
{
  "name": "Student Name",
  "department": "Computer Science",
  "bio": "Software engineering student",
  "interestIds": [1, 4],
  "skillIds": [2, 7]
}
```

Rules: `name` and `department` are required (at most 255 characters each), `bio` is
optional (max 500 characters), at least one interest is required, and skills are optional.
Unknown tag IDs are rejected with `400`.

Response:

```json
{
  "name": "Student Name",
  "email": "student@dal.ca",
  "department": "Computer Science",
  "bio": "Software engineering student",
  "interests": [{ "id": 1, "name": "Data Science" }],
  "skills": [{ "id": 2, "name": "Java" }],
  "active": true
}
```

`active` is `true` once the profile has a department and at least one
interest.

## 6. Interest and Skill APIs

Interests and skills are shared tag lists. A student picks from the list or
adds their own tag, which then joins the list for everyone.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/tags` | List all interests and skills |

List response:

```json
{
  "interests": [{ "id": 1, "name": "Data Science" }],
  "skills": [{ "id": 2, "name": "Java" }]
}
```

## 7. Custom Tag APIs

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/v1/tags/interests` | Add a custom interest |
| `POST` | `/api/v1/tags/skills` | Add a custom skill |

Request:

```json
{
  "name": "Machine Learning"
}
```

The name is trimmed and inner spaces are collapsed. It must be 1–50
characters using letters, numbers, spaces and `& + # . / ( ) ' -`. If a tag
with the same name already exists (in any letter case), that tag is returned
instead of creating a duplicate. Response: the tag, `{ "id": 9, "name":
"Machine Learning" }`.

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

### Filter by My Interests (US-13)

```http
GET /api/v1/postings?matchInterests=true
Authorization: Bearer <token>
```

Returns only open postings whose `domain` matches one of the signed-in
student's profile interests (case-insensitive). It combines with
`commitmentType` and `q`. `matchInterests` defaults to `false`.

```text
domain given            -> the domain wins; interests are ignored
no interests / no login -> every open posting is returned
```

### Get Posting Details

```http
GET /api/v1/postings/{postingId}
```

`posterEmail` is included only for the posting owner and an applicant whose application has been
accepted. It is `null` for other students and applicants whose applications are pending or declined.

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

Rules: `title`, `description`, `skillNeeded`, `domain`, `timeCommitment` and
`commitmentType` are required, and `compensation` must be greater than 0. A missing
or invalid field is rejected with `400` and named in `fieldErrors` (see Standard
Response Format). The limits match the `postings` table:

| Field | Rule |
| ----- | ---- |
| `title`, `skillNeeded` | at most 255 characters |
| `description` | at most 5000 characters |
| `domain` | one of `Software`, `Data Science`, `Design`, `Research`, `Tutoring` (any letter case) |
| `timeCommitment` | whole hours from 1 to 168 with their unit: `"10 hours/week"`, `"1 hour/week"`, or `"6 hours total"` for a one-time job |
| `commitmentType` | `PART_TIME`, `FLEXIBLE` or `ONE_TIME` |
| `compensation` | greater than 0, at most `99999999.99`, at most two decimals |

The create form sends `timeCommitment` built from a digits-only hours field, so the
unit always matches the commitment type. Postings saved before this rule may still
hold free text such as `"3 hrs/week"`; they are shown as stored and must be given a
valid value when edited.
Only a student with an active profile (a department and at least one interest, as for
`profileComplete`) can publish; otherwise the response is `403` with
`"Please complete your profile first."`. For `ONE_TIME` postings the compensation is a
total flat fee; for the other commitment types it is per hour.

Publishing also notifies the students whose interests or skills match the posting
(see Matching-Posting Notifications).

### Get Current User's Postings

```http
GET /api/v1/postings/my
```

Returns the current user's postings, newest first, each with its status and
how many students applied:

```json
{
  "success": true,
  "data": [
    {
      "id": 12,
      "title": "Help preparing for a Java interview",
      "skillNeeded": "Java",
      "domain": "Software",
      "timeCommitment": "2 hrs/week",
      "commitmentType": "PART_TIME",
      "compensation": 20.00,
      "status": "OPEN",
      "createdAt": "2026-10-21T15:02:11Z",
      "applicantCount": 2,
      "toReviewCount": 1
    }
  ]
}
```

`status` is `OPEN`, `FILLED` or `CLOSED`. `toReviewCount` counts applications that are
still `PENDING`. A user with no postings gets an empty list.

### Update Posting

```http
PUT /api/v1/postings/{postingId}
```

Only the owner of the posting can update it; anyone else gets `403`. The body
and the field rules are the same as Create Posting, with field errors in the same
`400` format. Only `OPEN` postings can be edited; editing a closed or filled posting
returns `400` with `"Only open postings can be edited."`. Returns the updated posting.

### Close Posting

```http
POST /api/v1/postings/{postingId}/close
```

Sets the posting to `CLOSED`. Only the owner can close it; anyone else gets
`403`. A closed posting no longer appears in `GET /api/v1/postings`, and applying to it
returns `400` with `"This posting is no longer open for applications."`. Returns the
closed posting.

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

Applying notifies the poster with a `NEW_APPLICATION` notification whose `relatedId` is
the posting, so it opens that posting's applicants. A refused application (closed
posting, own posting, or applying twice) notifies nobody.

### Get Current User's Applications

```http
GET /api/v1/applications/my
```

<<<<<<< HEAD
This endpoint powers the My Applications page.
Application contact fields are `null` until the application is accepted. Accepted applications
include `posterEmail` for the applicant and `applicantEmail` for the posting owner; these addresses
are not exposed for pending or declined applications.
=======
This endpoint powers the My Applications page. Applications come back newest
first with `status` = `PENDING`, `ACCEPTED` or `DECLINED` (shown to the
student as "Not selected").

US-15: `posterName` and `posterEmail` are filled only when the application is
`ACCEPTED`; they are `null` while pending or declined.

```json
{
  "id": 7,
  "postingId": 12,
  "postingTitle": "Website Development Help",
  "status": "ACCEPTED",
  "posterName": "Sarah Chen",
  "posterEmail": "sarah@dal.ca",
  "createdAt": "2026-10-03T10:00:00Z"
}
```
>>>>>>> fbd8461a40917679466298c33a36f38c86ebfdee

### Get Applicants for a Posting

```http
GET /api/v1/postings/{postingId}/applications
```

Only the posting owner can access this endpoint.

Each application includes the applicant's name, department, bio, interest tags, and short note so
the poster can review their details. Profile fields are returned as `applicantDepartment`,
`applicantBio`, and `applicantInterests`; interests are tag objects with `id` and `name`.
`applicantEmail` is returned only for accepted applications; it is `null` for pending or declined
applications.

```json
{
  "data": [
    {
      "applicantName": "Jordan Lee",
      "applicantDepartment": "Computer Science",
      "applicantBio": "I enjoy building accessible web applications.",
      "applicantInterests": [
        { "id": 4, "name": "Web Development" }
      ],
      "shortNote": "I have experience with React."
    }
  ]
}
```

### Accept Application

```http
POST /api/v1/applications/{applicationId}/accept
```

Accepting an application marks its posting `FILLED` and changes every other `PENDING`
application for that posting to `DECLINED`. Filled postings no longer appear in the open
postings feed and reject new applications.

### Decline Application

```http
POST /api/v1/applications/{applicationId}/decline
```

The backend must verify that the authenticated user owns the posting associated with the application.

Accepting notifies the applicant that they were accepted, and every other applicant still
pending on that posting that they were not selected. Declining notifies the applicant that
they were not selected (see Notification APIs).

### Complete a Project and Review a Participant

```http
POST /api/v1/applications/{applicationId}/complete
GET  /api/v1/reviews/applications/{applicationId}
POST /api/v1/reviews/applications/{applicationId}
GET  /api/v1/reviews/users/{userId}
```

Only the posting owner can mark a project complete, once its milestones are complete; it also
releases a held payment. See Complete a Project (US-36) under the project APIs. Completing records
`completedAt`, and application responses include it (`null` until completion).
An administrator releasing a disputed payment (US-47) also records it.

The poster and accepted applicant can each submit one review after completion. A review request
requires an integer `rating` from 1 to 5; `comment` is optional and limited to 2000 characters.
Submitting before completion, as a non-participant, or a second time is rejected. The application
review status endpoint is participant-only and returns `completedAt`, `canReview`, and
`hasReviewed`. The user reviews endpoint returns the review list, count, and average rating.

```json
{
  "rating": 5,
  "comment": "Excellent collaboration."
}
```

### Messages About an Application (US-29)

```http
GET  /api/v1/applications/{applicationId}/messages
POST /api/v1/applications/{applicationId}/messages
```

The poster and the applicant can message each other about one application. The conversation
is created by the first message; before that, `GET` returns it with no messages. Anyone else
gets `403 Forbidden`, and an unknown application gets `404 Not Found`.

Request body for `POST` (`201 Created` returns the new message):

```json
{
  "body": "Hi Sarah, are evenings okay for you?"
}
```

`body` is required and at most 2000 characters (`fieldErrors.body`).

Response data for `GET`, messages oldest first; `mine` is true for the reader's own messages:

```json
{
  "applicationId": 7,
  "postingId": 3,
  "postingTitle": "Tutor for CSCI 2110",
  "otherPersonName": "Sarah Chen",
  "canSend": true,
  "readOnlyReason": null,
  "messages": [
    {
      "id": 1,
      "senderId": 2,
      "senderName": "Priya Nair",
      "body": "Hi Sarah, are evenings okay for you?",
      "mine": true,
      "sentAt": "2026-10-27T18:02:11Z"
    }
  ]
}
```

Once the application is declined, or another applicant is accepted (or the posting is filled),
the conversation becomes read-only: `canSend` is false, `readOnlyReason` says why, earlier
messages are still returned, and `POST` gets `400` with "This conversation is read-only."
The accepted applicant and the poster can keep messaging.

Posting details (`GET /api/v1/postings/{id}`) include `myApplicationId`, the viewer's own
application on that posting (null if they have not applied), so the applicant can open the
conversation.

### My Conversations (US-30)

```http
GET /api/v1/conversations
```

Lists the signed-in student's conversations, as poster or applicant, the one with the newest
message first. An application nobody has written about yet is not listed. `unread` is true
when the other person sent a message the reader has not read; the reader's own messages never
make a conversation unread.

Opening a conversation (`GET /api/v1/applications/{applicationId}/messages`) marks it as read
for the reader, and sending a message marks it as read for the sender. Reading is tracked by
message id per person, so one person reading does not change the other's unread state.

Response data:

```json
[
  {
    "applicationId": 7,
    "postingId": 3,
    "postingTitle": "Tutor for CSCI 2110",
    "otherPersonName": "Sarah Chen",
    "lastMessage": "Evenings are perfect.",
    "lastMessageAt": "2026-10-28T17:45:35Z",
    "unread": true
  }
]
```

### Project and Booking (US-32)

```http
GET  /api/v1/applications/{applicationId}/project
POST /api/v1/applications/{applicationId}/bookings
POST /api/v1/bookings/{bookingId}/confirm
POST /api/v1/bookings/{bookingId}/decline
POST /api/v1/bookings/{bookingId}/dispute
POST /api/v1/bookings/{bookingId}/dispute/respond
```

Once a poster accepts an applicant, the two share a project. Only the poster and that accepted
applicant can see it; anyone else (including a declined applicant) gets `403 Forbidden`, and
an unknown application gets `404 Not Found`.

The poster sends a booking with the agreed work (`201 Created`). `amount` is optional: send it
only when paying through PeerWork. Nothing is charged; the amount is a record of what was agreed.

```json
{
  "scope": "Weekly tutoring for 4 weeks",
  "dueDate": "2026-12-20",
  "amount": 120.00
}
```

`scope` and `dueDate` are required (`fieldErrors.scope`, `fieldErrors.dueDate`); `dueDate`
cannot be in the past and `amount`, when sent, must be positive with at most two decimals.
Only the poster can send one (`403`), only on an accepted application (`400`), and only while
no other booking is waiting for an answer, confirmed, completed or cancelled (`409`). The applicant gets a
`BOOKING_PROPOSED` notification whose `relatedId` is the application id.

The accepted applicant confirms or declines a booking that is waiting for an answer; anyone else
gets `403`, an answered booking `409`, an unknown one `404`. Declining sends the poster a
`BOOKING_DECLINED` notification, and the poster can then send a new booking.

Response data for `GET .../project`. `viewerRole` is `POSTER` or `APPLICANT`; `status` is
`AWAITING_BOOKING` (no booking yet, or the last one was declined), `BOOKING_PROPOSED`,
`IN_PROGRESS` (booking confirmed), `IN_DISPUTE` (a dispute about the held payment is open,
US-42), `COMPLETED` or `CANCELLED` (US-38, or a dispute decided by an administrator, US-47);
`booking` is the latest booking, or null; once a dispute is decided, `booking.disputeOutcome` is
`RELEASE` or `REFUND` with the administrator's note and time (US-47);
`cancellation` is the open request to cancel (US-38), or null:

```json
{
  "applicationId": 7,
  "postingId": 3,
  "postingTitle": "Tutor for CSCI 2110",
  "posterName": "Sarah Chen",
  "applicantName": "John Doe",
  "viewerRole": "APPLICANT",
  "status": "IN_PROGRESS",
  "booking": {
    "id": 5,
    "scope": "Weekly tutoring for 4 weeks",
    "dueDate": "2026-12-20",
    "amount": 120.00,
    "status": "CONFIRMED",
    "createdAt": "2026-11-16T18:02:11Z",
    "disputeReason": null,
    "disputeRaisedByRole": null,
    "disputeRaisedAt": null,
    "disputeResponse": null,
    "disputeRespondedByRole": null,
    "disputeRespondedAt": null,
    "disputeOutcome": null,
    "disputeDecisionNote": null,
    "disputeDecidedAt": null
  },
  "milestones": [
    { "id": 11, "title": "Week 1 lesson plan", "dueDate": "2026-11-23", "status": "TO_DO" }
  ],
  "cancellation": null
}
```

### Milestones (US-33)

```http
POST   /api/v1/applications/{applicationId}/milestones
PUT    /api/v1/milestones/{milestoneId}
DELETE /api/v1/milestones/{milestoneId}
```

Once the booking is confirmed, either the poster or the accepted applicant can break the work
into milestones. `POST` returns `201 Created` with the new milestone, which starts as `TO_DO`;
`PUT` returns the changed milestone and `DELETE` returns `200` with no data. The project view
lists `milestones` soonest due first (empty until the booking is confirmed).

```json
{
  "title": "Week 1 lesson plan",
  "dueDate": "2026-11-23"
}
```

`title` (at most 200 characters) and `dueDate` are required (`fieldErrors.title`,
`fieldErrors.dueDate`); nothing is saved without them. Adding before the booking is confirmed
gets `400`. Only a milestone that is still `TO_DO` can be edited or removed (`409` otherwise).
Anyone who is not on the project gets `403`; an unknown milestone gets `404`.

### Mark a Milestone Done (US-34)

```http
POST /api/v1/milestones/{milestoneId}/done
```

The accepted applicant marks a `TO_DO` milestone done. It becomes `AWAITING_CONFIRMATION`
(and can no longer be edited or removed), and the poster gets a `MILESTONE_DONE` notification
whose `relatedId` is the application id. Returns the updated milestone.

Only the accepted applicant can do this: the poster or anyone else gets `403` and the
milestone is unchanged. A milestone that is already awaiting confirmation gets `409`, with no
second notification. An unknown milestone gets `404`.

Marking a milestone done again after it was sent back clears its `sendBackNote`.

### Confirm or Send Back a Milestone (US-35)

```http
POST /api/v1/milestones/{milestoneId}/confirm
POST /api/v1/milestones/{milestoneId}/send-back
```

Send-back request body:

```json
{ "note": "Please add the worked examples." }
```

The poster checks a milestone that is `AWAITING_CONFIRMATION`:

- **Confirm** makes it `COMPLETE`; it can no longer be edited, removed or sent back. The
  applicant gets a `MILESTONE_CONFIRMED` notification.
- **Send back** returns it to `TO_DO` and stores the note (trimmed) as `sendBackNote` on the
  milestone, so the applicant can read it on the project. The applicant gets a
  `MILESTONE_SENT_BACK` notification that quotes the note.

Both return the updated milestone, for example:

```json
{ "id": 11, "title": "Week 1 lesson plan", "dueDate": "2026-12-01", "status": "TO_DO",
  "sendBackNote": "Please add the worked examples." }
```

`note` is required and at most 500 characters (`400` with `fieldErrors.note`). Only the poster
can confirm or send back: the accepted applicant or anyone else gets `403` and nothing
changes. A milestone that is not awaiting confirmation gets `409`, with no notification. An
unknown milestone gets `404`. A completed or cancelled project (US-36, US-38) is closed, so
confirming or sending back any of its milestones gets `409` and nothing changes. Both
notifications' `relatedId` is the application id.

### Raise a Payment Dispute (US-42)

```http
POST /api/v1/bookings/{bookingId}/dispute
POST /api/v1/bookings/{bookingId}/dispute/respond
```

Either party can raise a dispute about a held payment. The booking must be confirmed and the
payment held: a booking that is only proposed, or a payment already released, gets `409`, as
does a project with no held payment. The raiser sends a short reason (at most 500 characters;
`fieldErrors.reason` when blank). The project status becomes `IN_DISPUTE`, the payment stays
held, and the other party gets a `DISPUTE_RAISED` notification whose `relatedId` is the
application id. Raising a second dispute returns the disputed booking with the first reason
kept, and sends no second notification. Anyone who is not on the project gets `403`; an
unknown booking gets `404`.

```json
{
  "reason": "The work delivered was not what we agreed."
}
```

The other side can then add their own account of the dispute (at most 500 characters;
`fieldErrors.response` when blank), which the side that raised it sees on the project. Only
the other side can respond (`409` for the raiser), only while the dispute is open (`409`
otherwise), and only once (`409` for a second response). The raiser gets a
`DISPUTE_RESPONDED` notification whose `relatedId` is the application id.

```json
{
  "response": "The work matches the scope; the delay was the review step."
}
```

While a dispute is open, the payment cannot be released: completing the project (US-36, which
releases it) and cancelling the booking (US-38) both check the same `IN_DISPUTE` status and return
`409`. Only an administrator closes a dispute: see Resolve a Payment Dispute (US-47) under Admin
APIs.

### Cancel a Booking (US-38)

```http
POST /api/v1/applications/{applicationId}/cancellation
POST /api/v1/applications/{applicationId}/cancellation/agree
POST /api/v1/applications/{applicationId}/cancellation/decline
```

Either the poster or the accepted applicant asks to cancel an `IN_PROGRESS` project with a short
reason. The other person gets a `CANCELLATION_REQUESTED` notification and the project view shows
the request:

```json
{ "reason": "My course schedule changed." }
```

```json
"cancellation": {
  "requestedBy": "POSTER",
  "reason": "My course schedule changed.",
  "requestedAt": "2026-11-17T14:20:05Z"
}
```

`reason` is required and at most 500 characters (`fieldErrors.reason`). A project that is not in
progress (no confirmed booking, completed or cancelled) gets `409`, as does a second request while
one is open, or a project whose escrow payment was already released.

The other person answers. `agree` sets the booking to `CANCELLED` (project status `CANCELLED`),
marks any `HELD` escrow payment for the application `REFUNDED`, and sends the requester a
`PROJECT_CANCELLED` notification. `decline` clears the request, keeps the project in progress and
sends the requester a `CANCELLATION_DECLINED` notification. The requester answering their own
request, or anyone not on the project, gets `403`; answering when no request is open gets `409`,
and so does agreeing once the payment has been released.
While the project is in dispute (US-42), asking, agreeing and declining all get `409` with the
dispute message, so a held payment in dispute is never refunded here.
A held payment ends exactly once: a cancelled project cannot then be completed, so a refunded
payment is never released.
All three return the project view.

A completed or cancelled project is closed: its milestones can no longer be added, edited, removed
or marked done (`409`), and no new booking can be sent.

### Complete a Project (US-36)

```http
POST /api/v1/applications/{applicationId}/complete
```

The poster marks an `IN_PROGRESS` project complete once every milestone, if there are any, is
`COMPLETE` (US-35). The booking becomes `COMPLETED` (project status `COMPLETED`), the applicant gets
a `PROJECT_COMPLETED` notification whose `relatedId` is the application id, and the project view
is returned. The project is then closed, so its milestones are locked.

Completing is also how a held escrow payment is released (US-41). A `HELD` payment becomes
`RELEASED` and both people get a `PAYMENT_RELEASED` notification; the applicant must have payout
details (`409` otherwise, with nothing changed). When the booking has an agreed `amount` that was
never paid into escrow, completing gets `409`; a booking with no amount completes with no payment.
This replaces the earlier `POST /api/v1/payments/application/{id}/complete`.

Refused, with nothing changed:

- Milestones not complete yet: `409`, and the message names them, for example
  `These milestones are not complete yet: Week 2 quiz, Week 3 review.`
- Not in progress (no confirmed booking, already completed or cancelled): `409`. A request to
  cancel that is waiting for an answer, or an open dispute (US-42), also gets `409`.
- The accepted applicant or anyone else: `403`; anonymous `401`.

### My Projects (US-37)

```http
GET /api/v1/projects
```

Lists the signed-in student's projects that have a confirmed booking, whether they posted the work
or were accepted for it. Each project goes by its latest booking: one that is waiting or declined is
not listed. Open projects (in progress or in dispute) come first, soonest due first; completed and
cancelled ones follow, latest due date first. Anonymous requests get `401`.

```json
[
  {
    "applicationId": 12,
    "postingId": 4,
    "postingTitle": "Tutor for CSCI 2110",
    "viewerRole": "APPLICANT",
    "otherPersonName": "Sarah Chen",
    "status": "IN_PROGRESS",
    "nextDueDate": "2026-12-05"
  }
]
```

`status` is `IN_PROGRESS`, `IN_DISPUTE`, `COMPLETED` or `CANCELLED`. `nextDueDate` is
the soonest milestone still open (to do or awaiting confirmation), otherwise the booking's due date,
and `null` once the project is closed. `applicationId` opens the project with `GET /api/v1/applications/{applicationId}/project`,
which has the agreed scope, the due date and every milestone with its status.

### Pay into Escrow (US-39)

```http
POST /api/v1/payments
GET  /api/v1/payments/application/{applicationId}
```

The poster pays for an accepted application. Payments go through
`SimulatedPaymentGateway`: no real money moves.

Request:

```json
{
  "applicationId": 7,
  "cardNumber": "4242424242424242",
  "expiry": "12/28",
  "cvc": "123"
}
```

`cardNumber` must be 16 digits, `expiry` `MM/YY` and not in the past (a card is
valid through its expiry month; `"This card has expired"` otherwise), and `cvc`
3 digits (`400` with `fieldErrors` otherwise). The card `4242424242424242` succeeds and
`4000000000000002` (or any other number) is declined.

Response data:

```json
{
  "id": 3,
  "applicationId": 7,
  "amount": 20.00,
  "status": "HELD",
  "gatewayReference": "sim-…",
  "cardLast4": "4242",
  "createdAt": "2026-11-12T15:02:11Z"
}
```

The amount is the posting's compensation. Rules:

- Only the poster can pay (`403`); the application must be `ACCEPTED`
  (`409`); an unknown application is `404`.
- A declined card holds nothing and returns `402` with the decline message.
- Paying again returns the existing payment without charging again.
- A posting with no compensation needs no payment: `status` is
  `NO_PAYMENT_REQUIRED`.

`GET /payments/application/{applicationId}` returns the payment to the poster
or the applicant (`403` for anyone else). `status` is `HELD`, `RELEASED`,
`REFUNDED`, `NO_PAYMENT_REQUIRED`, or `NONE` when nothing has been paid yet.

### Payout Details (US-40)

```http
POST /api/v1/payout-details
GET  /api/v1/payout-details
GET  /api/v1/payout-details/status
```

The caller saves (or replaces) their own payout details:

```json
{
  "accountHolderName": "John Doe",
  "bankName": "Scotiabank",
  "accountNumber": "123456789"
}
```

`accountNumber` must be 7 to 12 digits; the holder and bank are required and at most
100 characters each.
A complete profile is needed (`403` otherwise). Only the last four digits
are stored, and responses carry only them:

```json
{
  "accountHolderName": "John Doe",
  "bankName": "Scotiabank",
  "accountLast4": "6789",
  "updatedAt": "2026-11-17T10:00:00Z"
}
```

`GET /payout-details` returns the caller's details or `404` when none are set.
`GET /payout-details/status` returns `{ "hasDetails": true }`. Releasing a
payment (US-41, US-47) needs the applicant's payout details and answers
`409` without them.

## 10. Notification APIs

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/notifications` | Get notifications, newest first |
| `GET` | `/api/v1/notifications/unread-count` | Count unread notifications (sidebar badge) |
| `PUT` | `/api/v1/notifications/{notificationId}/read` | Mark one notification as read |
| `PUT` | `/api/v1/notifications/read-all` | Mark all notifications as read |

Each notification has a `type`, and `relatedId` points to the item it is about:

| `type` | Sent when | `relatedId` |
|---|---|---|
| `NEW_APPLICATION` | A student applies to the recipient's posting (US-23) | Posting id |
| `POSTING_MATCH` | A new posting matches the recipient's interests or skills (US-21) | Posting id |
| `APPLICATION_ACCEPTED` | The poster accepts the recipient's application (US-22) | Posting id |
| `APPLICATION_NOT_SELECTED` | The poster declines the recipient's application, or accepts another applicant while it is still pending (US-22) | Posting id |
| `NEW_MESSAGE` | The other person in a conversation sends the recipient a message (US-31) | Application id |
| `MILESTONE_CONFIRMED` | The poster confirms the recipient's finished milestone (US-35) | Application id |
| `MILESTONE_SENT_BACK` | The poster sends the recipient's finished milestone back with a note (US-35) | Application id |
| `ACCOUNT_SUSPENDED` | An administrator suspends the recipient's account (US-46) | None |
| `ACCOUNT_REINSTATED` | An administrator reinstates the recipient's account (US-46) | None |

### New-Message Notifications (US-31)

Sending a message (`POST /api/v1/applications/{applicationId}/messages`) gives the other
person a `NEW_MESSAGE` notification; the sender gets none. Its `relatedId` is the application
id, so it opens `/applications/{applicationId}/messages`. A conversation has at most one unread
`NEW_MESSAGE` notification per person: further messages before it is read do not add more.
Opening the conversation (`GET /api/v1/applications/{applicationId}/messages`) marks it read,
and the next message after that notifies again. Message notifications are listed with the
other notifications and count toward `/notifications/unread-count`.

```json
{
  "id": 52,
  "type": "NEW_MESSAGE",
  "message": "Sarah Chen sent you a message about \"Tutor for CSCI 2110\"",
  "isRead": false,
  "relatedId": 7,
  "createdAt": "2026-10-28T17:45:35Z"
}
```

### Matching-Posting Notifications

When a new posting goes live (`POST /api/v1/postings`), every student with an
interest or skill tag equal to the posting's `domain` or `skillNeeded` receives a
`POSTING_MATCH` notification. For example, a posting with skill needed `DBMS`
notifies students who picked the `DBMS` interest or the `DBMS` skill. Matching
uses the shared tag lists and ignores letter case. The poster is never notified
about their own posting, students with no matching tag are not notified, and
editing a posting later does not notify again.

```json
{
  "id": 41,
  "type": "POSTING_MATCH",
  "message": "New Software posting matches your profile: \"Website Development Help\"",
  "isRead": false,
  "relatedId": 12,
  "createdAt": "2026-10-25T17:40:03Z"
}
```

Delivery window: the notification is saved as soon as the posting is published,
before the create request returns. The frontend re-checks
`/notifications/unread-count` every 30 seconds and whenever the tab becomes
visible again, so a matching student sees it within 30 seconds.

## 11. Admin APIs

All admin APIs require:

```text
ROLE_ADMIN
```

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/admin/access` | The signed-in administrator's id, name, email and role (US-25) |
| `GET` | `/api/v1/admin/users` | View all users |
| `GET` | `/api/v1/admin/users/{userId}/postings` | One user's postings (US-26) |
| `GET` | `/api/v1/admin/postings` | View all postings |
| `POST` | `/api/v1/admin/postings/{postingId}/remove` | Remove a posting with a reason and notify its poster |
| `GET` | `/api/v1/admin/reviews` | View active reviews for moderation |
| `DELETE` | `/api/v1/admin/reviews/{reviewId}` | Remove a review from public profiles and rating averages |
| `GET` | `/api/v1/admin/overview` | Overview counts for the dashboard (US-28) |
| `POST` | `/api/v1/admin/users/{userId}/suspend` | Suspend a user with a short reason (US-46) |
| `POST` | `/api/v1/admin/users/{userId}/reinstate` | Reinstate a suspended user (US-46) |
| `GET` | `/api/v1/admin/disputes` | Open payment disputes, or `?status=RESOLVED` for decided ones (US-47) |
| `GET` | `/api/v1/admin/disputes/{bookingId}` | One dispute with both accounts, scope and milestones (US-47) |
| `POST` | `/api/v1/admin/disputes/{bookingId}/resolve` | Release the payment to the applicant or refund the poster (US-47) |

Example overview response:

```json
{
  "userCount": 250,
  "postingCount": 80,
  "matchCount": 35
}
```

`matchCount` counts `ACCEPTED` applications. Students get `403` on every
admin endpoint and anonymous callers `401`.

### Suspend and Reinstate a User (US-46)

```http
POST /api/v1/admin/users/{userId}/suspend
```

Request (`reason` is required, at most 500 characters):

```json
{
  "reason": "Spam postings"
}
```

Response: the updated user row, as in `GET /api/v1/admin/users`.
`suspendedAt` and `suspensionReason` are only present while suspended:

```json
{
  "id": 7,
  "name": "Student Name",
  "email": "student@dal.ca",
  "role": "STUDENT",
  "emailVerified": true,
  "createdAt": "2026-10-14T12:00:00Z",
  "suspended": true,
  "suspendedAt": "2026-11-18T22:00:00Z",
  "suspensionReason": "Spam postings"
}
```

```http
POST /api/v1/admin/users/{userId}/reinstate
```

No request body. Response: the updated user row with `"suspended": false`.

While a user is suspended:

- Login returns `403` with `code: ACCOUNT_SUSPENDED`, every admin's email and the reason (see Login).
- Their existing session is refused on its next request with the same body,
  except for the Notification APIs and logout (see Suspended Accounts).
- Their open postings leave `GET /api/v1/postings`, including search, filters
  and the interest feed. Reinstating brings them back.
- They get an `ACCOUNT_SUSPENDED` notification that includes the reason
  ("Your account has been suspended. Please contact admin. Reason: Spam postings");
  reinstating sends `ACCOUNT_REINSTATED`.

| Case | Status |
|---|---|
| Blank reason, or longer than 500 characters | `400` |
| The user is an administrator, including the one asking | `403` |
| Student or anonymous caller | `403` / `401` |
| No such user | `404` |
| Suspending a suspended user, or reinstating an active one | `409` |

### Resolve a Payment Dispute (US-47)

```http
GET  /api/v1/admin/disputes
GET  /api/v1/admin/disputes?status=RESOLVED
GET  /api/v1/admin/disputes/{bookingId}
POST /api/v1/admin/disputes/{bookingId}/resolve
```

An administrator reviews the disputes raised in US-42 and decides where the held payment goes.
A dispute is addressed by the id of the booking it was raised on. `GET /admin/disputes` lists
the open disputes (`status=OPEN`, the default), the one waiting longest first; `status=RESOLVED`
lists the decided ones, the latest decision first. Each row has the project, both people with
their emails, each side's account, the agreed scope and milestones, and whether the applicant
has payout details:

```json
{
  "bookingId": 5,
  "applicationId": 7,
  "postingId": 3,
  "postingTitle": "Tutor for CSCI 2110",
  "amount": 20.00,
  "paymentStatus": "HELD",
  "scope": "Weekly tutoring for 4 weeks",
  "dueDate": "2026-12-20",
  "poster": { "id": 1, "name": "Sarah Chen", "email": "sarah@dal.ca" },
  "applicant": { "id": 2, "name": "John Doe", "email": "john@dal.ca" },
  "raisedByRole": "POSTER",
  "reason": "The work delivered was not what we agreed.",
  "raisedAt": "2026-11-24T15:10:00Z",
  "response": "I delivered everything in the scope.",
  "respondedByRole": "APPLICANT",
  "respondedAt": "2026-11-24T16:02:00Z",
  "applicantHasPayoutDetails": true,
  "milestones": [
    { "id": 11, "title": "Week 1 tutoring", "dueDate": "2026-12-01", "status": "COMPLETE", "sendBackNote": null }
  ],
  "status": "OPEN",
  "outcome": null,
  "decisionNote": null,
  "decidedByName": null,
  "decidedAt": null
}
```

`GET /admin/disputes/{bookingId}` returns one dispute in the same shape, open or decided; a
booking that was never disputed, or does not exist, gets `404`.

To decide, the administrator sends the outcome and a note both students will see (required, at
most 500 characters; it is trimmed):

```json
{
  "outcome": "RELEASE",
  "note": "The delivered work matches the agreed scope."
}
```

- `RELEASE`: the payment becomes `RELEASED` to the applicant and the project becomes
  `COMPLETED`, so both students can review each other. The applicant must have payout details,
  as in US-41.
- `REFUND`: the payment becomes `REFUNDED` to the poster and the project becomes `CANCELLED`.

Either way the dispute closes (`status: RESOLVED`): the response is the updated dispute with the
outcome, the note, `decidedByName` and `decidedAt`. Any request to cancel left open is cleared.
Both students get a `DISPUTE_RESOLVED` notification whose `relatedId` is the application id, e.g.
"An administrator decided the dispute about "Tutor for CSCI 2110": the payment of 20.00 was
released to you. Note: The delivered work matches the agreed scope." (the other student reads
"released to John Doe"). Their project view shows the decision in `booking.disputeOutcome`,
`booking.disputeDecisionNote` and `booking.disputeDecidedAt`; the dispute's reason and response
stay as its record.

| Case | Status |
|---|---|
| `outcome` is not `RELEASE` or `REFUND`, or the note is blank or longer than 500 characters | `400` |
| Student or anonymous caller | `403` / `401` |
| No such booking | `404` |
| The booking is not in dispute (`There is no open dispute on this booking.`) | `409` |
| The dispute was already decided (`This dispute has already been decided.`) | `409` |
| `RELEASE` while the applicant has no payout details | `409` |

## 12. Complete API Map

Generated from the controllers; every path is under `/api/v1`.

```text
/api/v1
│
├── GET /health                        public (deploy smoke check)
│
├── auth
│   ├── POST /register                 public
│   ├── POST /verify                   public
│   ├── POST /resend-verification      public
│   ├── POST /login                    public
│   ├── POST /forgot-password          public
│   ├── POST /reset-password           public
│   ├── POST /logout
│   └── GET  /me
│
├── profile
│   ├── POST /
│   ├── GET  /me
│   └── PUT  /me
│
├── tags
│   ├── GET  /
│   ├── POST /interests
│   └── POST /skills
│
├── postings
│   ├── GET  /                         public (?domain, ?commitmentType, ?q, ?matchInterests)
│   ├── POST /
│   ├── GET  /my
│   ├── GET  /{id}                     public
│   ├── PUT  /{id}
│   ├── POST /{id}/close
│   ├── POST /{id}/applications        apply
│   └── GET  /{postingId}/applications applicant list (poster only)
│
├── applications
│   ├── GET  /my
│   ├── POST /{applicationId}/accept
│   ├── POST /{applicationId}/decline
│   ├── GET  /{applicationId}/messages
│   ├── POST /{applicationId}/messages
│   ├── GET  /{applicationId}/project
│   ├── POST /{applicationId}/bookings
│   ├── POST /{applicationId}/milestones
│   ├── POST /{applicationId}/cancellation
│   ├── POST /{applicationId}/cancellation/agree
│   ├── POST /{applicationId}/cancellation/decline
│   └── POST /{applicationId}/complete
│
├── conversations
│   └── GET  /
│
├── projects
│   └── GET  /
│
├── bookings
│   ├── POST /{bookingId}/confirm
│   ├── POST /{bookingId}/decline
│   ├── POST /{bookingId}/dispute
│   └── POST /{bookingId}/dispute/respond
│
├── milestones
│   ├── PUT    /{milestoneId}
│   ├── DELETE /{milestoneId}
│   ├── POST   /{milestoneId}/done
│   ├── POST   /{milestoneId}/confirm
│   └── POST   /{milestoneId}/send-back
│
├── payments
│   ├── POST /
│   └── GET  /application/{applicationId}
│
├── payout-details
│   ├── POST /
│   ├── GET  /
│   └── GET  /status
│
├── reviews
│   ├── POST /applications/{applicationId}
│   ├── GET  /applications/{applicationId}
│   └── GET  /users/{userId}
│
├── notifications
│   ├── GET  /
│   ├── GET  /unread-count
│   ├── PUT  /{id}/read
│   └── PUT  /read-all
│
└── admin                              ADMIN role
    ├── GET    /access
    ├── GET    /overview
    ├── GET    /users
    ├── GET    /users/{userId}/postings
    ├── POST   /users/{userId}/suspend
    ├── POST   /users/{userId}/reinstate
    ├── GET    /postings
    ├── POST   /postings/{postingId}/remove
    ├── GET    /reviews
    ├── DELETE /reviews/{reviewId}
    ├── GET    /disputes                (?status=OPEN|RESOLVED)
    ├── GET    /disputes/{bookingId}
    └── POST   /disputes/{bookingId}/resolve
```

## 13. Authentication for Protected APIs

Every protected request uses:

```http
Authorization: Bearer <JWT>
```

Example:

```http
GET /api/v1/profile/me
Authorization: Bearer eyJhbGciOi...
```

## 14. Authorization Rules

### Posting Ownership

Applies to updating (`PUT /postings/{id}`) and closing (`POST /postings/{id}/close`).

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

### Suspended Accounts (US-46)

A session is checked on every request, so a user suspended while logged in
loses access straight away rather than when the token expires:

```text
Request with a valid token
 ↓
Account suspended?
 ├── NO  → Allow
 └── YES → Notification APIs or POST /auth/logout?
           ├── YES → Allow (to read the suspension notice and log out)
           └── NO  → 403 with code ACCOUNT_SUSPENDED and adminEmails
```

The frontend checks `GET /api/v1/auth/me` every 5 seconds while signed in,
so the suspended popup appears even on an idle screen.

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
  "timestamp": "2026-10-21T15:02:11Z",
  "status": 404,
  "error": "Not Found",
  "message": "Posting not found with id: 101",
  "path": "/api/v1/postings/101"
}
```

### Validation Error

A `400` for invalid request fields also includes `fieldErrors`, one message per field,
so a form can show each message under its field:

```json
{
  "timestamp": "2026-10-21T15:02:11Z",
  "status": 400,
  "error": "Bad Request",
  "message": "skillNeeded: Skill needed is required; compensation: Compensation is required",
  "path": "/api/v1/postings",
  "fieldErrors": {
    "skillNeeded": "Skill needed is required",
    "compensation": "Compensation is required"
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
