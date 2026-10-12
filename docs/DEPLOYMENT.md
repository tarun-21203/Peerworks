# PeerWork Deployment

Every merge to `dev` triggers the `deploy` job, which ships the app over
SSH — same shape as the reference team's `deploy:development`. The job
picks its target at runtime:

1. **Course VM** (primary): if `COURSE_VM_HOST` is SSH-reachable, deploy there.
2. **Cloud VM** (fallback): otherwise deploy to the cloud VM, like the
   reference team's GCP VM.

## Targets

|            | Course VM                              | Cloud VM (fallback)              |
| ---------- | -------------------------------------- | -------------------------------- |
| Host       | `csci5308-vm3.research.cs.dal.ca`      | public IP of your cloud VM       |
| URL        | `https://<course-vm-public-ip>.sslip.io` | `https://<cloud-ip>.sslip.io`  |
| CI vars    | `COURSE_VM_*`                          | `CLOUD_VM_*`                     |

The database (`db-5308.cs.dal.ca`) is external and shared by both targets.

## One-time VM provisioning (run on the VM)

Applies to both targets. Needs Dal network for the course VM.
