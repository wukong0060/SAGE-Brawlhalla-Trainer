# PROJECT_STATE — SAGE FORGE

**Updated:** 2026-12-24 · **Version:** 17.0.0 · **Branch:** `main`

## M-E re-check — Patch 11.02 recorded (2026-12-24)

The M-E trigger fired on **Patch 11.02** (official notes published 2026-12-08, https://www.brawlhalla.com/news/patch-1102-my-hero-academia/): the first balance-adjusting release after 11.00, so it replaces 11.00 as the reference balance baseline. Official facts recorded (qualitative only — no numeric frame/damage/force values enter code): crossover event + U.S.J. Facility event map; balance adjustments for Axe, Battle Boots, Blasters, Bow, Cannon, Gauntlets, Hammer, Katars, Rocket Lance, Scythe, Spear and Unarmed (no Sword, Orb, Chakram or Greatsword lines); Weapon Spawn update graduated into all queues with a Training Mode/replay spawn viewer; In-Game Tournaments Open Beta (peak-Elo seeding, loser strikes maps first); no map-pool rotation listed.

- `src/patch-compatibility.js` — `PATCH_BASELINE` now `patch-11-02` / "Patch 11.02" / 2026-12-08 / balanceBaseline "11.02" / checkedAt 2026-12-24; M-E re-armed for 11.03+.
- `src/atlas-reference-data.js` — `patch-11-02` in the patch timeline (Atlas 614 → **615** records); map-pool comment re-checked (no rotation listed in 11.02).
- `src/game-codex.js` — `patch-11-02` Codex record (Officially documented, High, since 11.02); 11.01/11.00 marked prior; `CODEX_REVIEWED_ON` 2026-12-24.
- `src/companion/knowledge.js` — BH-016/BH-026/FP-005/FP-006 refreshed (615 records; 11.02 facts; snapshot 2026-12-24).
- `src/competitive-prep.js` + `src/ui/pages/CompetitivePrepPage.jsx` — rulesets v1.2.0, checkedDate 2026-12-24, `inGameTournaments.openBeta` (11.02 Open Beta) rendered on the page; pinned 11.01 fields unchanged.
- `src/research-hub.js` + `backend/research_engine.py` — `T1-patch-1102-record` (tier 1, official URL, checked 2026-12-24); 11.00 record marked superseded as the baseline (seed count 7 → 8).
- `src/frame-academy.js` (patch context 11.02, glossary checked 2026-12-24), `src/chosen-course-content.js` (patch-baseline source label), `src/tournament-director.js` (`openBeta` on the official preset), `src/forge-core.js` (615 records / through 11.02), `src/app.js` (release-lane baseline line), `scripts/e2e.mjs` (atlas pin 615).
- Tests updated/added: `tests/{dodge-support,game-codex,legend-atlas,frame-academy,r4-engines,tournament-director,research-hub}.test.js`.
- Docs: `KNOWN_LIMITATIONS.md` ("Missing inputs" rewritten for 11.02; seed count 8), `AGENTS.md` (top priority), this file.

**Validation (this session, Windows 10 host; toolchain installed this session: Node 26.15.1 / npm 11.21.3, Python 3.14.11):**
- `npm test` → **1173 tests: 1172 pass / 0 fail / 1 skipped** (skip = real-replay fixture test awaiting `FORGE_REPLAY_SAMPLE`; the desktop-config case runs and passes on this Windows host).
- `python -m pytest backend/tests -q` → **75 passed / 1 skipped**.
- `npm run build` → green; `node scripts/perf_budget.mjs` → all eight budgets `[ok]` (app-engine 454.3 / 459.0 KiB, dist-total 6714.0 / 6738.3 KiB).
- `npm run e2e` → **75/75 journeys, zero uncaught page errors**; the real-replay leg is skipped honestly (no `FORGE_E2E_REPLAY` fixture supplied). Playwright was installed with `--no-save --no-package-lock` for the run — it is still not declared in `package.json`.
- Fixes required to reach green, all uncommitted on the working tree: Windows test-harness repairs (`tests/vite-bundle-validation.test.js` + `tests/perf-budget.test.js` pathname/bare-`npm` spawn bugs, CRLF normalisation in `tests/coach-view.test.js` + `tests/replay-studio-ui.test.js`); `build.mjs` now LF-normalises copied text so the byte budgets measure content, not Windows checkout line endings (pinned in `tests/perf-budget.test.js`); v17.0.0 bump completed via `scripts/bump_17_0_0.py` (`package.json` was already 17.0.0; tauri.conf.json, Cargo.toml, index.html pins + roadmap, `APP_VERSION`, release banner, test pins); `codexPatchTimeline` now tie-breaks same-review-date records by patch number (`src/game-codex.js`); Python research FTS score is rank-ordered so the best match outranks a tier tie (`backend/research_engine.py`); empty-match probes no longer collide with the 11.02 seed text in `tests/research-hub.test.js` and `backend/tests/test_research_engine.py`; `python-multipart` declared in `backend/requirements.txt` (FastAPI Form endpoints).

## v16.0.0 — what just shipped (2026-11-27)

The customer's **Visual Reference and App-Wide Redesign Guide** executed end to end. Shipped:

1. **Original SAGE artwork on the two hero surfaces** — `assets/img/hero/sage-hero-violet-moon.webp` (coach hero band; hooded swordsman beneath a violet moon, left sky clear for the motto) and `assets/img/hero/sage-focus-drill.webp` (Training Focus card). Both created for this project; rights + provenance recorded in `docs/ASSET_SOURCES.json` (`sageOriginalArtwork`), on-panel provenance line on the focus card, hero crop/overlay tuned at 1366×768. The official roster banner stays archived on disk; the retired v12.4 files still render nowhere.
2. **Strict violet→cyan identity** — the gold stop removed from `--ember-gradient`, `--aurora-line` and the page's bottom wash; the deck/Valhallan decorative cyan+gold gradients converted; gold reserved for genuine rank/award/warning semantics; the 14px body pinned.
3. **Target dashboard patterns** — the violet quick-action container with the honest label row; the Forge Modules 2×3 launchpad grid (real destinations + Ctrl K "More"); the illustrative reference numbers test-banned from the product.
4. **The page contract in the browser** — permanent E2E journey over all 30 sidebar destinations (identity + live affordance on the ACTIVE surface; R4 deep-links via the workspace header); `tests/v16-visual-remaster.test.js` (9 tests) pinning tokens, artwork provenance, one-global-navigation, destination→surface resolution (incl. `NAV_R4_VIEWS`/`NAV_HOME_ALIAS`), module-tile wiring; the static audit script kept as a secondary tool (`scripts/page_contract_audit.py`).
5. **Release engineering** — version moved only via `scripts/bump_16_0_0.py` (incl. the unescaped title-pin regexes and the SDK fixture class discovered by the first run); the roadmap strip's 15.0 row reads SHIPPED, the 16.0 row is CURRENT; the release-lane banner rewritten; window controls recorded as the native frame's job (DECISIONS #3).

**Gates (exact, this session):** `npm test` → 1162 tests: 1161 pass / 0 fail / 1 skipped. `python3 -m pytest backend/tests -q` → 76/76. `npm run e2e` → 79/79 journeys, zero uncaught page errors. `npm run build` → green. `node scripts/perf_budget.mjs` → all eight budgets respected (dist-total 6700.8 / 6738.3 KiB — the two artwork files fit the v15 baseline). Visual evidence: `download/sage-forge-v160-*.png` (six shots, 1366×768, overflow probe clean). Version moved only via `scripts/bump_16_0_0.py`.

**Honest what-is-NOT-done:** unchanged from v15 — no Windows/Tauri desktop build or installer here (owner's host), frame-tier dodge recognition still needs the owner's labelled recordings, the M-E trigger stays armed (11.01 still newest), M-D and M-B/M-C stay gated on the owner, R5 live tournament feeds remain the declared next phase. The guide's promotional panel is deliberately not reproduced in the app (its own rule).

## v15.0.0 — what just shipped (2026-11-26)

The customer's 2026-11-26 order executed end to end: the Dodge Intelligence & Input Accuracy directive, the Live Training Intelligence expansion, the Native Chosen Bot Integration directive, and the surface orders (Python/C#/JS/Lua lanes, Brawlhalla assets for art, collapsible taskbar, no AI-hint text). Shipped:

1. **Dodge Intelligence** — `src/dodge-intelligence.js` (recognition engine, two evidence tiers, opponent profile service), `src/dodge-reads.js` (hard/soft read coaches with fail-closed coverage checks), `src/dodge-labs.js` (reaction/prediction labs, execution grading, personal defensive profile), `src/input-accuracy.js` (consent-gated engine + misinput decision tree), `src/dodge-coaching.js` (rate-limited live cards + digest), and `src/ui/pages/DodgeIntelligencePage.jsx` (nine panels, 17th R4 destination). 60+ new Node tests; the real-replay demonstration measured precision/recall 1.0 on decoder/engine agreement over the real 271 replay.
2. **Live Companion repair + capture pipeline** — the cropped-buffer/full-frame-dimensions coordinate bug fixed (`collectZoneSignatures`, regression-pinned with synthetic buffers), a REAL region-selection editor (drag/corner/nudge math in the engine, pointer wiring in the page), and `src/live-capture.js` (adaptive tiers, backpressure, interruption recovery, measured-rate reporting). Session debriefs persist.
3. **Native Chosen integration** — `src/brawlhalla-runtime-bridge.js` (state machine + triad normalizer), four stdlib Tauri commands in `src-tauri/src/main.rs` (Windows-guarded, honest elsewhere), `src/evidence-provider.js` (immutable provenance, five clean-win statuses), `src/chosen-placement.js` (Medium foundation default, five-stage spine, non-punitive support), `src/patch-compatibility.js` (Patch 11.01 baseline + Training Mode adapter boundary). Course engine and IDs untouched.
4. **Surface orders** — official Brawlhalla art on all coach surfaces (generated art retired, provenance kept, contract-pinned), zero on-screen AI-hint text (contract-pinned), the collapsible bottom taskbar (`forge.taskbar.v1`, backup registry 56→62 keys), stale "268–271" strings corrected to 268–272.
5. **Four-language lane** — Python tuner + dataset tools (`backend/dodge_intelligence.py` + 4 routes + 9 pytest), Lua SDK 1.1.0 dodge-rules example (real fengari execution), C# `native/BrawlhallaProbe` (owner-built on Windows; honestly untested here).

**Gates (exact, this session):** `npm test` → 1153 tests: 1152 pass / 0 fail / 1 skipped (the pinned Windows/Tauri desktop-config case). `python3 -m pytest backend/tests -q` → 76/76. `npm run e2e` → 77/77 journeys, zero uncaught page errors. `npm run build` → green. `node scripts/perf_budget.mjs` → all eight budgets respected (app-engine 470 KiB, dist-total 6900 KiB — raised with recorded justification). Visual evidence: `download/sage-forge-v150-*.png` (six shots, 1366×768). Version moved only via `scripts/bump_15_0_0.py`.

**Honest what-is-NOT-done:** no Windows/Tauri desktop build or installer here (no Rust toolchain — the bridge's Rust commands compile on the owner's Windows host; the JS state machine is fully tested). The C# probe is owner-built (no dotnet here). Frame-tier dodge recognition is demonstrated on synthetic labelled sequences; real-footage validation needs the owner's labelled recordings (the Python labelling/validate tooling ships for exactly that). The M-E trigger stays armed (Patch 11.01 still newest, re-checked 2026-11-25). M-D (installer-level desktop integrations) and M-B/M-C (SAGE Workout) stay gated on the owner. R5 live tournament feeds remain the declared next phase.

## v14.0.0 — what just shipped (2026-11-25)

The customer's 2026-11-25 order: the screenshot + txt as the shell authority, the AI Coach + Hattori merged into one, major definitive changes across all sections, and the full Chosen Bot training journey. Shipped: the six-pillar sidebar (29 real entries, persisted collapse, pillar chip, Settings panel); one Hattori (floating chat retired to a launcher, second history store removed, course questions land in the ONE conversation); The Chosen Path course per spec v2.0 + ARC-001…024 (16 chapters, Attempt Desk with derived cleanWin + provenance + corrections, Review Chamber, lanes/quests/consistency/wellbeing/awards, required gates = attempt-backed clean wins only); ForgeScript Extension SDK + named-pro sourced profiles (backlog pulls, both now tested); the ForgeScript `string`-library engine bug found and fixed. M-E freshness re-checked 2026-11-25 (official index: newest named patch 11.01, latest balance baseline 11.00 — **no new balance patch; the M-E trigger stays armed**; the baseline file's required actions bind the next refresh). M-D (installer-level sidecar bundling, PresentMon/OBS/LibreHardwareMonitor) remains the owner's Windows-host milestone. M-B/M-C stay gated on the owner. New/changed files: `src/chosen-course-content.js` (new), `src/chosen-journey.js` (v2), `src/chosen-journey-ui.js` (course UI), `src/journey.css`, `src/forge-script-sdk.js`, `src/pro-profiles.js`, `src/pro-profiles-ui.js`, `src/ui/components/HattoriOrb.jsx`, `src/coach-view.js`, `src/app.js` (pillars + settings + integration), `index.html` (sidebar + journey heading + progress card), `src/remaster.css`, `src/workspace-backup.js` (56 keys), `scripts/perf-budget.config.json`, `scripts/bump_v1400.py`, `scripts/visual_check_v140.mjs`, tests (`chosen-journey`, `forge-script-sdk`, `pro-profiles`, shell pins), `docs/RELEASE_NOTES_v14.0.0.md`.


## Current state (post-M-E, post-inspector, post-kit-install)

v13.1.0 executes the customer's standing orders for this cycle: resolve every code-resolvable limitation row, carry the milestone roadmap, and keep every gate green. Three workstreams shipped:

1. **M-E · Knowledge maintenance (closed for patch 11.01).** The Atlas snapshot body is re-validated against the official Patch 11.01 notes (checked 2026-11-25): no legend/weapon balance changes and no core-mechanics changes; the In-Game Tournaments closed beta phase 1 details; the Tournament/Standard pool rotations. New sourced records: `patch-11-01` (Atlas patch timeline + Codex), `inGameTournaments` (Competitive Prep registry v1.1.0, rendered on the page). The community-documented 31-stage ranked set is verified unchanged (name reconciliation against the official Maps catalogue; test-pinned). Atlas record count 613 → 614. KNOWN_LIMITATIONS "Missing inputs" rewritten to the validated state.
2. **File Hub binary container inspector (was SPECIFIED_ONLY).** `inspectBinaryFile()` — 13 signature families, first-64-bytes bound, extension-mismatch warnings, fail-closed argument validation, unknown-signature honest result — plus the Settings-hub **Media & document inspector panel** (`src/media-inspector-ui.js`), browser-verified live at 1366×768. 7 new tests.
3. **FORGE Master Dossier & Agent Kit installed** per its own INSTALL guide: `.agents/skills/` (10 skills), root `FORGE_MASTER_PROJECT_DOSSIER.md`, `docs/MULTI_AGENT_COORDINATION.md`, `docs/INSTALL_AND_MULTI_AGENT_GUIDE.md`; root `AGENTS.md` reconciled (skills-loading map, real gate counts, current top priority — the v12.2.0 governance discipline preserved, not regressed).

Governance currency repaired in the same pass: `AUDIT/PROMPT_COMPLIANCE_REVIEW.md` §3c (v12.2.0 → v13.1.0 delta), `DECISIONS.md` entries, the missing CHANGELOG v13.0.0 entry restored, `RELEASE_NOTES.md` index extended (12.3.0 → 13.1.0 rows), `PROJECT_STATUS.md` updated, KNOWN_LIMITATIONS "master prompt vision" bullet corrected (ForgeScript shipped in v12.4.0 — the old text still said specified-only).

## Verification (exact, run this session)

- `npm test` → **1021 tests: 1020 pass / 0 fail / 1 skipped** (skip = the pinned Windows/Tauri desktop-config case needing a Windows host). New tests: 7 media-inspector + `patch-11-01` atlas pin + `inGameTournaments` registry pin.
- `python3 -m pytest backend/tests -q` → **67/67**.
- `npm run e2e` → **72/72 journeys, zero uncaught page errors** (atlas journey pin moved to 614 records).
- `npm run build` → succeeded (vite 6; `media-inspector-ui.js` bundled).
- `node scripts/perf_budget.mjs` → all eight budget lines `[ok]` (dist-total 5920.9 / 6054.7 KiB).
- Visual evidence (1366×768, live chromium): `download/v131-home-artwork.png`, `download/v131-media-inspector.png` (live PNG detection on screen).
- Release produced through `scripts/package_release.mjs` (the only release channel) with its SHA-256 sidecar; version moved only via `scripts/bump_13_1_0.py` (28 files).

## Files created this milestone

`src/media-inspector-ui.js`, `tests/file-hub-media.test.js`, `scripts/bump_13_1_0.py`, `scripts/visual_check_v131.mjs`, `docs/RELEASE_NOTES_v13.1.0.md`, `FORGE_MASTER_PROJECT_DOSSIER.md`, `docs/MULTI_AGENT_COORDINATION.md`, `docs/INSTALL_AND_MULTI_AGENT_GUIDE.md`, `.agents/skills/*/SKILL.md` (10 files).

## Files modified this milestone

`src/atlas-reference-data.js`, `src/game-codex.js`, `src/competitive-prep.js`, `src/ui/pages/CompetitivePrepPage.jsx`, `src/companion/knowledge.js`, `src/file-hub.js`, `src/app.js`, `src/forge-core.js`, `AGENTS.md`, `KNOWN_LIMITATIONS.md`, `AUDIT/PROMPT_COMPLIANCE_REVIEW.md`, `DECISIONS.md`, `CHANGELOG.md`, `RELEASE_NOTES.md`, `PROJECT_STATUS.md`, `docs/concept-register/CONCEPT_REGISTER_431.{csv,json}`, `scripts/e2e.mjs`, `tests/{legend-atlas,r4-engines,game-codex,valhallan-ui,movement-simulator-ui,replay-studio-ui,coachdeck-ui,dashboard-placements,match-intelligence-ui}.test.js`, bump pins (package.json, tauri.conf.json, Cargo.toml, index.html).

## Preserved (verified unchanged in behaviour)

The artwork-exact shell and the nine-destination registry, the single-conversation AI Coach rule, the fail-closed provider/bridge contract (`docs/AI_PROVIDER_CONTRACT.md`), the replay honesty boundaries (input-only, formats 268–272 checksum-gated), the Training Room and its calibration labels, the 51 backup-registered stores, the keyless official-data bridge, ForgeScript's sandbox, the native launcher assets, every pre-existing E2E journey, and the five BLOCKED replay concepts (data-fact boundaries — nothing fabricated to unblock them).

## Implementation roadmap (smallest safe next milestones)

1. **M-E cadence:** re-run this validation after the NEXT balance patch (11.03 or later) — done for 11.02 on 2026-12-24 (see the top section); the engine scopes quoting 11.00 notes (Weapon Throw zones, Edgeguard doctrine, Weapons Catalog) now sit behind the balance baseline and stay visible as 11.00-scoped until re-validated.
2. **M-D · R6 desktop integrations:** OBS capture handoff, PresentMon telemetry, installer bundling of the Python sidecar, the Windows build/installer — on the owner's Windows host with the Rust toolchain.
3. **Specified-only backlog** (tracked in `AUDIT/PROMPT_COMPLIANCE_REVIEW.md` §2/§3c): Research Foundry ML stack, AI vision over real frames (R6), Replay-to-Movie Bridge (OBS-dependent), ForgeScript extension SDK, named-pro sourced profiles, SAGE Engine seven-layer split — each lands only with its own engine + tests + honest capability status.
4. **M-B / M-C:** stay **gated** until the owner explicitly creates the SAGE Workout product — nothing was started for them.

Standing rule: every milestone lands through its own tests, budget gate and `scripts/package_release.mjs` — never bundled into an unrelated release.

## What is NOT done (honest)

- No Windows/Tauri desktop build or installer was produced here (no Rust toolchain in this environment); the launcher's Windows run stays the owner-run gate.
- No SAGE Workout product, no SAGE Engine package split, no Arise connector (none assumed) — `SPECIFIED_ONLY`/`NOT_VERIFIED` by design; M-B/M-C remain gated on the owner.
- R6 desktop integrations (OBS/PresentMon), the ML research stack, deep codec decode in the File Hub, and the ForgeScript extension SDK remain specified-only per the standing roadmap.
- Exact numeric balance values behind the 11.00 and 11.02 notes still await in-game validation; Atlas rows stay provenance-tagged until then.
