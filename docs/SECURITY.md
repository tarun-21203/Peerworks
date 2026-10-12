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
