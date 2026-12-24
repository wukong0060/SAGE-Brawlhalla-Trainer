# DEVELOPMENT_ROADMAP — SAGE FORGE (living tracker)

**Updated:** 2026-11-24 (v12.0.0) · Full dependency logic: `docs/PRIORITIZED_RECONSTRUCTION_ROADMAP.md` · Phase evidence: `AUDIT/IMPLEMENTATION_ROADMAP.md`

## Shipped

| Phase | Release | Evidence |
|---|---|---|
| P0 baseline certification | v2.9.0 audit | `AUDIT/BASELINE.md`; 331/0/1 then 367/0/1 |
| P1 Replay Studio hardening | v2.9.1 | marker-offset fix; format-271 binary fixture; `AUDIT/REPLAY_STUDIO_DIAGNOSIS.md` |
| P2 shared contracts | v2.9.1 | `src/contracts.js` (`forge.recommendation.v1`, fail-closed) |
| P3 Training Director v1 | v2.9.1 | `src/training-director.js` + analyst bridge + Command Centre card |
| R1 Game Codex v1 + concept parity | **v3.0.0** | `src/game-codex.js` + Codex view; 431-ID register; AUDIT/ + 11 reconstruction docs |
| §16.3 real-sample gate | **v3.0.1** | real replay `[11.00] SmallWasteland (7).replay` through the full gate; structural sample test; `AUDIT/REPLAY_STUDIO_DIAGNOSIS.md` addendum |
| Replay Studio completion + first design remake | **v4.0.0** | `replay-stage/annotations/clips/diagnostics/report` + token/component remake; 424/0/1; browser-verified with the real replay |
| R2 substance — annotations, clips, portable report | **v4.0.0** | annotation capture at scrubber timestamps + report export shipped ahead of the R2 label; register re-statused |
| R5 substance — notifications, flags, budgets, browser automation | **v5.0.0** | `notifications.js`, `feature-flags.js`, `perf_budget.mjs`, `scripts/e2e.mjs` (`npm run e2e`, 27/27) |
| Legacy oddities — MOVE-011/013, TRN-019, PRO-005, SIM-006 + queue wiring | **v5.0.0** | `movement-programmes.js`, `scenario-recording.js`, `technique-library.js`, `movement-debug.js`, `codex-change-queue.js` |
| Complete Remake design change + placeholder purge | **v5.0.0** | "Aurora Glass" token re-theme; Settings hub; dynamic overview; live system strip; register 0 MISSING |
| R3 Curriculum engine | **v7.1.0** | validated packs (A/B/I, 17 subskills), honest bands, progression, recommendation→practice→review loop |
| Valhallan Tactical — Atlas, real assets, Replay Cinema, Mentor, striking & synergy | **v8.0.0** | CAP-073…078 VERIFIED; 610-record Legend Atlas grounded in the official wiki snapshot 2026-11-13; 70 official portraits + 12 hero assets; WebM render of the input-state timeline (watermarked); evidence-cited mentor reports; deterministic striking + printed-method synergy boards |
| R4 Valhallan Ascension + R5 remainder + R6 sidecar wiring | **v9.0.0** | `backend/` (FastAPI, zai-sdk glm-5.3-flash, agents, 50 pytest) · `src/ui/` React 18 + Vite workspace (10 destinations, tour, floating coach) · `src/weapons-catalog.js` + 7 more engines + `src/data/curriculum-packs-cl.js` (domains C–L) · `src-tauri` sidecar + workflow · 616 tests (615/0/1) + 48/48 E2E |
| Limitation-closure (§11.2 types 5 & 6, perf instrumentation, v2.10.0 withdrawal, stance physics, vector art mode) | **v9.1.0** | `src/perf-instrumentation.js`, curriculum pack v1.1.0 (12 domains / 46 subskills), SIM-001/TRN-015/MOVE-018/FND-066/FND-071 VERIFIED · 638 tests + 48 E2E |
| Blueprint D — Edgeguard Lab, Weapon-Throw Lab, Research Hub (offline JS + Python FTS5 mirror, sidecar routes) | **v9.2.0** | `src/edgeguard-engine.js`, `src/weapon-throw.js`, `src/research-hub.js` + `backend/research_engine.py` · 667 tests (666/0/1) + 51 E2E |
| Launch Gate — backup engine with machine-verified registry, launcher suite, port resilience, replay failure-mode matrix, governance kit install | **v11.1.0** | `src/workspace-backup.js` (48-key registry, two-way source-scan enforcement, REC-049 closed) · `START-FORGE.cmd` + `start-forge.sh` + `src/server-port.js` (LAUNCH-001) · `tests/replay-failure-modes.test.js` (25-test decoder failure contract) · `AGENTS.md` + dossier + `.agents/skills` installed · 830 tests (829/0/1) + 63 E2E |
| Hattori Companion — offline companion coach (Capri-Desktop-inspired architecture, Hattori as character) | **v12.0.0** | `src/companion/` (knowledge 126 entries / personality / memory / reminders / mascot / engine / ui) · 7 original SVG mascot states · backup registry 51 keys (new companion family) · 875 tests (874/0/1) + 58 pytest + 66 E2E · register 465 rows (177 VERIFIED) |

## Shipped in v9.0.0 (2026-11-13)

- **R4 Valhallan Ascension:** Python (FastAPI) AI sidecar with GLM-5.3-Flash fail-closed; React 18 + Vite R4 workspace (Weapon Lab with 15-weapon catalog + timing trainer, Forge Arena, Daily Dojo, EAC-safe Live Companion, Competitive Prep with rulesets/striking/set-prep/dual-compare, Workout Builder with drillpack v1, VOD Study, Rankings Hub, Legend Guide, System Hub with capability health + backup manager); 7-step onboarding tour; bottom-left floating AI coach; curriculum domains C–L (full pack 12 domains / 44 subskills / 72 practice items); `forge.player_model.v1` adaptive loop; input-fingerprint engines (Node + Python twins). R6: Tauri sidecar command + Windows workflow Python stages. 616 Node tests (615/0/1) + 50 pytest + 48/48 E2E. Register 151 VERIFIED (446 rows).

## Shipped in v8.0.0 (2026-11-12)

- **Valhallan Tactical:** design retoken (Abyssal Void / Obsidian Glass / Bifrost Cyan / Valhallan Gold + damage-ramp tokens), real Brawlhalla artwork with recorded provenance (`docs/ASSET_SOURCES.json`), **Legend Atlas** (610 provenance-gated records; combos stay `community-referenced · low · awaitingValidation`; zero frame/damage values test-enforced) with the **Stance & Stat Calculator** on official infobox takeaways, **Replay Cinema** WebM render with burned-in honesty watermark, **Replay Mentor** evidence-cited debriefs, and the **Stage Striking** / **2v2 Synergy** boards. 573 tests (572/0/1) · 42/42 E2E · budgets respected.

## Shipped in v7.1.0 (2026-11-12)

- **R3 — Curriculum engine:** validated packs (domains A/B/I, 17 subskills), fail-closed validator, honest band evaluation, enforced progression, Player profile view, recommendation→practice→review cycle closed. Register 109 VERIFIED.

## Shipped in v7.0.0 (2026-11-11)

- **Nine Destinations:** product-spec destination structure (9 destinations + destination tabs), AI Coach destination, Brawlhalla API key/search bridge (Opponent Scouting), "Forge Steel" retoken. R2 evidence-set expansion stays deferred until the curriculum engine lands.

## In progress / next (dependency order)

1. **Register sync for the v9.2.0 capability rows:** EDGE-*/WTH-*/RES-* land VERIFIED-with-evidence in the next `docs/concept-register` sync (deliberately not inflated silently in the 9.2.0 cycle).
2. **R6 completion — Windows packaging validation on real hardware:** the sidecar command, workflow Python stages and pytest leg are wired; the NSIS/MSI compile itself needs a Windows runner (the sandbox has no Rust toolchain — the Rust addition is std-only and conservative, but it has not been compiled here and says so in KNOWN_LIMITATIONS).
3. **R5 residue — COMP rows without a live feed:** COMP-002..010 rows that need a real tournament feed stay SPECIFIED_ONLY by design; the local ruleset registry, striking board, set-prep planner and dual-replay comparison are shipped.
4. **R7 candidates — per-view shell split (W1):** migrate remaining destination renderers into React chunks behind the existing bridge; deepen the live companion (zone drag calibration persistence); Daily Dojo GLM narration when online.
5. **R3 authoring residue:** the remaining foundation rows (FND-016..018, FND-034..036, FND-058..060, FND-064..065, FND-067..070, FND-072) stay SPECIFIED_ONLY until authored with the same evidence bar. (FND-066 Reflective practice and FND-071 Transfer assessment closed VERIFIED in v9.1.0 with the §11.2 video-review and match-transfer-review assessment types.)

## Standing constraints

- Version 2.10.0: the "Interactive Training Arena" claim is **formally withdrawn (2026-11-13, CHANGELOG 9.1.0)** — nothing named "Interactive Training Arena" is claimed by this workspace; the standalone practice capability ships as the Movement Simulator + Scenario Lab + movement challenges. The version number stays retired; SIM-001 closed VERIFIED on that basis.
- The 5 BLOCKED analytics concepts reopen only with a real positional/combat data source.
- Real `.replay` fixture request remains open (`FORGE_REPLAY_SAMPLE`).
- P5 mechanics-lab content waits on the evidence bar in `docs/COMBAT_MECHANICS_DATABASE_SPEC.md`.

## v17.0.0 — Task Registry v3.0 & Research Grounding (2026-11-27)

v3.0 (2026-11-27): appended research-grounded band T-815..T-1030 (216 tasks) across new workstreams WS17-WS26 per the owner directive to exceed 1000 tasks; stable IDs T-001..T-814 unchanged.

Band T-815..T-1030 lands in ten new workstreams: WS17 research-backed training science, WS18 replay intelligence expansion (11.01/11.00 corpus), WS19 meta & patch intelligence, WS20 coach chat intelligence, WS21 wellness, WS22 trust & fair play, WS23 reliability ops, WS24 community & growth, WS25 accessibility depth, WS26 analytics platform. Registry validation battery: 61/61 PASS. Intake evidence under Task_Registry/Replay_Intake_v3.0/.
