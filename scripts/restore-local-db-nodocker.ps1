# Restore a PeerWork database dump into a LOCAL MySQL Server (no Docker).
#
# For older machines where Docker Desktop + VS Code together is too heavy.
# MySQL Server runs as a native Windows service and uses far less RAM.
#
# Prerequisites (one-time):
#   1. Install MySQL Server 8.0 via MySQL Installer for Windows
#      (https://dev.mysql.com/downloads/installer/ — choose "Server only").
#      Set a root password and keep it. Make sure the `mysql` command works
#      in PowerShell (the installer adds C:\Program Files\MySQL\MySQL Server 8.0\bin
#      to PATH; if not, add it manually or pass -MysqlBin).
#   2. Unzip your dump so ./Dump20261014/*.sql exists (never committed).
#   3. Download the Mailpit binary (https://github.com/axllent/mailpit/releases,
#      mailpit-windows-amd64.exe) and run it for local mail (:1025 / :8025).
#
# Usage (from the repo root):
#   .\scripts\restore-local-db-nodocker.ps1
#   # you will be prompted for the MySQL root password
#   cd backend; mvn spring-boot:run
#
# What it does: same as restore-local-db.ps1, but against the local
# MySQL Server instead of Docker — creates the peerwork DB + user,
# imports the dump (DB name rewritten CSCI5308_3_DEVINT -> peerwork),
# repairs the Flyway history with a BASELINE at V1 (see the Docker
# script's header for why), and verifies.
# Re-running is safe.

param(
    [string]$DumpDir = "Dump20261014",
    [string]$MysqlBin = "",
    [string]$MysqlHost = "localhost",
    [string]$MysqlUser = "root",
    [SecureString]$RootPassword
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

if (-not (Test-Path $DumpDir)) {
    Write-Error "Dump folder '$DumpDir' not found. Unzip Dump20261014.zip first."
    exit 1
}

# Locate the mysql client.
$mysql = $null
if ($MysqlBin -ne "") { $mysql = Join-Path $MysqlBin "mysql.exe" }
if (-not $mysql -or -not (Test-Path $mysql)) {
    $cmd = Get-Command mysql -ErrorAction SilentlyContinue
    if ($cmd) { $mysql = $cmd.Source }
}
if (-not $mysql) {
    Write-Error "mysql client not found. Add 'C:\Program Files\MySQL\MySQL Server 8.0\bin' to PATH, or pass -MysqlBin 'C:\Program Files\MySQL\MySQL Server 8.0\bin'."
    exit 1
}

# Root password: prompt once, keep it in this process only (MYSQL_PWD).
if (-not $RootPassword) {
    $RootPassword = Read-Host "MySQL root password" -AsSecureString
}
$plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($RootPassword))
$env:MYSQL_PWD = $plain

function Invoke-Mysql($Sql) {
    & $mysql -h $MysqlHost -u $MysqlUser -e $Sql
    if ($LASTEXITCODE -ne 0) { throw "mysql failed: $Sql" }
}

try {
    # 1. Create DB + user (ALTER makes re-runs reset the password to match
    #    the backend default, even if the user already existed).
    Invoke-Mysql "CREATE DATABASE IF NOT EXISTS peerwork CHARACTER SET utf8mb4;"
    Invoke-Mysql "CREATE USER IF NOT EXISTS 'peerwork'@'localhost' IDENTIFIED BY 'peerwork';"
    Invoke-Mysql "ALTER USER 'peerwork'@'localhost' IDENTIFIED BY 'peerwork';"
    Invoke-Mysql "GRANT ALL PRIVILEGES ON peerwork.* TO 'peerwork'@'localhost'; FLUSH PRIVILEGES;"

    # 2. Import dump (excluding Flyway history), rewriting the DB name.
    $combined = "SET FOREIGN_KEY_CHECKS=0;`n"
    Get-ChildItem -Path $DumpDir -Filter *.sql | Where-Object { $_.Name -notmatch 'flyway_schema_history' } | Sort-Object Name | ForEach-Object {
        $content = [System.IO.File]::ReadAllText($_.FullName)
        $combined += $content.Replace("CSCI5308_3_DEVINT", "peerwork")
        $combined += "`n"
    }
    $combined += "SET FOREIGN_KEY_CHECKS=1;`n"
    $tmpFile = Join-Path $env:TEMP "peerwork-restore.sql"
    [System.IO.File]::WriteAllText($tmpFile, $combined, [System.Text.UTF8Encoding]::new($false))
    & $mysql -h $MysqlHost -u $MysqlUser -e "SOURCE $($tmpFile -replace '\\','/')"
    if ($LASTEXITCODE -ne 0) { throw "dump import failed" }

    # 3. Repair Flyway history (same as the Docker script).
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
    & $mysql -h $MysqlHost -u $MysqlUser -e "SOURCE $($historyFile -replace '\\','/')"
    if ($LASTEXITCODE -ne 0) { throw "Flyway history repair failed" }

    # 4. Verify.
    & $mysql -h $MysqlHost -u $MysqlUser -e "USE peerwork; SHOW TABLES; SELECT version, description, type, success FROM flyway_schema_history ORDER BY installed_rank;"

    Write-Host ""
    Write-Host "Done. Start the backend with:  cd backend; mvn spring-boot:run"
    Write-Host "Mailpit inbox (verification emails): http://localhost:8025  (run mailpit.exe)"
    Write-Host "Tip: stop the MySQL80 service in Windows Services when you are not developing, to free RAM."
} finally {
    $env:MYSQL_PWD = $null
}
