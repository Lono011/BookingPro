$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
foreach ($task in @('lint','typecheck','test','build')) {
    npm run $task
    if ($LASTEXITCODE -ne 0) { throw "Verification failed: $task" }
}
Write-Host 'All verification steps passed.'
