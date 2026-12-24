@echo off
setlocal
title FORGE - SAGE Brawlhalla Coach (local workspace)
cd /d "%~dp0"

rem ============================================================================
rem FORGE launcher (Windows) - v11.1.0 Launch Gate
rem
rem Requirements: Node.js 20 or newer. No Python is needed for this browser
rem launch path; the Python sidecar is optional AI homework and not required.
rem
rem What it does, in order:
rem   1. checks Node.js is installed (clear message if not);
rem   2. checks the Node major version is >= 20;
rem   3. installs dependencies on the first run only (node_modules missing);
rem   4. builds the production bundle on the first run only (dist\index.html
rem      missing) or whenever you pass --rebuild;
rem   5. starts the local server. Without a PORT set, Forge probes 4173 and
rem      scans forward to 4189 if it is occupied, printing the reason.
rem
rem The launcher never deletes anything, never modifies game files, never
rem touches the network beyond npm install on the first run.
rem ============================================================================

where node >nul 2>nul
if errorlevel 1 (
  echo [FORGE] Node.js was not found on this machine.
  echo [FORGE] Install Node.js 20 or newer from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

for /f "delims=" %%i in ('node -p "Number(process.versions.node.split('.')[0])"') do set NODE_MAJOR=%%i
if not defined NODE_MAJOR (
  echo [FORGE] Could not read the Node.js version. Reinstall Node.js 20+ and try again.
  pause
  exit /b 1
)
if %NODE_MAJOR% LSS 20 (
  echo [FORGE] Node.js 20+ is required; this machine reports major version %NODE_MAJOR%.
  echo [FORGE] Update Node.js from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if "%~1"=="--rebuild" (
  echo [FORGE] --rebuild passed: rebuilding the production bundle.
  call npm run build
  if errorlevel 1 (
    echo [FORGE] Build failed. Read the error above; the app was not started.
    pause
    exit /b 1
  )
) else (
  if not exist "node_modules" (
    echo [FORGE] First run: installing dependencies. This needs internet once.
    call npm install --no-audit --no-fund
    if errorlevel 1 (
      echo [FORGE] Dependency install failed. Read the error above and run this file again.
      pause
      exit /b 1
    )
  )
  if not exist "dist\index.html" (
    echo [FORGE] First run: building the production bundle.
    call npm run build
    if errorlevel 1 (
      echo [FORGE] Build failed. Read the error above; the app was not started.
      pause
      exit /b 1
    )
  )
)

echo [FORGE] Starting the local Forge server. Keep this window open while you play/study.
echo [FORGE] Close this window (or press Ctrl+C) to stop Forge.
node server.mjs
if errorlevel 1 (
  echo [FORGE] The server exited with an error. Read the message above.
  pause
  exit /b 1
)
pause
