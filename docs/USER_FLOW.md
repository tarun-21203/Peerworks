# PeerWork — User Flow

## 1. High-Level User Journey

![PeerWork User Flow](images/peerwork-user-flow.png)

The primary user journey is:

```text
Landing Page
    ↓
Login / Sign Up
    ↓
Successful Authentication
    ↓
Home / All Active Postings
    ↓
┌────────────┬───────────────┬──────────────┬───────────────┐
│ Profile    │ Create Post   │ Applications │ My Postings   │
└────────────┴───────────────┴──────────────┴───────────────┘
    ↓
Posting Details
    ↓
Apply
    ↓
Application Review
    ↓
Accept / Decline
    ↓
Notification + contact details shared
    ↓
Project: booking → milestones → escrow payment
    ↓
Completion → payment released → reviews
```

Every feature is also written up as a step-by-step scenario in
[USAGE_SCENARIOS.md](USAGE_SCENARIOS.md).

## 2. Authentication Flow

### New User

1. User visits the PeerWork landing page.
2. User selects **Sign Up**.
3. User enters name, Dal email, password, and confirmation password.
4. Backend validates the Dal email requirement and the password strength
   (at least 10 characters with upper- and lowercase letters, a digit and a
   symbol).
5. Backend checks whether the email already exists.
6. Password is securely hashed.
7. User account is created, unverified, and a verification link is emailed.
8. User opens the link within 2 minutes (or asks for a new one on the verify
   page); the email is verified and the page links to **Log in**.
9. An unverified account cannot log in.

### Existing User

1. User enters Dal email and password.
2. Spring Security validates credentials.
3. Backend generates a JWT.
4. Frontend stores authentication state.
5. Axios attaches the JWT to protected requests.
6. User is redirected to the Home page (`/postings`), or back to the page they
   tried to open before logging in (for example a posting linked from the
   landing page).
7. Every sidebar page is available straight away; a profile is not required to
   browse. Selecting **Profile** without a profile opens **Complete your
   profile** (`/profile/edit`).
8. A signed-in user who opens `/login` or `/signup` is taken to the app instead.

## 3. Home / All Postings

After authentication, the Home page displays open postings.

User actions:

1. Load active/open postings.
2. Search postings.
3. Filter by domain.
4. Filter by commitment type.
5. Select a posting.
6. Navigate to Posting Details.

## 4. Posting Details and Application

1. Frontend requests the posting using its ID.
2. Backend retrieves posting details.
3. Frontend displays title, domain, description, required skill, time commitment, and compensation.
4. User selects **Apply**.
5. Application form opens.
6. User enters a short note.
7. Backend validates the request.
8. Application is stored with `PENDING` status.
9. The poster receives an in-app notification about the new applicant.

## 5. My Applications

The My Applications page retrieves applications belonging to the authenticated user.

Applications can be represented by status:

- Pending
- Accepted
- Declined

The user can review application details and status changes.

## 6. My Postings

The My Postings page retrieves postings created by the authenticated user, newest
first.

The poster can:

1. View created postings, each with its open, filled or closed status.
2. View the applicant count and how many applications are still to review.
3. Open the applicant list for a posting.
4. Open the posting itself.
5. Edit or close an open posting.
6. Review applicant profiles and notes, and accept or decline an application.

A student with no postings sees a message and a link to **Create posting**.

### Creating, Editing and Closing a Posting

```text
Create posting
   ↓
Fill in title, skill needed, description, time commitment, compensation
   ↓
Publish → missing fields are marked; an incomplete profile cannot publish
   ↓
Posting is OPEN and shows in other students' feed
   ↓
My Postings → Edit (same form, prefilled, open postings only)
           → Close posting (asks to confirm)
                 ↓
           CLOSED: leaves the feed and takes no applications
```

## 7. Application Review

When the poster reviews an application:

```text
Applicant
   ↓
Application = PENDING
   ↓
Poster reviews profile + short note
   ↓
┌───────────────┬────────────────┐
│ ACCEPT        │ DECLINE        │
├───────────────┼────────────────┤
│ ACCEPTED      │ DECLINED       │
│ Notify users  │ Notify user    │
│ Contact info  │ “Not selected” │
└───────────────┴────────────────┘
```

Only the posting owner is authorized to accept or decline applications for that posting.

### Messaging About an Application

The poster and the applicant can message each other about an application before
sharing contact details:

- The applicant selects **Message <poster>** on the posting after applying.
- The poster selects **Message** next to the applicant in Applicant Review.
- Both open the same conversation: messages oldest first, with a box to send a new one.
  The first message starts the conversation.
- Only the poster and that applicant can open it; anyone else is refused.
- Once the application is declined, or another applicant is accepted, the conversation
  becomes read-only: earlier messages stay readable, the send box is replaced by the
  reason, and no new messages can be sent. The accepted applicant and the poster can
  keep messaging.

### My Conversations

**Messages** in the sidebar lists every conversation the student is part of, as poster or
applicant:

- Each one shows the posting title, the other person's name and the latest message, the one
  with the newest message first.
- Conversations with a message the student has not read yet are tinted, bold and carry a dot.
- Selecting a conversation opens it in full and marks it as read; it shows as unread again
  when the other person writes.
- A student with no conversations yet is told how to start one.

## 8. Profile

The Profile page opens from **Profile** in the sidebar and allows a student to:

- View profile information.
- Edit profile information.
- Manage interests.
- Manage skills.

Interests and skills are picked from shared tag lists. If a tag is missing,
the student selects **+ Custom**, types a name and selects **Add**. The
new tag is added to the shared list and selected on the profile; if the name
already exists in any letter case, the existing tag is reused instead.

## 9. Notifications

The Notifications page retrieves notifications for the authenticated user.

Users can:

- View all notifications, newest first.
- Tell unread notifications apart: they are tinted, bold and carry a dot.
- Select a notification to open what it is about and mark it as read: a matching
  posting opens that posting, a new applicant opens Applicant Review for the
  posting, an accepted or not-selected result opens My Applications, and a new
  message opens that conversation.
- Mark all notifications as read.

A new message notifies the other person in the conversation once until they read it;
opening the conversation also reads its notification, so the next message notifies again.

The sidebar badge shows the unread count. It re-checks every 30 seconds, when the
tab becomes visible again, and as soon as notifications are read.

## 10. Navigation Structure

After login, the main navigation provides access to:

```text
Home
├── My interests / all open postings
├── Search / Filter

Create Posting
├── Create a new opportunity

My Applications
├── Pending
├── Accepted
└── Declined

My Postings
├── Open
├── Filled
└── Closed

Profile
├── View / Edit
├── Interests
└── Skills

My Projects
└── Booking, milestones, payment, completion

Messages
└── My conversations

Notifications
├── All
├── Unread
└── Read

Logout
```

## 11. Administrator: Suspending Users and Resolving Disputes

Administrators work in the admin area (`/admin`). Its sidebar lists
**Dashboard**, **Users**, **Posts**, **Reviews** and **Disputes**.

### Suspending or Reinstating a User (US-46)

Scenario: a student keeps posting spam, so an administrator suspends them.

1. The administrator opens **Users** and selects the student. Suspended
   accounts carry a red **Suspended** chip, so they are easy to find later.
2. On the student's page they select **Suspend user**, write a **Reason**
   (required, up to 500 characters) and confirm with **Suspend**. The dialog
   warns that the student will not be able to log in and that their open
   postings leave the feed until they are reinstated.
3. The student's page now shows the **Suspended** chip and the reason, and
   the student gets a notification with the reason.

Administrators cannot be suspended, so their pages show no suspend action.

What the suspended student sees:

- If they are signed in, the app notices within about 5 seconds. It opens
  **Notifications**, where the suspension notice is, behind an
  **Account suspended** popup: "Your account has been suspended. Please
  contact admin.", the reason, and every administrator's email as a link.
  Only **OK** closes the popup, and it logs them out.
- If they try to log in, the same popup appears. A wrong password still
  shows the usual login error.
- Their open postings disappear from the feed and search for everyone else.

To reinstate, the administrator opens the student's page and selects
**Reinstate user**. The student can log in again, gets a notification that
their account is reinstated, and their open postings return to the feed.

### Resolving a Payment Dispute (US-47)

Scenario: a poster and an applicant disagree about the work, and one of them
has raised a dispute from the project page (US-42), so the held payment is
frozen.

1. The administrator opens **Disputes** from the sidebar or the dashboard.
   **Open** lists every open dispute, the one waiting longest first, with
   the project, both people and when it was raised. **Decided** lists past
   decisions, latest first.
2. **Review dispute** opens the dispute page. It shows the poster and the
   applicant with their emails, the account of the student who raised the
   dispute and the other side's response, the payment, the agreed scope,
   and the milestones with their due dates and status.
3. The administrator chooses where the payment goes:
   - **Release to applicant**: the applicant is paid and the project is
     marked complete, so both students can review each other. This needs
     the applicant's payout details; until they add them, the button is
     disabled and the page says why.
   - **Refund to poster**: the payment goes back to the poster and the
     project is cancelled.
4. A dialog confirms the amount and where it goes, and asks for a
   **Note to both students** (required, up to 500 characters).
5. The dispute moves to **Decided**, with the outcome, the note, who decided
   it and when. A dispute can be decided only once, so a second decision is
   refused.

What both students see:

- A notification with the outcome and the administrator's note. The student
  who receives the payment reads that it went "to you"; the other reads who
  got it. Selecting the notification opens the project.
- On the project page: "An administrator decided this dispute. The payment
  was released (or refunded) to …", followed by the administrator's note and
  the reason the dispute was raised.
- After a refund, the poster's applicant list shows **Payment refunded**
  instead of the pay and complete actions, and the applicant's
  **My Applications** shows the same chip.
