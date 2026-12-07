# PeerWork — Usage Scenarios

This document walks through every implemented feature as a concrete scenario:
who does it, what they need first, the steps in the app, and what they see
afterwards. Each scenario names the user stories it covers. Button and field
names are written exactly as they appear in the app, in **bold**.

The scenarios follow one project from start to finish. Sarah posts a job,
John applies, Sarah hires him, they agree a booking and milestones, Sarah pays
into escrow, and the project is completed and reviewed. A short admin section
follows.

| Persona | Role |
| ------- | ---- |
| Sarah Chen (`sarah.chen@dal.ca`) | Student who posts a job (the poster) |
| John Doe (`john.doe@dal.ca`) | Student who applies (the applicant) |
| An administrator | Account with the `ADMIN` role |

## Contents

1. [Landing page](#1-landing-page-us-11)
2. [Sign up, verify and log in](#2-sign-up-verify-and-log-in-us-01-us-02-us-03)
3. [Profile and tags](#3-profile-and-tags-us-04-us-05-us-06)
4. [Create, view, edit and close a posting](#4-create-view-edit-and-close-a-posting-us-07-us-08-us-09-us-10)
5. [Browse, filter and the interest feed](#5-browse-filter-and-the-interest-feed-us-11-us-12-us-13)
6. [Apply and track applications](#6-apply-and-track-applications-us-14-us-15)
7. [Review, accept or decline applicants](#7-review-accept-or-decline-applicants-us-16-to-us-20)
8. [Notifications](#8-notifications-us-21-to-us-24)
9. [Messages](#9-messages-us-29-us-30-us-31)
10. [Bookings and milestones](#10-bookings-and-milestones-us-32-to-us-35)
11. [Projects: track, cancel, complete](#11-projects-track-cancel-complete-us-36-us-37-us-38)
12. [Payments, payouts and disputes](#12-payments-payouts-and-disputes-us-39-to-us-42)
13. [Reviews and ratings](#13-reviews-and-ratings-us-43-us-44)
14. [Administration](#14-administration-us-25-to-us-28-us-45-us-46-us-47)
15. [Story coverage](#15-story-coverage)

---

## 1. Landing page (US-1.1)

**Actor:** anyone, signed out.

1. Open the site root (`/`).
2. The landing page explains **How it works** in three steps (browse postings,
   apply, **Get paid**) and lists **Recent postings**.
3. **Get Started** opens sign-up. **Browse postings** opens the login page.
   Selecting one of the recent postings asks the visitor to log in first;
   after logging in they land on that posting.

A signed-in user who opens `/` goes straight to the postings feed.

## 2. Sign up, verify and log in (US-01, US-02, US-03)

**Actor:** John, who has no account yet.

1. On the landing page John selects **Get Started** (route `/signup`).
2. He fills in **Full name**, **University email**, **Password** and
   **Confirm password**, then selects **Create account**.
   - The email must end in `@dal.ca`. Any other domain is refused with
     "Must end in @dal.ca".
   - The password needs at least 10 characters, with upper- and lowercase
     letters, a digit and a symbol.
   - The two passwords must match.
3. The account is created **unverified**, and PeerWork emails a verification
   link. When running locally, the email lands in Mailpit at
   <http://localhost:8025>.
4. John opens the link (`/verify-email?token=…`). The page verifies the email
   and shows a **Log in** link.
   - The link expires after 2 minutes. On the **Verify your email** page he
     can enter his Dal email to get a fresh link. A new link cancels the old
     one.
5. On **Welcome back** (`/login`) he enters his **University email** and
   **Password**.
   - An unverified account cannot log in yet.
   - A wrong password shows "Invalid email or password." without saying
     which of the two was wrong.
6. After logging in John lands on the postings feed (`/postings`).

**Forgot password:** **Forgot password?** on the login page opens
`/forgot-password`. John enters his Dal email and gets a reset link that is
valid for 1 hour. On **Choose a new password** he sets a new strong password.
The page always gives the same answer, whether or not the email is
registered.

**Log out:** **Log out** at the bottom of the sidebar ends the session. The token is
revoked on the server immediately, so it cannot be reused.

## 3. Profile and tags (US-04, US-05, US-06)

**Actor:** John, logged in, no profile yet.

1. He selects **Profile** in the sidebar. With no profile yet, the app opens
   **Complete your profile** (`/profile/edit`).
2. He fills in **Full name**, **Department** (for example "Computer
   Science") and **Bio (optional)**.
3. Under **Interests \*** he picks at least one tag. Postings are matched to
   him by these interests (see sections 5 and 8). Under **Skills** he picks
   any skills he can offer.
4. If a tag is missing he selects **Custom**, types the name and adds it. The
   new tag joins the shared list and is selected for him. If the name already
   exists in any letter case, the existing tag is reused.
5. He selects **Create profile**. The profile page (`/profile`) now shows his
   details, interests and skills.
6. Later, **Edit profile** opens the same form filled in. **Save changes**
   updates it.

A complete profile is needed to publish a posting (section 4).

## 4. Create, view, edit and close a posting (US-07, US-08, US-09, US-10)

**Actor:** Sarah, logged in with a complete profile.

**Create (US-07)**

1. She selects **Create posting** in the sidebar (`/create-posting`).
2. She fills in **Title**, **Description**, **Skill needed**, **Domain**
   (Software, Data Science, Design, Research or Tutoring),
   **Commitment type** (Part-time, Flexible or One-time), **Hours per week**
   (a whole number from 1 to 168; one-time jobs ask for **Total hours**
   instead) and the compensation in dollars and cents. The hours field
   accepts digits only.
   - Part-time and Flexible postings ask for **Compensation per hour**.
   - One-time postings ask for **Total compensation (flat fee)**.
3. She selects **Publish posting**. Missing fields are highlighted and the
   form is not sent. The posting goes live as **Open** straight away.

**View in full (US-08)**

Any logged-in student who selects a posting opens `/postings/:id`. It shows
the title, status, domain, description, skill needed, time commitment,
commitment type, compensation and the poster's name. It also shows the
poster's average rating (section 13).

**My postings (US-09)**

**My postings** (`/my-postings`) lists Sarah's postings, newest first. Each
one shows its status (Open, Filled or Closed), how many people applied and
how many applications are still to review, plus **View applicants**. A
student with no postings is pointed to **Create posting**.

**Edit or close (US-10)**

1. On an open posting she selects **Edit**. The same form opens filled in
   (`/my-postings/:id/edit`). **Save changes** updates the posting, and
   students see the change right away. Only open postings can be edited, and
   only by their poster.
2. **Close posting** asks **Close this posting?** to confirm. A closed
   posting leaves the feed and takes no more applications.

## 5. Browse, filter and the interest feed (US-11, US-12, US-13)

**Actor:** John, logged in, with interests "Software" and "Tutoring".

1. **Home** (`/postings`) opens the feed on **My interests**. It shows only
   open postings in his interest domains. The match ignores letter case
   (US-13).
2. **Show all postings** switches to the full list of open postings, newest
   first (US-11).
3. The search box ("Search by title, skill or keyword") searches titles,
   skills and descriptions.
4. The **Domain** and **Commitment type** filters narrow the list and can be
   combined with the search (US-12). Picking a domain overrides the interest
   filter.
5. If nothing matches he sees "No postings found matching your filters.", or
   "No open postings match your interests right now." on the interest view.

Postings from a suspended poster, and postings removed by an administrator,
never appear in the feed.

## 6. Apply and track applications (US-14, US-15)

**Actor:** John.

**Apply (US-14)**

1. On an open posting he selects **Apply to this posting**.
2. The dialog asks for a short note ("Introduce yourself and your
   experience..."). The note is required and can be at most 500 characters.
3. **Submit application** sends it. A confirmation says the application went
   to Sarah, and the application is **Pending**. Sarah gets a notification
   (section 8).

He cannot apply twice to the same posting or apply to his own posting.
Closed and filled postings show no apply button.

**Track (US-15)**

**My applications** (`/my-applications`) lists his applications, newest
first, each with a status:

| Status shown | Meaning |
| ------------ | ------- |
| Pending | "Your application is awaiting review." |
| Accepted | "Your application was accepted." The **Poster contact information** box shows the poster's name and email as a mail link. |
| Not selected | "Your application was not selected." |

Selecting a title opens the posting. Accepted applications also have
**Open project** (section 10).

## 7. Review, accept or decline applicants (US-16 to US-20)

**Actor:** Sarah, with applications on "Tutor for CSCI 2110".

1. In **My postings** she selects **View applicants**
   (`/my-postings/:id/applicants`).
2. Each applicant card shows the name, department, bio, interest tags and the
   note they wrote (US-16). **View details** opens their reviews from past
   projects (section 13).
3. She selects **Accept** on John's card (US-17):
   - John's application becomes **Accepted**, and he is notified.
   - Both now see each other's contact details: John in **Poster contact
     information** on My applications, Sarah on John's card (US-19).
   - The posting becomes **Filled**. Every other pending application is
     declined automatically, and those applicants are told they were not
     selected (US-20).
4. To turn someone down instead (US-18), she selects **Decline** on their
   card. That applicant sees **Not selected** and is notified.

Only the poster can see the applicant list and accept or decline.

## 8. Notifications (US-21 to US-24)

**Actor:** any student.

PeerWork sends an in-app notification when:

| Event | Who is told | Story |
| ----- | ----------- | ----- |
| A new posting's domain or skill matches a student's interest or skill tags (never the poster) | That student | US-21 |
| An application is accepted or not selected | The applicant | US-22 |
| Someone applies to a posting | The poster | US-23 |
| A new message arrives | The other person in the conversation | US-31 |
| A booking is proposed or declined; a milestone is marked done, confirmed or sent back | The other person on the project | US-32 to US-35 |
| A cancellation is requested, declined or agreed; a project is completed | The other person | US-36, US-38 |
| A payment is released | Both people | US-41 |
| A dispute is raised, answered or decided | The other person, or both | US-42, US-47 |
| A posting is removed by an administrator | The poster | US-45 |
| The account is suspended or reinstated | That student | US-46 |

**View my notifications (US-24)**

1. The sidebar badge on **Notifications** shows the unread count. It
   refreshes every 30 seconds, when the browser tab becomes visible again,
   and as soon as notifications are read.
2. **Notifications** (`/notifications`) lists them newest first. Unread ones
   are tinted, bold and marked **Unread**.
3. Selecting one marks it read and opens what it is about: a matching
   posting, the applicant list, My applications, a conversation or the
   project page.
4. **Mark all as read** clears the badge.

## 9. Messages (US-29, US-30, US-31)

**Actors:** John and Sarah.

**Message about an application (US-29)**

1. After applying, John selects **Message Sarah Chen** on the posting. Sarah
   can use **Message John Doe** on his card in the applicant list.
2. Both open the same conversation (`/applications/:applicationId/messages`).
   It shows messages oldest first, with a **Write a message** box. The first
   message starts the conversation.
3. A message is required and can be at most 2000 characters.
4. Only Sarah and John can open the conversation.
5. If the application is declined, or someone else is accepted, the
   conversation turns read-only. Earlier messages stay readable, and the
   send box is replaced by the reason.

**View my conversations (US-30)**

**Messages** in the sidebar (`/messages`) lists every conversation the
student takes part in, newest message first. Each one shows the posting
title, the other person and the latest message. Conversations with an unread
message are marked **Unread**. Opening one marks it read.

**Notified of new messages (US-31)**

A new message notifies the other person once per unread conversation.
Opening the conversation reads the notification, so the next message
notifies again. The sender is never notified of their own message.

## 10. Bookings and milestones (US-32 to US-35)

**Actors:** Sarah (poster) and John (accepted applicant). Both open the
project page from **Open project** on My applications, My postings or the
applicant list (`/applications/:applicationId/project`). Nobody else can see
the project.

**Confirm a booking (US-32)**

1. The project shows **Awaiting booking**. Sarah fills in **Agreed scope** and
   **Due date**. She either turns on **Pay through PeerWork** and enters the
   **Agreed amount ($)**, or leaves it as **Not paying through PeerWork**.
   Then she selects **Send booking**.
2. John is notified. The project shows **Booking sent**.
3. John selects **Confirm booking**, and the project becomes **In progress**.
   If he selects **Decline** instead, Sarah is notified, sees "John Doe declined the
   last booking. Send a new one below." and can send a new booking.

Only one live booking exists at a time, and only the accepted applicant can
answer it, once.

**Set milestones (US-33)**

1. Once the booking is confirmed, either person can enter a **Milestone
   title** and **Milestone due date** and select **Add milestone**. Before
   that, the page says "Milestones can be added once the booking is
   confirmed."
2. Milestones are listed soonest due first, each starting as **To do**.
3. Either person can change a to-do milestone with **Edit** (title and due
   date) or delete it with **Remove**. The other person sees the change on
   the project.

**Mark a milestone done (US-34)**

John selects **Mark done** on a to-do milestone. It becomes **Awaiting
confirmation** and is locked, and Sarah is notified. Only the accepted
applicant can mark a milestone done.

**Confirm or send back a milestone (US-35)**

1. Sarah opens the project and checks the awaiting milestone.
2. **Confirm** makes it **Complete**, and John is notified.
3. **Send back** asks for a **Note for the applicant** (required, at most 500
   characters). The milestone goes back to **To do**, John is notified, and
   he reads the note on the project. Marking it done again clears the note.

Only an awaiting milestone can be confirmed or sent back. Milestones of a
completed or cancelled project are frozen.

## 11. Projects: track, cancel, complete (US-36, US-37, US-38)

**Track my projects (US-37)**

**My projects** in the sidebar (`/my-projects`) lists each project with a
confirmed booking. Each shows the posting title, the other person, the role
(**You posted this** or **You applied**), the next due date and the status:
**In progress**, **In dispute**, **Completed** or **Cancelled**. The next due
date is the soonest open milestone, or the booking due date. Finished
projects show **Nothing due**. **Open project** opens the project page.

**Cancel a booking (US-38)**

1. On an in-progress project either person selects **Cancel project**, writes
   a **Reason for cancelling** (at most 500 characters) and selects **Send
   request**. The other person is notified and sees "John Doe asked to
   cancel this project."
2. The other person selects **Agree to cancel** or **Keep project going**.
   - Agreeing cancels the project. Any held escrow payment is refunded to
     the poster, and the requester is notified.
   - Keeping it going leaves the project in progress and notifies the
     requester.

A completed project, a project whose payment was already released, or a
project in dispute cannot be cancelled.

**Complete a project (US-36)**

1. When every milestone is **Complete** (or there are none), Sarah selects
   **Mark project complete**.
2. The project becomes **Completed**, and John is notified. If a payment is
   held in escrow, it is released to John (section 12).
3. If milestones are still open, completion is refused and the open
   milestones are named. It is also refused while a cancellation request is
   waiting or a dispute is open.

## 12. Payments, payouts and disputes (US-39 to US-42)

Payments are **simulated**. No real money moves. The simulated gateway takes
the test card `4242424242424242` (any future expiry `MM/YY`, any 3-digit
CVC) and declines `4000000000000002`.

**Set up payout details (US-40)**

**Actor:** John (he will be paid).

1. On **My applications**, once he has an accepted application, a
   **Set up payout details** prompt appears.
2. He enters **Account holder name**, **Bank name** and **Account number**
   (7 to 12 digits) and selects **Save payout details**.
3. Only the last four digits are stored and shown ("Account ending in
   1234"), with the **Payout details set up** chip. **Update payout
   details** replaces them.

**Pay into escrow (US-39)**

**Actor:** Sarah.

1. In her applicant list, on John's accepted card, she selects **Pay into
   escrow**.
2. She enters **Card number**, **Expiry (MM/YY)** and **CVC**. The posting's
   compensation is charged and held. Both she and John see **Payment held**.
3. A declined card shows "Payment declined. Nothing was held. Try another
   card." Paying twice never charges twice. A posting with no compensation
   needs no payment.

**Release payment on completion (US-41)**

Completing the project (section 11) releases the held payment to John. Both
see **Payment released** and get a notification. The release is refused if
John has no payout details yet. A payment is released at most once.

**Raise a payment dispute (US-42)**

1. On an in-progress project with a held payment, either person selects
   **Raise dispute** and writes a **Reason for the dispute** (required, at
   most 500 characters).
2. The project becomes **In dispute** and the payment is frozen. The other
   person is notified.
3. The other person reads the reason and answers once in **Your account**
   with **Add your account**. The raiser is notified.
4. While the dispute is open, the project cannot be completed or cancelled.
   Only an administrator can decide it (section 14).

## 13. Reviews and ratings (US-43, US-44)

**Review after completion (US-43)**

1. Once a project is completed, John sees **Review Sarah Chen** on My
   applications, and Sarah sees **Review John Doe** in her applicant list.
2. Each picks a **Rating** from 1 to 5, can add a **Comment (optional)**,
   and selects **Submit review**. The page confirms "Review submitted.
   Thank you."
3. Each person can review the other once per project. A second attempt shows
   "You have already reviewed Sarah Chen."

**See ratings and reviews (US-44)**

- A posting shows the poster's average rating, for example "Average rating:
  4.3 / 5 (4 reviews)".
- In the applicant list, **View details** shows the applicant's reviews from
  earlier projects and their average.
- Reviews removed by an administrator no longer count.

## 14. Administration (US-25 to US-28, US-45, US-46, US-47)

**Actor:** a user with the `ADMIN` role. The seeded administrator accounts
come from migration `V6__seed_admin_users.sql`. To make a local account an
administrator, see
[Build and run locally](../README.md#7-optional-make-yourself-an-administrator).

**Admin access (US-25)**

Administrators see **Admin panel** in the sidebar, which opens `/admin`.
A student who opens any `/admin` page sees **Access denied** ("This area is
for administrators only.") with **Go to postings**, and the admin API answers
403.
The admin area has its own sidebar: **Dashboard**, **Users**, **Posts**,
**Reviews** and **Disputes**.

**Overview (US-28)**

**Dashboard** shows live counts of **Registered accounts**, postings (**Open,
filled and closed**) and matches (**Accepted applications**). It also has
quick links to the other admin pages.

**View all users (US-26)**

**Users** lists every account with **Name**, **Email**, **Role**,
**Verified** and **Joined**. The **Status** column shows **Verified**, **Not
verified** or **Suspended**. Selecting a user opens their page with all of
their postings.

**View all posts (US-27)**

**Posts** lists every posting, open and filled, exactly as students see it.
Selecting one opens it in full.

**Remove a post or review (US-45)**

1. On a post, **Remove post** asks for a **Reason**. The post leaves the feed
   and every list, and the poster is notified with the reason.
2. **Reviews** lists active reviews ("Alex Reviewer reviewed Sam Student ·
   1/5"). **Remove review** asks **Remove this review?** to confirm. The
   review disappears from profiles and rating averages.

**Suspend or reinstate a user (US-46) and resolve a payment dispute (US-47)**

These two flows are written up step by step in
[User Flow, section 11](USER_FLOW.md). In short:

- **Suspend user** on a student's page takes a reason. The student is logged
  out within about 5 seconds and sees an **Account suspended** popup with
  the reason and the administrators' emails. Their open postings leave the
  feed. **Reinstate user** undoes this. Administrators cannot be suspended.
- **Disputes** lists **Open** and **Decided** disputes. **Review dispute**
  shows both sides, the scope, the milestones and the payment. The
  administrator chooses **Release to applicant** (the project is completed;
  this needs the applicant's payout details) or **Refund to poster** (the
  project is cancelled), and adds a note for both students. A dispute can be
  decided only once.

## 15. Story coverage

Every user story in the backlog and where it is described above.

| Story | Title | Section |
| ----- | ----- | ------- |
| US-1.1 | Landing Page | 1 |
| US-01 | Sign Up with a Dal Email | 2 |
| US-02 | Verify My Dal Email | 2 |
| US-03 | Log In and Log Out | 2 |
| US-04 | Create My Profile | 3 |
| US-05 | Choose Interest and Expertise Tags | 3 |
| US-06 | Edit My Profile | 3 |
| US-07 | Create a Posting | 4 |
| US-08 | View a Posting in Full | 4 |
| US-09 | View My Postings | 4 |
| US-10 | Edit or Close My Posting | 4 |
| US-11 | Browse Open Postings | 5 |
| US-12 | Filter by Domain and Commitment Type | 5 |
| US-13 | Default Feed from My Interests | 5 |
| US-14 | Apply to a Posting | 6 |
| US-15 | Track My Applications | 6 |
| US-16 | View Applicants and Their Notes | 7 |
| US-17 | Accept an Applicant | 7 |
| US-18 | Decline an Applicant | 7 |
| US-19 | Receive Contact Details After Acceptance | 7 |
| US-20 | Close Out After Acceptance | 7 |
| US-21 | Notified of Matching Postings | 8 |
| US-22 | Notified of Application Updates | 8 |
| US-23 | Notified of New Applicants | 8 |
| US-24 | View My Notifications | 8 |
| US-25 | Admin Access | 14 |
| US-26 | View All Users | 14 |
| US-27 | View All Posts | 14 |
| US-28 | See an Overview of Users, Posts and Matches | 14 |
| US-29 | Message About an Application | 9 |
| US-30 | View My Conversations | 9 |
| US-31 | Notified of New Messages | 9 |
| US-32 | Confirm a Booking | 10 |
| US-33 | Set Milestones | 10 |
| US-34 | Mark a Milestone Done | 10 |
| US-35 | Confirm or Send Back a Milestone | 10 |
| US-36 | Complete a Project | 11 |
| US-37 | Track My Projects | 11 |
| US-38 | Cancel a Booking | 11 |
| US-39 | Pay into Escrow | 12 |
| US-40 | Set Up Payout Details | 12 |
| US-41 | Release Payment on Completion | 12 |
| US-42 | Raise a Payment Dispute | 12 |
| US-43 | Review After Completion | 13 |
| US-44 | See Ratings and Reviews | 13 |
| US-45 | Remove a Post or Review | 14 |
| US-46 | Suspend or Reinstate a User | 14 (details in [USER_FLOW.md](USER_FLOW.md)) |
| US-47 | Resolve a Payment Dispute | 14 (details in [USER_FLOW.md](USER_FLOW.md)) |
