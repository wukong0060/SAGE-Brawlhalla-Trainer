# SAGE FORGE v9.5.2 — Windows Vite code-split launcher hotfix

**Release type:** Testing prerelease / engineering hotfix  
**Date:** 2026-11-14

## User-reported issue

The Windows installation completed npm ci and the production Vite build succeeded. Vite emitted a 36-byte dist/ui/forge-ui.js entrypoint and placed the application in a main runtime chunk plus lazy-loaded workspace chunks. The old PowerShell launcher treated the entrypoint as the entire application and rejected it for being under 10 kB.

## Fix

- The launcher now invokes node scripts/validate-vite-bundle.mjs dist after npm run build.
- The validator confirms dist/index.html loads /ui/forge-ui.js.
- It accepts small entrypoints when the Vite code-split graph is complete.
- It checks generated chunks, aggregate payload thresholds and local static/dynamic ESM imports.
- It fails closed when the HTML wiring, entrypoint, generated chunks or relative imports are missing.

## Verification

- Node tests: 734 passed, 0 failed, 2 skipped (736 total).
- Python backend tests: 76 passed, 1 skipped.
- Asset checks: 70/70 generated SVGs parse.
- Fingerprint parity: 8/8 observations agree.
- Register and prompt inventory checks passed.
- ZIP integrity and clean-extract test suites passed.

The actual Windows test is the user's next step. The GitHub publisher now uses the .NET ZIP API so hidden project files are retained. It preserves the Forge-authored synthetic replay fixture required by the parser test while continuing to exclude personal replay recordings. The earlier Windows output proved npm ci and Vite build succeeded before the obsolete entrypoint-size check failed. This release fixes that check.

## Remaining limits

This hotfix does not certify live AI provider connectivity, external Brawlhalla/Yarralytics integration, replay sample ingestion, or native Tauri packaging.
