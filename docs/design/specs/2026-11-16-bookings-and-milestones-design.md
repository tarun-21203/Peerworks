# Bookings and milestones (US-32, US-33, US-34) — design

Approved 2026-11-16. Stories: GitLab #90 (US-32 Confirm a Booking), #91 (US-33 Set
Milestones), #92 (US-34 Mark a Milestone Done).

## Intent

Once a poster has accepted an applicant, the two need a shared record of what was
agreed (a booking), a way to break the work into dated steps (milestones), and a way
for the applicant to say a step is ready to check. Today the app stops at "accepted"
plus a chat; nothing records the agreed work.

## Goals

- US-32: the poster proposes a booking (scope, due date, optional agreed amount when
  paying through PeerWork); the applicant is notified and confirms or declines. A
  confirmed booking puts the project in progress. A declined booking notifies the
  poster, who can send a new one.
- US-33: once the booking is confirmed, either person adds milestones (title + due
  date, both required, missing ones named in the error), and edits or removes them
  while they are not complete. Both see the same list with status "to do".
- US-34: only the accepted applicant marks a "to do" milestone done; it becomes
  "awaiting confirmation" and the poster is notified.

## Non-goals

- Moving money. The agreed amount is a recorded number only; escrow is US-39
  (`feature/payment`), which this work does not touch.
- The poster confirming or rejecting a milestone (a later story).
- Editing a booking once sent; the poster sends a new one after a decline.

## Constraints

- Migrations are V12 (bookings) and V13 (milestones). V11 is taken by the unmerged
  US-39 branch; Flyway (`outOfOrder` off) will reject V11 if V12 is applied first, so
  US-39 should merge to `dev` before these. Each MR says so.
- Tests run on H2 with Hibernate DDL; Flyway SQL must still be valid MySQL 8.
- Follow existing patterns: `ApiResponse` wrapper, `DomainExceptions` +
  `GlobalExceptionHandler`, `NotificationService.createNotification`, TDD with the
  failing-test commit first and hashes recorded in the README.

## Approaches

1. **Booking and Milestone tables linked to the accepted application (picked).** The
   application already is the poster–applicant pair (conversations hang off it). A
   booking row per proposal keeps the history of declined ones; milestones hang off
   the confirmed booking.
2. Booking columns on `applications`. Fewer tables, but a decline-then-resend
   overwrites the record the story says both people rely on.
3. A separate `projects` table wrapping booking and milestones. Duplicates what a
   confirmed booking already means; no story needs it.

## Design

- **Booking** (`bookings`): application, scope (text), due date, amount
  (decimal, null = not paying through PeerWork), status `PROPOSED | CONFIRMED |
  DECLINED`, timestamps.
  - Only the poster proposes, only on an ACCEPTED application, and only when no
    booking is PROPOSED or CONFIRMED.
  - Only the accepted applicant confirms or declines, only while PROPOSED.
  - Notifications: `BOOKING_PROPOSED` → applicant, `BOOKING_DECLINED` → poster;
    `relatedId` = application id.
- **Project view** `GET /applications/{id}/project`: for the poster or accepted
  applicant only. Project status is derived: `AWAITING_BOOKING` (no live booking),
  `BOOKING_PROPOSED`, `IN_PROGRESS` (booking confirmed). Includes the latest booking
  and the milestones.
- **Milestone** (`milestones`): booking, title (≤200), due date, status
  `TO_DO | AWAITING_CONFIRMATION`, timestamps. Add/edit/remove by either party, only
  on a confirmed booking, and edit/remove only while `TO_DO` (builder's call: locked
  while the poster checks it).
- **Mark done** `POST /milestones/{id}/done`: accepted applicant only (403 otherwise),
  `TO_DO` only (409 otherwise), notifies the poster with `MILESTONE_DONE`.
- **Frontend:** a Project page at `/applications/:applicationId/project`, linked from
  the accepted card in My Applications, the accepted applicant in View Applicants, and
  the three new notification types.

## Left to the builder

Copy, layout, and exact error wording within the patterns above.
