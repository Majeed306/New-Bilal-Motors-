$ErrorActionPreference = "Stop"
$serverRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$backupRoot = Join-Path $serverRoot "backups"

if (-not $env:MONGO_URI) {
    $envFile = Join-Path $serverRoot ".env"
    if (Test-Path -LiteralPath $envFile) {
        $match = Select-String -Path $envFile -Pattern '^\s*MONGO_URI\s*=\s*(.*)\s*$' | Select-Object -First 1
        if ($match) {
            $env:MONGO_URI = $match.Matches[0].Groups[1].Value.Trim().Trim('"').Trim("'")
        }
    }
}

if (-not $env:MONGO_URI) { throw "MONGO_URI is not set in the environment or server/.env." }
if (-not (Get-Command mongodump -ErrorAction SilentlyContinue)) { throw "MongoDB Database Tools (mongodump) must be installed and available on PATH." }
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$archivePath = Join-Path $backupRoot "bilal-motors-$stamp.archive.gz"

& mongodump "--uri=$($env:MONGO_URI)" "--archive=$archivePath" --gzip
if ($LASTEXITCODE -ne 0) { throw "mongodump failed with exit code $LASTEXITCODE." }
if (-not (Test-Path -LiteralPath $archivePath) -or (Get-Item -LiteralPath $archivePath).Length -lt 1024) {
    Remove-Item -LiteralPath $archivePath -Force -ErrorAction SilentlyContinue
    throw "The backup archive is missing or unexpectedly small."
}

Write-Output "MongoDB backup completed: $archivePath"
