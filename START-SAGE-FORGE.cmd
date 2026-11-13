@echo off
setlocal
cd /d "%~dp0"
echo.
echo  SAGE FORGE - Windows Webapp Launcher
echo  ------------------------------------
if not exist "%~dp0Make-SAGE-FORGE-WebApp.ps1" (
  echo ERROR: Make-SAGE-FORGE-WebApp.ps1 is missing.
  echo Extract the complete SAGE FORGE ZIP before running this file.
  pause
  exit /b 2
)
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Make-SAGE-FORGE-WebApp.ps1" %*
set "SAGE_EXIT=%ERRORLEVEL%"
if not "%SAGE_EXIT%"=="0" (
  echo.
  echo SAGE FORGE did not start. Review the error above and the .forge-runtime\logs folder.
  pause
)
exit /b %SAGE_EXIT%