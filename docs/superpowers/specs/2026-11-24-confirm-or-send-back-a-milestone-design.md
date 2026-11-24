# Confirm or send back a milestone (US-35) — design

Approved 2026-11-24. Story: GitLab #93 (US-35 Confirm or Send Back a Milestone).

## Intent

US-34 lets the accepted applicant mark a milestone done, which leaves it "awaiting
confirmation". The poster now needs to accept the work or return it with a reason, so
they only accept work that meets what was agreed.

## Goals

- AC1: the poster confirms an awaiting milestone; it becomes `COMPLETE`.
- AC2: the poster sends an awaiting milestone back with a short note; it returns to
  `TO_DO`, the applicant is notified and can read the note.
- AC3: anyone other than the poster (including the accepted applicant) is refused.

## Non-goals

- Releasing payment on confirm (escrow release is US-41's concern).
- A history of every send-back; only the latest note is kept.

## Constraints

- Stacked on `feature/#US-34-mark-a-milestone-done` (not yet on `dev`); the MR
  targets that branch. Migration is V16 (V14/V15 are bookings/milestones).
- Follow existing patterns: `ApiResponse`, `DomainExceptions` +
  `GlobalExceptionHandler`, `NotificationService.createNotification`, TDD with the
  failing-test commit first and hashes in the README.

## Approaches

1. **Status + nullable note column on `milestones` (picked).** One column covers
   "the applicant can read my note"; cleared when the milestone is marked done again.
2. A `milestone_reviews` table with every confirm/send-back. Keeps history, but no
   story asks for it.
3. Note only in the notification text. Cheapest, but the note is lost from the
   project page once the notification scrolls away.

## Design

- `MilestoneStatus` gains `COMPLETE`. V16 adds `send_back_note VARCHAR(500) NULL`.
- `POST /milestones/{id}/confirm` — poster only (403), `AWAITING_CONFIRMATION` only
  (409). Sets `COMPLETE`, notifies the applicant (`MILESTONE_CONFIRMED`).
- `POST /milestones/{id}/send-back` `{ "note": "..." }` — note required, ≤500 chars
  (400). Poster only (403), awaiting only (409). Sets `TO_DO`, stores the note,
  notifies the applicant (`MILESTONE_SENT_BACK`, message quotes the note).
- Marking done again clears the note. `MilestoneDto` gains `sendBackNote`.
- Frontend: on the Project page the poster sees Confirm / Send back on awaiting
  milestones; Send back opens a note field. A complete milestone shows a "Complete"
  chip; a sent-back to-do milestone shows "Sent back: <note>". Both notification
  types open the Project page.

## Left to the builder

Copy and layout. Builder's call: the confirm notification to the applicant.
