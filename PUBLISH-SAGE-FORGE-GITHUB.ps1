<# Publish SAGE FORGE source as files and create a GitHub prerelease. Requires Git and gh CLI. #>
[CmdletBinding()]
param(
 [string]$ReleaseTag='v9.5.2',
 [string]$ReleaseTitle='SAGE FORGE v9.5.2 — Windows Vite launcher hotfix',
 [string]$ReleaseAsset='',
 [string]$Repository='wukong0060/SAGE-Brawlhalla-Trainer',
 [string]$Branch='feat/sage-forge-v9.5.1-source-import',
 [switch]$RunChecks,
 [switch]$StableRelease
)
Set-StrictMode -Version 2.0
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath($PSScriptRoot)
$sourcePublisher=Join-Path $root 'PUSH-SAGE-FORGE-SOURCE.ps1'
$notes=Join-Path $root 'docs\RELEASE_NOTES_v9.5.2.md'
try {
 if (-not (Test-Path $sourcePublisher)) { throw 'PUSH-SAGE-FORGE-SOURCE.ps1 is missing.' }
 if (-not (Test-Path $notes)) { throw 'docs\RELEASE_NOTES_v9.5.2.md is missing.' }
 if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Install Git for Windows first.' }
 if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'Install GitHub CLI from https://cli.github.com/.' }
 & gh auth status
 if ($LASTEXITCODE -ne 0) { throw 'Run gh auth login before publishing.' }
 $node=Get-Command 'node.exe' -ErrorAction SilentlyContinue
 if (-not $node) { $node=Get-Command 'node' -ErrorAction SilentlyContinue }
 $npm=Get-Command 'npm.cmd' -ErrorAction SilentlyContinue
 if (-not $npm) { $npm=Get-Command 'npm' -ErrorAction SilentlyContinue }
 if (-not $node -or -not $npm) { throw 'Node.js and npm are required. Run the Windows webapp builder first.' }
 Push-Location $root
 try {
   if ($RunChecks) {
     & $npm.Source 'run' 'check'
     if ($LASTEXITCODE -ne 0) { throw 'npm run check failed; source and release were not published.' }
   }
   & $npm.Source 'run' 'build'
   if ($LASTEXITCODE -ne 0) { throw 'npm run build failed; source and release were not published.' }
   & $node.Source 'scripts\\validate-vite-bundle.mjs' 'dist'
   if ($LASTEXITCODE -ne 0) { throw 'Vite bundle validation failed; source and release were not published.' }
 } finally { Pop-Location }
 Write-Host '[SAGE FORGE] Pushing complete source as normal Git files...' -ForegroundColor Cyan
 & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $sourcePublisher -Branch $Branch
 if ($LASTEXITCODE -ne 0) { throw 'Source upload failed; release not created.' }
 $assetArgs=@()
 if (-not [string]::IsNullOrWhiteSpace($ReleaseAsset)) {
   $assetPath=[IO.Path]::GetFullPath($ReleaseAsset)
   if (-not (Test-Path $assetPath -PathType Leaf)) { throw "Release asset not found: $assetPath" }
   $assetArgs += $assetPath
 }
 $exists=$false
 & gh release view $ReleaseTag --repo $Repository *> $null
 if ($LASTEXITCODE -eq 0) { $exists=$true }
 if ($exists) {
   & gh release edit $ReleaseTag --repo $Repository --title $ReleaseTitle --notes-file $notes
   if ($LASTEXITCODE -ne 0) { throw 'Could not update the existing GitHub release.' }
   if ($assetArgs.Count -gt 0) {
     & gh release upload $ReleaseTag @assetArgs --repo $Repository --clobber
     if ($LASTEXITCODE -ne 0) { throw 'Release asset upload failed.' }
   }
 } else {
   $args=@('release','create',$ReleaseTag)+$assetArgs+@('--repo',$Repository,'--target',$Branch,'--title',$ReleaseTitle,'--notes-file',$notes)
   if (-not $StableRelease) { $args += '--prerelease' }
   & gh @args
   if ($LASTEXITCODE -ne 0) { throw 'GitHub release creation failed after source push. Inspect gh release list before retrying.' }
 }
 Write-Host "Release: https://github.com/$Repository/releases/tag/$ReleaseTag" -ForegroundColor Green
 if ($assetArgs.Count -eq 0) { Write-Host 'No ZIP attached; pass -ReleaseAsset <zip path> to attach it to the Release. ZIP is never committed to the repository.' -ForegroundColor Yellow }
} catch {
 Write-Host "GitHub publishing failed: $($_.Exception.Message)" -ForegroundColor Red
 exit 1
}
