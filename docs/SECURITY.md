# PeerWork Security Practices

How the team protects the codebase, the pipeline, and production secrets.
Mirrors the reference team's setup, adapted to our stack.

## Branch protection

| Branch | Push   | Merge                    |
| ------ | ------ | ------------------------ |
| `main` | No one | Maintainers              |
| `dev`  | No one | Developers + Maintainers |

No one can push directly to a protected branch — every change arrives via a
merge request.

## Merge request approvals

| Target           | Rule             | Required |
| ---------------- | ---------------- | -------- |
| `main`           | All Team Members | 2        |
| every branch (including `dev`) | One Team Member | 1 |

The author of a merge request cannot approve it, and a new push resets the
approvals. `CODEOWNERS` lists every team member as owner of the whole repo,
so GitLab requests their review on each MR. The project uses fast-forward
merges (a branch behind its target must be rebased or have the target merged
in first), and the source branch is removed after merge. On merge requests
the `branch-flow` CI job also checks the route: a `feature/*` branch must
target `dev`, and only `dev` may target `main` (a release).

## Secrets

- **Never commit secrets.** `*.env` (except `*.env.example`) is gitignored.
- **CI/CD variables** hold production secrets (DB password, JWT secret, SMTP
  credentials). Mark them *masked*; scope deployment secrets to the
  production environment.
- **Secret Detection** runs on every pipeline and reports findings under
  Secure > Secret Detection.
- If a secret ever leaks into git history, revoke it immediately and rewrite
  history — then rotate every credential that shared the exposure.

## Application security

- **Passwords**: BCrypt-hashed; never logged or returned by the API. A new
  password needs at least 10 characters with upper- and lowercase letters, a
  digit and a symbol.
- **Registration**: only `@dal.ca` addresses (`AUTH_EMAIL_DOMAIN`).
- **Email verification**: single-use, expiring tokens; resend invalidates
  prior tokens; responses never reveal whether an address is registered.
- **Login**: generic "invalid credentials" for unknown email and wrong
  password alike; unverified accounts get a distinct, non-enumerating error.
- **Sessions**: JWTs with server-side revocation — logout kills the token
  immediately; unverified tokens cannot reach protected endpoints.
- **Password reset**: single-use tokens valid for 1 hour; the request
  endpoint answers the same way whether or not the email is registered.
- **Authorization**: enforced on the server. `/api/v1/admin/**` needs the
  `ADMIN` role; ownership checks (poster, applicant, project member) live in
  the services and answer 403.
- **Suspension**: a suspended account cannot log in, and an existing session
  is refused with `403 ACCOUNT_SUSPENDED` on its next request, except for
  reading notifications and logging out.
- **Payments**: card numbers go only to the simulated gateway; only the last
  four digits of a card or payout account are stored.
- **CSRF**: disabled on purpose, since the API is stateless and the JWT
  travels in the `Authorization` header, not in a cookie.
- **CORS**: restricted to the configured frontend origin.
