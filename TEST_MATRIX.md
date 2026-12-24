# TEST_MATRIX — SAGE FORGE (2026-11-24, v12.2.0)

Command of record: `npm test` (= `node --test --test-concurrency=1`), plus `npm run e2e`, `npm run build`, `node scripts/perf_budget.mjs`, `node scripts/package_release.mjs`.

## Last exact results (run this session, v12.2.0)

| Gate | Command | Result |
|---|---|---|
| Node suite | `npm test` | **908 tests — 907 pass / 0 fail / 1 skipped** (skip: pre-existing desktop/Tauri-host case) |
| Python suite | `python3 -m pytest backend/tests` | **58/58 pass** |
| Browser E2E | `npm run e2e` | **67/67 journeys pass, zero uncaught page errors** |
| Production build | `npm run build` | success (`node build.mjs` + `vite build`, ~1.2 s) |
| Perf budgets | `node scripts/perf_budget.mjs` | all seven budget lines `[ok]` (app-engine 428.1/429.7 KiB, styles 117.0/123.0, shell-css 32.0/58.6, ui-layer 589.2/1367.2, dist-total 5418.9/5761.7) |
| Release gate | `node scripts/package_release.mjs` | passed — archive + sha256 + clean-extract install/test/build/budget (final archive listed in `download/`) |

## Coverage map (suite → what it proves)

### This session's new/extended tests (v12.2.0, 25 new + pin moves)
- `tests/ai-provider.test.js` (+4): canonical model pin (`glm-5.3-flash`), `KEY_RESOLUTION_ORDER` + `resolveApiKey` alias contract, cross-engine mirror test (Node default == Python `AI_MODEL_DEFAULT`, Python reads FORGE before ZAI), alias-labelled provider detail.
- `tests/ui-ai-honesty.test.js` (new, 12): no model-name literals in bridge/FloatingCoachChat/SystemHub; unified `aiChatSend` import contract; probe labels derived from the payload's real model (configured-with-model, configured-without-model, fail-closed); route-consistent sends (node-first, sidecar-first, cross-fallback, guardrail rejection passthrough, all-routes-down offline shape); CSP `127.0.0.1:*` + 1366×768 window + withGlobalTauri pins; loopback-validated sidecar base override.
- `tests/director-gameplan.test.js` (new, 9): accessor over all 71 legends (id/name/LG-id agreement, 400-char statement bound, verbatim 4-line doctrine, provenance), unknown-ref nulls, rule firing (statement/drillRef/hypothesis evidence/rationale), gate precedence (review-due and user-override outrank the gameplan; repeated-tendency does not), malformed-input warning + fall-through, ledger round-trip on Morgwyn LG-171, static wiring pins (index.html picker, app.js bundle input, builder/companion doctrine bridge), LG-domain count 71+10.
- `tests/training-director.test.js` (pin): the ladder now includes `"legend-gameplan"` in slot 3.
- `tests/legend-atlas.test.js` + `tests/valhallan-ui.test.js` (pins): 71 legends / 71 portraits with the Morgwyn sync note.
- `tests/desktop-config.test.js` (pin): canonical key order in `backend/.env.example` (FORGE_AI_API_KEY before the ZAI_API_KEY alias).
- 13 UI test files + `scripts/e2e.mjs` (pin moves): 12.2.0 branding, 613 atlas records, Morgwyn in the atlas journey, new M-A journey (pin → rule fires → 4 doctrine lines → accept → review → clear).
- `tests/companion-knowledge.test.js` (+4): per-legend coverage (one plan per atlas legend, unique legend tags, both canonical weapons in each topic, LG-1xx ids), doctrine-table completeness vs every recorded atlas weapon + doctrine substance, stat-archetype determinism (Hattori = speed/tempo skirmisher), LG/MU added to the id-format contract.
- `tests/coach-persona-voice.test.js` (new, 5): persona extension text verbatim inside the composed server system prompt for every mode; default/empty fallback and fail-closed unknown/non-string modes; `PERSONA MODE` stamp + per-mode voice in built messages; persona-id/rules pinning; retrieval surfaces LG-119 and MU entries.
- `tests/ai-coach.test.js`, `tests/ai-server-routes.test.js` (extended): prompt-composition + route persona payload; unknown personaMode → 422; non-string → 422; disciplined mode rides through to the provider request.

### Standing gates (unchanged contracts)
- Replay honesty: `replay-binary` / `replay-failure-modes` (25-test failure contract) / `replay-viewer` / `replay-renderer` / `replay-time` / `replay-adapter` / `replay-export` / `replay-annotations` / `replay-clips` / `replay-diagnostics` / `replay-quality` / `replay-stage` / `replay-report` / `replay-sample` / `replay-synthetic-binary`.
- AI fail-closed: `ai-provider` / `ai-server-routes` / `ai-coach` / `analyst-bridge`.
- Companion: `companion-engine` / `companion-knowledge` / `companion-memory` / `companion-reminders` / `mentor-engine` / `coach-engine` / `coach-insights` / `adaptive-coach` / `training-director` (+ UI contract tests).
- Platform: `workspace-backup` (51-key both-ways verification), `contracts`, `feature-flags`, `preferences`, `notifications`, `server-port`, `perf-instrumentation`, `perf-budget`, `global-search`, `forge-core`, `launcher`, `desktop-config`, UI-contract suites (12) pinning shell branding + `APP_VERSION` = 12.1.0.
- E2E journeys (66): nine destinations + feature journeys incl. companion identity/mascot/library chip, knowledge-answer citation, timer intent, AI dock honest-offline round-trip, backup round-trip, replay cinema honesty, atlas/calculator, striking determinism, synergy, routes/matrix/passport/graph.

## Rules honoured

- No test is marked passed unless it ran; the numbers above are the runs from this session.
- The 1 skip is long-standing (desktop installer path needs a Windows host) and predates v12.0.0 — recorded, not hidden.
