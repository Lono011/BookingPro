$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
foreach ($cmd in @('node','npm','git')) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { throw "$cmd missing. Install it first." }
}
$version = [int]((node -v).TrimStart('v').Split('.')[0])
if ($version -lt 24) { throw 'Node.js 24+ required.' }
npm ci
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
npm run setup:local
if ($LASTEXITCODE -ne 0) { throw 'Local setup failed.' }
Write-Host 'Ready. Run npm run dev; admin password is in .env.local.'
