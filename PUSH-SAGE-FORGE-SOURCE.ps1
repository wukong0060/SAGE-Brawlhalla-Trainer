<#
.SYNOPSIS
  Push the complete extracted SAGE FORGE source tree to its GitHub feature branch.
.DESCRIPTION
  Run from the root of the complete extracted project. Requires Git for Windows
  authenticated to GitHub. Copies normal files (not a ZIP), excludes secrets,
  caches, local replays, dependencies, generated output and release-assets/.
  It never force-pushes and never updates main.
#>
[CmdletBinding()]
param(
  [string]$RepositoryUrl = 'https://github.com/wukong0060/SAGE-Brawlhalla-Trainer.git',
  [string]$Branch = 'feat/sage-forge-v9.5.2-release-ready',
  [string]$CommitMessage = 'Import complete SAGE FORGE v9.5.2 source tree'
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$SourceRoot = [IO.Path]::GetFullPath($PSScriptRoot)
$TempRoot = Join-Path ([IO.Path]::GetTempPath()) ('sage-forge-publish-' + [Guid]::NewGuid().ToString('N'))
$CloneRoot = Join-Path $TempRoot 'repo'
function Invoke-Git {
  param([string[]]$GitArgs, [string]$Label)
  & git @GitArgs
  if ($LASTEXITCODE -ne 0) { throw "$Label failed with exit code $LASTEXITCODE." }
}
try {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git for Windows is required. Install it from https://git-scm.com/download/win.' }
  if (-not (Test-Path (Join-Path $SourceRoot 'package.json')) -or -not (Test-Path (Join-Path $SourceRoot 'src'))) {
    throw 'Run this script from the root of the complete extracted SAGE FORGE source tree (package.json and src/ must exist).'
  }
  $name = (& git config --get user.name 2>$null | Out-String).Trim()
  $email = (& git config --get user.email 2>$null | Out-String).Trim()
  if ([string]::IsNullOrWhiteSpace($name) -or [string]::IsNullOrWhiteSpace($email)) { throw 'Set git config user.name and user.email before publishing.' }
  New-Item -ItemType Directory -Path $TempRoot -Force | Out-Null
  Invoke-Git @('clone','--branch','main','--single-branch',$RepositoryUrl,$CloneRoot) 'Repository clone'
  Push-Location $CloneRoot
  try {
    & git fetch origin $Branch 2>$null
    if ($LASTEXITCODE -eq 0) { Invoke-Git @('checkout','-B',$Branch,"origin/$Branch") 'Feature branch checkout' }
    else { Invoke-Git @('checkout','-b',$Branch) 'Feature branch creation' }
    $excludeDirs = @('.git','node_modules','dist','.venv','__pycache__','.pytest_cache','.forge-runtime','target','coverage','.cache','release-assets')
    $excludeFiles = @('.env','.env.*','*.zip','*.7z','*.rar','*.pyc','*.pyo','*.log','*.replay','*.tmp')
    $copyArgs = @($SourceRoot,$CloneRoot,'/E','/COPY:DAT','/DCOPY:DAT','/R:2','/W:1','/NFL','/NDL','/NP','/NJH','/NJS')
    foreach ($dir in $excludeDirs) { $copyArgs += @('/XD',(Join-Path $SourceRoot $dir)) }
    foreach ($file in $excludeFiles) { $copyArgs += @('/XF',$file) }
    & robocopy @copyArgs
    if ($LASTEXITCODE -ge 8) { throw "Robocopy failed with exit code $LASTEXITCODE." }
    # Preserve the Forge-authored synthetic parser fixture; personal recordings stay excluded.
    $syntheticFixture = Join-Path $SourceRoot 'tests\fixtures\synthetic-format271.replay'
    if (Test-Path $syntheticFixture -PathType Leaf) {
      $fixtureDirectory = Join-Path $CloneRoot 'tests\fixtures'
      New-Item -ItemType Directory -Path $fixtureDirectory -Force | Out-Null
      Copy-Item -Path $syntheticFixture -Destination (Join-Path $fixtureDirectory 'synthetic-format271.replay') -Force
    }
    # Keep the safe sidecar template; all populated .env files remain excluded.
    $safeEnvExample = Join-Path $SourceRoot 'backend\.env.example'
    if (Test-Path $safeEnvExample -PathType Leaf) {
      $backendDirectory = Join-Path $CloneRoot 'backend'
      New-Item -ItemType Directory -Path $backendDirectory -Force | Out-Null
      Copy-Item -Path $safeEnvExample -Destination (Join-Path $backendDirectory '.env.example') -Force
    }
    $ignore = Join-Path $CloneRoot '.gitignore'
    $rules = @('.env','.env.*','!.env.example','node_modules/','dist/','.venv/','__pycache__/','.pytest_cache/','.forge-runtime/','target/','release-assets/','*.log','*.replay','!tests/fixtures/synthetic-format271.replay','*.zip','*.7z','*.rar')
    $existing = if (Test-Path $ignore) { Get-Content $ignore } else { @() }
    Set-Content -Path $ignore -Value @($existing + $rules | Select-Object -Unique) -Encoding UTF8
    Invoke-Git @('add','--all') 'Git staging'
    & git diff --cached --quiet
    if ($LASTEXITCODE -eq 0) { Write-Host 'No source changes to publish.' -ForegroundColor Yellow }
    else {
      Invoke-Git @('commit','-m',$CommitMessage) 'Git commit'
      Invoke-Git @('push','--set-upstream','origin',$Branch) 'Git push'
    }
  } finally { Pop-Location }
  Write-Host "Source branch: $Branch" -ForegroundColor Green
  Write-Host 'The release ZIP is excluded from Git history and is uploaded only as a Release asset.' -ForegroundColor DarkGray
  Write-Host "Pull request: https://github.com/wukong0060/SAGE-Brawlhalla-Trainer/pull/1" -ForegroundColor Green
} catch {
  Write-Host "SAGE FORGE source publish failed: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host 'No force-push and no update to main was attempted.' -ForegroundColor Yellow
  exit 1
} finally {
  if (Test-Path $TempRoot) { Remove-Item $TempRoot -Recurse -Force -ErrorAction SilentlyContinue }
}