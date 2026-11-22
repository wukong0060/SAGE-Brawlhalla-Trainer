<#
.SYNOPSIS
  Build SAGE FORGE, push its source files, and publish a GitHub testing Release.
.DESCRIPTION
  Requires Git for Windows, GitHub CLI (gh), gh auth login, Node.js and npm.
  The source publisher copies normal repository files to the feature branch.
  A ZIP containing the source plus the built dist/ app is created under
  release-assets/ and uploaded as a GitHub Release asset (never committed).
#>
[CmdletBinding()]
param(
    [string]$ReleaseTag = 'v9.5.2',
    [string]$ReleaseTitle = 'SAGE FORGE v9.5.2 — Vite code-split launcher hotfix',
    [string]$Repository = 'wukong0060/SAGE-Brawlhalla-Trainer',
    [string]$Branch = 'feat/sage-forge-v9.5.2-release-ready',
    [switch]$RunChecks,
    [switch]$StableRelease
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($PSScriptRoot)
$sourcePublisher = Join-Path $root 'PUSH-SAGE-FORGE-SOURCE.ps1'
$notes = Join-Path $root 'docs\RELEASE_NOTES_v9.5.2.md'
$validator = Join-Path $root 'scripts\validate-vite-bundle.mjs'
$npm = Get-Command 'npm.cmd' -ErrorAction SilentlyContinue
if (-not $npm) { $npm = Get-Command 'npm' -ErrorAction SilentlyContinue }
$node = Get-Command 'node.exe' -ErrorAction SilentlyContinue
if (-not $node) { $node = Get-Command 'node' -ErrorAction SilentlyContinue }
$tempStage = $null
function Invoke-Native {
    param([string]$Executable, [string[]]$Arguments, [string]$Label)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Label failed with exit code $LASTEXITCODE." }
}
try {
    if (-not (Test-Path (Join-Path $root 'package.json')) -or -not (Test-Path (Join-Path $root 'src'))) {
        throw 'Run this script from the root of the complete extracted SAGE FORGE source tree.'
    }
    if (-not (Test-Path $sourcePublisher)) { throw 'PUSH-SAGE-FORGE-SOURCE.ps1 is missing.' }
    if (-not (Test-Path $notes)) { throw 'docs\RELEASE_NOTES_v9.5.2.md is missing.' }
    if (-not (Test-Path $validator)) { throw 'scripts\validate-vite-bundle.mjs is missing.' }
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Install Git for Windows first.' }
    if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'Install GitHub CLI from https://cli.github.com/.' }
    if (-not $node -or -not $npm) { throw 'Node.js and npm are required. Run START-SAGE-FORGE.cmd first.' }
    Write-Host '[SAGE FORGE] Checking GitHub CLI authentication...' -ForegroundColor Cyan
    Invoke-Native 'gh' @('auth','status') 'GitHub CLI authentication check'
    Push-Location $root
    try {
        if (-not (Test-Path (Join-Path $root 'node_modules\vite\bin\vite.js'))) {
            Write-Host '[SAGE FORGE] Installing locked Node dependencies...' -ForegroundColor Cyan
            Invoke-Native $npm.Source @('ci','--no-audit','--no-fund') 'npm ci'
        }
        if ($RunChecks) {
            Write-Host '[SAGE FORGE] Running the complete project checks...' -ForegroundColor Cyan
            Invoke-Native $npm.Source @('run','check') 'npm run check'
            $python = Get-Command 'python.exe' -ErrorAction SilentlyContinue
            if (-not $python) { $python = Get-Command 'python' -ErrorAction SilentlyContinue }
            if ($python) { Invoke-Native $python.Source @('-m','pytest','-q','backend/tests') 'Python backend tests' }
        }
        Write-Host '[SAGE FORGE] Building the production webapp...' -ForegroundColor Cyan
        Invoke-Native $npm.Source @('run','build') 'npm run build'
        Write-Host '[SAGE FORGE] Validating the complete code-split Vite bundle...' -ForegroundColor Cyan
        Invoke-Native $node.Source @($validator,'dist') 'Vite bundle graph validation'
    }
    finally { Pop-Location }

    $assetDirectory = Join-Path $root 'release-assets'
    New-Item -ItemType Directory -Path $assetDirectory -Force | Out-Null
    $safeTag = $ReleaseTag -replace '[^A-Za-z0-9._-]', '_'
    $zipName = "SAGE-FORGE-$safeTag-windows-test.zip"
    $zipPath = Join-Path $assetDirectory $zipName
    $checksumPath = "$zipPath.sha256"
    $tempStage = Join-Path ([IO.Path]::GetTempPath()) ('sage-forge-release-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $tempStage -Force | Out-Null

    Write-Host '[SAGE FORGE] Packaging source and compiled webapp...' -ForegroundColor Cyan
    $excludeDirs = @('.git','node_modules','dist','.venv','__pycache__','.pytest_cache','.forge-runtime','target','coverage','.cache','release-assets')
    $excludeFiles = @('.env','.env.*','*.zip','*.7z','*.rar','*.pyc','*.pyo','*.log','*.replay','*.tmp')
    $copyArgs = @($root,$tempStage,'/E','/R:2','/W:1','/NFL','/NDL','/NP','/NJH','/NJS')
    foreach ($dir in $excludeDirs) { $copyArgs += @('/XD',(Join-Path $root $dir)) }
    foreach ($file in $excludeFiles) { $copyArgs += @('/XF',$file) }
    & robocopy @copyArgs
    if ($LASTEXITCODE -ge 8) { throw "Release source staging failed with robocopy exit code $LASTEXITCODE." }
    # Keep the synthetic fixture required by the replay-parser regression suite;
    # all user replay recordings remain excluded by the *.replay filter above.
    $syntheticFixture = Join-Path $root 'tests\fixtures\synthetic-format271.replay'
    if (Test-Path $syntheticFixture -PathType Leaf) {
        $fixtureDirectory = Join-Path $tempStage 'tests\fixtures'
        New-Item -ItemType Directory -Path $fixtureDirectory -Force | Out-Null
        Copy-Item -Path $syntheticFixture -Destination (Join-Path $fixtureDirectory 'synthetic-format271.replay') -Force
    }
    # Keep the non-secret environment template required by the sidecar setup test.
    $safeEnvExample = Join-Path $root 'backend\.env.example'
    if (Test-Path $safeEnvExample -PathType Leaf) {
        $backendDirectory = Join-Path $tempStage 'backend'
        New-Item -ItemType Directory -Path $backendDirectory -Force | Out-Null
        Copy-Item -Path $safeEnvExample -Destination (Join-Path $backendDirectory '.env.example') -Force
    }
    Copy-Item -Path (Join-Path $root 'dist') -Destination (Join-Path $tempStage 'dist') -Recurse -Force
    if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
    if (Test-Path $checksumPath) { Remove-Item $checksumPath -Force }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory($tempStage,$zipPath,[System.IO.Compression.CompressionLevel]::Optimal,$false)
    $hash = (Get-FileHash -Path $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
    Set-Content -Path $checksumPath -Value "$hash  $zipName" -Encoding ascii

    Write-Host '[SAGE FORGE] Pushing ordinary source files to the feature branch...' -ForegroundColor Cyan
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $sourcePublisher -Branch $Branch -CommitMessage "Import complete SAGE FORGE $($ReleaseTag.TrimStart('v')) source tree"
    if ($LASTEXITCODE -ne 0) { throw 'Source upload failed; GitHub Release was not created.' }

    $exists = $false
    & gh release view $ReleaseTag --repo $Repository *> $null
    if ($LASTEXITCODE -eq 0) { $exists = $true }
    if ($exists) {
        Invoke-Native 'gh' @('release','edit',$ReleaseTag,'--repo',$Repository,'--title',$ReleaseTitle,'--notes-file',$notes) 'GitHub Release update'
        Invoke-Native 'gh' @('release','upload',$ReleaseTag,$zipPath,$checksumPath,'--repo',$Repository,'--clobber') 'GitHub Release asset upload'
    }
    else {
        $releaseArgs = @('release','create',$ReleaseTag,$zipPath,$checksumPath,'--repo',$Repository,'--target',$Branch,'--title',$ReleaseTitle,'--notes-file',$notes)
        if (-not $StableRelease) { $releaseArgs += '--prerelease' }
        Invoke-Native 'gh' $releaseArgs 'GitHub Release creation'
    }

    Write-Host 'SAGE FORGE GitHub testing Release published:' -ForegroundColor Green
    Write-Host "https://github.com/$Repository/releases/tag/$ReleaseTag" -ForegroundColor Green
    Write-Host "Asset: $zipPath" -ForegroundColor Green
    Write-Host "SHA-256: $hash" -ForegroundColor DarkGray
    Write-Host 'The ZIP was uploaded as a Release asset only; it was not committed to Git history.' -ForegroundColor DarkGray
}
catch {
    Write-Host "GitHub publishing failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'No force-push was performed. If source upload succeeded but release creation failed, inspect the feature branch before retrying.' -ForegroundColor Yellow
    exit 1
}
finally {
    if ($tempStage -and (Test-Path $tempStage)) { Remove-Item $tempStage -Recurse -Force -ErrorAction SilentlyContinue }
}
