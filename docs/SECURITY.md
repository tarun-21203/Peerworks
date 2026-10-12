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
