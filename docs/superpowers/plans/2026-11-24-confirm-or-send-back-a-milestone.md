# Confirm or Send Back a Milestone (US-35) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The poster confirms an awaiting milestone (→ COMPLETE) or sends it back with a note (→ TO_DO, applicant notified and can read the note).

**Architecture:** Two new endpoints on `ProjectController` backed by `ProjectService`; a nullable `send_back_note` column on `milestones`; Project page buttons in `MilestoneList`.

**Tech Stack:** Spring Boot 3.3 / JPA / Flyway / H2 tests; React 18 + MUI + Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-24-confirm-or-send-back-a-milestone-design.md`

## Global Constraints

- Branch `feature/#US-35-confirm-or-send-back-a-milestone`, stacked on `feature/#US-34-mark-a-milestone-done`.
- Migration `V16__add_milestone_send_back_note.sql`, valid MySQL 8.
- Note: required, ≤ 500 characters. Notification types `MILESTONE_CONFIRMED`, `MILESTONE_SENT_BACK`; `relatedId` = application id.
- Commits end `(US-35)`; failing-test commit precedes its implementation commit; no Claude attribution.

## Review Focus

- Blank / whitespace-only note → 400 with a field error on `note` (test in Task 1).
- Confirm or send back a TO_DO or COMPLETE milestone → 409, no notification (Task 1).
- Accepted applicant tries to confirm their own work → 403 (Task 1).
- Edit/remove a COMPLETE milestone → 409 (existing guard; test in Task 1).
- Marking a sent-back milestone done again clears the note (Task 1).

---

### Task 1: Backend confirm / send back

**Files:**
- Create: `backend/src/main/resources/db/migration/V16__add_milestone_send_back_note.sql`
- Create: `backend/src/main/java/ca/dal/peerwork/project/dto/SendBackMilestoneRequest.java`
- Modify: `MilestoneStatus.java`, `Milestone.java`, `MilestoneDto.java`, `ProjectController.java`, `ProjectService.java`
- Test: `backend/src/test/java/ca/dal/peerwork/project/MilestoneReviewIntegrationTest.java`

**Interfaces — Produces:**
- `POST /api/v1/milestones/{id}/confirm` → `ApiResponse<MilestoneDto>` ("Milestone confirmed")
- `POST /api/v1/milestones/{id}/send-back` body `{note}` → `ApiResponse<MilestoneDto>` ("Milestone sent back")
- `MilestoneDto(Long id, String title, LocalDate dueDate, String status, String sendBackNote)`
- `ProjectService.confirmMilestone(Long milestoneId, Long userId)`, `sendBackMilestone(Long milestoneId, String note, Long userId)`

- [ ] Write failing tests: confirm → 200 status COMPLETE + applicant gets MILESTONE_CONFIRMED; send back → 200 TO_DO, `sendBackNote` echoed, applicant gets MILESTONE_SENT_BACK whose message contains the note, project view shows the note; applicant/outsider → 403, status unchanged; TO_DO milestone → 409; blank note → 400; 501-char note → 400; mark done after send back clears note; edit COMPLETE → 409; anonymous → 401; unknown → 404.
- [ ] Run `mvn -f backend/pom.xml test -Dtest=MilestoneReviewIntegrationTest` → compile failure / FAIL. Commit test.
- [ ] Implement; rerun → PASS; run full backend suite. Commit.

### Task 2: Frontend Project page

**Files:**
- Modify: `frontend/src/types/index.ts`, `services/projectService.ts`, `components/MilestoneList.tsx`, `pages/ProjectPage.tsx`, `pages/NotificationsPage.tsx`
- Test: `frontend/src/pages/ProjectPage.test.tsx`, `pages/NotificationsPage.test.tsx`

**Interfaces — Consumes:** Task 1 endpoints. **Produces:** `projectService.confirmMilestone(id)`, `projectService.sendBackMilestone(id, note)`; `MilestoneList` prop `canReview: boolean`.

- [ ] Failing tests: poster sees "Confirm <title>" and "Send back <title>" on an awaiting milestone, applicant does not; confirm shows "Complete"; send back with empty note shows "Note is required" and makes no call; send back with a note calls the service and shows "Sent back: <note>"; both notification types navigate to the project page.
- [ ] Run `npm --prefix frontend test -- --run` → FAIL. Commit tests.
- [ ] Implement; rerun → PASS; `npm --prefix frontend run lint` and `build`. Commit.

### Task 3: Docs

- [ ] `docs/API_DOCUMENTATION.md` (two endpoints, new types), `docs/DATABASE.md` (column, status), README US-35 TDD record with hashes. Commit.
