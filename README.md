# PeerWork

PeerWork is a peer-to-peer job board for Dalhousie students: post campus jobs,
apply in a few clicks, and keep everything inside the Dal community.

## Tech stack

| Layer    | Technology                                  |
| -------- | ------------------------------------------- |
| Backend  | Java 21, Spring Boot 3.3, Spring Security    |
| Database | MySQL 8 (JPA/Hibernate, Flyway migrations)  |
| Auth     | Email/password + Google OAuth2, JWT sessions |
| Frontend | React 18, TypeScript, Vite, Material UI     |
| CI/CD    | GitLab CI (validate → test → build)         |

## Prerequisites

- Java 21 (e.g. Temurin 21)
- Maven 3.9+
- Node.js 22+
- MySQL 8 running locally (or a reachable instance)

## Backend

```bash
cd backend
cp .env.example .env   # fill in secrets, see below
```

Create the database and a user:

```sql
CREATE DATABASE peerwork CHARACTER SET utf8mb4;
CREATE USER 'peerwork'@'localhost' IDENTIFIED BY 'peerwork';
GRANT ALL PRIVILEGES ON peerwork.* TO 'peerwork'@'localhost';
```

Run:

```bash
mvn spring-boot:run
# API available at http://localhost:8080/api/v1
```

Run tests (H2 in-memory database, no MySQL needed):

```bash
mvn test
```

### Backend environment variables

| Variable                    | Required | Purpose                                   |
| --------------------------- | -------- | ----------------------------------------- |
| `DB_URL`                    | yes      | JDBC URL, e.g. `jdbc:mysql://localhost:3306/peerwork` |
| `DB_USERNAME` / `DB_PASSWORD` | yes    | Database credentials                      |
| `JWT_SECRET`                | yes      | At least 32 characters, signs the JWT access tokens |
| `MAIL_*`                    | yes      | SMTP host/port/user/pass/from for verification emails |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Enables the "Continue with Google" button |
| `FRONTEND_BASE_URL`         | no       | Where OAuth2 logins redirect (default `http://localhost:5173`) |

## Frontend

```bash
cd frontend
cp .env.example .env   # VITE_API_BASE_URL=http://localhost:8080/api/v1
npm install
npm run dev            # http://localhost:5173
```

Typecheck and production build:

```bash
npx tsc --noEmit
npm run build
```

## Authentication (US-01, US-02, US-03)

- Sign up with a `@dal.ca` email; the account stays unverified until the
  emailed link is opened. Non-Dal emails are rejected.
- Unverified accounts cannot log in; verification links expire after 24 hours
  and resending invalidates the previous link.
- Verified users log in with email + password or Google (Dal Google accounts
  only; existing accounts are linked by verified email).
- Sessions are JWTs with server-side revocation — logout kills the token
  immediately.
- Every route except sign-up / login / verify is behind authentication.

## Workflow

- `main` ← `release` ← `dev` ← `feature/*`. Feature branches merge into `dev`
  via merge requests; CI enforces this on MRs.
- Small, single-purpose commits tagged with the story, e.g.
  `feat(auth): Google sign-in (US-01)`.
- One feature branch and MR per story; follow-up hardening gets its own
  branch/MR.

## Project layout

```
backend/    Spring Boot API (auth module under ca.dal.peerwork.{auth,security,user})
frontend/   React + TypeScript SPA
docs/       (team documentation branch, to be merged)
```
