<#
.SYNOPSIS
  Runs the Serrian Tide website on Windows.
.EXAMPLE
  .\windows\SerrianTide.ps1 Install -Database "postgresql://ROLE:PASSWORD@127.0.0.1:5432/serrian_tide_claude"
  .\windows\SerrianTide.ps1 Start
  .\windows\SerrianTide.ps1 Stop
  .\windows\SerrianTide.ps1 Check
  .\windows\SerrianTide.ps1 Backup
  .\windows\SerrianTide.ps1 Restore -Name site-20261230205851
  .\windows\SerrianTide.ps1 Update -To upstream/1a2b3c4d
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory, Position = 0)]
  [ValidateSet('Install', 'Start', 'Stop', 'Check', 'Backup', 'Restore', 'Update')]
  [string]$Action,
  [string]$Database,
  [string]$Name,
  [string]$To
)
$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 24 or later from https://nodejs.org, then open a new window.' }
$major = [int]((& node --version).TrimStart('v').Split('.')[0])
if ($major -lt 24) { throw "Node.js 24 or later is needed. This computer has version $major." }

function Invoke-Step([string]$Program, [string[]]$Values) {
  & $Program @Values
  if ($LASTEXITCODE -ne 0) { throw "This step didn't finish: $($Values[0]) $($Values[1])" }
}
Push-Location $project
try {
  # Large builds need room for temporary files, and the system disk is often the smaller one.
  $temporary = Join-Path $project '.local\tmp'
  New-Item -ItemType Directory -Force $temporary | Out-Null
  $env:TEMP = $temporary; $env:TMP = $temporary
  switch ($Action) {
    'Install' {
      Invoke-Step 'npm.cmd' @('ci', '--no-audit', '--no-fund')
      $values = @('tools/site.mjs', 'setup')
      if ($Database) { $values += @('--database', $Database) }
      Invoke-Step 'node' $values
    }
    'Start' { Invoke-Step 'node' @('tools/site.mjs', 'start') }
    'Stop' { Invoke-Step 'node' @('tools/site.mjs', 'stop') }
    'Check' { Invoke-Step 'node' @('tools/site.mjs', 'doctor') }
    'Backup' { Invoke-Step 'node' @('tools/backup.mjs') }
    'Restore' {
      if (-not $Name) { Invoke-Step 'node' @('tools/backup.mjs', 'list'); throw 'Choose one of these with -Name.' }
      if ((Read-Host "Replace the current site with ${Name}? The current database is kept. Type RESTORE BACKUP to continue") -cne 'RESTORE BACKUP') { throw 'Nothing was changed.' }
      Invoke-Step 'node' @('tools/site.mjs', 'stop')
      Invoke-Step 'node' @('tools/backup.mjs', 'restore', $Name, '--confirm', 'RESTORE BACKUP')
      Invoke-Step 'node' @('tools/site.mjs', 'start')
    }
    'Update' {
      $values = @('tools/site.mjs', 'update')
      if ($To) { $values += $To }
      Invoke-Step 'node' $values
    }
  }
} finally { Pop-Location }
