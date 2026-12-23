param([switch]$Install)
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$lines=@("# Local benchmark", "Run: $(Get-Date -Format o)", "Node: $(node -v)")
if ($Install) {
    $time=Measure-Command { npm ci | Out-Host; if ($LASTEXITCODE -ne 0) { throw 'Install failed' } }
    $lines+="Install seconds: $($time.TotalSeconds)"
}
for ($i=1; $i -le 2; $i++) {
    $time=Measure-Command { npm run build | Out-Host; if ($LASTEXITCODE -ne 0) { throw 'Build failed' } }
    $lines+="Build ${i} seconds: $($time.TotalSeconds)"
}
$lines+='Peak process memory: not measured.'
New-Item -ItemType Directory -Force data | Out-Null
$lines | Set-Content data/benchmark.md
Write-Host 'Saved data/benchmark.md (not committed).'
