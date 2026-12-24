SAGE FORGE — how to start (v16.0.0)

WINDOWS — the real launcher:
  Double-click FORGE-Launcher.exe.
  - No Node.js install and no download needed: the official portable runtime ships in runtime\node.exe (SHA-256 verified at packaging time).
  - Forge starts as a hidden local server and the workspace opens in your browser.
  - The tray icon (near the clock) keeps Forge running: Open Workspace / Open Log / Exit.
  - Closing the window minimizes to the tray; Exit stops the server cleanly.

Fallbacks (also kept for macOS/Linux):
  START-FORGE.cmd (Windows console) and start-forge.sh (macOS/Linux) still work:
  they need a system Node.js 20+ and run npm install + build on first start.

Privacy: everything runs locally on 127.0.0.1. No telemetry, no background services.
