# Builds the native BrawlhallaProbe console tool.
# Windows host + .NET 8 SDK required — FORGE's own release pipeline does NOT
# build this file; the owner compiles it when they want the C# probe lane.
$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot
dotnet build -c Release
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host ""
Write-Host "Built: $PSScriptRoot\bin\Release\net8.0\BrawlhallaProbe.exe"
Write-Host 'Run:   BrawlhallaProbe            (standard install search)'
Write-Host '       BrawlhallaProbe --path X   (validate one executable)'
