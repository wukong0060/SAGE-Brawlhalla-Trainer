# SAGE FORGE — Brawlhalla Player Development Workspace

**Staged source import: v9.5.2**

SAGE FORGE is a local-first player-development and replay-review workspace. It combines a static web shell, React/Vite UI, a local Node server, and an optional Python FastAPI sidecar.

## Current repository state

This branch publishes the Windows bootstrap and prompt-audit documentation as a staged import. It does **not yet contain the entire 576-file application source tree**. The complete source is available in the v9.5.2 project directory from the project handoff. Run PUSH-SAGE-FORGE-SOURCE.ps1 from that complete extracted project root to copy the normal source files into this branch and push them to GitHub. No ZIP is committed to this repository.

## Windows setup

1. Extract the full SAGE FORGE v9.5.2 project directory.
2. Open PowerShell in its root.
3. Run:

    .\Make-SAGE-FORGE-WebApp.ps1

Or double-click START-SAGE-FORGE.cmd.

The setup script checks Node/npm, installs locked dependencies with npm ci, runs the static and Vite production build, verifies the output bundle, then launches the local web server. Optional Python sidecar support is available with -WithAIBackend.

## Prompt audit

The project indexes 1,320 source candidates from the supplied prompt text and developer guide. Repeated-text grouping is a review aid only; it does not prove feature implementation. Requirements remain unaudited until mapped to source code, tests, and runtime evidence.

See:
- docs/PROMPT_COVERAGE_STATUS_v9.5.2.md
- docs/PROMPT_PATH_REFERENCE_AUDIT.csv

## Verification and limits

The latest v9.5.2 source validation recorded:
- Node: 734 passed, 0 failed, 2 skipped.
- Python: 76 passed, 1 skipped.
- JS/Python replay-fingerprint parity: 8/8 matched.
- Generated SVG validation: 70/70 passed.
- Register, prompt inventory, and source-path checks passed.

The production Vite build was not verified in the authoring environment because the Vite executable was unavailable after dependency installation timed out. The Windows launcher is designed to install dependencies and fail closed if the React bundle is missing. Windows execution, live service integrations, and native desktop compilation still require environment testing.

## Privacy and repository hygiene

Do not commit API keys, .env files, local replay recordings, caches, node_modules, generated dist output, or runtime logs. Use the supplied .gitignore and the PowerShell publish helper's exclusion list.

## v9.5.2 Windows launcher fix

The launcher now validates the Vite-generated code-split module graph instead of requiring dist/ui/forge-ui.js itself to be large. See docs/RELEASE_NOTES_v9.5.2.md.

## Full source publishing and GitHub prerelease

From the complete extracted v9.5.2 project root, install Git for Windows and GitHub CLI, then authenticate with:

    gh auth login

Run the following to rebuild, validate the code-split Vite bundle, push source files, create a source-plus-dist test ZIP, calculate SHA-256, and publish/update the GitHub prerelease with both assets:

    .\PUBLISH-SAGE-FORGE-GITHUB.ps1 -RunChecks

The publisher creates its ZIP in release-assets/ and excludes that directory from Git commits. It preserves the Forge-authored tests/fixtures/synthetic-format271.replay test fixture and the safe backend/.env.example template, but excludes personal replay recordings and populated .env files. Hidden files are included in the Release ZIP. The ZIP is a Release asset only; it is not committed to Git history.

The release publisher requires Git for Windows, GitHub CLI, an authenticated GitHub account, Node/npm, and an internet connection. The default release is a prerelease; use -StableRelease only when intentionally publishing a stable release.

## v9.5.2 validation

Latest source checks: 734 Node tests passed, 0 failed, 2 skipped; Python backend 76 passed, 1 skipped; replay fingerprint parity 8/8; 70/70 SVG assets validated. The production Vite build should be run on the test PC before publishing.
