# PeerWork

PeerWork is a peer-to-peer job board for Dalhousie students. Students post
small campus jobs (tutoring, design, research help, software work), other
students apply, and the two run the job inside the app: messages, a booking,
milestones, a simulated escrow payment, completion and reviews.
Administrators moderate users, posts and reviews and settle payment disputes.
Only `@dal.ca` email addresses can register.

CSCI 5308 (Advanced Topics in Software Development), Fall 2026, Group 03.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Dependencies](#dependencies)
- [Build and run locally](#build-and-run-locally)
- [Configuration](#configuration)
- [Testing](#testing)
- [CI/CD pipeline](#cicd-pipeline)
- [Deployment](#deployment)
- [Usage scenarios](#usage-scenarios)
- [Documentation](#documentation)
- [Workflow](#workflow)
- [Test-Driven Development (TDD)](#test-driven-development-tdd)
- [Test coverage](#test-coverage)
- [Design principles](#design-principles)

## Features

All 48 user stories in the backlog are implemented. Each one is walked
through as a usage scenario in
[docs/USAGE_SCENARIOS.md](docs/USAGE_SCENARIOS.md).

| Area | Stories | What a user can do |
| ---- | ------- | ------------------ |
| Landing and accounts | US-1.1, US-01 to US-03 | Landing page; sign up with a Dal email, verify it, log in and out, reset a forgotten password |
| Profiles | US-04 to US-06 | Create and edit a profile with interest and skill tags, including custom tags |
| Postings | US-07 to US-13 | Create, view, edit and close postings; browse, search and filter; a feed that opens on the student's interests |
| Applications | US-14 to US-20 | Apply with a note, track applications, review applicants, accept or decline, see contact details after acceptance; accepting fills the posting |
| Notifications | US-21 to US-24 | In-app notifications for matching postings, application updates, new applicants and everything that follows |
| Messages | US-29 to US-31 | Message about an application, see all conversations with unread markers, get notified of new messages |
| Projects | US-32 to US-38 | Propose and confirm a booking, set milestones, mark them done, confirm or send them back, track projects, cancel by agreement, complete |
| Payments | US-39 to US-42 | Pay into a simulated escrow, set up payout details, release on completion, raise a dispute |
| Reviews | US-43, US-44 | Rate and review each other after completion; see average ratings |
| Administration | US-25 to US-28, US-45 to US-47 | Admin-only area: overview counts, all users and posts, remove posts and reviews, suspend or reinstate users, resolve payment disputes |

## Tech stack

| Layer | Technology |
| ----- | ---------- |
| Backend | Java 21, Spring Boot 3.3.5 (Web, Security, Data JPA, Validation, Mail) |
| Database | MySQL 8, Hibernate, Flyway migrations (`backend/src/main/resources/db/migration`) |
| Authentication | Email and password (BCrypt), JWT access tokens (jjwt 0.12.6) with server-side revocation |
| Frontend | React 19, TypeScript 6, Vite 8, Material UI 9, React Router 7, Axios |
| Backend tests | JUnit 5, Spring Boot Test, MockMvc, Spring Security Test, H2 in-memory database |
| Frontend tests | Vitest 5, Testing Library, jsdom |
| CI/CD | GitLab CI: validate, test, build and deploy stages, plus GitLab Secret Detection |
| Hosting | Azure Ubuntu VM: systemd runs the API JAR, Caddy serves the frontend and proxies `/api` over HTTPS, MySQL 8 on the same VM |

## Repository layout

```text
backend/                    Spring Boot API
  src/main/java/ca/dal/peerwork/
    admin/ application/ auth/ health/ message/ notification/
    payment/ posting/ profile/ project/ review/ tag/ user/
                            feature packages: controllers, entities, repositories, DTOs
    service/                business logic (one service per feature)
    security/ config/       JWT filter and service, Spring Security configuration
    exception/ common/      error mapping and the shared API response wrapper
  src/main/resources/       application.yml and Flyway migrations
  src/test/                 unit and integration tests (H2 profile)
frontend/                   React + TypeScript single-page app
  src/pages/                one component per screen (admin screens under pages/admin)
  src/components/           shared UI (forms, dialogs, sidebar, layout)
  src/services/ src/lib/    API clients; lib/api.ts holds the shared Axios instance
  src/auth/                 auth context and route guards
ci/                         deploy helper: env-file renderer, required variables, deploy public keys
scripts/                    restore a database dump into a local MySQL (Docker or native)
docs/                       architecture, API, database, flows, usage scenarios, deployment, security
docs/quality/               DesigniteJava smell reports: whole backend per category (codebase/) and per story
docker-compose.dev.yml      local MySQL 8 and Mailpit
.gitlab-ci.yml              CI/CD pipeline
```

## Dependencies

### Tools to install

| Tool | Version | Needed for |
| ---- | ------- | ---------- |
| Git | any recent | cloning the repository |
| JDK (Eclipse Temurin) | 21 | building and running the backend |
| Apache Maven | 3.9 or newer | backend build, tests and packaging |
| Node.js (includes npm) | 22 or newer | frontend install, tests and build |
| Docker Desktop | any recent | runs MySQL 8 and Mailpit for local development |
| MySQL Server and Mailpit | 8.0 / any | only if you skip Docker (see [No Docker?](#no-docker)) |

**Windows** (PowerShell, using `winget`):

```powershell
winget install --id Git.Git -e
winget install --id EclipseAdoptium.Temurin.21.JDK -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Docker.DockerDesktop -e
```

Maven has no `winget` package. Download and unpack it, then add it to your
`PATH`:

```powershell
Invoke-WebRequest https://archive.apache.org/dist/maven/maven-3/3.9.9/binaries/apache-maven-3.9.9-bin.zip -OutFile maven.zip
Expand-Archive maven.zip -DestinationPath $HOME\maven
[Environment]::SetEnvironmentVariable('Path', $env:Path + ";$HOME\maven\apache-maven-3.9.9\bin", 'User')
```

Open a new terminal afterwards so the new `PATH` is picked up.

**macOS** (Homebrew):

```bash
brew install git maven node@22
brew install --cask temurin@21 docker-desktop
```

**Ubuntu / Debian**:

```bash
sudo apt-get update
sudo apt-get install -y git openjdk-21-jdk maven
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
# Docker Engine: https://docs.docker.com/engine/install/
```

Check the installs:

```bash
git --version
java -version      # 21.x
mvn -v             # 3.9.x, running on Java 21
node -v            # v22 or newer
docker --version
```

### Libraries

Maven and npm download these automatically during the build. No manual
install is needed.

| Backend (`backend/pom.xml`) | Purpose |
| --------------------------- | ------- |
| `spring-boot-starter-web` | REST controllers, embedded Tomcat |
| `spring-boot-starter-security` | authentication filter chain, BCrypt, role checks |
| `spring-boot-starter-data-jpa` | entities and repositories (Hibernate) |
| `spring-boot-starter-validation` | request validation (`@Valid`, custom `@DalEmail`, `@StrongPassword`) |
| `spring-boot-starter-mail` | verification and password-reset emails over SMTP |
| `flyway-core`, `flyway-mysql` | versioned database migrations |
| `mysql-connector-j` | MySQL JDBC driver |
| `jjwt-api`, `jjwt-impl`, `jjwt-jackson` 0.12.6 | signing and parsing JWTs |
| `spring-boot-starter-test`, `spring-security-test` | JUnit 5, Mockito, MockMvc, security test helpers |
| `h2` | in-memory database for tests |

| Frontend (`frontend/package.json`) | Purpose |
| ---------------------------------- | ------- |
| `react`, `react-dom` 19 | UI |
| `react-router-dom` 7 | client-side routing and route guards |
| `@mui/material`, `@mui/icons-material` 9, `@emotion/*` | component library and styling |
| `axios` | HTTP client with the shared JWT interceptor |
| `vite` 8, `@vitejs/plugin-react`, `typescript` 6 | dev server, production build, type checking |
| `vitest` 5, `@testing-library/*`, `jsdom` | component and service tests |
| `oxlint` | linting |

## Build and run locally

These steps take a fresh clone to a running app at <http://localhost:5173>.
Run commands from the repository root unless a step says otherwise.

### 1. Clone

```bash
git clone https://git.cs.dal.ca/courses/2026-fall/csci-5308/group03.git
cd group03
```

### 2. Start MySQL and Mailpit

```bash
docker compose -f docker-compose.dev.yml up -d
```

This starts MySQL 8 on port 3306, with database `peerwork`, user `peerwork`
and password `peerwork`, and Mailpit on ports 1025 (SMTP) and 8025 (web
inbox). These match the backend defaults, so no configuration is needed.
Mailpit catches every email the app sends. Open <http://localhost:8025> to
read verification and password-reset emails. Nothing is delivered for real.

The database starts empty. On its first start the backend runs every Flyway
migration: it creates the schema and seeds sample students, postings and two
administrator accounts.

To work with a copy of the team's shared database instead, unzip the dump
next to the repository so that `./Dump20261014/*.sql` exists, then run
`.\scripts\restore-local-db.ps1`. The script header explains what it does.
The dump holds real user rows and is never committed.

### 3. Run the backend

```bash
cd backend
mvn spring-boot:run
```

The API is served at <http://localhost:8080/api/v1>. Check it with:

```bash
curl http://localhost:8080/api/v1/postings
```

### 4. Run the frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. The Vite dev server proxies `/api` to the
backend on port 8080, so no `.env` file is needed. To call a backend
somewhere else, copy `frontend/.env.example` to `frontend/.env` and set
`VITE_API_BASE_URL`.

### 5. Create an account

1. Select **Get Started** and sign up with any `@dal.ca` address. The
   password needs at least 10 characters with upper- and lowercase letters,
   a digit and a symbol.
2. Open Mailpit at <http://localhost:8025> and select the verification link
   within 2 minutes. If it expires, the verify page sends a new one.
3. Log in. The scenarios in [docs/USAGE_SCENARIOS.md](docs/USAGE_SCENARIOS.md)
   go through every feature from here. Use a second `@dal.ca` address to act
   as the other student.

### 6. Production build

```bash
cd backend
mvn -B clean package          # runs the tests, then builds target/peerwork-backend-0.1.0.jar
java -jar target/peerwork-backend-0.1.0.jar

cd ../frontend
npm ci
npm run build                 # type-checks, then writes static files to frontend/dist/
```

Serve `frontend/dist/` from any static web server and route `/api` to the
backend. [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) shows the exact Caddy and
systemd setup used on the Azure VM.

### 7. Optional: make yourself an administrator

The admin area needs an account with the `ADMIN` role. Promote your local
account in MySQL:

```bash
docker exec -it peerwork-mysql mysql -upeerwork -ppeerwork peerwork \
  -e "UPDATE users SET role = 'ADMIN' WHERE email = 'you@dal.ca';"
```

Log out and in again. **Admin panel** now appears in the sidebar.

### No Docker?

Docker Desktop runs a Linux VM and can be heavy on older machines. The native
alternative uses less memory:

1. Install **MySQL Server 8.0** with the
   [MySQL Installer](https://dev.mysql.com/downloads/installer/) ("Server
   only"), or `winget install --id Oracle.MySQL -e`. Set a root password and
   make sure `mysql` works in PowerShell.
2. Create the database and user that the backend expects:

   ```sql
   CREATE DATABASE peerwork;
   CREATE USER 'peerwork'@'localhost' IDENTIFIED BY 'peerwork';
   GRANT ALL PRIVILEGES ON peerwork.* TO 'peerwork'@'localhost';
   ```

3. Install and start **Mailpit** (`winget install --id axllent.mailpit -e`,
   or download `mailpit-windows-amd64.exe` from
   [the releases page](https://github.com/axllent/mailpit/releases)) and
   run `mailpit`. It listens on `:1025` and `:8025`.
4. To restore the shared dump instead of starting empty, run
   `.\scripts\restore-local-db-nodocker.ps1` (it asks for the MySQL root
   password).

Tip: stop the `MySQL80` service in Windows Services when you are not
developing, to free memory.

## Configuration

The backend reads environment variables. It does **not** read a `.env` file
when run with Maven, so set variables in the same shell before
`mvn spring-boot:run` (PowerShell: `$env:DB_PASSWORD = 'secret'`; bash:
`export DB_PASSWORD=secret`). Locally every variable has a working default.
In production all of them come from GitLab CI/CD variables, listed in
`ci/deploy-env-vars.txt`.

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `DB_URL` | `jdbc:mysql://localhost:3306/peerwork?…` | JDBC URL of the MySQL database |
| `DB_USERNAME` / `DB_PASSWORD` | `peerwork` / `peerwork` | database credentials |
| `JWT_SECRET` | development-only value | HS256 signing secret, at least 32 characters; always set it in production |
| `JWT_EXPIRATION_MS` | `86400000` (24 hours) | access-token lifetime |
| `AUTH_EMAIL_DOMAIN` | `dal.ca` | the only email domain allowed to register |
| `AUTH_VERIFICATION_TTL_MINUTES` | `2` | lifetime of an email verification link |
| `FRONTEND_BASE_URL` | `http://localhost:5173` | base of the links in emails |
| `MAIL_HOST` / `MAIL_PORT` | `localhost` / `1025` | SMTP server (Mailpit locally) |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | empty | SMTP credentials |
| `MAIL_SMTP_AUTH` / `MAIL_STARTTLS` | `false` / `false` | SMTP authentication and TLS |
| `MAIL_FROM` | `PeerWork <noreply@dal.ca>` | sender shown on emails |

`backend/.env.example` lists the same variables with example values. Never
commit real values: `*.env` files are ignored by git.

**Sending real emails locally.** To deliver verification and reset emails to
a real inbox, point the backend at a real SMTP server. With Gmail, create an
[app password](https://myaccount.google.com/apppasswords) (it needs 2-Step
Verification), then in the shell that runs the backend:

```bash
export MAIL_HOST=smtp.gmail.com MAIL_PORT=587
export MAIL_SMTP_AUTH=true MAIL_STARTTLS=true
export MAIL_USERNAME=you@gmail.com MAIL_PASSWORD='your-app-password'
export MAIL_FROM='PeerWork <you@gmail.com>'   # Gmail sends as the signed-in account
```

## Testing

```bash
cd backend
mvn test                      # 469 tests; H2 in-memory database, no MySQL or SMTP needed

cd ../frontend
npx tsc --noEmit              # type check
npm test                      # 509 tests in 45 files (Vitest + Testing Library)
npm run test:coverage         # the same tests with line coverage (fails below 75%)
npm run lint                  # oxlint
```

- **Integration tests.** 37 of the 49 backend test classes are
  `*IntegrationTest` classes. Each one boots the full Spring context and
  calls the real REST endpoints through MockMvc, with JWT authentication,
  validation, services, repositories and the database all involved. They
  cover the HTTP contract of every feature: success paths, 400 validation
  errors, 401 and 403 access rules, 404 for unknown ids, and 409 for illegal
  state changes such as paying twice or cancelling a disputed project.
- **Unit tests.** Validators (`DalEmailValidatorTest`,
  `StrongPasswordValidatorTest`), `JwtServiceTest`, the simulated payment
  gateway, payment state transitions and the services (`AuthServiceTest`,
  `PostingServiceTest`, `ProfileServiceTest` and others, with Mockito).
- **Frontend tests.** Every page, component, service and route guard has
  tests. Each page test renders the page in jsdom, drives it as a user
  would (typing, clicking, keyboard), and checks the calls to the mocked API
  services and where the app navigates. Shared test data lives in
  `src/test/fixtures.ts`, and `src/test/media.ts` switches a test to a
  phone-sized screen for the drawer and card layouts.
- **Coverage.** Both suites measure line coverage and fail below 75%; the
  numbers and how to read the reports are in
  [Test coverage](#test-coverage).
- **TDD.** Stories from US-28 onward were built test-first. The failing-test
  commit for each one is recorded under
  [Test-Driven Development (TDD)](#test-driven-development-tdd).

## CI/CD pipeline

`.gitlab-ci.yml` runs on every branch push and merge request. Every job uses
the Dal Docker runner (tag `dalfcs_docker_kvm`).

| Stage | Job | What it does |
| ----- | --- | ------------ |
| validate | `branch-flow` | Merge requests only: `feature/*` into `dev`, or `dev` into `main` for a release; anything else fails. Skips the checkout, so it takes seconds |
| test | `backend-test` | `mvn test`, then `mvn jacoco:check`: fails below 75% line coverage; publishes the JUnit XML report and the pipeline's coverage value |
| test | `frontend-test` | `npm ci`, `tsc --noEmit`, `npm run test:coverage`: fails on a type error, a failing test or below 75% line coverage |
| test | `code-quality` | PMD over the backend, published as a GitLab Code Quality report on the merge request (see [Test coverage](#test-coverage)) |
| test | `secret_detection` | GitLab Secret Detection template: scans for committed credentials |
| build | `backend-build` | `mvn -DskipTests package`; keeps the JAR as an artifact for a week |
| build | `frontend-build` | `npm ci`, `npm run build`; keeps `frontend/dist/` as an artifact for a week |
| deploy | `deploy` | `dev` branch only: ships the JAR and `dist/` to the Azure VM and checks it answers (see below) |
| deploy | `deploy-production` | `main` branch only, **manual**: waits for someone to start it, then ships the build to the production site on the Azure VM and checks it answers (see below) |

A push to a branch that has an open merge request runs only the merge request
pipeline, not a second identical branch pipeline, so the single Dal runner is not
shared by duplicates. Jobs are `interruptible`: a newer push cancels the older
pipeline's jobs (the `deploy` job is never cancelled part-way). The frontend jobs
cache npm's download folder (`.npm/`, keyed on `package-lock.json`), so `npm ci`
installs from the cache instead of the network.

## Deployment

Both sites run on one Azure VM and are reachable from anywhere without the VPN:

| Branch | Site | Deploy job | On the VM |
| ------ | ---- | ---------- | --------- |
| `dev` | <https://20.63.11.0.sslip.io> | `deploy` | `/srv/peerwork`, service `peerwork-api`, port 8080, database `peerwork` |
| `main` (production) | <https://prod.20.63.11.0.sslip.io> | `deploy-production` | `/srv/peerwork-prod`, service `peerwork-api-prod`, port 8081, database `peerwork_prod` |

Every merge into `dev` runs `deploy` automatically. Production is released by
hand: merge `dev` into `main` through a merge request, then start
`deploy-production` in GitLab (**Build → Pipelines →** the `main` pipeline →
`deploy-production` **→ Run**). Until someone starts it, the production site
keeps its previous version. Each job writes its site's `.env` from CI/CD variables
(`ci/render_env.py` checks every name in `ci/deploy-env-vars.txt` first),
copies the backend JAR and the frontend `dist/` to its folder with `rsync`,
restarts its systemd service, and checks that the API answers on the VM and at
its public URL. Both jobs share one template (`.deploy-to-azure`) in
`.gitlab-ci.yml`.

Each site has its own MySQL 8 database on the VM. Its settings (and, for
production, `SERVER_PORT=8081`) live in that site's `backend/db.env`, which the
service reads after the `.env` the deploy job writes, so the database
passwords never leave the VM. Dev and production data are separate.

The team deployed to the course VM (`csci5308-vm3.research.cs.dal.ca`) until
2026-12-07 and moved to Azure that day. The course VM went down, the TA
confirmed that other hosting is allowed, and the course VM's DEVINT database
no longer matches the code's migrations: it recorded the user-suspension
migration as V13, the number it had on its feature branch, later renamed V19.
How to repair DEVINT, should the team return to it, is in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

One-time VM provisioning (Java 21, Caddy for HTTPS and the `/api` proxy, the
systemd unit, the local MySQL) and the required CI/CD variables are in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Usage scenarios

[docs/USAGE_SCENARIOS.md](docs/USAGE_SCENARIOS.md) walks through every
feature as a scenario: actor, steps in the app, and the result. It ends
with a table that maps each of the 48 user stories to its scenario. The
page-level journey and the admin suspension and dispute flows are in
[docs/USER_FLOW.md](docs/USER_FLOW.md).

## Documentation

| Document | Contents |
| -------- | -------- |
| [docs/USAGE_SCENARIOS.md](docs/USAGE_SCENARIOS.md) | Every feature as a step-by-step scenario, with story coverage |
| [docs/USER_FLOW.md](docs/USER_FLOW.md) | Page-level user journey and navigation |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layers, packages, security, email and the request rules |
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | Every REST endpoint with requests, responses and errors |
| [docs/DATABASE.md](docs/DATABASE.md) | Tables, columns, relationships, status values and migrations |
| [docs/DATA_FLOW.md](docs/DATA_FLOW.md) | How data moves from page to database and back |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | VM provisioning, CI/CD variables, verification |
| [docs/SECURITY.md](docs/SECURITY.md) | Branch protection, approvals, secrets, application security |
| [docs/quality/](docs/quality/) | DesigniteJava smell reports with a disposition for each finding: the whole backend per category in `codebase/` (architecture, design, implementation), and one CSV per story |

## Workflow

- `main` ← `dev` ← `feature/*`. Each story is built on its own
  `feature/#US-<n>-…` branch and merged into `dev` through a merge request;
  the `branch-flow` CI job enforces the source and target. `dev` is merged
  into `main` for a release, the only other route `branch-flow` allows; that
  merge runs the tests and builds, and production is deployed when someone
  starts the manual `deploy-production` job.
- Nobody pushes directly to `main` or `dev`. A merge request into `dev`
  needs one approval from a team member, and one into `main` needs two. The
  author cannot approve their own merge request.
- Small, single-purpose commits tagged with the story, for example
  `feat(auth): email verification (US-01)`. Follow-up fixes get their own
  branch and merge request.

## Test-Driven Development (TDD)

Stories US-25–US-27 were written test-after and are not claimed as TDD.
So were the profile and tag stories US-04–US-06 (15–19 October, before
the team adopted TDD at US-28), and US-23, whose new-applicant
notification already existed when its acceptance tests were written.
The other early stories, US-01–US-03, US-07–US-12, US-14 and
US-16–US-20 (12–29 October), were also built before the team adopted TDD:
their history shows the implementation commit before the test commit, so
they have no record here. US-13, US-15, US-21, US-22 and US-24 were built
test-first and are recorded below.
From US-28 onward, each
story follows TDD: the failing test commit comes first, then the
implementation commit, then this record.

- US-28 (Overview): test-first commit `770286b`
  (`AdminOverviewIntegrationTest`, 5 tests: overview counts with matches =
  ACCEPTED applications only, empty-database zero counts, counts moving live
  after a posting and an acceptance, student 403, anonymous 401; its branch
  pipeline #461877 failed on backend-test as expected before
  implementation). Implementation commits `9b7279b` (backend:
  `GET /admin/overview`) and `52725e9` (frontend: overview cards on the
  admin home page).
- US-13 (Feed defaults to my interests): test-first commit `f87d637`
  (`InterestFeedIntegrationTest`, 7 tests: matchInterests returns only open
  postings in the student's interest domains, case-insensitive; without the
  flag, with false, with no interests and anonymously the full feed comes
  back; an explicit domain overrides the interests; search combines with the
  interest filter. The AC1 test failed before implementation). Implementation
  commits `0232629` (repository domain-list filter), `3d7b0dc` (service, with
  `PostingFeedServiceTest`), `7309e07` (`matchInterests` param), `7486c03`
  and `d3ec381` (frontend: feed opens on "My interests", with "Show all
  postings").
- US-15 (Track my applications): test-first commit `7068fce`
  (`MyApplicationsIntegrationTest`, 4 tests: only my applications, newest
  first, with status; poster name and email once accepted; null contact
  while pending or declined; anonymous 401. `MyApplicationsPage.test.tsx`,
  6 tests: status labels, "Not selected" for declined, mailto contact on
  accepted cards only, title opens the posting, empty state. The contact
  and navigation tests failed before implementation). Implementation
  commits `b5be7ec` and `807cc72` (backend: poster contact on
  `GET /applications/my`, accepted only), `c0f075b` and `fbc0bf1`
  (frontend: contact box and link to the posting).
- US-29 (Message about an application): test-first commit `8b49eae`
  (`ApplicationMessagingIntegrationTest`, 10 tests: the first message on a
  pending application starts the conversation and the poster can read it,
  both reply on an accepted one oldest first, another student or applicant
  gets 403, anonymous 401, unknown application 404, read-only after a decline
  and after someone else is accepted, empty and over-2000-character messages
  rejected; its branch pipeline #462275 failed on backend-test as expected
  before implementation). Further test-first commits `9612810` (posting
  details carry the applicant's application), `d367dfc` (conversation screen)
  and `0dffde1` (Message button in Applicant Review). Implementation commits
  `fa2ac32` (V8 conversations and messages tables), `4aaf425` (messages API),
  `64d1330` (`myApplicationId` on posting details), `0156fad` (conversation
  screen) and `90c6fbc` (Message buttons on the posting and in Applicant
  Review).
- US-30 (View my conversations): test-first commit `7f5bc2e`
  (`ConversationListIntegrationTest`, 7 tests: my conversations newest first
  with posting title, other person and latest message, applications without
  messages not listed, only the poster and the applicant see it, unread for
  the other person's message but not my own, opening marks it read until the
  next message, reading is per person, anonymous 401; its branch pipeline
  #462342 failed on backend-test as expected before implementation). Further
  test-first commit `08a9070` (Messages page and sidebar link).
  Implementation commits `b9cf6d9` (V9 last read message per person),
  `8d01813` (`GET /conversations` with unread flag, marked read on opening)
  and `b010106` (Messages page in the sidebar).
- US-31 (Notified of new messages): test-first commit `f09433e`
  (`NewMessageNotificationIntegrationTest`, 6 tests: a message from the
  poster notifies the applicant with a link to the conversation, a message
  from the applicant notifies the poster, the sender is not notified, several
  unread messages make one notification, opening the conversation reads it
  and the next message notifies again, message notifications are listed and
  counted with the others). Further test-first commit `d6b9cd9` (a message
  notification opens the conversation). Its branch pipeline #462438 failed on
  backend-test and frontend-test as expected before implementation.
  Implementation commits `02c5f8b` (`NEW_MESSAGE` notification, once per
  unread conversation, read on opening) and `0dbe653` (Notifications page
  link to the conversation).
- US-39 (Pay into escrow): test-first commit `71ffe2b`
  (`SimulatedPaymentGatewayTest`, 4 tests: the success card succeeds with a
  gateway reference and the last four digits, the decline card declines, an
  unknown card declines, a blank or null card declines;
  `PaymentIntegrationTest`, 11 tests: the poster pays an accepted
  application and the amount is held, the poster and the applicant both see
  the held status, a declined payment holds nothing, a booking with no agreed
  amount requests no payment, only the poster can pay, a pending application
  cannot be paid, an unknown application returns 404, paying twice returns
  the held payment without charging again, a third party cannot see the
  payment status, an anonymous caller gets 401, invalid card details get
  400; the tests were committed before any implementation). Further
  test-first commit `e131936` (`PaymentForm.test.tsx`, 4 tests: a successful
  card shows the held payment, a declined card holds nothing, no agreed
  amount needs no payment, an invalid card is rejected before calling the
  service; pay flow and held status cases in `ViewApplicantsPage.test.tsx`
  and `MyApplicationsPage.test.tsx`). Implementation commits `03d6c53` (V11
  payments table), `784702b` (`Payment` entity), `f65f361` (repository),
  `d696846` (`PaymentGateway` interface), `7d6ce6a` (simulated gateway),
  `c745265` (request and response DTOs), `5199dd6` (payment exceptions),
  `31a7fbe` (exception to HTTP status mappings), `6b13457`
  (`PaymentService`), `808fa71` (`PaymentController`), `72d8394` (payment
  types), `e3c6cb3` (payment API client), `ea3df3f` (`PaymentForm`),
  `c7d76f5` (pay from applicant review), `1abd53b` (held status on my
  applications).
- US-40 (Set up payout details): test-first commit `d07afb0`
  (`PayoutIntegrationTest`, 20 tests: an active-profile save returns masked
  fields with no full account number in the JSON, saving again replaces the
  details with still 1 row, no or incomplete profile returns 403, a 6- or
  13-digit account number, letters, a blank holder and a blank bank return
  400, 7- and 12-digit borders return 200 with the correct last four, GET
  /status reads false then true, `requirePayoutDetailsForBooking` throws at
  20.00 with no details and passes for a null amount, a zero amount and
  existing details, GET returns masked values only, a second user and an
  admin each get their own 404, an anonymous caller gets 401; the tests were
  committed before any implementation). Further test-first commit `ae4248d`
  (`PayoutForm.test.tsx`, 5 tests: saving valid details shows the masked
  account ending and calls onSaved, a 6-digit account number is rejected
  before the service is called, a service failure shows the error, existing
  details show the masked ending, a blank holder is rejected;
  `MyApplicationsPage` payout tests, 5 tests: the nudge is shown when an
  ACCEPTED application exists and no details are set, the chip and masked
  ending are shown when details are set, no payout section appears with no
  ACCEPTED applications, opening the form, save-refresh wiring).
  Implementation commits `a04c54e` (V12 payout details table), `dd19718`
  (`PayoutDetails` entity), `089b611` (repository), `1854381` (request and
  response DTOs), `d0b8e95` (payout exceptions), `6cabb1d`
  (`PayoutService`), `cc6395d` (`PayoutController`), `0de6708` (handler
  wrap), `0af1712` (payout types), `f7907c1` (payout API client), `b159d46`
  (`PayoutForm`), `d4623c3` (payout section on my applications), `23014db`
  (test-only dialog-close wait fix). Smell fixes `10eaead` (last-four
  constant), `16b0d65` (agreed-amount check), `540bcd6` (split getMine
  statement), `3fecdd6` (assertion messages in the confirm test).
- US-41 (Release payment on completion): test-first commit `886675e`
  (`PaymentReleaseIntegrationTest`, 10 tests: the poster marks the project
  complete and the held payment is released and both parties see RELEASED,
  both parties are notified, only the poster can mark complete and a refused
  attempt releases nothing, a pending application cannot be marked complete,
  an accepted application with no held payment cannot be marked complete, a
  booking with no agreed amount needs no release, missing payout details
  blocks the release and nothing changes, marking complete twice releases
  only once, an unknown application returns 404, an anonymous caller gets
  401; the tests were committed before any implementation). Further
  test-first commit `0f3b11a` (`paymentService.test.ts`, 1 test: marking the
  project complete returns the released payment; `MyApplicationsPage` release
  tests, 2 tests: the released payment is shown on an accepted application,
  no released payment is shown while the payment is still held;
  `ViewApplicantsPage` release tests, 6 tests: the complete button is shown
  when the payment is held, no complete button when no payment is held yet
  or none is required, the released chip replaces the complete button once
  released, releasing shows the released chip, a failed release shows the
  error plainly). Implementation commits `957a201` (RELEASED payment
  status), `05098b6` (`Payment.release()`), `a96fa21`
  (`NoHeldPaymentException`), `6145aad` (exception to 409 mapping),
  `859c960` (release held payment on completion with notifications),
  `e205656` (POST complete endpoint), `78eefcc` (RELEASED in `PaymentDto`
  status javadoc), `cdecbc5` (RELEASED payment type), `d979fcd` (mark
  complete API client), `913876c` (poster marks project complete to release
  payment), `a0c69dc` (released chip on my applications), `cff1bd4`
  (test-only drop of the null-compensation release case). Smell fixes
  `fa48b4b` (private release constant, named applicant local, split release
  messages) and `337ed7f` (assertion messages in the release test).
- US-42 (Raise a payment dispute): test-first commit `b9d87a6`
  (`DisputeIntegrationTest`, 16 tests: the poster raises a dispute and the
  project becomes in dispute with the reason visible and the applicant
  notified once, the applicant can raise one too and the poster is notified,
  raising needs a confirmed booking and a held payment, a proposed booking
  and a released payment both refuse with 409, only a project member can
  raise and an outsider gets 403, a blank reason returns 400 with
  `fieldErrors.reason`, raising twice keeps the first reason with one
  notification, the other side responds and the raiser is notified, the
  raiser cannot answer their own dispute and a second response refuses with
  409, responding when nothing is disputed refuses with 409, a blank
  response returns 400 with `fieldErrors.response`, an unknown booking
  returns 404, an anonymous caller gets 401, and marking the project
  complete while disputed returns 409 with the payment still held; the tests
  were committed before any implementation, and 15 of the 16 failed before
  it — the unknown-booking case already passed because the route did not
  exist yet and returned 404). Further test-first commit `2ab6b68`
  (`ProjectPage.test.tsx`, 8 tests: the poster raises a dispute from the
  project page and the in-dispute chip and reason appear, the applicant can
  raise one too, a dispute without a reason is not sent, a refused raise
  shows the server message, the other side sees the reason and adds their
  own account, the raiser sees the reason but no response box, a response
  already given is shown with the box gone, no dispute action before the
  booking is confirmed; 7 of the 8 failed before implementation, the last
  already passed because no raise button existed yet). Implementation
  commits `a605d16` (IN_DISPUTE booking status, V17 dispute columns,
  `DisputeConflictException` to 409, raise and respond with notifications,
  release blocked while disputed, both dispute endpoints, dispute fields in
  `BookingDto`), `e137439` (raise and respond flow on the project page,
  in-dispute chip, dispute API client, dispute types), `bb24404`
  (test-only cleanup after each dispute test so later classes start empty).
  Smell fixes `d9f8455` (release-block and held-payment checks and the
  notification messages split into named helpers and constants), `b2b862c`
  (milestone visibility as a status set, split milestone query) and
  `ab124d1` (posting title named once in the dispute messages).
- US-21 (Notified of matching postings): the first round on 25 October
  was test-after and is not claimed: implementation commits `f958dd2`,
  `a3184d5` and `f5984ae` came before the tests `450b6ab`
  (`PostingMatchNotifierTest`), `95b3601` and `db2340f`
  (`MatchingPostingNotificationIntegrationTest`). The second round,
  matching on skills as well as interests, was test-first: commit
  `ef31ccc` added two failing tests to
  `MatchingPostingNotificationIntegrationTest` (a posting whose skill
  needed is one of my interests notifies me; a posting matching my skills
  notifies me). Implementation commits `1641242` (students whose interests
  or skills match any tag name) and `b46cbd2` (match the domain or skill
  needed against interests and skills).
- US-22 (Notified when accepted or not selected): test-first commit
  `72506a6` (`ApplicationUpdateNotificationIntegrationTest`, 5 tests:
  accepting my application tells me I was accepted, declining it tells me
  I was not selected, accepting someone else tells me I was not selected
  but not an applicant who was already declined, and a rejected accept
  attempt notifies nobody). Implementation commits `0c85d24` (accepted),
  `a1fc7b6` (not selected) and `2c14eb7` (other pending applicants when
  someone else is accepted).
- US-24 (View my notifications): test-first commit `bc6e9b8`
  (`NotificationListIntegrationTest`, 5 tests: newest first, same-second
  notifications latest first, reading one leaves the others unread, mark
  all as read, marking someone else's notification leaves it unread; the
  same-second test failed before the fix), then implementation commit
  `31664c2` (order by time, then id). Further test-first commit `6b97d66`
  (`NotificationsPage.test.tsx`, 8 tests: newest first, unread markers,
  opening the related posting marks it read, a new application opens the
  posting's applicants, an already read notification is not marked again,
  mark all as read, empty state, retry on a load error), then
  implementation commits `ed9b8de` (notifications page) and `ea24d4e`
  (sidebar link). Further test-first commit `038a771`
  (`Sidebar.test.tsx`, 3 tests: unread count, re-checked every 30
  seconds, updated as soon as notifications are read;
  `notificationService.test.ts`, 3 tests: one or all marked read is
  announced, a failed mark stays quiet), then implementation commit
  `055d97c` (refresh the badge as soon as notifications are read).
- US-46 (Suspend or reinstate a user): test-first commit `aa70220`
  (`AdminSuspensionIntegrationTest`, 18 tests: an admin suspends a student
  with a reason and the users list shows it, a blank or 501-character reason
  returns 400, a suspended login returns 403 with code `ACCOUNT_SUSPENDED`
  and every admin's email while a wrong password still returns 401, a
  session suspended mid-use gets 403 on its next request but can still read
  notifications and log out, the suspended poster's open postings leave the
  feed and search, an admin cannot suspend another admin or themselves, a
  student gets 403 and an anonymous caller 401, an unknown user returns 404,
  suspending twice or reinstating an active user returns 409, a reinstated
  user can log in again with their postings back in the feed, and both the
  suspended and reinstated notifications are sent; 16 of the 18 failed
  before implementation, the student and anonymous cases already passed
  through the admin route guard). Further test-first commit `bc7116b`
  (`SuspendUserDialog.test.tsx`, 4 tests: trimmed reason, blank and
  over-500 reasons rejected before the service is called, error shown on
  failure; `AdminUserPostingsPage.test.tsx`, 4 tests: suspend with a reason,
  reinstate, no action for an admin, reinstate error;
  `AccountSuspendedDialog.test.tsx`, 2 tests: message with every admin email
  as a mailto link, only OK closes it; `LoginPage.test.tsx`, 2 tests:
  suspended login shows the popup, a wrong password keeps the usual alert;
  `SuspendedSessionGuard.test.tsx`, 3 tests: a suspended session is sent to
  notifications behind the popup, OK logs out and opens the login page,
  nothing happens while active; `AuthContext.test.tsx`, 4 tests: a
  suspension from any request is recorded, a reload keeps the suspended
  token, the session is checked every 5 seconds, logout clears the
  suspension; `api.test.ts`, 4 tests: the interceptor reports a suspension,
  ignores other 403s and leaves login to the login page). Implementation
  commits `e2213c2` (V13 suspension columns), `3fd4933` (`User.suspend` and
  `reinstate`), `9515701` (admin email lookup), `a389908` (request DTO and
  `AdminUserDto` fields), `d64be12` (exceptions), `daf1298` (handler with
  admin emails), `6e09d21` (login refusal), `2e2bc7b` (session block in the
  JWT filter), `33b7b1b` (feed filter), `c10aee8` (`AdminService` suspend
  and reinstate with notifications), `1b44fad` (endpoints), `2aa3f63`
  (admin API client), `9fd831a` (`SuspendUserDialog`), `babd01d` (user page
  actions), `17ec8b0` (users list status), `7d8aa49`
  (`AccountSuspendedDialog`), `394abd9` (suspension interceptor), `32e7cf3`
  (`AuthContext` suspension state), `f5440bd` (`SuspendedSessionGuard`),
  `0612ab5` (5-second session check), `b764aac` (login popup). Test-only
  fixes `86d393a` (wait for the dialog to close) and `0f3ec77` (guard test
  logout signs out like the real one). Fixes `a40312e` (MUI 9 has no
  `disableEscapeKeyDown`) and `ceacd5b` (reset the suspend form on close
  instead of in an effect). Follow-up, the suspended user sees the reason:
  test-first commit `9be63ca` (`AdminSuspensionIntegrationTest`: the
  suspended login and mid-session 403s carry the reason, a wrong password
  does not, the suspended notification ends with the reason;
  `AccountSuspendedDialog.test.tsx`: the popup shows the reason and leaves
  the line out without one; `LoginPage.test.tsx`,
  `SuspendedSessionGuard.test.tsx`, `AuthContext.test.tsx` and
  `api.test.ts`: the reason reaches the popup on login and for a suspended
  session; 3 backend and 10 frontend tests failed before implementation).
  Implementation commits `e76268c` (reason in the suspended error and
  notification) and `a4638a0` (reason in the suspended popup).
- US-47 (Resolve a payment dispute): test-first commit `103c91f`
  (`AdminDisputeIntegrationTest`, 17 tests: an admin sees each open dispute
  with the project, the amount, both people with their emails, the reason
  and the other side's response; projects not in dispute are left out; a
  decided dispute leaves the open list and shows in `?status=RESOLVED` with
  the outcome, note and who decided; the detail has the agreed scope, the
  milestones and whether the applicant has payout details; an unknown or
  never-disputed booking returns 404; releasing makes the payment RELEASED
  and the project COMPLETED with the application completed for reviews;
  refunding makes it REFUNDED and the project CANCELLED; releasing without
  the applicant's payout details returns 409 and keeps the dispute open;
  deciding twice returns 409 and keeps the first outcome with one
  notification; deciding a project not in dispute returns 409; an unknown
  booking returns 404; an unknown outcome or a blank or 501-character note
  returns 400; a pending request to cancel is cleared; students get 403 and
  an anonymous caller 401; both students get a `DISPUTE_RESOLVED`
  notification with the outcome and note, for a release and a refund; and
  both see the decision on the project; 16 of the 17 failed before
  implementation, the student and anonymous case already passed through the
  admin route guard). Further test-first commit `6fc1174`
  (`ResolveDisputeDialog.test.tsx`, 6 tests: a release and a refund explain
  where the payment goes and what happens to the project, the trimmed note
  is sent, a blank or over-500 note is rejected before sending, a failure is
  shown in the open dialog; `AdminDisputesPage.test.tsx`, 6 tests: open
  disputes with both people and both accounts, a missing response is named,
  a dispute opens for review, decided disputes show their outcome and note,
  an empty decided list, a failed load; `AdminDisputeDetailsPage.test.tsx`,
  8 tests: both accounts, scope and milestones, release with a note, refund
  with a note, release disabled without payout details while refund stays
  available, a refused decision shown in the dialog, a decided dispute with
  no decision buttons, a load error, back to the list; `ProjectPage.test.tsx`,
  5 tests: the applicant and poster each see a release and a refund worded
  for them with the note, and no decision while the dispute is open;
  `NotificationsPage.test.tsx`, 3 tests: `DISPUTE_RAISED`,
  `DISPUTE_RESPONDED` and `DISPUTE_RESOLVED` open the project; 27 of the 28
  failed before implementation, the open-dispute case already passed because
  no decision was shown yet). Implementation commits `9c80a1e` (V22 dispute
  decision columns), `46cc8fa` (`DisputeOutcome`), `6cb3c9c`
  (`Booking.decideDispute`), `58dfe61` (`DisputeRepository`), `71cd907`
  (resolve request), `3f974e2` (`AdminDisputeDto`), `01d4322` and `ec1f549`
  (dispute not found to 404), `5e569d0` (`DisputeStatus`), `f3e8ce3`
  (`DisputeService` list, release and refund with notifications), `7208f72`
  (endpoints), `2e6df42` (decision on the project view), `6879f33` (admin
  API client and types), `1243f9b` (booking and payment types), `4b2bd54`
  (`ResolveDisputeDialog`), `72d13f9` (`DisputeAccounts`), `ddb8072`
  (disputes page), `4ab1728` (dispute page), `f2fc593` (routes), `dc12cdf`
  (sidebar), `78b2f0e` (dashboard link), `77e8718` (dispute notifications
  open the project), `197aae2` (decision on the project page). Test-only fix
  `0cc4984` (the open dialog hides the page behind it). Refactor `6070300`
  (dispute labels moved out of the component file for fast refresh). Fixes
  `1198e5a` (the project is locked before the dispute is read, so a second
  decision sees the first) and `bd4eb94` (the decision dialog keeps its
  wording while it closes). Follow-up, a refunded payment is shown instead of
  pay and complete: test-first commit `a870c04` (`ViewApplicantsPage.test.tsx`:
  the poster sees a refunded chip and no pay or complete button;
  `MyApplicationsPage.test.tsx`: the applicant sees the refunded chip; both
  failed before implementation). Implementation commits `6bd48dd` (poster)
  and `8806a76` (applicant).
- US-43 (Review After Completion): test-first commit `5b539724`
  (`ReviewIntegrationTest`, 5 tests: a review is unavailable until the
  accepted project is completed — the status says canReview is false and
  submitting a review returns 409, and after completing the project the
  status says canReview is true and completedAt is set; both participants
  can review and each review feeds the other person's summary, a 5 with a
  comment and a 3 without one giving averages of 5.0 and 3.0 with one review
  each; a second review for the same project returns 409 and leaves one
  review, with canReview false and hasReviewed true; a rating of 0 or 6
  returns 400 and a non-participant is refused with 403 on both the submit
  and the status read; a pending application cannot be reviewed, returning
  403). The commit also added the no-payment case to
  `PaymentIntegrationTest`. Implementation commit `0384b978` (review
  endpoints, service and repository, V13 reviews table). The test commit
  precedes the implementation commit.
- US-44 (See Ratings and Reviews): test-first commit `a258f506`
  (`ReviewIntegrationTest`, 2 tests: the rating summary averages reviews
  across projects for the same user — reviews of 5 and 3 from two different
  posters give an average of 4.0 with a count of 2; a user with no reviews
  has an average of 0.0, a count of 0 and an empty review list). The commit
  also carried the reviews migration file, then numbered V18, which the
  later fix commit `bc6d856c` corrected to V13. Implementation commit
  `4a3a1657` (average ratings on the project and applicant pages). The test
  commit precedes the implementation commit.
- US-45 (Remove a Post or Review): test-first commit `575b10e7`
  (`AdminContentModerationIntegrationTest`, 7 tests: removing a post hides
  it from students — gone from the feed, the list and my postings, 404 on
  its detail — while the admin still sees it as REMOVED, and the poster
  gets a `POST_REMOVED` notification carrying the trimmed reason; removing
  the same post again keeps the first reason and sends no second
  notification; a blank reason or a 501-character reason returns 400 and
  leaves the post open, while a 500-character reason is accepted; removing
  a review drops it from the list and the average — removing the 5-star
  review leaves an average of 3.0 with one review — and from the admin
  review list; a student gets 403 and an anonymous caller 401 on every
  moderation route; a post owner removing their own post or a review author
  removing their own review gets 403, with nothing removed and no
  notification sent; and removing a missing post or review returns 404).
  Implementation commit `05ec76f4` (admin remove endpoints, content
  moderation). The test commit precedes the implementation commit.
- US-32 (Confirm a booking): test-first commit `2970af5`
  (`BookingIntegrationTest`, 15 tests: the poster proposes a booking with or
  without an amount and the applicant is notified, scope and due date are
  required, only the poster proposes and only to the accepted applicant, one
  live booking at a time, the applicant confirms and the project is in
  progress, only the accepted applicant answers and only once, declining
  notifies the poster and allows a new booking, the project is hidden from
  others, anonymous 401, unknown application or booking 404. The tests failed
  to compile before implementation). Further test-first commit `6d5fca7`
  (`ProjectPage.test.tsx`, 8 tests, plus "Open project" links in My
  Applications and View Applicants and booking notification links).
  Implementation commits `1fe1eb0` (bookings table, now V14, booking and project
  API) and `12e5417` (project page and links).
- US-33 (Set milestones): test-first commit `fa7f05a`
  (`MilestoneIntegrationTest`, 11 tests: either person adds a milestone and
  both see it as to do, soonest due first; title and due date are required
  when adding and editing; none before the booking is confirmed; the other
  person's edit shows on the project; removing takes it off; a milestone that
  is no longer to do cannot be changed; outsiders 403, unknown milestone 404.
  The tests failed to compile before implementation). Further test-first
  commit `f68cf6f` (`ProjectPage.test.tsx`, 6 milestone tests). Implementation
  commits `2ae0dc1` (milestones table, now V15, and API) and `57a757a` (milestones
  on the project page).
- US-34 (Mark a milestone done): test-first commit `db0c468`
  (`MilestoneDoneIntegrationTest`, 6 tests: the accepted applicant marks a
  to-do milestone done, it awaits confirmation and the poster is notified;
  marking it twice is a 409 with one notification; the poster and anyone else
  are not allowed and nothing changes; anonymous 401; unknown milestone 404.
  The five behaviour tests failed before implementation). Further test-first
  commit `f498b51` (`ProjectPage.test.tsx` mark-done tests and the
  `MILESTONE_DONE` notification link; two of them, the poster seeing no Mark
  done button and an awaiting milestone being locked, already held from US-33
  and are kept as guards). Implementation commits `b791eac` (mark-done API)
  and `44bfe6c` (Mark done on the project page).
- US-35 (Confirm or send back a milestone): test-first commit `965bece`
  (`MilestoneReviewIntegrationTest`, 13 tests: the poster confirms an awaiting
  milestone and it is complete, the applicant is notified; the poster sends it
  back with a note, it is to do again, the applicant is notified and reads the
  note on the project; the note is required and at most 500 characters; a
  milestone that is not awaiting confirmation is a 409 with no notification;
  a complete milestone cannot be edited or sent back; marking it done again
  clears the note; the applicant and anyone else are not allowed; anonymous
  401; unknown milestone 404. Twelve failed before implementation; the
  anonymous 401 already held). Further test-first commit `2bc729b`
  (`ProjectPage.test.tsx`, 6 tests, and the two new notification links; the
  applicant seeing no Confirm or Send back already held and is kept as a
  guard). Implementation commits `5690268` (note column, now V21, confirm and
  send-back API) and `149e439` (Confirm and Send back on the project page). Further test-first commit
  `4d6b3a5` (3 more in `MilestoneReviewIntegrationTest`: a cancelled or
  completed project's milestones cannot be confirmed or sent back, 409 and
  nothing changes; 1 more in `ProjectPage.test.tsx`: a confirmed milestone
  still reads Complete once the project is closed. All 4 failed before the
  fix). Implementation commit `2cf1f73` (calls US-38's `requireOpenProject`,
  and the closed milestone list labels Complete).
- US-38 (Cancel a booking): test-first commit `06fd555`
  (`CancelBookingIntegrationTest`, 15 tests: either person asks to cancel an
  in-progress project with a reason and the other is notified; a reason of
  at most 500 characters is required; only an in-progress project, one open
  request at a time; outsiders 403, anonymous 401; the other person agrees,
  the project is cancelled, a held payment is refunded and the requester is
  notified, with or without a payment; the requester cannot answer their own
  request; declining keeps the project going and notifies the requester; a
  completed project cannot be cancelled; a cancelled project's milestones are
  frozen and it gets no new booking. The tests failed to compile before
  implementation). Further test-first commit `26d4d41`
  (`ProjectPage.test.tsx`, 7 cancellation tests, and the three cancellation
  notification links; "nothing to cancel before the booking is confirmed"
  already held and is kept as a guard). Implementation commits `bcc1214`
  (V16 cancellation columns and API, escrow refund) and `3d708e8` (cancel
  on the project page). Further test-first commit `91c240e`
  (`PaymentTransitionTest`, 2 tests, and 3 more in `CancelBookingIntegrationTest`:
  a held payment is released or refunded once, never both; a refunded payment
  cannot then be released, and a project whose payment was released cannot be
  cancelled, whether or not a request is already open. 5 tests failed before
  the fix). Implementation commit `67bd311` (escrow guards). Further
  test-first commit `4375f83` (3 more in `CancelBookingIntegrationTest`: a
  project in dispute cannot be asked to cancel, and a request sent before the
  dispute cannot be agreed to, both with the US-42 dispute message; 2 tests
  failed before the fix. A disputed project is not closed, so its milestones
  still change; that one already held and is kept as a guard). Implementation
  commit `6eec611` (calls US-42's `requireNotDisputed` before cancelling).
- US-37 (Track my projects): test-first commit `81ee033`
  (`MyProjectsIntegrationTest`, 8 tests: projects with a confirmed booking are
  listed as poster or applicant with the posting title, the other person, the
  next due date (the soonest open milestone, otherwise the booking due date)
  and the status; completed and cancelled projects follow with nothing due;
  waiting, declined or missing bookings are not listed; each project shows
  once by its latest booking; others' projects are not listed and sign-in is
  needed; a listed project opens with its scope, due date and milestones. All
  8 failed before implementation). Further test-first commit `be94f86`
  (`MyProjectsPage.test.tsx`, 5 tests; the My projects sidebar link; the
  project link on My Postings. "Postings still show when the projects cannot
  be loaded" already held and is kept as a guard; My Applications already
  linked accepted applications to their project). Implementation commits
  `bce35b4` (my-projects API), `f348b99` (fetching my projects), `a711dcc`
  (My Projects page), `3fe2683` (sidebar link) and `48da7e2` (project link on
  My Postings). Further test-first
  commits `77ec695` (`MyProjectsIntegrationTest`: a project in dispute is listed
  with the open projects, keeps its next due date and shows as in dispute) and
  `6a83bc6` (`MyProjectsPage.test.tsx`: a project in dispute shows with its next
  due date instead of a blank page); both failed before the fix. Implementation
  commits `fb39fe3` (my-projects API) and `8f89761` (My Projects page).
- US-36 (Complete a project): test-first commit `cf59ea7`
  (`CompleteProjectIntegrationTest`, 11 tests: the poster completes an
  in-progress project whose milestones, if any, are all complete, it becomes
  completed and the applicant is notified; open milestones are named and
  nothing changes; a completed project's milestones can no longer be added or
  changed by either person; only the poster (403 otherwise, anonymous 401);
  only while in progress, not twice, not while a request to cancel is waiting;
  the held payment is released and both are notified, refused without payout
  details or when an agreed amount was never paid; refused while in dispute.
  10 failed before implementation; "only the poster" already held and is kept
  as a guard. In the same commit `ReviewIntegrationTest` (US-43) completes
  through a confirmed booking, gets the project back and cannot complete
  twice; 6 of its 8 failed). Implementation commit `3bf9da7` (complete API on
  the project, which records `completedAt` for reviews and releases through
  US-41; it replaces the applications complete route of US-43).
  Further test-first commit `c81c477` (`ProjectPage.test.tsx`, 4 tests, and
  the `PROJECT_COMPLETED` notification link; "only the poster sees the button"
  already held and is kept as a guard). Implementation commit `80b51e9` (Mark
  project complete on the project page). The US-41 release tests now go
  through completing the project (`c7a41d9`), and the old payments complete
  endpoint and the View Applicants complete button are removed (`f816e7f`,
  `52960e0`).

- Email normalisation (clean-code fix, found by PMD
  `UseLocaleWithCaseConversions`): test-first commit `66d1618`
  (`AuthServiceTest`, 2 tests: with the JVM's default locale set to Turkish,
  registering `IRIS@dal.ca` stores `iris@dal.ca`, and logging in as
  `IRIS@dal.ca` finds the `iris@dal.ca` account; both failed before the fix,
  because `toLowerCase()` gave the dotless `ırıs@dal.ca`). Implementation
  commit `a5deb5f` (`EmailAddresses.normalize` with `Locale.ROOT`, used by
  registration, login, verification resend, password reset and
  `DalEmailValidator`).
- Feed filter spellings (US-12 smell fix, not claimed as TDD): the first
  extraction of `isAnyDomain` and `isAnyCommitment` (`83f86b6`) was made
  before these tests existed, so the tests were written as characterisation
  tests and checked against the original code. Commit `0c5cc03` (`PostingFeedServiceTest`, 19 tests: every accepted "any"
  spelling of the commitment and of the domain filters nothing, `part-time`
  and `Part time` map to `PART_TIME`, an unknown value is ignored, a chosen
  domain is trimmed) passes both before and after the refactor. They were
  run against the original `PostingService` from `dev` to confirm the
  behaviour was unchanged; the follow-up refactor `6efc45e` (the spellings
  become the `ANY_COMMITMENT` set) was then made with them green.

- Input validation across every form (found while testing the create form: a
  time commitment of "hiiq" was accepted). Server side: test-first commit
  `0d17a50` (26 tests in `CreatePostingIntegrationTest`,
  `AuthControllerIntegrationTest`, `ProfileControllerIntegrationTest`,
  `PayoutIntegrationTest` and `PaymentIntegrationTest`: a time commitment that is
  not 1 to 168 whole hours with its unit, a title, skill, description, domain or
  commitment type the form cannot produce, a compensation with three decimals or
  over the column's size, a sign-up or profile name over 255 characters, payout
  names over 100 characters and an expired card are each a `400` naming the field;
  19 failed before the fix, the others already held). Implementation commit
  `83b971e`. Browser side: test-first commits `5c864a2` (the shared rules in
  `validation.test.ts`), `20d56e3` (create form), `3081a43` (sign-up, login, reset
  and resend), `504d6be` (payment, payout and review forms) and `90fbe6b` (booking,
  milestone and profile forms); each failed before its implementation commit:
  `a4e15e4`, `6bb1a7e`, `6a234e7`, `3efe7c1` and `cd9b21e`.

## Test coverage

Both suites measure line coverage and fail the build below 75%, so the
pipeline goes red the moment coverage drops under the bar.

| Suite | Tool | Line coverage | Branch coverage | Tests |
| ----- | ---- | ------------- | --------------- | ----- |
| Backend | JaCoCo 0.8.12 | **97.28%** (2,392 of 2,459 lines) | 91.54% | 469 |
| Frontend | Vitest v8 | **93.36%** of every source file | 87.04% | 509 |

Measured locally on 2026-12-07 on `feature/rubric-completion`; CI prints the
same figures on every pipeline.

**Backend.** `jacoco-maven-plugin` binds `prepare-agent` and `report` to the
`test` phase in `backend/pom.xml`, so `mvn test` in `backend/` writes the
HTML report to `backend/target/site/jacoco/index.html` and the XML report to
`backend/target/site/jacoco/jacoco.xml`. `mvn jacoco:check` enforces the
75% minimum; the `backend-test` job runs it after the tests, prints the
overall line coverage as `LINE_COVERAGE: NN.NN%`, and GitLab records that
value on the pipeline.

**Frontend.** `npm run test:coverage` in `frontend/` runs the tests with
Vitest's v8 provider (`@vitest/coverage-v8`, configured in
`frontend/vite.config.ts`) and writes `frontend/coverage/index.html` and
`frontend/coverage/coverage-summary.json`. The configuration counts every
file under `src/`, not only the files some test happens to import, so a page
without tests shows up as uncovered instead of being left out of the total.
Test files, the test helpers in `src/test/` and the browser entry point
`src/main.tsx` are excluded. The `frontend-test` job prints the result as
`FRONTEND_LINE_COVERAGE: NN.NN%`, and the threshold in `vite.config.ts`
fails the run below 75%. (Before this was set, the reported 81.83% counted
only the 27 files the tests imported; across all of `src/` coverage was 58%.
The missing pages, services and route guards now have tests.)

**Code quality.** The `code-quality` job runs PMD 7 (`maven-pmd-plugin`
3.28.0) over the backend with the `bestpractices`, `errorprone` and `design`
rulesets and publishes the findings as a GitLab Code Quality report
(`gl-code-quality-report.json`, shown on the merge request). GitLab's own
Code Quality template cannot run on the Dal runner (its CodeClimate images
are pulled from Docker Hub and the pull is denied), so PMD produces a report
in the same format. The job is informational and never fails.

The 2026-12-07 pass fixed every finding that pointed at a real defect or at
duplicated logic (249 findings before, 233 after):

- `UseLocaleWithCaseConversions` (6): email addresses were lower-cased with
  the server's default locale, so on a Turkish-locale server `IRIS@dal.ca`
  became `ırıs@dal.ca` and the account could not be found at login. The
  addresses are now normalised in one place, `EmailAddresses.normalize`,
  with `Locale.ROOT` (test-first: `66d1618`, then `a5deb5f`).
- `LiteralsFirstInComparisons` (4) and `UnusedNullCheckInEquals` (1) in
  `PostingService`: the feed's "All" and "Any commitment" checks are the
  named `isAnyDomain` and `isAnyCommitment`, the latter a set lookup
  (`83f86b6`, `6efc45e`; the accepted spellings are pinned by tests in
  `0c5cc03`).
- `LooseCoupling` (4) and `AvoidDuplicateLiterals` (3): `ProjectService`
  declares its status sets as `Set`, names the `ROLE_POSTER` and
  `ROLE_APPLICANT` values (`aa98f4d`), and `EmailService` builds every
  greeting in one `greeting` helper (`0175c22`).

What is left is reported on purpose: `LawOfDemeter` (134) counts every
getter call on a JPA entity or DTO; `MissingSerialVersionUID` (44) is on
JPA entities and exceptions that are never Java-serialised; `DataClass` (14)
is on records and DTOs whose only job is to carry data; and the two
priority-2 findings are a level guard on an `error`-level log call (always
on) and a missing `@FunctionalInterface` on `PaymentGateway`, which is a port
for swapping in a real gateway, not a lambda target. `TooManyMethods` (11)
is reported on the services that own a whole flow; `ProjectService`, the
largest, is discussed under [Design principles](#design-principles).

## Design principles

### Across the application

The same structure repeats in every feature, so each principle below holds
for the whole codebase, not one module.

| Principle | How the code follows it | Example |
| --------- | ----------------------- | ------- |
| Single Responsibility | Each layer has one job. A controller maps HTTP to one service call and back; a service holds the rules for one flow; a repository only queries; an entity only carries its row. | `PostingController.getOpenPostings` builds a `PostingFeedFilter` from the query string, makes one `PostingService` call and wraps the result. It holds no rules of its own. |
| Open/Closed | New behaviour plugs in beside the old instead of editing it. | A real payment gateway is a new `PaymentGateway` implementation; `PaymentService` does not change. A new validation rule is a new constraint annotation, like `@DalEmail` (`DalEmailValidator`) and `@StrongPassword` (`StrongPasswordValidator`). |
| Liskov Substitution | Callers depend only on the contract, so any implementation works. | The service unit tests (for example `AuthServiceTest`) pass Mockito mocks in place of every Spring Data repository, and the service code runs unchanged. `SimulatedPaymentGatewayTest` drives the simulation only through the `PaymentGateway` type. |
| Interface Segregation | Interfaces are small and specific to their clients. | `PaymentGateway` has one method, `charge`. Each repository (20 of them) declares only the queries its own service needs, for example `PostingRepository.findOpenPostingsWithFilters`. |
| Dependency Inversion | High-level services receive their collaborators through the constructor as interfaces; Spring wires the implementations. | `PaymentService` takes a `PaymentGateway`, never `new SimulatedPaymentGateway()`. All 16 services and 18 controllers use constructor injection, with no field injection. |
| High cohesion | Classes are grouped by feature (`posting`, `application`, `project`, `payment`, `review`, `admin` and others), and each class does one thing. | LCOM is 0.0 for the controllers and most services measured below; the per-story values follow. |
| Low coupling | Features talk through events and DTOs, not through each other's internals. | Publishing a posting only raises a `PostingPublishedEvent`; `PostingMatchNotifier` reacts after the commit (US-21), so the posting flow knows nothing about notifications and a notification failure cannot undo the posting. Controllers return DTO records, never JPA entities. |
| Don't Repeat Yourself | A rule lives in one place. | Email addresses are normalised only in `EmailAddresses.normalize`; every domain error is mapped to an HTTP status only in `GlobalExceptionHandler`; the frontend calls the API only through `src/services/*` and `src/lib/api.ts`. |
| Least Knowledge | Services name the objects they need instead of chaining through the entity graph. | `ProjectService` reads a milestone's application through `applicationOf` and the other person through `otherPerson`, not `milestone.getBooking().getApplication().getApplicant()`. |

The frontend follows the same split: pages render and handle user input,
`src/services/*` hold one function per endpoint, `src/lib/api.ts` owns the
HTTP client, the token and the error shape, and `AuthContext` owns the
session. Page tests mock the services, which is only possible because pages
never call Axios directly.

**Known trade-off.** `ProjectService` holds the whole project lifecycle
(booking, milestones, disputes, cancellation, completion and My Projects;
LCOM 0.07, but PMD flags it as a possible God Class and DesigniteJava as
Insufficient Modularization). Splitting it into one service per flow is
recorded as deferred in `docs/quality/US-37-track-my-projects-smells.csv`:
it touches several members' stories at once, so it is a team decision rather
than a change to make inside one smell pass.

**Architecture and design smells, whole backend.** The same run reports 52
architecture and 117 design findings, each with a disposition and a
justification in
[docs/quality/codebase/ArchitectureSmells.csv](docs/quality/codebase/ArchitectureSmells.csv)
and [docs/quality/codebase/DesignSmells.csv](docs/quality/codebase/DesignSmells.csv).

- Architecture (52, justified): they share one cause, the package layout. Feature
  packages hold the entities, repositories, DTOs and controllers, while one
  shared `service` package holds the services, so the tool reports the
  feature and service packages depending on each other (cyclic and unstable
  dependency, dense structure) and each feature spread over two packages
  (scattered functionality). The fix is one service per feature package, a
  reorganisation of every member's code that is recorded rather than done in
  the last week. The `exception` package is reported as a god component
  because its 48 classes are the small nested domain exceptions that
  `GlobalExceptionHandler` maps to HTTP status codes in one place.
- Design (117): 55 are false positives. The nested exception types, the
  Spring beans (`SecurityConfig`, the exception handlers,
  `SimulatedPaymentGateway`), the `UnexpiredCardValidator` that Bean
  Validation creates, and three JPA entities used through their repositories
  are all used by the framework rather than by name; and the "public fields"
  reported in `PostingMatchNotifier` are private. 61 are justified: one exception type per domain error,
  nine enums for statuses and roles, entity accessors, one handler per error,
  public constants shared between classes, and `Tag` as a JPA mapped
  superclass. One is deferred: splitting `ProjectService`.

**Implementation smells, whole backend.** DesigniteJava 2.x was run over
the entire backend on 2026-12-07, before and after a clean-up pass. The
report is
[docs/quality/codebase/ImplementationSmells.csv](docs/quality/codebase/ImplementationSmells.csv):
every finding has a disposition and a justification. 60 findings before,
32 after; the 28 fixed ones are listed with the commit that fixed them, and
the 443 backend tests stayed green after every commit.

- Fixed (28): long lookups and statements in `ApplicationService`,
  `ReviewService`, `PostingService`, `NotificationService`,
  `GlobalExceptionHandler`, `JwtAuthenticationFilter` and two controllers.
  Accept and decline shared three locked lookups, now `lockedPostingOf` and
  `lockedPendingApplication`; the suspended-account error body is built in
  one factory, `AccountSuspendedError.forbidden`, instead of in two places;
  and `DisputeService` builds both decision messages from one `Decision`
  record instead of a five-parameter method.
- Justified (32): 15 record (DTO) constructors with one argument per field,
  service constructors that inject their collaborators, the JPA entity
  constructors of `Posting` and `Review`, the feed query's six JPQL bind
  parameters, the five slots of the HTML email template, and
  `projectStatus`, an exhaustive switch over `BookingStatus`.

Magic numbers, complex conditionals, long methods, empty catch blocks and
missing defaults: none in the backend.

### Per story

The payment module (US-39) is the worked example. Each class has one job:
`PaymentService` runs the escrow pay and status read, `SimulatedPaymentGateway`
only simulates the charge, `PaymentController` only maps HTTP to the service,
and `Payment` only carries the held escrow record. Cohesion is measured with
LCOM (Lack of Cohesion of Methods) from DesigniteJava 2.9.1, run 2026-11-12:
`Payment` 0.33, `PaymentService` 0.0, `SimulatedPaymentGateway` 0.0,
`PaymentController` 0.0 (0 is cohesive; a value near 1 would mean the class
does more than one thing and should split). For US-40, run 2026-11-17:
`PayoutDetails` 0.33, `PayoutService` 0.0, `PayoutController` 0.0,
`PayoutRepository` -1.0 (an interface with no methods, so LCOM does not
apply). `PayoutDetails` only carries one user's stored payout record,
`PayoutService` only runs the save, read and booking guard, and
`PayoutController` only maps HTTP to the service. For US-41, run
2026-11-18: `Payment` 0.31, `PaymentService` 0.0, `PaymentController` 0.0,
`PaymentStatus` -1.0 (an enum with no methods, so LCOM does not apply),
`NoHeldPaymentException` -1.0 (an exception with no methods, so LCOM does
not apply). `Payment` only carries the escrow record and its release,
`PaymentService` only runs the pay, status read and release, and
`PaymentController` only maps HTTP to the service. For US-42, run
2026-11-23: `Booking` 0.46, `ProjectService` 0.11, `ProjectController` 0.0,
`PaymentService` 0.0, `BookingStatus` -1.0 (an enum with no methods, so LCOM
does not apply), `DisputeConflictException` -1.0 (an exception with no
methods, so LCOM does not apply). `Booking` only carries one booking and
its dispute, `ProjectService` only runs the project, booking and dispute
flow, and `ProjectController` only maps HTTP to the service.

- Single Responsibility: one class per job above; the gateway, the service and
  the controller never take each other's work.
- Open/Closed and Dependency Inversion: `PaymentService` depends on the
  `PaymentGateway` interface, not on the simulation. A real gateway later
  plugs in as another implementation without changing the service.
- Don't Repeat Yourself: the application lookup shared by pay and status read
  lives in one `findApplication` helper in `PaymentService`.
- Least Knowledge: the service names the posting, poster and applicant as
  locals instead of chaining through the entity graph
  (`application.getPosting().getPoster().getId()`).
- Code smells: DesigniteJava 2.9.1 was run over the new and changed backend
  code (the `payment` package, `PaymentService`, the payment exceptions and
  their handler mappings). The report is
  `docs/quality/US-39-payment-smells.csv`: each reported smell has a
  disposition and a justification. Fixed during the review: the magic number
  in the gateway (`a59754f`), three long statements in the service
  (`cbe86d7`), and four Law of Demeter violations in the service (`cbe86d7`,
  `177196d`). Assertion messages were added to the gateway tests
  (`26f85bf`) so a failure names the property it checks; the tool still
  reports those tests as assertion roulette, and that finding is justified
  in the CSV rather than fixed by splitting one behaviour across tests. The
  other remaining findings are justified in the CSV (tool false positives
  such as MockMvc assertions the detector does not count, and the
  established controller-service-domain layering the architecture smells
  report). The same review was run for US-40 (the payout classes,
  `PayoutService`, the payout exceptions and their handler mappings). The
  report is `docs/quality/US-40-payout-smells.csv`: each reported smell has
  a disposition and a justification. Fixed during the review: the magic
  number in the service (`10eaead`), the complex conditional in the booking
  guard (`16b0d65`), and the long statement in the controller (`540bcd6`).
  Assertion messages were added to the confirm test (`3fecdd6`) so a
  failure names the input it checks; the tool still reports that test as
  assertion roulette, and that finding is justified in the CSV rather than
  fixed by splitting one behaviour across tests. The other remaining
  findings are justified in the CSV (tool false positives such as MockMvc
  assertions the detector does not count, and the established
  controller-service-domain layering the architecture smells report). The
  same review was run for US-41 (the release changes, `PaymentService`, the
  release exception and its handler mapping). The report is
  `docs/quality/US-41-release-smells.csv`: each reported smell has a
  disposition and a justification. Fixed during the review: the public
  release constant, the Law of Demeter chain and the long notification
  statements in the service (`fa48b4b`). Assertion messages were added to
  the release test (`337ed7f`) so a failure names the property it checks;
  the tool still reports those tests as assertion roulette, and that finding
  is justified in the CSV rather than fixed by splitting one behaviour
  across tests. The other remaining findings are justified in the CSV (tool
  false positives such as MockMvc assertions the detector does not count,
  and the established controller-service-domain layering the architecture
  smells report). The same review was run for US-42 (the dispute changes,
  `ProjectService`, `ProjectController`, `PaymentService.complete`,
  `Booking`, the dispute exception and its handler mapping, and the dispute
  tests). The report is `docs/quality/US-42-dispute-smells.csv`: each
  reported smell has a disposition and a justification. Fixed during the
  review: the long statements in the release block, the held-payment check
  and the notification messages (`d9f8455`), the milestone visibility check
  (`b2b862c`), and the dispute message construction (`ab124d1`). The tool
  still reports the dispute tests as assertion roulette and nine of them as
  missing assertions, and both findings are justified in the CSV rather
  than fixed: the roulette tests check one behaviour, and the missing
  assertions are MockMvc expectations the detector does not count. The other
  remaining findings are justified in the CSV (tool false positives such as
  the exception and enum abstractions, and the established
  controller-service-domain layering the architecture smells report).
- Code smells for US-04, US-05 and US-06 (profile and tags), US-21 to US-24
  (notifications), US-46 (suspend or reinstate a user) and US-47 (resolve a
  payment dispute): DesigniteJava was run over the whole backend on
  2026-12-05, before and after the review, and each finding in code these
  stories added has a disposition and a justification in
  `docs/quality/US-04-06-profile-and-tags-smells.csv`,
  `docs/quality/US-21-24-notifications-smells.csv`,
  `docs/quality/US-46-suspend-or-reinstate-a-user-smells.csv` and
  `docs/quality/US-47-resolve-a-payment-dispute-smells.csv`. The findings in
  these classes went from 47 to 17. Fixed, one commit per file: every Law of
  Demeter violation (10), 19 of the 21 long statements and the feature envy
  in the disputes list (`f382d25`, `0e2cbe6` and `c64b7df` DisputeService
  and DisputeRepository, `6639f03` the US-46 suspension statement in
  AdminService, `5148694` and `db3bf01` PostingMatchNotifier, `1927609` and
  `2f9dad0` ProfileService, `2c18842` and `e5a70b7` TagService, `137ab9a`
  AdminDisputeController, `84f85cf` ProfileController, `52eb6a9`
  ProfileExceptionHandler). The two long statements left are the
  `AdminDisputeDto` and `ProfileResponse` record constructors, one argument
  per field. The remaining findings are justified in the CSVs: the injected
  `DisputeService` constructor, the five values of the dispute message, the
  two enums, the tag entities' shared mapped superclass, Spring-managed
  classes the tool reports as unused, the package-level architecture
  findings, and test findings the detector miscounts (MockMvc `andExpect`
  and Mockito `verify` checks).
  - Single Responsibility: `TagService` is the one source of interest and
    skill tags for profiles, postings and matching; `ProfileService` only
    applies the profile rules and hands the tags to it. `DisputeService`
    only decides disputes, while raising one stays in `ProjectService`
    (US-42).
  - Open/Closed and low coupling: publishing a posting only raises a
    `PostingPublishedEvent`; `PostingMatchNotifier` listens for it after
    the commit (US-21). `PostingService` does not depend on any
    notification class, so
    another reaction to a new posting is another listener, not a change to
    the posting code.
  - Information Expert: entities change their own state. `User.suspend`
    and `reinstate` (US-46) and `Booking.decideDispute` (US-47) record the
    change; the services only check the rules and notify.
  - Least Knowledge: the services read through one hop at a time
    (`posterOf`, `titleOf`, `postingIdOf`, `applicantId`, `userIdOf`,
    `posterIdOf`), and choosing open or decided disputes lives in
    `DisputeRepository.findWithStatus`, next to both queries.
  - Cohesion (LCOM) after the review: `ProfileService` 0.0,
    `AdminService` 0.0, `ProfileController` 0.0, `TagController` 0.0,
    `AdminDisputeController` 0.0, `DisputeService` 0.12, `TagService` 0.13,
    `PostingMatchNotifier` 0.33, `Profile` 0.31, `UserInterest` 0.67,
    `UserSkill` 0.67 and `Tag` 0.75. `PostingMatchNotifier` is above 0
    because its static `isOpen` and `posterIdOf` helpers read no field,
    which LCOM counts as separate groups while the class still does one
    job. `Profile`, `UserInterest`, `UserSkill` and `Tag` are JPA entities
    whose accessors each read one field. `Interest`, `Skill`,
    `DisputeRepository`, `DisputeOutcome`, `DisputeStatus` and
    `ProfileExceptionHandler` are -1.0 (no fields or no methods, so LCOM
    does not apply).
- Code smells for US-07, US-09, US-10, US-29, US-30, US-31, US-36, US-37
  and US-38: DesigniteJava 2.9.1 was run over the whole backend on
  2026-12-01, and each finding in code these stories added (found with
  `git blame`) has a disposition and a justification in
  `docs/quality/US-<number>-<story>-smells.csv`, one file per story. Fixed
  during the review, in one or two commits per story (`20f6a88` US-09,
  `12d98e5` US-10, `4b2321b` US-29, `114c6cc` US-30, `cbd59ef` US-31,
  `8e1b393` US-36, `ddec41a` and `a1ed5ef` US-37, `daffb92` and `498c01b`
  US-38): every Law of Demeter violation (27) and complex conditional (2),
  and 27 of the 31 long statements. Three of the fixes moved a shorter record
  constructor or collector into a new helper that is still reported, so 7
  long statements remain. The objects a chain passed through are now named
  locals or come from one helper (`posterOf`, `userById`, `actorName`,
  `titleOf`); long notification and conflict texts are named format
  constants sent through `notifyOther`; and checks that were repeated are
  shared (`isInProgress`, `openMilestones`, `heldPayment`). The duplicate
  `nameOf` was removed in favour of the existing `actorName`. The remaining
  long statements are record constructors with one argument per field and
  one collector call, and are justified in the CSVs. So are the test
  findings: the missing assertions are MockMvc `andExpect` checks the
  detector does not count, and the assertion roulette and eager tests each
  check one behaviour. `ProjectService` is reported as insufficiently
  modularised (52 methods across the project stories); splitting it is
  recorded as deferred in the US-37 CSV because it spans several members'
  stories. Cohesion (LCOM) for the main service, controller and entity
  classes these stories changed: `PostingService` 0.0, `PostingController`
  0.0, `MessageService` 0.0, `MessageController` 0.0,
  `ConversationController` 0.0, `NotificationService` 0.0, `ProjectService`
  0.08, `ProjectController` 0.0, `PaymentService` 0.0, `Payment` 0.2,
  `Booking` 0.31, `Conversation` 0.5 and `Message` 0.5. The last two are JPA
  entities whose accessors each read one field, which raises LCOM without
  meaning the class does two jobs. `BookingStatus`, `MilestoneStatus` and
  `PaymentStatus` are -1.0 (enums with no methods, so LCOM does not apply).
- Code smells for US-01, US-02 and US-03: DesigniteJava 2.9.1 was run over
  the auth code on 2026-12-05 (the `auth` package, `AuthService`,
  `EmailService`, `JwtService`, `JwtAuthenticationFilter`, `SecurityConfig`
  and the token entities). The report is
  `docs/quality/US-01-03-auth-smells.csv`: each reported smell has a
  disposition and a justification. Fixed during the review, one commit per
  file (`2722d77` EmailService, `1ef1be6` AuthService, `4a1badf` JwtService,
  `32ce6a3` JwtAuthenticationFilter, `c08c15b` SecurityConfig, `732cb60`
  StrongPasswordValidator, `3e1a273` AuthController): the long email
  statements and the layout template, the long token-lookup statements, the
  magic numbers, the long filter statements and the long security chain. The
  remaining findings are justified in the CSV (tool false positives such as
  the validator and configuration abstractions, the eleven-dependency
  `AuthService` constructor the tests construct directly, and the
  eight-field suspended-error record construction). Cohesion (LCOM) for the
  auth classes: `AuthService` 0.0, `AuthController` 0.0, `EmailService` 0.0,
  `JwtService` 0.0, `JwtAuthenticationFilter` 0.0, `VerificationToken` 0.3,
  `PasswordResetToken` 0.3, `RevokedToken` 0.5 and `DalEmailValidator` 0.0.
  The token entities are JPA entities whose accessors each read one field,
  which raises LCOM without meaning the class does two jobs.
  `StrongPasswordValidator` is -1.0 (no fields, so LCOM does not apply).
  `SecurityConfig` is 1.0 because its three beans (filter chain, password
  encoder, CORS source) are independent by design.

The same review was run for US-25, US-26, US-27 and US-28 (the admin
classes, `AdminService`, `AdminController`, the admin DTOs and their
handler mappings). The report is
`docs/quality/US-25-28-admin-smells.csv`: each reported smell has a
disposition and a justification. Fixed during the review: the long
statements in the access check, the all-postings list, the remove-posting
flow and the overview counts, and the three Law of Demeter violations in
the all-postings list (`77759a5`). The remaining findings are justified
in the CSV (the five-parameter constructor, the record-constructor
statement, the package-level architecture findings, and the US-46
suspension statement, which belongs to hmdave's story and was not
touched). Cohesion (LCOM) for the admin classes: `AdminService` 0.0,
`AdminController` 0.0. The admin DTOs are records, so LCOM is not
reported for them.

- Code smells for US-13, US-15, US-32, US-33, US-34 and US-35: DesigniteJava
  2.9.1 was run over the whole backend on 2026-12-05, and each finding in
  code these stories added (found with `git blame`) has a disposition and a
  justification in `docs/quality/US-<number>-<story>-smells.csv`, one file
  per story. Fixed during the review, in one commit per story (`eb1a789`
  US-13, `a97c44c` US-32, `34e9e7f` US-33, `358ccb3` US-34, `a20bfcd`
  US-35): 39 findings, every Law of Demeter violation (17) and 21 of the 24
  long statements, plus the five-parameter feed method. The feed's
  query-string filters travel together as a `PostingFeedFilter` record;
  the interest and department lookups moved into `interestDomainsOf` and
  `departmentsOf`. In `ProjectService`, the locked lookups are shared by
  `lockedApplication` and `lockedMilestone`, a milestone's application comes
  from `applicationOf`, and the booking and milestone notification texts are
  named format constants sent through `notifyOther` with the actor's name
  from `actorName`; the controller names each service result before
  building the response. A second run reported no new finding anywhere in
  the backend (707 findings before, 668 after). The three long statements
  left are record constructors with one argument per field, and
  `projectStatus` stays an exhaustive switch over `BookingStatus` (reported
  as a complex method); both are justified in the CSVs, as are the injected
  `ProjectService` constructor and the Spring Data feed query, whose six
  parameters are its JPQL bind parameters. US-15 added no production
  finding. The test findings are justified too: the missing assertions are
  MockMvc `andExpect` and Mockito `verify` checks the detector does not
  count, and the assertion roulette and eager tests each check one
  behaviour. Cohesion (LCOM) after the review: `ProjectService` 0.07,
  `ProjectController` 0.0, `PostingController` 0.0, `ApplicationService`
  0.0, `Booking` 0.31, `Milestone` 0.43 and `PostingService` 0.19. The
  last rose from 0.0 because the new `posterIdOf` and `userIdOf` helpers
  read no field and `tagService` is now read only by `interestDomainsOf`;
  LCOM counts each as a separate group, while the class still runs only
  the posting rules. `Milestone` is a JPA entity whose accessors each read
  one field. `PostingRepository`, `BookingRepository`,
  `MilestoneRepository`, `BookingStatus` and `MilestoneStatus` are -1.0
  (interfaces and enums with no methods, so LCOM does not apply).

- Code smells for US-08, US-11, US-12, US-14, US-16, US-17, US-18, US-19,
  US-20, US-43, US-44 and US-45: DesigniteJava 2.9.1 was run over the whole
  backend on 2026-12-06, and each finding in code these stories added has a
  disposition and a justification in
  `docs/quality/US-<number>-<story>-smells.csv`, one file per story. These
  are reports only: no code was changed, so no finding is marked Fixed.
  105 findings in total (79 justified, 24 false positives, 2 deferred).
  The two deferred findings are the `parseCommitmentType` conditional and
  its long statement (US-12), where the five accepted "any" spellings can
  become a static set; that is a small fix for the story owner. The
  remaining findings are justified in the CSVs: the package-level
  architecture findings (the controller-service-domain layering, and the
  application and posting aggregates referencing each other), constructor
  injection in the services, the feed query's six parameters (its JPQL bind
  parameters) and the posting controller's five query parameters, DTO and
  record constructors with one argument per field, the `Posting` entity's
  hand-written accessors, and the enum abstractions. The test findings are
  justified too: the missing assertions are MockMvc `andExpect` checks the
  detector does not count, and the assertion roulette tests each check one
  behaviour.

## Project layout

```
backend/    Spring Boot API (see Repository layout at the top for the packages)
frontend/   React + TypeScript single-page app
docs/       architecture, API, database, flows, usage scenarios, deployment, security
```
