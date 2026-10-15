# Restore a PeerWork database dump into the local Docker MySQL.
#
# If Docker Desktop is too heavy for your machine, use
# restore-local-db-nodocker.ps1 instead (native MySQL Server).
#
# One-time local setup (run from the repo root):
#   1. Unzip your dump next to this repo so that ./Dump20261014/*.sql exists.
#      The dump itself is NEVER committed (see .gitignore) - it contains
#      real user rows from the shared DEVINT database.
#   2. .\scripts\restore-local-db.ps1
#   3. cd backend; mvn spring-boot:run   (no DB env vars needed)
#
# What it does:
#   - Starts MySQL 8 + Mailpit via docker-compose.dev.yml.
#   - Imports every table from the dump, rewriting the database name
#     CSCI5308_3_DEVINT -> peerwork so it matches the backend defaults.
#   - Repairs the Flyway history: the dump's history was recorded by a
#     DIFFERENT V2 migration (postings/applications) than the backend's
#     current V2 (password_reset_tokens), so restoring it verbatim makes
#     Flyway fail validation. The script drops the divergent rows and
#     records a Flyway BASELINE at V1 (the format Flyway itself writes),
#     so Flyway accepts the existing schema and applies V2
#     (password_reset_tokens) on first start. No checksum surgery, no
#     extra Spring profile to remember.
#   - The extra tables from the dump (postings, applications, profiles,
#     skills, interests, notifications, ...) stay in the DB unmanaged by
#     Flyway. When those modules land their migrations, they must account
#     for the tables already existing (e.g. CREATE TABLE IF NOT EXISTS).
# Re-running is safe: dump tables are dropped/recreated, and the history
# repair only removes the divergent rows, never a correctly applied one.

param(
    [string]$DumpDir = "Dump20261014"
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

if (-not (Test-Path $DumpDir)) {
    Write-Error "Dump folder '$DumpDir' not found. Unzip Dump20261014.zip into the repo root first."
    exit 1
}

# 0. Docker must be running.
docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker is not running. Start Docker Desktop and try again."
    exit 1
}

# 1. Start MySQL + Mailpit.
docker compose -f docker-compose.dev.yml up -d

# 2. Wait for MySQL to accept connections.
Write-Host "Waiting for MySQL..."
$deadline = (Get-Date).AddSeconds(120)
while ((Get-Date) -lt $deadline) {
    docker exec peerwork-mysql mysqladmin ping -h localhost -u root -prootpass --silent *> $null
    if ($LASTEXITCODE -eq 0) { break }
    Start-Sleep -Seconds 3
}
docker exec peerwork-mysql mysqladmin ping -h localhost -u root -prootpass --silent *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Error "MySQL did not become ready in 120s. Check 'docker logs peerwork-mysql'."
    exit 1
}

# 3. Concatenate every dump file except the Flyway history, rewriting the
#    database name so the dump lands in `peerwork` (backend default).
$combined = "SET FOREIGN_KEY_CHECKS=0;`n"
Get-ChildItem -Path $DumpDir -Filter *.sql | Where-Object { $_.Name -notmatch 'flyway_schema_history' } | Sort-Object Name | ForEach-Object {
    $content = [System.IO.File]::ReadAllText($_.FullName)
    $combined += $content.Replace("CSCI5308_3_DEVINT", "peerwork")
    $combined += "`n"
}
$combined += "SET FOREIGN_KEY_CHECKS=1;`n"
$tmpFile = Join-Path $env:TEMP "peerwork-restore.sql"
[System.IO.File]::WriteAllText($tmpFile, $combined, [System.Text.UTF8Encoding]::new($false))
docker cp $tmpFile peerwork-mysql:/tmp/peerwork-restore.sql
docker exec peerwork-mysql sh -c "mysql -u root -prootpass < /tmp/peerwork-restore.sql"

# 4. Repair the Flyway history (see header comment). Only the divergent rows
#    are removed; a correctly applied V2 (password_reset_tokens) is kept.
$historySql = @"
USE peerwork;
CREATE TABLE IF NOT EXISTS flyway_schema_history (
  installed_rank int(11) NOT NULL,
  version varchar(50) DEFAULT NULL,
  description varchar(200) NOT NULL,
  type varchar(20) NOT NULL,
  script varchar(1000) NOT NULL,
  checksum int(11) DEFAULT NULL,
  installed_by varchar(100) NOT NULL,
  installed_on timestamp NOT NULL DEFAULT current_timestamp(),
  execution_time int(11) NOT NULL,
  success tinyint(1) NOT NULL,
  PRIMARY KEY (installed_rank),
  KEY flyway_schema_history_s_idx (success)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
DELETE FROM flyway_schema_history WHERE script = 'V2__create_postings_and_applications_tables.sql';
DELETE FROM flyway_schema_history WHERE version = '1' AND type = 'SQL';
INSERT IGNORE INTO flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success)
VALUES (1, '1', '<< Flyway Baseline >>', 'BASELINE', '<< Flyway Baseline >>', NULL, 'peerwork', NOW(), 0, 1);
"@
$historyFile = Join-Path $env:TEMP "peerwork-history.sql"
[System.IO.File]::WriteAllText($historyFile, $historySql, [System.Text.UTF8Encoding]::new($false))
docker cp $historyFile peerwork-mysql:/tmp/peerwork-history.sql
docker exec peerwork-mysql sh -c "mysql -u root -prootpass < /tmp/peerwork-history.sql"

# 5. Verify: list tables + Flyway history (metadata only, no user data).
docker exec peerwork-mysql mysql -u root -prootpass -e "USE peerwork; SHOW TABLES; SELECT version, description, type, success FROM flyway_schema_history ORDER BY installed_rank;"

Write-Host ""
Write-Host "Done. Start the backend with:  cd backend; mvn spring-boot:run"
Write-Host "Mailpit inbox (verification emails): http://localhost:8025"
Write-Host "If the backend reports 'Access denied', set `$env:DB_PASSWORD = 'peerwork' in the same PowerShell window and rerun."
