<#
.SYNOPSIS
  One-command Windows setup, production build, and local launch for SAGE FORGE.
.DESCRIPTION
  Designed for Windows PowerShell 5.1+ on Windows 10/11. Installs the locked
  Node dependencies with npm ci when needed, runs the Vite production build,
  verifies the complete bundle, then launches the localhost-only Node server.
  An optional Python FastAPI sidecar can be created and started with -WithAIBackend.
  No API keys are requested, saved, or embedded by this script.
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File .\Make-SAGE-FORGE-WebApp.ps1
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File .\Make-SAGE-FORGE-WebApp.ps1 -WithAIBackend
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File .\Make-SAGE-FORGE-WebApp.ps1 -Port 4180 -NoBrowser
#>
[CmdletBinding()]
param(
    [ValidateRange(1024, 65535)]
    [int]$Port = 4173,

    # Installs Node.js LTS through winget only when explicitly requested.
    [switch]$InstallNode,

    # Creates .venv, installs backend/requirements.txt and launches FastAPI.
    [switch]$WithAIBackend,

    # Runs npm run check before the production build. Requires Python on PATH.
    [switch]$RunChecks,

    # Do not open the local webapp in the default browser.
    [switch]$NoBrowser,

    # Re-run npm ci even when the Vite/React dependencies are already present.
    [switch]$ForceInstall
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

$ProjectRoot = [System.IO.Path]::GetFullPath($PSScriptRoot)
$RuntimeRoot = Join-Path $ProjectRoot '.forge-runtime'
$LogRoot = Join-Path $RuntimeRoot 'logs'
$TranscriptPath = Join-Path $LogRoot ('setup-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log')
$TranscriptStarted = $false

function Write-Step {
    param([string]$Message)
    Write-Host "`n[SAGE FORGE] $Message" -ForegroundColor Cyan
}

function Write-Ok {
    param([string]$Message)
    Write-Host "[  OK  ] $Message" -ForegroundColor Green
}

function Write-Warn {
    param([string]$Message)
    Write-Host "[ NOTE ] $Message" -ForegroundColor Yellow
}

function Invoke-NativeChecked {
    param(
        [Parameter(Mandatory = $true)][string]$Executable,
        [Parameter(Mandatory = $true)][string[]]$Arguments,
        [Parameter(Mandatory = $true)][string]$Label
    )
    Push-Location $ProjectRoot
    try {
        & $Executable @Arguments
        $exitCode = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }
    if ($exitCode -ne 0) {
        throw "$Label failed with exit code $exitCode. Review the command output above."
    }
}

function Refresh-ProcessPath {
    $machinePath = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = @($machinePath, $userPath, $env:Path) -join ';'
}

function Get-NodeRuntime {
    $node = Get-Command 'node.exe' -ErrorAction SilentlyContinue
    if (-not $node) { $node = Get-Command 'node' -ErrorAction SilentlyContinue }

    if (-not $node -and $InstallNode) {
        $winget = Get-Command 'winget.exe' -ErrorAction SilentlyContinue
        if (-not $winget) {
            throw 'Node.js is missing and winget is unavailable. Install Node.js 20 or 22 LTS from https://nodejs.org/ and rerun this script.'
        }
        Write-Step 'Installing Node.js LTS using winget (this requires an internet connection and may request installer permission).'
        & $winget.Source install --id OpenJS.NodeJS.LTS --exact --silent --accept-package-agreements --accept-source-agreements
        if ($LASTEXITCODE -ne 0) { throw 'winget could not install Node.js. Install Node.js 20 or 22 LTS manually, then rerun this script.' }
        Refresh-ProcessPath
        $node = Get-Command 'node.exe' -ErrorAction SilentlyContinue
        if (-not $node) { $node = Get-Command 'node' -ErrorAction SilentlyContinue }
    }

    if (-not $node) {
        throw 'Node.js is required. Install Node.js 20 or 22 LTS from https://nodejs.org/ and rerun. Optional: use -InstallNode on a PC with winget.'
    }

    $rawVersion = (& $node.Source --version 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $rawVersion -notmatch '^v?(\d+)\.(\d+)\.(\d+)') {
        throw "Could not read the Node.js version from '$rawVersion'. Reinstall Node.js LTS and try again."
    }
    $major = [int]$Matches[1]
    if (($major -ne 18) -and ($major -ne 20) -and ($major -lt 22)) {
        throw "Node.js $rawVersion is outside this project's Vite engine range. Install Node.js 20 LTS or 22+ LTS (18 is technically accepted but is not recommended)."
    }

    $npm = Get-Command 'npm.cmd' -ErrorAction SilentlyContinue
    if (-not $npm) {
        $nodeDirectory = Split-Path -Parent $node.Source
        $npmCandidate = Join-Path $nodeDirectory 'npm.cmd'
        if (Test-Path $npmCandidate) {
            $npm = [pscustomobject]@{ Source = $npmCandidate }
        }
    }
    if (-not $npm) { throw 'npm.cmd was not found beside Node.js. Repair the Node.js LTS installation and rerun.' }

    return [pscustomobject]@{ Node = $node.Source; Npm = $npm.Source; Version = $rawVersion }
}

function Test-LocalPort {
    param([int]$TestPort)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect('127.0.0.1', $TestPort, $null, $null)
        $connected = $async.AsyncWaitHandle.WaitOne(250)
        if ($connected -and $client.Connected) {
            $client.EndConnect($async)
            return $true
        }
        return $false
    }
    catch { return $false }
    finally { $client.Close() }
}

function Wait-LocalPort {
    param([int]$WaitPort, [int]$TimeoutSeconds = 20)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-LocalPort -TestPort $WaitPort) { return $true }
        Start-Sleep -Milliseconds 400
    }
    return $false
}

function Get-Python311 {
    $launcher = Get-Command 'py.exe' -ErrorAction SilentlyContinue
    if ($launcher) {
        foreach ($selector in @('-3.13', '-3.12', '-3.11')) {
            & $launcher.Source $selector -c 'import sys; print("%s.%s" % (sys.version_info.major, sys.version_info.minor))' 2>$null | Out-Null
            if ($LASTEXITCODE -eq 0) {
                return [pscustomobject]@{ Executable = $launcher.Source; Prefix = @($selector) }
            }
        }
    }

    $python = Get-Command 'python.exe' -ErrorAction SilentlyContinue
    if (-not $python) { $python = Get-Command 'python' -ErrorAction SilentlyContinue }
    if ($python) {
        $versionText = (& $python.Source --version 2>&1 | Out-String).Trim()
        if ($versionText -match 'Python\s+(\d+)\.(\d+)') {
            $pythonMajor = [int]$Matches[1]
            $pythonMinor = [int]$Matches[2]
            if (($pythonMajor -gt 3) -or (($pythonMajor -eq 3) -and ($pythonMinor -ge 11))) {
                return [pscustomobject]@{ Executable = $python.Source; Prefix = @() }
            }
        }
    }
    return $null
}

function Start-PythonSidecar {
    Write-Step 'Preparing the optional Python FastAPI sidecar.'
    $pythonRuntime = Get-Python311
    if (-not $pythonRuntime) {
        throw 'The Python sidecar requires Python 3.11 or newer. Install Python 3.11+ and rerun with -WithAIBackend. The webapp itself can run without the sidecar.'
    }

    $backendPort = 8000
    if (Test-LocalPort -TestPort $backendPort) {
        try {
            $health = Invoke-RestMethod -Uri "http://127.0.0.1:$backendPort/api/ai/status" -Method Get -TimeoutSec 3
            if ($health.status -notin @('unconfigured', 'unavailable', 'configured') -or [string]::IsNullOrWhiteSpace([string]$health.label)) {
                throw 'The service returned an unexpected status payload.'
            }
            Write-Warn "A SAGE FORGE AI sidecar already answers on port $backendPort (status: $($health.status)). Reusing it; no second sidecar was started."
            return
        }
        catch {
            throw "Port $backendPort is already in use, but it did not identify itself as a SAGE FORGE AI sidecar. Close that process or configure it separately before using -WithAIBackend."
        }
    }

    $venv = Join-Path $ProjectRoot '.venv'
    $venvPython = Join-Path $venv 'Scripts\python.exe'
    if (-not (Test-Path $venvPython)) {
        $venvArgs = @($pythonRuntime.Prefix) + @('-m', 'venv', $venv)
        Invoke-NativeChecked -Executable $pythonRuntime.Executable -Arguments $venvArgs -Label 'Python virtual-environment creation'
    }
    if (-not (Test-Path $venvPython)) { throw 'Python virtual-environment creation completed without producing .venv\Scripts\python.exe.' }

    Invoke-NativeChecked -Executable $venvPython -Arguments @('-m', 'pip', 'install', '--disable-pip-version-check', '-r', (Join-Path $ProjectRoot 'backend\requirements.txt')) -Label 'Python backend dependency installation'

    $env:FORGE_BACKEND_PORT = "$backendPort"
    $backendProcess = Start-Process -FilePath $venvPython -ArgumentList @('-m', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', "$backendPort") -WorkingDirectory $ProjectRoot -PassThru -WindowStyle Normal
    if (-not (Wait-LocalPort -WaitPort $backendPort -TimeoutSeconds 25)) {
        if ($backendProcess -and -not $backendProcess.HasExited) { Stop-Process -Id $backendProcess.Id -Force -ErrorAction SilentlyContinue }
        throw 'The Python sidecar did not open port 8000. Check the Python console for startup errors.'
    }
    Write-Ok "Python sidecar is listening on http://127.0.0.1:$backendPort (no AI key is required for deterministic offline mode)."
}

try {
    if ($PSVersionTable.PSVersion.Major -lt 5) {
        throw 'Windows PowerShell 5.1 or newer is required. Open the script with Windows PowerShell, not the legacy PowerShell 2.0 host.'
    }
    if (-not (Test-Path (Join-Path $ProjectRoot 'package.json'))) {
        throw 'package.json was not found beside this script. Extract the complete SAGE FORGE ZIP, then run this file from the project root.'
    }
    if (-not (Test-Path (Join-Path $ProjectRoot 'package-lock.json'))) {
        throw 'package-lock.json is missing. This launcher requires the project lockfile for reproducible npm ci installation.'
    }

    New-Item -ItemType Directory -Path $LogRoot -Force | Out-Null
    try {
        Start-Transcript -Path $TranscriptPath -Append | Out-Null
        $TranscriptStarted = $true
    }
    catch { Write-Warn 'PowerShell transcript logging is unavailable; setup will continue.' }

    Write-Host 'SAGE FORGE — Windows Webapp Builder' -ForegroundColor White
    Write-Host "Project: $ProjectRoot" -ForegroundColor DarkGray

    $runtime = Get-NodeRuntime
    Write-Ok "Node.js $($runtime.Version) detected."

    $viteEntry = Join-Path $ProjectRoot 'node_modules\vite\bin\vite.js'
    $reactPackage = Join-Path $ProjectRoot 'node_modules\react\package.json'
    if ($ForceInstall -or -not (Test-Path $viteEntry) -or -not (Test-Path $reactPackage)) {
        Write-Step 'Installing locked Node dependencies (npm ci). This requires internet access unless npm has the packages cached.'
        Invoke-NativeChecked -Executable $runtime.Npm -Arguments @('ci', '--no-audit', '--no-fund') -Label 'npm ci'
    }
    else {
        Write-Ok 'Locked Node dependencies are already present; skipping npm ci.'
    }

    if ($RunChecks) {
        $pythonForChecks = Get-Command 'python.exe' -ErrorAction SilentlyContinue
        if (-not $pythonForChecks) { $pythonForChecks = Get-Command 'python' -ErrorAction SilentlyContinue }
        if (-not $pythonForChecks) { throw 'The full npm check suite includes Python integrity scripts. Install Python 3 and rerun, or omit -RunChecks to build and launch the webapp.' }
        Write-Step 'Running the complete source-level check suite.'
        Invoke-NativeChecked -Executable $runtime.Npm -Arguments @('run', 'check') -Label 'npm run check'
    }

    Write-Step 'Building the production webapp (static shell + React/Vite workspace).'
    Invoke-NativeChecked -Executable $runtime.Npm -Arguments @('run', 'build') -Label 'npm run build'

    $distRoot = Join-Path $ProjectRoot 'dist'
    $bundleValidator = Join-Path $ProjectRoot 'scripts\validate-vite-bundle.mjs'
    if (-not (Test-Path (Join-Path $distRoot 'index.html'))) {
        throw 'Build did not produce dist\index.html. The webapp will not be launched.'
    }
    if (-not (Test-Path $bundleValidator)) {
        throw 'scripts\validate-vite-bundle.mjs is missing. Cannot validate the React/Vite production output.'
    }
    Write-Step 'Validating the Vite entrypoint and its code-split JavaScript chunks.'
    Invoke-NativeChecked -Executable $runtime.Node -Arguments @($bundleValidator, $distRoot) -Label 'React/Vite bundle graph validation'
    Write-Ok 'The React entrypoint, generated chunks, and local module imports are present and consistent.'

    if ($WithAIBackend) { Start-PythonSidecar }

    if (Test-LocalPort -TestPort $Port) {
        try {
            $existing = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 3
            if ($existing.StatusCode -ne 200 -or $existing.Content -notmatch 'SAGE FORGE') {
                throw "Port $Port is occupied by a service that does not identify itself as SAGE FORGE."
            }
            Write-Warn "SAGE FORGE already answers on port $Port; reusing the existing local server."
        }
        catch {
            throw "Port $Port is already occupied. Close the existing process or rerun with -Port $([Math]::Min(65535, $Port + 1))."
        }
    }
    else {
        $oldPort = $env:PORT
        $env:PORT = "$Port"
        try {
            $serverProcess = Start-Process -FilePath $runtime.Node -ArgumentList @('server.mjs') -WorkingDirectory $ProjectRoot -PassThru -WindowStyle Normal
        }
        finally { $env:PORT = $oldPort }
        if (-not (Wait-LocalPort -WaitPort $Port -TimeoutSeconds 20)) {
            if ($serverProcess -and -not $serverProcess.HasExited) { Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue }
            throw "The local Node server did not open port $Port. Check its console for errors."
        }
        Write-Ok "Local Node server started (PID $($serverProcess.Id)). Close its Node console window to stop the webapp."
    }

    $appUrl = "http://127.0.0.1:$Port/"
    try {
        $response = Invoke-WebRequest -Uri $appUrl -UseBasicParsing -TimeoutSec 5
        if ($response.StatusCode -ne 200 -or $response.Content -notmatch 'SAGE FORGE') {
            throw 'The local server responded, but the app document did not pass the SAGE FORGE title check.'
        }
    }
    catch { throw "The webapp did not pass its local HTTP smoke check at $appUrl. $($_.Exception.Message)" }

    if (-not $NoBrowser) {
        Start-Process $appUrl
        Write-Ok 'Opened SAGE FORGE in your default browser.'
    }
    else {
        Write-Ok 'Browser launch was skipped (-NoBrowser).'
    }

    Write-Host "`nSAGE FORGE is available at $appUrl" -ForegroundColor Green
    Write-Host "Setup log: $TranscriptPath" -ForegroundColor DarkGray
    if (-not $WithAIBackend) {
        Write-Host 'Offline/local webapp mode is active. To start the optional Python AI/research sidecar, rerun with -WithAIBackend.' -ForegroundColor DarkGray
    }
    if (-not $RunChecks) {
        Write-Host 'For the full test suite, rerun with -RunChecks after Python 3 is installed.' -ForegroundColor DarkGray
    }
}
catch {
    Write-Host "`nSAGE FORGE setup failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'No production launch was attempted after a failed dependency/build/bundle check.' -ForegroundColor Yellow
    Write-Host 'See https://nodejs.org/ for Node.js 20/22 LTS. Network access is needed for first-time npm/pip dependency installation.' -ForegroundColor DarkGray
    exit 1
}
finally {
    if ($TranscriptStarted) {
        try { Stop-Transcript | Out-Null } catch { }
    }
}