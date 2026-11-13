<#
.SYNOPSIS
  Publish the complete extracted SAGE FORGE source tree as normal Git files.
.DESCRIPTION
  Run this from the root of a COMPLETE extracted SAGE FORGE project directory.
  The script clones the repository, checks out the import branch, copies source
  files (not ZIPs), excludes secrets/caches/build output, then commits and pushes.
  It never force-pushes and never merges into main.
#>
[CmdletBinding()]
param(
    [string]$RepositoryUrl = 'https://github.com/wukong0060/SAGE-Brawlhalla-Trainer.git',
    [string]$Branch = 'feat/sage-forge-v9.5.1-source-import',
    [string]$CommitMessage = 'Import complete SAGE FORGE v9.5.1 source tree'
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$SourceRoot = [IO.Path]::GetFullPath($PSScriptRoot)
$TempRoot = Join-Path ([IO.Path]::GetTempPath()) ('sage-forge-github-' + [Guid]::NewGuid().ToString('N'))
$CloneRoot = Join-Path $TempRoot 'repo'

function Invoke-Git {
    param([string[]]$GitArgs, [string]$Label)
    & git @GitArgs
    if ($LASTEXITCODE -ne 0) { throw "$Label failed with exit code $LASTEXITCODE." }
}

try {
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        throw 'Git for Windows is required. Install it from https://git-scm.com/download/win and rerun.'
    }
    if (-not (Test-Path (Join-Path $SourceRoot 'package.json'))) {
        throw 'package.json was not found. Run this script from the root of the complete extracted SAGE FORGE source tree.'
    }
    if (-not (Test-Path (Join-Path $SourceRoot 'src'))) {
        throw 'The src directory is missing. This does not look like a complete SAGE FORGE source tree.'
    }
    $gitName = (& git config --get user.name 2>$null | Out-String).Trim()
    $gitEmail = (& git config --get user.email 2>$null | Out-String).Trim()
    if ([string]::IsNullOrWhiteSpace($gitName) -or [string]::IsNullOrWhiteSpace($gitEmail)) {
        throw 'Configure Git author first with git config --global user.name and git config --global user.email.'
    }

    Write-Host '[SAGE FORGE] Cloning the repository and preparing the import branch...' -ForegroundColor Cyan
    New-Item -ItemType Directory -Path $TempRoot -Force | Out-Null
    Invoke-Git -GitArgs @('clone', '--branch', 'main', '--single-branch', $RepositoryUrl, $CloneRoot) -Label 'Repository clone'
    Push-Location $CloneRoot
    try {
        & git fetch origin $Branch 2>$null
        if ($LASTEXITCODE -eq 0) {
            Invoke-Git -GitArgs @('checkout', '-B', $Branch, "origin/$Branch") -Label 'Import branch checkout'
        } else {
            Invoke-Git -GitArgs @('checkout', '-b', $Branch) -Label 'Import branch creation'
        }

        Write-Host '[SAGE FORGE] Copying source files (ZIP archives and private runtime data are excluded)...' -ForegroundColor Cyan
        $excludeDirs = @(
            '.git', 'node_modules', 'dist', '.venv', '__pycache__', '.pytest_cache',
            '.forge-runtime', 'target', 'coverage', '.cache'
        )
        $excludeFiles = @(
            '.env', '.env.*', '*.zip', '*.7z', '*.rar', '*.pyc', '*.pyo',
            '*.log', '*.replay', '*.tmp'
        )
        $robocopyArgs = @($SourceRoot, $CloneRoot, '/E', '/COPY:DAT', '/DCOPY:DAT', '/R:2', '/W:1', '/NFL', '/NDL', '/NP', '/NJH', '/NJS')
        foreach ($dir in $excludeDirs) { $robocopyArgs += @('/XD', (Join-Path $SourceRoot $dir)) }
        foreach ($file in $excludeFiles) { $robocopyArgs += @('/XF', $file) }
        & robocopy @robocopyArgs
        if ($LASTEXITCODE -ge 8) { throw "Robocopy failed with exit code $LASTEXITCODE." }
        $syntheticReplay = Join-Path $SourceRoot 'tests\fixtures\synthetic-format271.replay'
        if (Test-Path $syntheticReplay) {
            $fixtureTarget = Join-Path $CloneRoot 'tests\fixtures'
            New-Item -ItemType Directory -Path $fixtureTarget -Force | Out-Null
            Copy-Item -Path $syntheticReplay -Destination (Join-Path $fixtureTarget 'synthetic-format271.replay') -Force
        }

        $gitIgnore = Join-Path $CloneRoot '.gitignore'
        $requiredIgnores = @(
            '.env', '.env.*', '!.env.example', 'node_modules/', 'dist/', '.venv/',
            '__pycache__/', '.pytest_cache/', '.forge-runtime/', 'target/', '*.log',
            '*.replay', '*.zip', '*.7z', '*.rar'
        )
        $existing = if (Test-Path $gitIgnore) { Get-Content $gitIgnore } else { @() }
        $combined = @($existing + $requiredIgnores | Select-Object -Unique)
        Set-Content -Path $gitIgnore -Value $combined -Encoding UTF8

        Invoke-Git -GitArgs @('add', '--all') -Label 'Git staging'
        & git diff --cached --quiet
        if ($LASTEXITCODE -eq 0) {
            Write-Host '[SAGE FORGE] No changes to publish; the branch is already current.' -ForegroundColor Yellow
        } else {
            Invoke-Git -GitArgs @('commit', '-m', $CommitMessage) -Label 'Git commit'
            Invoke-Git -GitArgs @('push', '--set-upstream', 'origin', $Branch) -Label 'Git push'
            Write-Host '[SAGE FORGE] Source files pushed successfully.' -ForegroundColor Green
        }
    }
    finally {
        Pop-Location
    }
    Write-Host "Branch: $Branch" -ForegroundColor Green
    Write-Host "Pull request: https://github.com/wukong0060/SAGE-Brawlhalla-Trainer/compare/main...$Branch" -ForegroundColor Green
}
catch {
    Write-Host "Source publish failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'No force-push or update to main was attempted.' -ForegroundColor Yellow
    exit 1
}
finally {
    if (Test-Path $TempRoot) {
        Remove-Item -Path $TempRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}
