## §0 · v15.0.0 compliance snapshot (2026-11-26)

The 2026-11-26 directives are executed and evidenced: Dodge Intelligence & Input Accuracy (nine panels / ten modules / 92 new Node+pytest tests), Live Training Intelligence (coordinate repair regression-pinned, real region editor, adaptive measured-rate capture, session debriefs), Native Chosen Bot Integration (bridge state machine + stdlib Rust commands + difficulty triad + evidence provider + clean-win statuses + placement layer + patch 11.01 record — capability correction enforced: no opponent downloads/injections, Mimic/Mirror stay native), and the v15 surface orders (four-language lane: JS/Python/Lua/C#; official Brawlhalla art with zero on-screen AI-hint text, both contract-pinned; collapsible taskbar; stale 268–271 strings corrected). The v13.2 master-directive asks (unified redesign, one Coach/Hattori, replay intelligence, Academy, analytics, research, settings, ForgeCore, Windows reliability) remain VERIFIED from v12–v14 and are re-gated this session (1152/0/1 Node, 76 pytest, 77/77 E2E, build, budgets). Remaining honest gaps stay recorded in KNOWN_LIMITATIONS §v15 additions: owner Windows-host builds (Rust commands, C# probe) and real-footage frame validation (owner-labelled recordings; the Python tooling ships for it).

 COMPLIANCE REVIEW — SAGE FORGE vs the Master Prompt Corpus

**Date:** 2026-11-24 · **Baseline reviewed:** v9.3.0 tree; **§3–4 updated for the v10.0.0 delta** (ForgeCore & Builder Suite) · **Source:** `upload/Write_Brawlhalla_Coach_Prompt.txt` (13,275 transcript lines; ~20 user turns; five superseding master directives + the SAGE/SFS turns), read end-to-end with verbatim duplicates collapsed (3,210 repeated lines dropped; digest at `scripts/prompt_digest.txt`).

**Method.** Every requirement cluster in the transcript was extracted, then mapped against the codebase (module + test evidence), the concept register (457 rows after the v10.0.0 hygiene pass: 169 VERIFIED / 128 PARTIAL / 155 SPECIFIED_ONLY / 5 BLOCKED) and the release notes. Statuses use the register's vocabulary. Nothing is marked VERIFIED here without a working engine + tests; the prompt's own rule ("do not count a feature as implemented merely because a screen exists") is applied to this review itself.

---

## 1. The five directives in the txt, in authority order

1. **Master Development Directive** ("FORGE: Brawlhalla Pro Coach", 17 sections) — the coaching-platform baseline.
2. **Project Context Reset Directive** (12 sections) — preserve existing work, reconcile versions, evidence statuses.
3. **FORGE Expansion Directive** (A–Q) — 10 system groups, AI Director + 10 specialists, feature register.
4. **FORGE 3.0 Intelligence Architecture & Research Foundry** — five technical planes, Player Digital Twin, scientific evaluation.
5. **FORGE 3.0 Replay Theater / AI Vision / Device Intelligence** — then **Real Game / Tournament / AI-Ranked / Ghost Studio**, then **FORGE 4.0 Core Engine + scripting + patch intelligence**, then the **SAGE Engine** and **SAGE Format System (SFS)** turns. The last directive standing says: Brawlhalla is the authoritative game runtime; Forge is the companion platform.

## 2. Cluster-by-cluster status

Legend: **VERIFIED** = engine + tests + wired UI; **PARTIAL** = some of the cluster is real, named remainder exists; **SPECIFIED_ONLY** = designed in the txt, not built; **BLOCKED** = cannot be built without data/platform capability Forge does not (and must not) fabricate.

### A. Coaching core (Directives 1–3)

| Cluster | Status | Evidence |
| --- | --- | --- |
| §2 Player vision (19 improvement areas), §6 development categories A–L | VERIFIED | curriculum engine, 12 domains / 46 subskills (`src/curriculum.js`, `tests/curriculum.test.js`) |
| §3 Coaching engine: structured recommendations, evidence, confidence, drill, measure | VERIFIED | `src/contracts.js` (one-focus rule), `src/coach-engine.js`, `src/adaptive-coach.js`, 700+ tests |
| §4 Power Viewer / match timeline / input history | VERIFIED (input-bounded) | Replay Studio stack (`replay-viewer/intelligence/quality/stage/annotations/clips/report`); positional analysis BLOCKED by design (boundary 1) |
| §5 Weapon mastery database with provenance | VERIFIED (provenance-gated) | `src/weapons-catalog.js` (15 weapons, true-combo/community-referenced classes, verification procedures), `src/technique-library.js`, Atlas 610 records |
| §7 Adaptive training program | VERIFIED | `src/training-director.js`, `src/practice-cycles.js`, Daily Dojo, Workout Builder |
| §8 Pro study (10 named players), evidence-backed | PARTIAL | Pro Study workspace + VOD Study + Match Intelligence tendency records; the ten pros are study scaffolding, not sourced profiles — named-pro profiles remain SPECIFIED_ONLY until sourced footage is added |
| §9 YouTube learning module | PARTIAL | `src/vod-study.js` + R4 VOD Study (nocookie embeds, bookmarks, A-B loops, drill synthesis); transcript ingestion and auto-lesson conversion not built |
| §10 Player profile personalization (Hattori/Yumiko/Petra, spear/sword/scythe, editable controls) | VERIFIED | `src/player-model.js`, preferences, competitive profile; profile is data, not hardcoded |
| §11 AI architecture: modular engines, deterministic stats, replaceable providers, offline fallback | VERIFIED | `src/ai-provider.js`, `src/analyst-bridge.js`, Python sidecar (`backend/`), fail-closed everywhere |
| §12 UI environments (10 listed) | VERIFIED | nine shell destinations (§12 registry) + 16 R4 destinations; every control functional |
| §13 Technical quality (tests, budgets, local-first, modest hardware) | VERIFIED | 725 Node tests, 58 pytest, 54 E2E, perf budgets, runtime instrumentation |
| §14 Research accuracy (sources, versions, checked dates) | VERIFIED | `RESEARCH_SOURCES.md`, Codex records with checked dates, Research Hub 5-tier index |
| §15 Testing acceptance criteria | VERIFIED | automated suites + real `.replay` sample gate (format 271, checksum verified) |
| §16 Milestone workflow + reporting | VERIFIED | release notes per version, changelog, capability statuses |

### B. The expansion directive (Release A–G clusters)

| Cluster | Status | Evidence |
| --- | --- | --- |
| Combat Intelligence (Weapon Encyclopedia, Signature Lab, Combo Architect, Dodge Read Explorer, Kill Confirm Lab, Weapon Interaction Matrix, Move Comparison, Patch Intelligence) | PARTIAL | Weapon Lab (15 weapons × combos/strings/dodge reads/kill confirms with provenance + Input Cadence Trainer); **Combo Route Builder VERIFIED (v10.0.0: catalogued-entry-only composition with verification sheets)** and **Weapon Interaction Matrix VERIFIED (v10.0.0: empty-seed self-report matrix)**; Move Comparison and Combat Decision Trees remain SPECIFIED_ONLY |
| Movement Intelligence Lab (14 modules) | PARTIAL | Movement Simulator + calibration + challenges + programmes + Pattern Profiler input-state studies; video-position modules BLOCKED by design |
| Matchup Intelligence (legend/weapon matrices, prep cards, counterplay) | PARTIAL | Competitive Prep dossiers, stage striking, matchup records in Match Intelligence; the full legend-vs-legend matrix is SPECIFIED_ONLY |
| Opponent Intelligence & Scouting (notebook, habits, adaptation tracker) | VERIFIED (self-report) | `src/match-intelligence.js` opponent profiles, tendency observations with evidence; Adaptation Tracker = tendency status lifecycle |
| Tactical Scenario Laboratory (12 categories) | PARTIAL | Scenario Lab + recording; scenario library covers a subset; full 12-category catalogue SPECIFIED_ONLY |
| Input & Control Laboratory | PARTIAL | Input Cadence & Rhythm Trainer + input fingerprints + recorded input-state consistency; no keyboard/controller profile editor yet |
| Stage & Environmental Intelligence | PARTIAL | stage striking simulator, ranked map set (31 stages) with patch warnings; full stage encyclopedia SPECIFIED_ONLY |
| Player Psychology & Performance (readiness, tilt, focus journal) | VERIFIED (self-report) | Daily Dojo tilt guard + readiness, focus journal, session reflections — all self-report stamped |
| Tournament Operations Centre | VERIFIED (v9.3.0) | `src/tournament-director.js` — 8 formats, seeding, Bo-series verification, standings, bracket view, spectator desk, official beta preset |
| Knowledge Graph & Research Intelligence | PARTIAL | Research Hub synthesis + Codex + knowledge-intelligence linking; **the graph store shipped v10.0.0 (`src/knowledge-graph.js`: stored-relations-only edges, capped BFS, shortest path, 142-node map) — REC-007/CAP-037 closed VERIFIED** |
| Tactical Decision Engine | PARTIAL | coach-insights + decision quizzes in curriculum; standalone decision-replay explorer SPECIFIED_ONLY |
| Training Programme Builder | VERIFIED | Workout Builder (`forge.drillpack.v1`), programme builder, adaptive coach |
| Skill Passport & Mastery | PARTIAL | gamification + curriculum bands with "not mastery until retested" semantics; **Skill Passport VERIFIED (v10.0.0: coverage headline across the three systems, snapshot history with band deltas — still no overall number by design)** |
| Challenge & Training Events | PARTIAL | movement challenges + Daily Dojo challenges; event calendar SPECIFIED_ONLY |
| Personal Performance Analytics | VERIFIED | player development + match notebook + progress centre with method printing |
| 14 internal engines (Player Intelligence … Knowledge Graph Engine) | PARTIAL | their *functions* largely exist as named modules (player-model, competitive-data, replay-intelligence, research-hub, adaptive-coach, coach-engine, perf-instrumentation…); the exact 14-engine naming/registry layer is not built as such |
| AI Director + 10 specialist agents | PARTIAL | sidecar four-agent pipeline (auditor → strategist → architect → verifier) + floating coach; the 10-role specialist roster is a subset (analyst, coach, instructor roles exist; Opponent Scout/Tournament Coach roles not separated) |
| Advanced features (Mistake Library, Personal Ghost, Decision Replay, Match DNA, Skill Gap Analyzer, Counterplay Generator, Pro Style Lab, Knowledge Compiler, Patch Impact Analyzer, Performance Timeline, Competitive Simulator, Coaching Report Generator) | PARTIAL | Mistake Library ≈ tendency records + mistake categories; Personal Ghost ≈ Ghost Studio (v9.3.0); Coaching Report Generator ≈ replay-report exports; Decision Replay / Match DNA / Counterplay Generator / Pro Style Lab SPECIFIED_ONLY |

### C. FORGE 3.0 Intelligence Architecture & Foundry

| Cluster | Status | Evidence |
| --- | --- | --- |
| Five planes: Evidence & Data Infrastructure | VERIFIED | canonical evidence contracts (`src/contracts.js`), replay evidence registry, provenance fields everywhere; "never replace unavailable values" enforced across engines |
| Plane B: Player Digital Twin (belief state, counterexamples, history) | PARTIAL | `src/player-model.js` rolling trends + retention flags + readiness/tilt; belief-state fields (confidence, counterexamples, alternative interpretations per observation) live in tendency records, not a unified twin store |
| Plane C: Simulation & Scenario Infrastructure (E0–E3 fidelity ladder) | PARTIAL | E0 scripted scenarios + E1 movement sandbox shipped; E2 calibrated benchmarks partially (calibration profiles + benchmarks); E3 explicitly NOT claimed |
| Plane D: Research Foundry (Data Foundry, Perception Studio, Environment Lab, Scenario Composer, Policy Lab, Training Orchestrator, Evaluation Arena, Model Registry, Coach Bridge) | SPECIFIED_ONLY | this is the RL/ML research stack; no ML runtime exists in the repo and none is claimed. The Coach Bridge concept is realized by the training-assignment linking chain (observation → drill → retest) |
| Plane E: Human Coaching & Learning loop | VERIFIED | Observe → Analyze → Understand → Train → Measure → Adapt closed through curriculum + practice cycles + retest comparisons |
| Scientific evaluation (reproducible experiments, baselines, sim-to-game transfer gap) | PARTIAL | deterministic engines are seed-reproducible and the sim's transfer limits are documented (boundary 2); the experiment-registry tooling itself is not built |

### D. Replay Theater / AI Vision / Device Intelligence directive

| Cluster | Status | Evidence |
| --- | --- | --- |
| Replay Theater: embedded video player (play/pause, frame stepping, speeds, scrubbing, A/B loop, bookmarks, zoom/crop, screenshots, metadata, annotations, multi-track sync) | VERIFIED | Watch Lab + companion-video sync + clips + annotations + R4 VOD Study; zoom/crop and multi-recording sync are partial |
| Native replay mode (open in game, OBS capture, import) | SPECIFIED_ONLY | OBS WebSocket capture bridge is R6 desktop work; the workflow is documented, not built |
| Replay-to-Movie Bridge | SPECIFIED_ONLY | depends on the OBS capture bridge above; the honest position (a `.replay` is not a video) is enforced everywhere |
| AI Watch & Learn (vision model over real frames) | PARTIAL | the sidecar can analyse user-shared frames in Live Companion locally; a full frame-extraction + vision-provider pipeline over recordings is not built — and the prompt's own bar ("the AI must actually receive video frames") is respected by never claiming it |
| Device Intelligence & Performance Center | VERIFIED (v9.3.0, browser scope) | `src/device-intelligence.js` + System Hub panel; PresentMon/LibreHardwareMonitor/OBS are R6 desktop work and are explicitly not claimed |
| Network Laboratory | PARTIAL | provenance-labelled network records (general vs game-server); RTT/jitter/packet-loss test tooling itself is user-entered, not measured in-browser |
| Patch & Compatibility Observatory | PARTIAL | replay format version checks + checksum validation + Codex patch timelines + Research Hub patch intelligence; automated patch-notes fetching is SPECIFIED_ONLY |
| Universal File Hub (replay/json/video/audio/images/subtitles/docs/csv/config/packages) | PARTIAL | replay, JSON exports, drillpacks, workspace backups, research records import today; **v10.0.0 adds the File Hub importers (content-first detection, RFC-4180 CSV, SRT/VTT cues with VOD-bookmark drafts, Markdown structure; metadata-only import records)**; audio/video/image validator sets remain SPECIFIED_ONLY |
| OBS Capture Bridge, Media Archive, Smart Clip Studio, Learning Studio, Session Intelligence, Low-End Mode | PARTIAL | clips/annotations/library cover part; Low-End Mode rule shipped (v9.3.0); the rest SPECIFIED_ONLY or R6 |

### E. Real Game / Tournament / AI-Ranked / Ghost Studio directive

| Cluster | Status | Evidence |
| --- | --- | --- |
| Brawlhalla Runtime Bridge (detect game, launch, session) | SPECIFIED_ONLY | requires desktop (R6) process APIs; browser build claims nothing |
| Tournament Simulation Centre | VERIFIED (v9.3.0) | see §B Tournament Operations; spectator desk + bracket view included |
| Official Rank Mirror | VERIFIED | fail-closed API bridge + Rankings Hub (503 honest when no key) |
| FORGE Practice League (Glicko-2, placements, divisions, promotion) | VERIFIED (v9.3.0) | `src/practice-league.js` + tests incl. Glickman regression vector |
| AI Skill Assessment (9 evidence categories) | VERIFIED (v9.3.0) | evidence-gated bands; refuses one overall number |
| Ghost Studio (5 ghost types, timeline, comparison, overlay) | VERIFIED (v9.3.0, study scope) | `src/ghost-study.js` + Ghost Study page; live-ghost insertion BLOCKED by design (no game interface) |
| Frame & Gaming Education (Game Systems Academy, ForgeGlossary, Frame Lab) | VERIFIED (v9.3.0) | `src/frame-academy.js` + Frame Academy page |

### F. FORGE 4.0 Core Engine / scripting / patch intelligence / ecosystem

| Cluster | Status | Evidence |
| --- | --- | --- |
| ForgeCore/ForgeFlow/ForgeData/ForgeVision/ForgeReplay/ForgeLearn/ForgeCompete/ForgeDevice/ForgeSync/ForgeUpdate/ForgeScript/ForgeAsset (12 shared engines) | PARTIAL | the *capabilities* are distributed across existing modules; **milestone 1 of the consolidation shipped v10.0.0 (`src/forge-core.js`: a 54-engine registry mapped to real modules + one in-process event bus + a health snapshot — it owns no store and executes no plugins)**; the remaining milestones (per-view refactor of the shell, ForgeScript/Lua, extension SDK) stay open |
| Lua + Python scripting runtime, extension SDK, .forgepack plugin packages | PARTIAL | Python exists as the FastAPI sidecar worker (research/analytics); Lua runtime and the extension SDK are SPECIFIED_ONLY; pack format groundwork shipped (SFS 1.0) |
| ForgeUpdate patch intelligence (watch official notes, impact report) | PARTIAL | patch intelligence + staleness + compatibility checks in Research Hub/Codex; automated official-notes monitoring SPECIFIED_ONLY |
| Knowledge Observatory (mechanics encyclopedia, frame & timing lab, 1v1/2v2 study) | PARTIAL | Codex (36+ records) + Frame Academy (v9.3.0) + 2v2 synergy tracker; the consolidated observatory is the union, not a new store |
| Asset Studio / ForgeCreative | PARTIAL | atlas vector-art generator + asset sources ledger + hero assets; designer tools SPECIFIED_ONLY |
| Experimental systems (ForgeWorld, ForgeChronicle, ForgeLaboratory, ForgeReplay Archaeology, ForgeScenario Composer, ForgeAcademy Creator, ForgeCompanion Profiles, ForgeSignal, ForgeMirror, ForgeMarketplace, ForgeAutopsy, ForgeCommand Language) | SPECIFIED_ONLY | none built under these names; several have functional cousins (capability health, backup manager, command palette, research ledger) |
| Multi-game Game Adapter SDK | SPECIFIED_ONLY | not started; Brawlhalla is the only adapter |

### G. SAGE Engine + SFS (final turns)

| Cluster | Status | Evidence |
| --- | --- | --- |
| SAGE Engine 7-layer architecture, 19+ engine systems, project manifest SDK | SPECIFIED_ONLY | explicitly a future SDK concept in the txt itself ("The manifest is a concept for the future SDK, not an existing implemented file format"); FORGE remains the standalone flagship |
| SFS native extensions (.sageproj … .sagearchive, 16 formats) | SPECIFIED_ONLY | registry concept only |
| FORGE formats (.forgeplayer/.forgematch/.forgereplay/.forgecoach/.forgetraining/.forgetournament/.forgeknowledge/.forgeworkspace) | PARTIAL (v9.3.0) | `src/forge-formats.js` registry defines all nine IDs with schemas; `.forgepack` encode/decode fully implemented + tested; the per-format record writers are next-scope |
| SFS 1.0 (registry, manifest, schema validation, integrity, safe import) | VERIFIED (v9.3.0) | sha-256 verified against node:crypto; traversal/executable/size rules test-pinned |
| SFS 2.0/3.0 (binary, encryption, signatures, streaming, Format Studio) | SPECIFIED_ONLY | not claimed |

## 3. What this release (v9.3.0) closed

- Tournament Simulation Centre (8 formats + fail-closed result verification + standings + spectator desk + bracket view + documented in-game beta preset) — the Expansion Directive's Tournament Operations Centre and the FORGE 3.0 Section 4 cluster.
- FORGE Practice League with a real Glicko-2 (Glickman worked-example regression), placement series, rating confidence, promotion/demotion eligibility, inactivity flag — FORGE 3.0 Section 5B.
- AI Skill Assessment over nine evidence categories with no single overall number — Section 5C.
- Ghost Studio (5 types, timeline, comparison, experimental overlay) with the no-live-ghost boundary — Section 6.
- Frame Academy (26-term sourced glossary + frame-time lab + frame-advantage calculator + labelled synthetic demos + retention quizzes) — Section 7.
- Device Intelligence & Performance Center (provenance-tagged report, sample-gated lows, benchmark history, low-end rule, honest network records) — the Device directive sections 4–5 within browser capability.
- SFS 1.0 Forge format layer (registry + .forgepack container + safe import) — the SFS turn within today's scope.

Evidence: 6 new engines, 58 new tests (725 total, 724 pass / 0 fail / 1 standing sample skip), 58 pytest, 54/54 E2E, build + all perf budgets respected.

## 3b. What v10.0.0 (2026-11-24) closed

- **ForgeCore milestone 1** — the first consolidation rung: one engine registry (54 engines mapped to real modules with statuses), one in-process event bus, one health snapshot. No plugin execution; REC-068 stays SPECIFIED_ONLY.
- **Combo Route Builder** (catalogued-entry-only composition + verification sheets), **Weapon Interaction Matrix** (empty-seed self-report matrix with printed method), **Skill Passport** (coverage headline across the three systems, snapshot history), **Knowledge graph store** (stored-relations-only edges, capped traversal, 142-node map; CAP-037/REC-007 closed), **Universal File Hub v1** (CSV/SRT/VTT/Markdown importers; metadata-only records).
- **Register hygiene (item 6 below)** — done: v9.3.0 engines receive rows (TOUR-001, LEAG-001, GHST-001, ACAD-001, DEV-001, SFS-001), v10 engines receive rows (FCORE-001, CBRT-001, WMAT-001, PASS-001, FHUB-001); register now 457 rows (169/128/155/5).

Evidence: 6 new engines + 1 UI module, 49 new tests (774 total, 773 pass / 0 fail / 1 standing sample skip), 58 pytest, 62/62 E2E, build + all perf budgets respected.

## 4. What remains open — honestly, with the next concrete objective

1. **R6 desktop integrations** (PresentMon frame-times, LibreHardwareMonitor sensors, OBS capture bridge → Replay-to-Movie Bridge, Brawlhalla Runtime Bridge): blocked on the Tauri/native layer, not on design.
2. **AI Vision pipeline over real recording frames** (frame extraction → vision provider → timestamped observations): requires the R6/OBS media path; Live Companion's local frame analysis is the interim capability.
3. **ForgeCore consolidation milestones 2+ (per-view shell refactor) + ForgeScript (Lua) + extension SDK**: milestone 1 (registry + bus + health) shipped v10.0.0; the shell refactor and the scripting/plugin runtimes remain refactor milestones, not feature gaps.
4. **Research Foundry (Data Foundry/Policy Lab/Orchestrator/Registry/Evaluation Arena)**: the ML research stack; deliberately not simulated.
5. **Universal File Hub breadth remainder** (audio/video/image validator sets), **legend-vs-legend matchup matrix** (the v10.0.0 weapon matrix is weapon-vs-weapon self-report; a legend-vs-legend matrix would need sourced legend data — deliberately not invented), **full 12-category scenario catalogue**, **Move Comparison / Combat Decision Trees**, **experimental Forge* systems**, **SFS 2.0**. Closed from this list in v10.0.0: Combo Route Builder, Weapon Interaction Matrix, Skill Passport UI, Knowledge Graph store.
6. ~~**Register hygiene**~~ — **DONE v10.0.0**: the six v9.3.0 engines (TOUR-001, LEAG-001, GHST-001, ACAD-001, DEV-001, SFS-001) and the v10.0.0 engines (FCORE-001, CBRT-001, WMAT-001, PASS-001, FHUB-001) hold rows with evidence; CAP-037/REC-007 closed. Register: 457 rows — 169 VERIFIED / 128 PARTIAL / 155 SPECIFIED_ONLY / 5 BLOCKED.

**Bottom line.** The prompt's coaching core, replay/analysis stack, training ecosystem, competition operations (v9.3.0), education layer (v9.3.0), device honesty layer (v9.3.0), format foundation (v9.3.0) and the builder/graph/file-hub clusters (v10.0.0) are implemented and tested. The remaining txt content falls into three honest buckets: R6 desktop-native integrations (engineered for, not claimed), the ML research stack (deliberately not simulated), and consolidation/registry work (next milestones). Nothing in the shipped product claims a capability the transcript forbids or the tests do not cover.

## 3c. What v12.2.0 → v13.1.0 closed (2026-11-25 delta over the v10.0.0-era rows above)

The cluster tables in §2 were last updated at the v10.0.0 delta. The releases since then moved these rows; the register and the release notes carry the exact evidence:

- **ForgeScript (cluster F, "Lua + Python scripting runtime, extension SDK, .forgepack plugin packages")** — the "Lua runtime SPECIFIED_ONLY" line is superseded: **v12.4.0 shipped ForgeScript** — a sandboxed Lua 5.3 runtime in an opaque-origin sandbox frame (fail-closed capabilities: `workspace.read` scalar + `ui.message` bounded panel messages only; 2M-instruction budget; 25-script registry) and a **permissioned Python sidecar worker** (`/api/script/py`, 403 unless the operator starts the sidecar with `FORGE_ENABLE_PY_WORKERS=1`; isolated temp cwd, `-I` mode, payload/time/output caps). The extension SDK itself remains SPECIFIED_ONLY. KNOWN_LIMITATIONS rows 27–30 record the boundaries.
- **Official Rank Mirror (cluster E)** — superseded in part: **v12.4.0 live-verified the keyless official endpoints** (`/v1/leaderboard/ranked` + `/v1/static/legends` answer HTTP 200 keyless; the user-quoted `/rankings/1v1/NA/1?name=` shape answers 403 keyless and `NA` is not a valid upstream region — the open shape ships ranked boards + the legend catalogue with zero configuration, and player stats/search/clan stay key-gated with honest 403 mapping; JPS→JPN upstream fix).
- **Replay format support (cluster D, Patch & Compatibility Observatory)** — the decoder gate moved from 268–271 to **268–272** (v12.5.0): format 272 parses under the documented 271 layout and is verified by the game's embedded player-data checksum on every file; a failing checksum rejects with a specific honest layout-mismatch error; 273+ stay rejected until a real sample exists.
- **Replay Theater / AI Watch (cluster D)** — the video player and the input-state data player remain VERIFIED with their honesty boundaries; **the artwork-exact coach and shell shipped** (v12.5.0 artboard, v12.6.0 shell) with the sample-data honesty contract test-enforced.
- **Universal File Hub (cluster D)** — the "audio/video/image validator sets SPECIFIED_ONLY" row is closed at the honest scope: **v13.1.0 ships `inspectBinaryFile()`** — 13 container-signature families (PNG/JPEG/GIF/WebP/WAV/OggS/FLAC/EBML/MP3/MP4-brands/PDF/ZIP+OOXML), bounded to the first 64 bytes, extension-mismatch warnings, fail-closed arguments, honest unknown-signature results — plus the Settings-hub Media & document inspector panel (browser-verified live). Deep codec decode stays out of scope by design.
- **Training/Scenario simulation (clusters B/C)** — **v13.0.0 shipped the Training Room** (the `ultimate prompt.txt` §5 Brawlhalla Simulator): six documented bot difficulties with Forge-calibrated reaction windows, the eleven-option dodge-reaction ladder, attack reactions, position/damage resets, hitbox/hurtbox/stun overlays, player-side gravity-cancel/chase-dodge/ledge-cancel drills and spacing-band readouts — every number labelled a Forge simulator calibration, wired into the Training Director at low confidence below match evidence.
- **Coaching core (cluster A)** — **M-A shipped in v12.2.0**: legend-gameplan doctrine lines are the Training Director's one-focus candidates (ladder rule after user-override, ledger round-trip with `drillRef: LG-xxx`), and the Weapon Matrix pairs bridge into matchup doctrine. The v12 customer-review P0–P2 defects (provider contract, floating-chat honesty, sidecar wiring, governance docs, roster 70-vs-71) were fixed in the same release.
- **Register** — 471 rows as of v13.1.0 (see `docs/concept-register/CONCEPT_REGISTER_431.csv`; the count moves only through release-gated passes).
