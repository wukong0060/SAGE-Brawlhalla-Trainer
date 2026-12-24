# TESTING_STRATEGY — SAGE FORGE

**Updated:** 2026-11-07 · Gates per release: v1.0 spec §16 + `docs/concept-pack/10_QA_ACCEPTANCE_AND_RELEASE_GATES.md`

## Test layers in use

| Layer | Implementation | Current state |
|---|---|---|
| Unit (pure modules) | `node --test --test-concurrency=1`, 49 files | **379 tests — 378 pass / 0 fail / 1 skipped** (v3.0.0 re-run 2026-11-07) |
| Contract | `tests/contracts.test.js` (recommendation contract), codex validator tests, store validators | In place |
| Integration (cross-module chains) | `tests/replay-synthetic-binary.test.js` (decode → viewer → coach brief → quality), `tests/learning-workflow.test.js` (read-only joins) | Partial — no full matrix harness (CAP-068) |
| Static UI | `tests/*-ui.test.js` (12 files): element-ID contracts, nav/palette coverage, no dead markup | In place |
| Regression | replay suites + fixtures (`synthetic-format271.replay`, `synthetic-replay-export.json`) | In place |
| Browser E2E | `npm run e2e` (`scripts/e2e.mjs`, Playwright): all 15 views + feature journeys + real-replay leg | In place since v5.0.0 (27/27 on 2026-11-08, zero page errors) |
| Accessibility | aria labels, keyboard palette, focus states; no automated checks yet | Partial (QA-004) |
| Package | `npm run build` + clean-extract test re-run + SHA-256 checksums | In place (done for v3.0.0: 378/0/1 from the shipped archive) |
| Data integrity | export/import round-trips, merge previews, invalid-file rejection | In place via store tests |
| Real-sample gate | `FORGE_REPLAY_SAMPLE=… npm run test:sample` | In place — passing against the supplied real replay (format 271) since v3.0.1; re-run per newly claimed format |

## Performance budgets (QA-005)

`npm run check:budget` enforces byte budgets (`scripts/perf-budget.config.json`) for the shell HTML, app engine, stylesheets and the whole `dist/` bundle; a test runs it and fails on breach.

## Release gates (replay-touching changes)

Synthetic parser/adapter tests + checksum/failure-path tests + binary→normalized→viewer→export→re-import regression + playback boundaries + video-offset tests + a real browser interaction run + one consented real sample per newly claimed format version.

## Global acceptance criteria

Every visible control has a working action and a test; every module has empty/loading/error/success states; every metric names its source and unit; missing values stay missing; every game fact has version/source/verification labels; no release claims browser certification from static tests alone; release notes list exact test results.

## Conventions

Tests are dependency-free (`node:test` + `node:assert/strict`); UI-contract tests read `index.html`/`app.js` as text and assert structural invariants; domain tests import pure modules. New modules must ship tests in the same change; version-string changes must update all asserting tests (see remaster/desktop/UI test files).
