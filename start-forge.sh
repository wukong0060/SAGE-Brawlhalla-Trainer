#!/usr/bin/env bash
# ============================================================================
# FORGE launcher (macOS / Linux) - v11.1.0 Launch Gate
#
# Requirements: Node.js 20+. The Windows twin of this script is START-FORGE.cmd
# and both follow the same steps: check Node, install on first run, build on
# first run (or with --rebuild), then start the local server.
#
# Usage:  bash start-forge.sh [--rebuild]
# ============================================================================
set -u
cd "$(dirname "$0")"

log() { printf '[FORGE] %s\n' "$1"; }

if ! command -v node >/dev/null 2>&1; then
  log "Node.js was not found on this machine."
  log "Install Node.js 20 or newer (https://nodejs.org) and run this script again."
  exit 1
fi

NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if [ -z "$NODE_MAJOR" ] || [ "$NODE_MAJOR" -lt 20 ]; then
  log "Node.js 20+ is required; this machine reports major version ${NODE_MAJOR:-unknown}."
  log "Update Node.js and run this script again."
  exit 1
fi

if [ "${1:-}" = "--rebuild" ]; then
  log "--rebuild passed: rebuilding the production bundle."
  if ! npm run build; then
    log "Build failed. Read the error above; the app was not started."
    exit 1
  fi
else
  if [ ! -d node_modules ]; then
    log "First run: installing dependencies. This needs internet once."
    if ! npm install --no-audit --no-fund; then
      log "Dependency install failed. Read the error above and run this script again."
      exit 1
    fi
  fi
  if [ ! -f dist/index.html ]; then
    log "First run: building the production bundle."
    if ! npm run build; then
      log "Build failed. Read the error above; the app was not started."
      exit 1
    fi
  fi
fi

log "Starting the local Forge server. Keep this terminal open while you play/study."
log "Press Ctrl+C to stop Forge."
exec node server.mjs
