# PeerWork Deployment

The app is deployed over SSH to one **Azure cloud VM** (`CLOUD_VM_*`
variables), which serves two separate sites, reachable from everywhere without
the VPN:

| Branch | Job | URL | Folder | Service | Port | Database |
| ------ | --- | --- | ------ | ------- | ---- | -------- |
| `dev` | `deploy` | <https://20.63.11.0.sslip.io> | `/srv/peerwork` | `peerwork-api` | 8080 | `peerwork` |
| `main` | `deploy-production` | <https://prod.20.63.11.0.sslip.io> | `/srv/peerwork-prod` | `peerwork-api-prod` | 8081 | `peerwork_prod` |

`deploy` runs by itself after every merge into `dev`. `deploy-production` is a
manual job: after a merge into `main` it waits until someone starts it
(**Build → Pipelines →** the `main` pipeline → `deploy-production` **→ Run**),
so production changes only when the team decides to release.

Both jobs extend `.deploy-to-azure` and differ only in `DEPLOY_PATH`,
`SERVICE_NAME`, `API_PORT` and `URL_VARIABLE` (`CLOUD_VM_URL` or
`CLOUD_VM_PROD_URL`). A job is skipped when its target is not configured, and
fails when the deploy or its health check fails.

The workflow rules run a single pipeline per push to a feature branch with an
open merge request, but `dev` and `main` always run their branch pipeline,
because that is the pipeline that deploys.

## Targets

| | Azure cloud VM (the deploy target) | Course VM (no longer deployed to) |
| --- | --- | --- |
| Host | `20.63.11.0` | `csci5308-vm3.research.cs.dal.ca` |
| URL | <https://20.63.11.0.sslip.io> | `http://dev.172-17-2-128.sslip.io` (Dal network or VPN) |
| Database | MySQL 8 on the same VM (`db.env`) | `CSCI5308_3_DEVINT` on `db-5308.cs.dal.ca` |
| CI variables | `CLOUD_VM_*` | `COURSE_VM_*` (unused since 2026-12-07) |

The team moved to Azure on 2026-12-07. The course VM went down that day, the
TA confirmed that other hosting is allowed, and its DEVINT database no longer
matches the code's migrations (see below). When the VM came back it was still
serving an older build, and it is no longer updated. The steps below still
describe how such a VM is provisioned, and the DEVINT repair is kept in case
the team returns to it.

## One-time VM provisioning (run on the VM)

Run on a fresh Ubuntu 22.04 VM (the Azure VM was set up this way).

```bash
# 1. Java 21 (needed to run the backend JAR)
sudo apt-get update && sudo apt-get install -y openjdk-21-jre-headless curl

# 2. Caddy (HTTPS + static frontend + /api reverse proxy)
sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update && sudo apt-get install -y caddy

# 3. Layout
sudo mkdir -p /srv/peerwork/backend /srv/peerwork/web
sudo chown -R $USER:$USER /srv/peerwork

# 4. Deploy user key (CI logs in as this user)
# Add the public key matching COURSE_VM_SSH_KEY / CLOUD_VM_SSH_KEY to:
#   ~/.ssh/authorized_keys   (chmod 600)
```

### systemd service (`/etc/systemd/system/peerwork-api.service`)

```ini
[Unit]
Description=PeerWork backend API
After=network.target

[Service]
User=student
WorkingDirectory=/srv/peerwork/backend
EnvironmentFile=/srv/peerwork/backend/.env
ExecStart=/usr/bin/java -jar /srv/peerwork/backend/app.jar
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now peerwork-api
```

### Caddyfile (`/etc/caddy/Caddyfile`)

Replace `<host>` with the VM's public hostname (`<ip>.sslip.io` works
without any DNS setup, like the reference team):

```
<host> {
    # Backend paths — proxied, never served as files.
    handle /api/* {
        reverse_proxy 127.0.0.1:8080
    }
    # Everything else is the SPA: serve the file if it exists, else index.html
    # so client-side routes (/login, /verify-email, /reset-password) load
    # on direct open or refresh.
    handle {
        root * /srv/peerwork/web
        try_files {path} /index.html
        file_server
    }
}
```

```bash
sudo systemctl reload caddy
```

## The Azure cloud VM (the deploy target)

`dev` is served from this Azure VM: **<https://20.63.11.0.sslip.io>**.

| Item | Value |
| ---- | ----- |
| Subscription / resource group | Azure for Students, `peerwork-rg` |
| VM | `peerwork-dev`, Canada Central, `Standard_B2pls_v2` (2 vCPU Arm64, 4 GB), Ubuntu 22.04, 30 GB disk |
| Public IP | `20.63.11.0` (static); ports 22, 80 and 443 open |
| Deploy user | `peerwork` (passwordless sudo; `authorized_keys` holds the CI key `ci/deploy-keys/cloud-vm-deploy.pub`) |
| Database | MySQL 8 on the VM, database and user `peerwork`; Flyway creates the schema and seed data on first start |

Arm64 needs nothing special: the JAR is platform-independent and Java 21,
Caddy and MySQL all have Arm64 packages. `Standard_B2s` had no capacity in
Canada Central, and the student subscription only allows Canada Central and
four European regions.

The VM was provisioned with the steps above (service user `peerwork` instead
of `student`, Caddyfile host `20.63.11.0.sslip.io`), plus a local database:

```bash
sudo apt-get install -y mysql-server
PW=$(openssl rand -base64 30 | tr -dc 'A-Za-z0-9' | head -c 32)
sudo mysql -e "CREATE DATABASE peerwork CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
               CREATE USER 'peerwork'@'localhost' IDENTIFIED BY '$PW';
               GRANT ALL PRIVILEGES ON peerwork.* TO 'peerwork'@'localhost';"
umask 077
cat > /srv/peerwork/backend/db.env <<ENV
DB_URL=jdbc:mysql://localhost:3306/peerwork?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
DB_USERNAME=peerwork
DB_PASSWORD=$PW
ENV
```

The service reads `db.env` after the `.env` the deploy job writes, so the local
database wins over the `DB_*` CI variables (still pointed at DEVINT), and the
password never leaves the VM. In `/etc/systemd/system/peerwork-api.service`:

```ini
EnvironmentFile=/srv/peerwork/backend/.env
EnvironmentFile=-/srv/peerwork/backend/db.env
```

### Production site (`main`) on the same VM

Production was added beside dev with its own folder, service, database and
Caddy site; nothing is shared with dev except the VM, Java, MySQL and Caddy:

```bash
sudo mkdir -p /srv/peerwork-prod/backend /srv/peerwork-prod/web
sudo chown -R peerwork:peerwork /srv/peerwork-prod
# database peerwork_prod and user peerwork_prod, created as for dev; then:
cat > /srv/peerwork-prod/backend/db.env <<ENV      # chmod 600
SERVER_PORT=8081
DB_URL=jdbc:mysql://localhost:3306/peerwork_prod?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
DB_USERNAME=peerwork_prod
DB_PASSWORD=<generated on the VM>
ENV
```

`/etc/systemd/system/peerwork-api-prod.service` is the dev unit with the
`/srv/peerwork-prod` paths (and `After=network.target mysql.service`), and the
Caddyfile has a second site:

```
prod.20.63.11.0.sslip.io {
    handle /api/* {
        reverse_proxy 127.0.0.1:8081
    }
    handle {
        root * /srv/peerwork-prod/web
        try_files {path} /index.html
        file_server
    }
}
```

The two Java services and MySQL use about 2.5 GB of the VM's 4 GB.

Stop billing while it is not needed, and start it again later (the IP stays):

```bash
az vm deallocate -g peerwork-rg -n peerwork-dev
az vm start      -g peerwork-rg -n peerwork-dev
```

## Repairing the DEVINT database (only if the course VM is used again)

The course VM uses `CSCI5308_3_DEVINT`. Its Flyway history recorded the
user-suspension migration as **V13** (its number on the US-46 feature branch;
the code now has it as `V19__add_user_suspension.sql`) and stops at V17. The
code's V13 is `V13__create_project_reviews.sql`, so the app stops at start-up
with `Migration checksum mismatch for migration version 13`. Agree it with the
team, back up the database, and then:

1. Renumber the suspension row so it matches the code (take the checksum from
   any database that ran the current V19, for example a fresh local one):
   ```sql
   UPDATE flyway_schema_history
      SET version = '19', script = 'V19__add_user_suspension.sql',
          description = 'add user suspension', checksum = <checksum of V19>
    WHERE version = '13' AND script = 'V13__add_user_suspension.sql';
   ```
2. Start the backend once with `SPRING_FLYWAY_OUT_OF_ORDER=true`, so Flyway
   applies the missing V13 and V16 (below the applied V17 and V19) and then
   V20 to V22. Remove the setting afterwards.

## CI/CD variables (production environment, masked)

| Variable            | Course VM (unused since 2026-12-07) | Azure cloud VM          |
| ------------------- | ----------------------------- | ---------------------------- |
| `COURSE_VM_HOST`    | `csci5308-vm3.research.cs.dal.ca` | —                          |
| `COURSE_VM_USER`    | `student`                     | —                            |
| `COURSE_VM_SSH_KEY` | private deploy key            | —                            |
| `COURSE_VM_URL`     | `https://<ip>.sslip.io` (unused since the move to Azure) | — |
| `CLOUD_VM_HOST`     | —                             | `20.63.11.0` (Azure)         |
| `CLOUD_VM_USER`     | —                             | `peerwork`                   |
| `CLOUD_VM_SSH_KEY`  | —                             | private deploy key           |
| `CLOUD_VM_URL`      | —                             | `https://20.63.11.0.sslip.io` (dev) |
| `CLOUD_VM_PROD_URL` | —                             | `https://prod.20.63.11.0.sslip.io` (production, `main`) |

Plus every name in `ci/deploy-env-vars.txt` (DB, JWT, mail).
`FRONTEND_BASE_URL` is set automatically from each target's URL (the `.env`
is rendered per target).

## Verifying

After a `dev` merge, the job smoke-checks `http://127.0.0.1:8080/api/v1/health`
on each VM and that target's URL publicly. The endpoint is public and answers
`{"status":"UP"}`; check it by hand with:

```bash
curl https://<ip>.sslip.io/api/v1/health
```

The job fails if any configured target fails to deploy or does not answer the
health check within a minute; it is skipped (and passes) only when no target
is configured at all. SSH runs in batch mode with connect and keep-alive
timeouts, and the job has a 20-minute limit, so an unreachable or stuck VM
fails the job instead of holding the runner for an hour. The environment URL
in GitLab points at the cloud (public) URL.
