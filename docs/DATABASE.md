# PeerWork — Database Design

## 1. Database Overview

PeerWork uses MySQL 8 through Spring Data JPA/Hibernate. The schema is owned
by Flyway: every change is a versioned SQL migration in
`backend/src/main/resources/db/migration`, applied in order on backend start.
Hibernate only validates the schema against the entities
(`spring.jpa.hibernate.ddl-auto: validate`). Tests use an in-memory H2
database in MySQL mode, where Hibernate creates the schema from the entities.

The database has 18 tables in six groups:

| Group | Tables |
|---|---|
| Accounts and sessions | `users`, `verification_tokens`, `password_reset_tokens`, `revoked_tokens` |
| Profiles and tags | `profiles`, `interests`, `skills`, `user_interests`, `user_skills` |
| Postings and applications | `postings`, `applications` |
| Communication | `conversations`, `messages`, `notifications` |
| Projects and payments | `bookings`, `milestones`, `payments`, `payout_details` |
| Reputation | `reviews` |

The diagram below shows the original core design. The tables added later
(tokens, messaging, projects, payments and reviews) are described in
section 3.

![PeerWork Database Schema](images/peerwork-database-schema.png)

Every table has a `BIGINT AUTO_INCREMENT` primary key `id`, except
`revoked_tokens`, whose key is the token's `jti`. Foreign keys to `users` and
to parent rows use `ON DELETE CASCADE`. The "who did it" columns on
`bookings` (`cancel_requested_by`, `dispute_*_by`) use `ON DELETE SET NULL`.

## 2. Entity Relationship Overview

```text
users 1 ── 1 profiles
users N ── N interests   (user_interests)
users N ── N skills      (user_skills)
users 1 ── N postings (poster_id)
postings 1 ── N applications ── N 1 users (applicant_id)
applications 1 ── 1 conversations 1 ── N messages ── N 1 users (sender_id)
applications 1 ── N bookings 1 ── N milestones
applications 1 ── 1 payments
applications 1 ── N reviews (one per reviewer)
users 1 ── 1 payout_details
users 1 ── N notifications
users 1 ── N verification_tokens, password_reset_tokens
```

## 3. Tables

### 3.1 `users` (V1, V19)

The account and authentication record.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT | Primary key |
| `name` | VARCHAR(255) | Display name |
| `email` | VARCHAR(255) | Unique; must be an `@dal.ca` address |
| `password_hash` | VARCHAR(255) | BCrypt hash |
| `role` | VARCHAR(20) | `STUDENT` or `ADMIN` |
| `email_verified` | BOOLEAN | `false` until the emailed link is opened |
| `created_at`, `updated_at` | TIMESTAMP | |
| `suspended_at` | TIMESTAMP NULL | Set when an administrator suspends the account (US-46) |
| `suspension_reason` | VARCHAR(500) NULL | The administrator's reason (US-46) |

A suspended user cannot log in, and their open postings are left out of the
feed until an administrator reinstates them, which clears both columns.
Administrators cannot be suspended.

### 3.2 `verification_tokens` and `password_reset_tokens` (V1, V2)

Single-use tokens sent by email.

| Column | Type | Notes |
|---|---|---|
| `token` | VARCHAR(255) | Unique random value in the emailed link |
| `user_id` | BIGINT | FK → `users` |
| `expires_at` | TIMESTAMP | 2 minutes for verification, 1 hour for password reset |
| `consumed` | BOOLEAN | Set once used; resending a verification link consumes the older ones |

### 3.3 `revoked_tokens` (V1)

| Column | Type | Notes |
|---|---|---|
| `jti` | VARCHAR(36) | Primary key: the unique id inside a JWT |
| `expires_at` | TIMESTAMP | When the token would have expired anyway |

Logging out stores the token's `jti` here, and the JWT filter rejects any
token found in this table.

### 3.4 `profiles` (V2_1, V5)

| Column | Type | Notes |
|---|---|---|
| `user_id` | BIGINT | Unique FK → `users` (one profile per user) |
| `department` | VARCHAR(255) NULL | |
| `bio` | TEXT NULL | |
| `created_at`, `updated_at` | TIMESTAMP | |

A profile counts as complete once it has a department and at least one
interest. A complete profile is needed to publish a posting.

### 3.5 `interests`, `skills`, `user_interests`, `user_skills` (V2_1, V5)

`interests` and `skills` are shared tag lists (`name` VARCHAR(100), unique).
Students can add custom tags; a name that already exists in any letter case
is reused. `user_interests` (`user_id`, `interest_id`) and `user_skills`
(`user_id`, `skill_id`) are the junction tables linking students to their
tags. Interests drive the default feed (US-13) and matching notifications
(US-21).

### 3.6 `postings` (V2_1, V4, V20)

| Column | Type | Notes |
|---|---|---|
| `poster_id` | BIGINT | FK → `users` |
| `title` | VARCHAR(255) | |
| `description` | TEXT | |
| `skill_needed` | VARCHAR(255) NULL | |
| `domain` | VARCHAR(100) | Software, Data Science, Design, Research or Tutoring |
| `time_commitment` | VARCHAR(100) | Whole hours with their unit, "10 hours/week" or "6 hours total" (the API enforces it; older rows may hold free text) |
| `commitment_type` | VARCHAR(50) | `PART_TIME`, `FLEXIBLE` or `ONE_TIME` |
| `compensation` | DECIMAL(10,2) | Per hour, or a flat fee for `ONE_TIME`; this is the escrow amount |
| `status` | VARCHAR(20) | See section 5 |
| `created_at`, `updated_at` | TIMESTAMP | |
| `removed_at` | TIMESTAMP NULL | Set when an administrator removes the posting (US-45) |
| `removal_reason` | VARCHAR(500) NULL | The administrator's reason (US-45) |

Index `idx_postings_status_created_at (status, created_at)` serves the feed
of open postings, newest first.

### 3.7 `applications` (V2_1, V13)

| Column | Type | Notes |
|---|---|---|
| `posting_id` | BIGINT | FK → `postings` |
| `applicant_id` | BIGINT | FK → `users` |
| `message` | TEXT | The applicant's note (at most 500 characters, checked by the API) |
| `status` | VARCHAR(20) | `PENDING`, `ACCEPTED` or `DECLINED` |
| `created_at`, `updated_at` | TIMESTAMP | |
| `completed_at` | TIMESTAMP NULL | Set when the project is completed; opens reviews (US-36, US-43) |

The application is the anchor for everything that happens after hiring: its
conversation, bookings, milestones (through the booking), payment and reviews
all reference it.

### 3.8 `conversations` and `messages` (V8, V9)

`conversations` has one row per application (`application_id` unique) and
records the last message each side has read
(`poster_last_read_message_id`, `applicant_last_read_message_id`), which
drives the unread markers (US-30).

`messages` holds `conversation_id`, `sender_id` (FK → `users`), `body` (TEXT,
at most 2000 characters, checked by the API) and `created_at`. Index
`idx_messages_conversation_created` returns a conversation in order.

### 3.9 `notifications` (V2_1)

| Column | Type | Notes |
|---|---|---|
| `user_id` | BIGINT | FK → `users`, the recipient |
| `type` | VARCHAR(50) | See section 5 |
| `message` | TEXT | The text shown to the user |
| `is_read` | BOOLEAN | |
| `related_id` | BIGINT NULL | The posting or application the notification opens |
| `created_at` | TIMESTAMP | |

### 3.10 `bookings` (V14, V16, V17, V22)

The agreement between the poster and the accepted applicant (US-32), with
its cancellation (US-38) and dispute (US-42, US-47) state.

| Column | Type | Notes |
|---|---|---|
| `application_id` | BIGINT | FK → `applications`; a declined booking can be followed by a new one |
| `scope` | TEXT | Agreed scope |
| `due_date` | DATE | |
| `amount` | DECIMAL(10,2) NULL | Agreed amount; `NULL` when not paying through PeerWork |
| `status` | VARCHAR(20) | See section 5 |
| `created_at`, `updated_at` | TIMESTAMP | |
| `cancel_requested_by`, `cancel_reason`, `cancel_requested_at` | | An open request to cancel (US-38) |
| `dispute_raised_by`, `dispute_reason`, `dispute_raised_at` | | The dispute (US-42) |
| `dispute_responded_by`, `dispute_response`, `dispute_responded_at` | | The other side's account (US-42) |
| `dispute_outcome`, `dispute_decision_note`, `dispute_decided_by`, `dispute_decided_at` | | The administrator's decision: `RELEASE` or `REFUND` (US-47) |

The reason, response and note columns are VARCHAR(500); the `*_by` columns
are FKs → `users`.

### 3.11 `milestones` (V15, V21)

| Column | Type | Notes |
|---|---|---|
| `booking_id` | BIGINT | FK → `bookings` |
| `title` | VARCHAR(200) | |
| `due_date` | DATE | |
| `status` | VARCHAR(30) | See section 5 |
| `send_back_note` | VARCHAR(500) NULL | The poster's note when sending a milestone back; cleared when marked done again (US-35) |
| `created_at`, `updated_at` | TIMESTAMP | |

Index `idx_milestones_booking_due` lists a booking's milestones soonest due
first.

### 3.12 `payments` (V11)

| Column | Type | Notes |
|---|---|---|
| `application_id` | BIGINT | Unique FK → `applications` (one payment per hire) |
| `amount` | DECIMAL(10,2) | The posting's compensation |
| `status` | VARCHAR(20) | `HELD`, `RELEASED` or `REFUNDED` |
| `gateway_reference` | VARCHAR(100) | Reference returned by the simulated gateway |
| `card_last4` | CHAR(4) | Only the last four digits are stored |
| `created_at`, `updated_at` | TIMESTAMP | |

### 3.13 `payout_details` (V12)

| Column | Type | Notes |
|---|---|---|
| `user_id` | BIGINT | Unique FK → `users` (saving again replaces the row) |
| `account_holder_name` | VARCHAR(100) | |
| `bank_name` | VARCHAR(100) | |
| `account_last4` | CHAR(4) | Only the last four digits of the 7–12 digit account number are stored |
| `created_at`, `updated_at` | TIMESTAMP | |

### 3.14 `reviews` (V13, V20)

| Column | Type | Notes |
|---|---|---|
| `application_id` | BIGINT | FK → `applications` |
| `reviewer_id`, `reviewee_id` | BIGINT | FKs → `users` |
| `rating` | INT | Check constraint: 1 to 5 |
| `comment` | TEXT NULL | |
| `created_at` | TIMESTAMP | |
| `removed_at` | TIMESTAMP NULL | Set when an administrator removes the review (US-45) |

Unique constraint `(application_id, reviewer_id)`: each side reviews the
other once per project. Index `idx_reviews_reviewee_created` serves a user's
review list and average rating.

## 4. Relationship Summary

| Relationship | Cardinality | Reason |
|---|---:|---|
| User → Profile | 1:1 | One account has one profile |
| User ↔ Interest, User ↔ Skill | N:N | Tags are shared and reusable |
| User → Posting | 1:N | A student can create many postings |
| Posting → Application | 1:N | A posting receives many applications; at most one is accepted |
| User → Application | 1:N | A student can apply to many postings |
| Application → Conversation | 1:1 | One conversation per application |
| Conversation → Message | 1:N | |
| Application → Booking | 1:N | A declined booking can be replaced; only one is live at a time |
| Booking → Milestone | 1:N | |
| Application → Payment | 1:1 | One escrow payment per hire |
| User → Payout details | 1:1 | One payout record per user |
| Application → Review | 1:N | At most one review from each side |
| User → Notification | 1:N | |

## 5. Status Values

### Posting Status

```text
OPEN      visible in the feed and taking applications
FILLED    an applicant was accepted (US-20)
CLOSED    closed by the poster (US-10)
REMOVED   removed by an administrator (US-45)
```

### Application Status

```text
PENDING
ACCEPTED
DECLINED   declined by the poster, or automatically when someone else is accepted
```

### Booking Status

```text
PROPOSED     sent by the poster, waiting for the applicant (US-32)
CONFIRMED    the applicant confirmed; the project is in progress (US-32)
DECLINED     the applicant declined (US-32)
IN_DISPUTE   a dispute about the held payment is open (US-42)
COMPLETED    finished; also when an administrator releases a disputed payment (US-47)
CANCELLED    cancelled by agreement (US-38), or a disputed payment refunded (US-47)
```

The API reports a `CONFIRMED` booking as project status `IN_PROGRESS`.

### Milestone Status

```text
TO_DO                  added, or sent back by the poster (US-33, US-35)
AWAITING_CONFIRMATION  the accepted applicant marked it done (US-34)
COMPLETE               the poster confirmed it (US-35)
```

### Payment Status

```text
HELD       paid into escrow (US-39)
RELEASED   paid out to the applicant (US-41, US-47)
REFUNDED   returned to the poster (US-38, US-47)
```

A payment leaves `HELD` exactly once.

### User Roles

```text
STUDENT
ADMIN
```

### Notification Types

```text
POSTING_MATCH, NEW_APPLICATION, APPLICATION_ACCEPTED, APPLICATION_NOT_SELECTED,
NEW_MESSAGE, BOOKING_PROPOSED, BOOKING_DECLINED, MILESTONE_DONE,
MILESTONE_CONFIRMED, MILESTONE_SENT_BACK, CANCELLATION_REQUESTED,
CANCELLATION_DECLINED, PROJECT_CANCELLED, PROJECT_COMPLETED, PAYMENT_RELEASED,
DISPUTE_RAISED, DISPUTE_RESPONDED, DISPUTE_RESOLVED, POST_REMOVED,
ACCOUNT_SUSPENDED, ACCOUNT_REINSTATED
```

## 6. Migrations

| Version | Change |
|---|---|
| V1 | `users`, `verification_tokens`, `revoked_tokens` |
| V2 | `password_reset_tokens` |
| V2_1 | `profiles`, `postings`, `applications`, `notifications`, tag tables, and sample students and postings |
| V3 | More sample postings |
| V4 | Feed index on `postings (status, created_at)` |
| V5 | Profile and tag tables, created only if missing (for databases restored from an older dump) |
| V6 | Two seeded administrator accounts |
| V8 | `conversations`, `messages` |
| V9 | Last-read message per side on `conversations` |
| V10 | Fixes the compensation of one seeded one-time posting |
| V11 | `payments` |
| V12 | `payout_details` |
| V13 | `applications.completed_at`, `reviews` |
| V14 | `bookings` |
| V15 | `milestones` |
| V16 | Cancellation columns on `bookings` |
| V17 | Dispute columns on `bookings` |
| V19 | Suspension columns on `users` |
| V20 | Removal columns on `postings` and `reviews` |
| V21 | `milestones.send_back_note` |
| V22 | Dispute decision columns on `bookings` |

V7 and V18 are not used: the seed compensation fix moved from V7 to V10, and
the milestone note from V18 to V21, when parallel branches were merged. Never edit a migration that has been applied;
add a new one instead.

## 7. Design Rationale

The schema separates authentication data from profile data so that
account/security responsibilities and profile responsibilities remain
distinct. Interests and skills are normalized into reusable entities with
junction tables rather than being duplicated as text on every profile.
Applications are modeled as their own entity because an application has
state, a short note, timestamps, and a relationship to both a posting and an
applicant; everything that follows a hire (conversation, booking,
milestones, payment, reviews) hangs off the application, so access checks
reduce to "is this user the poster or the applicant of this application".
Notifications are persisted independently so that read/unread state and
notification history can be maintained. Payment and payout tables keep only
the last four digits of card and account numbers, so no full financial
number is ever stored. Dispute and cancellation state lives on the booking
because each booking has at most one open request of each kind.
