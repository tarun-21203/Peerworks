# PeerWork Security Practices

How the team protects the codebase, the pipeline, and production secrets.
Mirrors the reference team's setup, adapted to our stack.

## Branch protection

| Branch   | Push   | Merge                     |
| -------- | ------ | ------------------------- |
| `main`   | No one | Maintainers (3 approvals) |
| `release`| No one | Maintainers (2 approvals) |
| `dev`    | No one | Developers + Maintainers  |

No one can push directly to a protected branch — every change arrives via a
merge request.

## Merge request approvals

| Target    | Rule             | Required |
| --------- | ---------------- | -------- |
| `main`    | All Team Members | 3        |
| `release` | Two Team Members | 2        |
| `dev`     | (no rule)        | 0        |

`CODEOWNERS` lists every team member as owner of the whole repo, so GitLab
requests their review on each MR. Fast-forward merges keep history linear;
the source branch is removed after merge.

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

- **Passwords**: BCrypt-hashed; never logged or returned by the API.
- **Email verification**: single-use, expiring tokens; resend invalidates
  prior tokens; responses never reveal whether an address is registered.
- **Login**: generic "invalid credentials" for unknown email and wrong
  password alike; unverified accounts get a distinct, non-enumerating error.
- **Sessions**: JWTs with server-side revocation — logout kills the token
  immediately; unverified tokens cannot reach protected endpoints.
- **Google sign-in**: Dal identities only (`hd` claim or `@dal.ca` suffix);
  non-Dal accounts are rejected before any session is created.
- **CORS**: restricted to the configured frontend origin.
