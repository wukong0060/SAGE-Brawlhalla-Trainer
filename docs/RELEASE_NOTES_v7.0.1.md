# RELEASE_NOTES — v7.0.1 (SAGE FORGE)

**Date:** 2026-11-12 · **Type:** patch — release-packaging integrity fix · **App code changes:** none

## What happened

The v7.0.0 distribution archive (`SAGE-FORGE-v7.0.0.zip`) shipped an **empty `.github/` directory** — `windows-desktop.yml` was excluded during ad-hoc packaging. `tests/desktop-config.test.js` reads that workflow file relative to the package root, so the archive failed its own suite from a clean extract: **503 passed / 1 failed / 1 skipped** instead of 504/0/1. That violates Master Spec §16.2 ("clean extracted package passes its own test/build scripts and hash verification").

The defect was found by re-running the release gate against the shipped archive rather than against the working tree.

## What changed

- **Archive now contains `.github/workflows/windows-desktop.yml`** (and `.github/` generally), matching the working tree. The test is unchanged and still enforces desktop-config alignment — the fix is in the package, not a weakening of the test.
- **New automated packaging gate** `scripts/package_release.mjs` (workspace scripts): stage → zip → sha256 → clean-extract → `npm install` → `npm test` → `npm run build` → `npm run check:budget`. The gate refuses to package if staging loses the workflow file, and exits non-zero on any gate failure. Future releases cannot silently repeat this defect.
- Version strings aligned to **7.0.1** across `index.html` (title, patch pill, deck chip, footer, note), `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and the thirteen version-pinned UI/desktop contract tests. The `127.0.0.1` loopback strings were guarded during the bump (the digit sequence `7.0.0` occurs inside `127.0.0.1`).
- The defective `SAGE-FORGE-v7.0.0.zip` and its checksum file are withdrawn from `download/`; the v7.0.0 screenshots remain valid (no UI change in 7.0.1).

## Unchanged

- All application modules, engines, contracts, stores, design tokens, destinations and AI surfaces are byte-identical to v7.0.0. The register stands at **90 VERIFIED / 150 PARTIAL / 186 SPECIFIED_ONLY / 0 MISSING / 5 BLOCKED**.

## Validation (2026-11-12)

- In-repo suite after the version bump: **505 tests — 504 passed, 0 failed, 1 skipped** (optional real-replay fixture test without `FORGE_REPLAY_SAMPLE`).
- Real-replay conformance: `FORGE_REPLAY_SAMPLE="[11.00] SmallWasteland (7).replay" npm run test:sample` — **passed**.
- `npm run e2e` — **33/33 journeys passed**, zero uncaught page errors.
- `npm run build` — passed; `npm run check:budget` — all budgets respected.
- Packaging gate (`node scripts/package_release.mjs`): clean extract passes install → 505 tests → build → budgets; archive checksummed to `SAGE-FORGE-v7.0.1.sha256`.
