# Bookings and Milestones Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a poster and their accepted applicant agree a booking, track the work in milestones, and let the applicant mark a milestone done.

**Architecture:** New `project` package (Booking, Milestone entities + repositories + one `ProjectController`), one `ProjectService` that owns all access checks, notifications via the existing `NotificationService`. One React `ProjectPage` at `/applications/:applicationId/project` backed by `projectService.ts`.

**Tech Stack:** Java 21, Spring Boot 3.3, JPA, Flyway (MySQL 8), H2 in tests, MockMvc; React 19, MUI 9, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-16-bookings-and-milestones-design.md`

## Global Constraints

- Branches stack: `feature/#US-32-confirm-a-booking` (off `origin/dev`) → `feature/#US-33-set-milestones` → `feature/#US-34-mark-a-milestone-done`. MRs target the branch below.
- Migrations: `V12__create_bookings.sql`, `V13__create_milestones.sql` (V11 belongs to US-39).
- Every story: failing-test commit first (`test(...): ... (US-NN)`), then `feat(...)` commits, then a README TDD entry and `docs/API_DOCUMENTATION.md` update.
- Responses use `ApiResponse.success(...)`; creates return 201, everything else 200.
- Notification types: `BOOKING_PROPOSED`, `BOOKING_DECLINED`, `MILESTONE_DONE`; `relatedId` is the application id.
- Error mapping: not participant / wrong role → 403; booking/milestone/application missing → 404; wrong state → 409; application not accepted, booking not confirmed, or validation → 400.

## Review Focus

- Someone who is neither poster nor accepted applicant opens a project URL → 403, no data leaked (test in Task 2).
- Poster proposes a second booking while one is PROPOSED or CONFIRMED → 409 (Task 2).
- A declined (not accepted) applicant's application id → 400 on propose, 403 on project view (Task 2).
- Milestone added before the booking is confirmed → 400 (Task 5).
- Marking a milestone done twice → 409 the second time, no second notification (Task 8).

---

## US-32 — Confirm a Booking

### Task 1: Failing booking tests

**Files:**
- Create: `backend/src/test/java/ca/dal/peerwork/project/BookingIntegrationTest.java`

Set up like `ApplicationAcceptanceIntegrationTest` (poster, accepted applicant, a second declined applicant, an outsider; clean bookings first in `@AfterEach`).

- [ ] Tests (all on `/api/v1`):
  - `proposeBooking_notifiesApplicantAndProjectShowsProposed`: POST `/applications/{id}/bookings` `{scope:"Weekly tutoring for 4 weeks", dueDate:<today+30>, amount:120.00}` as poster → 201, `$.data.status=="PROPOSED"`, `$.data.amount==120.0`; applicant has one `BOOKING_PROPOSED` notification with relatedId = application id; GET `/applications/{id}/project` as applicant → `$.data.status=="BOOKING_PROPOSED"`, `$.data.viewerRole=="APPLICANT"`, `$.data.booking.scope` matches.
  - `proposeBooking_withoutAmountIsAllowed` → 201, `$.data.amount` null.
  - `proposeBooking_requiresScopeAndDueDate` → 400, `$.errors.scope` and `$.errors.dueDate` present.
  - `proposeBooking_onlyPoster` (applicant → 403), `proposeBooking_applicationNotAccepted` (declined app → 400), `proposeBooking_whileOneIsPendingConflicts` → 409.
  - `confirmBooking_putsProjectInProgress`: POST `/bookings/{id}/confirm` as applicant → 200 `CONFIRMED`; project `status=="IN_PROGRESS"`.
  - `confirmBooking_onlyAcceptedApplicant` (poster → 403), `confirmBooking_twiceConflicts` → 409.
  - `declineBooking_notifiesPosterAndAllowsNewBooking`: decline → 200 `DECLINED`; poster has `BOOKING_DECLINED`; project `status=="AWAITING_BOOKING"`; a new propose → 201.
  - `project_outsiderForbidden` → 403; `project_anonymous` → 401; `project_unknownApplication` → 404.
- [ ] Run `cd backend; mvn -q test -Dtest=BookingIntegrationTest` → compile/test FAIL.
- [ ] Commit `test(booking): add failing booking tests first (US-32)`.

### Task 2: Booking backend

**Files:**
- Create: `backend/src/main/resources/db/migration/V12__create_bookings.sql`
- Create in `backend/src/main/java/ca/dal/peerwork/project/`: `Booking.java`, `BookingStatus.java`, `BookingRepository.java`, `ProjectController.java`, `dto/ProposeBookingRequest.java`, `dto/BookingDto.java`, `dto/ProjectDto.java`
- Create: `backend/src/main/java/ca/dal/peerwork/service/ProjectService.java`
- Modify: `exception/DomainExceptions.java`, `exception/GlobalExceptionHandler.java`

**Interfaces (produced):**
- `enum BookingStatus { PROPOSED, CONFIRMED, DECLINED }`
- `Booking(Application application, String scope, LocalDate dueDate, BigDecimal amount)`; getters, `setStatus`.
- `BookingRepository`: `Optional<Booking> findFirstByApplicationIdOrderByIdDesc(Long)`, `boolean existsByApplicationIdAndStatusIn(Long, Collection<BookingStatus>)`.
- `record ProposeBookingRequest(@NotBlank String scope, @NotNull @FutureOrPresent LocalDate dueDate, @Positive BigDecimal amount)`
- `record BookingDto(Long id, String scope, LocalDate dueDate, BigDecimal amount, String status, Instant createdAt)`
- `record ProjectDto(Long applicationId, Long postingId, String postingTitle, String posterName, String applicantName, String viewerRole, String status, BookingDto booking, List<MilestoneDto> milestones)` — `milestones` added in Task 5; until then omit the field.
- `ProjectService`: `ProjectDto getProject(Long applicationId, Long userId)`, `BookingDto proposeBooking(Long applicationId, ProposeBookingRequest, Long posterId)`, `BookingDto confirmBooking(Long bookingId, Long applicantId)`, `BookingDto declineBooking(Long bookingId, Long applicantId)`; package-private helpers `Application requireParticipant(Long applicationId, Long userId)` and `boolean isApplicant(Application, Long userId)` reused by milestones.
- Exceptions: `ProjectAccessDeniedException` (403), `BookingNotFoundException` (404), `BookingConflictException(String)` (409), `ApplicationNotAcceptedException` (400).

- [ ] Write V12: `bookings(id, application_id FK→applications ON DELETE CASCADE, scope TEXT NOT NULL, due_date DATE NOT NULL, amount DECIMAL(10,2) NULL, status VARCHAR(20) NOT NULL, created_at, updated_at)` + index on `application_id`.
- [ ] Implement entities, service, controller. Project status: latest booking CONFIRMED → `IN_PROGRESS`, PROPOSED → `BOOKING_PROPOSED`, else `AWAITING_BOOKING`; `booking` = latest booking or null. Project view requires the application to be ACCEPTED and the viewer to be poster or applicant (else 403).
- [ ] Run `mvn -q test` → all green.
- [ ] Commit `feat(booking): propose, confirm and decline bookings (US-32)`.

### Task 3: Project page — booking flow

**Files:**
- Create: `frontend/src/services/projectService.ts`, `frontend/src/pages/ProjectPage.tsx`, `frontend/src/pages/ProjectPage.test.tsx`
- Modify: `frontend/src/types/index.ts` (add `Booking`, `Project`), `frontend/src/App.tsx` (route `/applications/:applicationId/project` in `ProtectedRoute`), `MyApplicationsPage.tsx` + test (accepted card: "Open project" link), `ViewApplicantsPage.tsx` + test (accepted applicant: "Open project"), `NotificationsPage.tsx` + test (`BOOKING_PROPOSED`, `BOOKING_DECLINED`, later `MILESTONE_DONE` → `/applications/${relatedId}/project`).

**Interfaces:** `projectService.getProject(applicationId)`, `.proposeBooking(applicationId, {scope, dueDate, amount?})`, `.confirmBooking(bookingId)`, `.declineBooking(bookingId)`; all return `res.data.data`.

- [ ] Failing tests in `ProjectPage.test.tsx` (mock service like `ConversationPage.test.tsx`): poster with `AWAITING_BOOKING` sees the booking form and submitting calls `proposeBooking(7, {scope, dueDate, amount: 120})`; "Pay through PeerWork" unchecked sends no amount; applicant with `BOOKING_PROPOSED` sees Confirm/Decline and clicking calls the service; `IN_PROGRESS` shows "In progress"; a 403 shows "You don't have access to this project". Plus link tests in the three modified page tests. Run `npx vitest run` → FAIL. Commit `test(frontend): add failing project page booking tests (US-32)`.
- [ ] Implement; `npx vitest run` and `npm run build` green. Commit `feat(frontend): project page to propose and answer a booking (US-32)`.

### Task 4: Docs, TDD record, GitLab

- [ ] `docs/API_DOCUMENTATION.md`: project + booking endpoints. README TDD entry for US-32 with the Task 1/3 test hashes and implementation hashes. Commit `docs: document bookings and record US-32 TDD hashes`.

## US-33 — Set Milestones (branch off US-32)

### Task 5: Failing milestone tests → Milestone backend

**Files:** Test `backend/src/test/java/ca/dal/peerwork/project/MilestoneIntegrationTest.java`; create `V13__create_milestones.sql`, `project/Milestone.java`, `MilestoneStatus.java` (`TO_DO, AWAITING_CONFIRMATION`), `MilestoneRepository.java` (`List<Milestone> findByBookingIdOrderByDueDateAscIdAsc(Long)`), `dto/MilestoneRequest.java` (`@NotBlank @Size(max=200) String title, @NotNull LocalDate dueDate`), `dto/MilestoneDto.java` (`id, title, dueDate, status`); modify `ProjectService`, `ProjectController`, `ProjectDto` (+`milestones`), exceptions (`MilestoneNotFoundException` 404, `MilestoneConflictException` 409, `BookingNotConfirmedException` 400).

Endpoints: `POST /applications/{id}/milestones` (201), `PUT /milestones/{id}`, `DELETE /milestones/{id}` (200, data null).

- [ ] Failing tests: either party adds → 201 `TO_DO`, project lists it for both; missing title / dueDate → 400 with `$.fieldErrors.title` / `$.fieldErrors.dueDate`; before confirmed booking → 400; outsider → 403; edit by the other party → 200 and project shows new title; delete → project list empty; edit/delete a non-`TO_DO` milestone → 409 (set status in repo directly). Commit `test(milestones): add failing milestone tests first (US-33)`.
- [ ] Implement; `mvn -q test` green. Commit `feat(milestones): add, edit and remove milestones (US-33)`.

### Task 6: Project page — milestones

- [ ] Failing tests: `IN_PROGRESS` project lists milestones with "To do" chip; Add milestone with empty fields shows "Title is required" / "Due date is required" and doesn't call the service; add/edit/remove call `addMilestone(7, …)`, `updateMilestone(id, …)`, `deleteMilestone(id)`; non-in-progress project shows no milestone form. Commit `test(frontend): add failing milestone tests (US-33)`.
- [ ] Implement in `ProjectPage.tsx` (milestone section can be a `components/MilestoneList.tsx`); add service methods and `Milestone` type. Commit `feat(frontend): manage milestones on the project page (US-33)`.

### Task 7: Docs + TDD record for US-33.

## US-34 — Mark a Milestone Done (branch off US-33)

### Task 8: Failing tests → mark done backend

Endpoint `POST /milestones/{id}/done` → `MilestoneDto`.

- [ ] Failing tests in `MilestoneDoneIntegrationTest`: applicant marks `TO_DO` → 200 `AWAITING_CONFIRMATION`, poster gets one `MILESTONE_DONE` (relatedId application id); poster → 403; outsider → 403; second time → 409 and still one notification. Commit `test(milestones): add failing mark-done tests first (US-34)`.
- [ ] Implement `ProjectService.markMilestoneDone(Long milestoneId, Long applicantId)`. Commit `feat(milestones): accepted applicant marks a milestone done (US-34)`.

### Task 9: Frontend mark done

- [ ] Failing tests: applicant sees "Mark done" on `TO_DO` milestones and clicking calls `markMilestoneDone(id)`; poster doesn't see it; `AWAITING_CONFIRMATION` shows "Awaiting confirmation" and no edit/remove; `MILESTONE_DONE` notification links to the project. Commit test, implement, commit feat.

### Task 10: Docs + TDD record for US-34; push all three branches; open MRs.
