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
