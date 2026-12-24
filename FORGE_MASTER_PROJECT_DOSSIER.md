# FORGE Master Project Dossier & Multi-Agent Development Kit

**Compiled:** 24 November 2026  
**Project:** SAGE Engine / FORGE — Brawlhalla specialist trainer  
**Document status:** Consolidated working source of truth; update after every verified milestone.  
**Audience:** Project owner, ChatGPT/SAGE, Grok Build, Mistral Vibe Code, Z.ai ZCode, and future contributors.

> **Critical status rule:** This dossier distinguishes verified code, tested module behavior, reported historical behavior, specifications, and future plans. A passing unit-test count does not prove that the application launches on the user's Windows machine. Do not describe a planned system as implemented or a static check as a runtime test.

## 1. Executive summary

FORGE is intended to become a serious, evidence-first Brawlhalla player-development platform and the first specialist application built on the reusable SAGE Engine foundation. It is not supposed to be a generic chatbot, a mock dashboard, a pile of disconnected practice checklists, or a clone of the Brawlhalla game client.

Its central learning loop is:

**OBSERVE → ANALYZE → UNDERSTAND → TRAIN → MEASURE → ADAPT**

The product should connect genuine match/replay evidence, video review, knowledge research, player development, focused training, competitive preparation, device/network diagnostics, and transparent coaching. Deterministic application data is the source of truth for recorded facts and metrics. AI may explain, compare, retrieve, and suggest, but it must not invent statistics, gameplay events, frame data, or player weaknesses.

**Immediate engineering reality:** the recent 1.4 integration releases caused launch/runtime problems for the user. Stop adding features until the user can launch a clean baseline and complete real workflows. The recovered v1.3 application is the strongest current executable source candidate for replay and coaching; SAGE FORGE 3.1-alpha.12 contains valuable knowledge/evidence/tournament/launcher systems but is a separate code line. The 1.4 integration attempted a partial merge. The Windows target has not been validated in this environment.

**Multi-agent direction:** the project owner will use ChatGPT/SAGE, Grok, Mistral Vibe Code, and Z.ai ZCode. They must share one canonical project brief and skill library, work on isolated branches/worktrees, and submit reviewable diffs. They must never edit the same working tree simultaneously or independently invent a new architecture.

## 2. Product identity, goals, and user context

### 2.1 Product identity

- **SAGE Engine:** reusable platform/runtime foundation intended to support FORGE, SAGE OS, SAGE Droid, and future SAGE products.
- **FORGE:** specialist player-development application. Brawlhalla is the first supported game.
- **SAGE FORGE 3.1 alpha line:** local-first prototype work that concentrated on player workspace, evidence, knowledge governance, learning, tournament, launcher, and update-staging systems. It is not proof that the complete production application has been recovered.
- **FORGE v1.2/v1.3 line:** recovered local-first application with the native replay decoder, replay-derived input summaries, Match Notebook, Adaptive Coach, Practice Cycles, Study Room, Training Lab, and a 10-view remastered interface.

### 2.2 Player-development direction captured in the project history

The user's stated competitive ambition is to reach high-level/pro-level Brawlhalla play, become a strong all-rounder, and prepare for tournament competition. Preferred Legends recorded in the project context are **Hattori, Yumiko, and Petra**. Weapon familiarity and practice breadth should expand beyond mains rather than locking development to one character. The historical personal-control profile is WASD + JKL + Spacebar + semicolon; current bindings must be confirmed before using them as active data.

The user's recurring improvement concerns include dodge habits, over-jumping, impatience/aggression when behind, spacing, approach timing, stage control, edgeguard/recovery decision-making, fast-fall control, weapon throw decisions, opponent adaptation, and execution consistency. These are user-reported coaching targets, not objective conclusions from recent replay analysis. The coach must test each hypothesis against match samples before promoting it to a measured weakness.

The requested player identity/theme uses the “Nerfed Wukong” / Sun Wukong-inspired competitive concept. This is a theme and motivation system, not a substitute for measurable training outcomes.

### 2.3 Primary hardware target

The first low-resource target is the user's HP EliteBook 820 G3 class laptop:

- Intel Core i5-6300U
- 8 GB RAM (reported as 1 × 8 GB)
- Intel HD Graphics 520
- 256 GB nominal SSD / approximately 238 GB shown by Windows
- 1366 × 768 display
- Windows 10 Pro 22H2 (reported project baseline)

FORGE must be responsive on this class of device. AI/video analysis should be opt-in, bounded to selected segments, and throttled. Low-resource mode is a core design constraint, not a later cosmetic option.

## 3. Product experience and information architecture

The V10 integration blueprint names 120 numbered source systems grouped into eight programmes. Those IDs preserve traceability to the source inventory; they do not mean 120 systems have been implemented. The user-facing structure should stay coherent and avoid dozens of disconnected navigation items.

### 3.1 Six primary pillars

1. **Forge Command Centre** — Today dashboard, player passport, goals, daily plan, recent activity, milestones, career timeline, review backlog, Signal Centre, configurable widgets, and decision journal.
2. **Training Dojo & Academy** — guided training tracks, structured lessons, drills, movement/defensive/recovery awareness, focus plans, training calendar, session logging, weekly review, knowledge checks, glossary, and all-rounder progression.
3. **Character & Game Systems Lab** — patch-aware roster references, Legend metadata, weapon/general mechanics literacy, settings, controls, terminology, camera/accessibility references, and verified game knowledge with source/confidence labels.
4. **Match & Replay Lab** — replay intake, parser diagnostics, match timeline, actual video player, timecode alignment, Match Vault/Notebook, timestamped annotations, bookmarks, comparisons, clip workflow, replay reports, and optional vision analysis of actual frames.
5. **Pro Study & Tournament Intelligence** — opponent study, professional VOD notes, tournament calendar, bracket/result records, 1v1/2v2 history, team/partner records, official rank snapshots, public community/event discovery, and post-set debriefs.
6. **Adaptive Coach & Performance** — deterministic evidence-backed recommendations, coaching explanations, practice planning, recommendation feedback, Player Model, hardware diagnostics, frame-time/network measurements, repeatable benchmarks, and measured improvement history.

Settings, diagnostics, import/export, privacy, accessibility, and account/connector management are supporting functions rather than separate products.

### 3.2 Eight programme groupings from the V10 source blueprint

- Ranked Director
- Mechanics Lab
- Weapon Mastery
- Offstage / Recovery
- Opponent Study
- Replay Coach
- Tournament / Community
- Player Readiness

These programmes group related systems. They should appear inside the six pillars above, not become eight competing top-level apps.

## 4. Required end-to-end product workflows

### 4.1 The critical replay-to-coaching vertical slice

This is the highest-value product workflow and the main target after the startup is reliable:

1. User imports a genuine supported `.replay` file or a compatible replay-reader JSON export.
2. The intake checks file size, format/layout compatibility, checksum/integrity where supported, and parser errors.
3. The parser creates a normalized replay record with explicit source and limitations.
4. The UI displays only data actually exposed by the parser: metadata, participants, supported result records, timestamps, recorded KO/death markers, input-state samples, and supported summaries.
5. The user reviews the timeline and adds a timestamped note/observation.
6. Coach Insights generates a transparent observation linked to the exact source/time window; uncertainty and alternative explanations are shown.
7. The user selects one non-offensive, observable practice objective and a relevant Study Room / Training Lab block.
8. A Practice Cycle records baseline, focused practice sessions, and a later follow-up replay/reflection.
9. The Coach compares the follow-up with the baseline while disclosing match-context differences and sample limitations.
10. The user decides whether the recommendation was useful; feedback updates the local advisory profile.

No stage may silently invent hitboxes, world coordinates, damage, attack connections, true combos, reaction time, controller latency, or intent when the source does not contain those fields.

### 4.2 Replay Theater has three different asset types

- **Native Replay Handoff:** Brawlhalla itself remains the authoritative renderer. FORGE can link/hand off to supported replay playback and an approved recording workflow.
- **Embedded Video:** local MP4/WebM playback, seeking, playback speed, bookmarks, loops, frame stepping only where technically supported, annotations, and future clip export.
- **Replay Data View:** parser output and timestamps. A `.replay` file is not itself a video. A video must be a separately supplied media asset, with an explicit replay/video time offset when matched.

A text model given replay metadata must never claim to have watched the video. A vision system must receive actual sampled frames or a supported video input and must attach timestamp, confidence, evidence type, model/version, and human correction state.

### 4.3 Training loop

The Practice Cycle concept is: import a baseline replay → choose one observable goal → select a Study Room blueprint → complete three focused sessions with duration/clarity/reflection records → import a different follow-up replay → compare descriptive replay context and self-ratings → archive and review the cycle. These comparisons are not causal experiments and not objective skill scores.

## 5. Player development, curriculum, and coaching requirements

The coach must distinguish recorded behavior, user observations, source-backed facts, synthetic examples, and interpretations. Recommendations should use this structure:

- Observation
- Evidence and timestamp/sample window
- Confidence and alternative explanations
- Why the observation might matter
- One practice objective
- Drill or study block
- Retest method and sample requirement
- Known limitations

The first curriculum emphasis from the corrected development brief is ranked readiness, movement control, defensive awareness, recovery awareness, stage-space awareness, consistent input habits, game sense, composure, review discipline, and tournament readiness. Do not import unsupported claims from older playbooks as verified game facts.

The original project history asked for deeper Brawlhalla coverage: Legends, weapons, general move/weapon literacy, settings, true-combo/frame data, dodge windows, matchup knowledge, signatures, movement, reads, opponent adaptation, 1v1/2v2, and professional playstyle study. Those exact game facts must be version- and patch-scoped, sourced, and tested. Historical V10/V10.2 playbooks are requirement/reference inputs, not unquestionable mechanics authorities.

### 5.1 Training content families

- Ranked-set preparation and post-set debrief
- All-rounder training and weapon familiarity
- Movement control and spacing literacy
- Stage-space awareness and positioning review
- Defensive awareness and dodge-choice reflection
- Offstage/recovery decision-making
- Input consistency and control-settings review
- Opponent observation and adaptation notes
- Match review and evidence literacy
- Mental reset/composure routine and session consistency
- Tournament preparation and team practice
- Knowledge lessons and review scheduling

### 5.2 User-reported skill targets to evaluate

Potential review tags include: dodge repetition/predictability, unnecessary jumps, rushed approaches, losing composure, poor spacing, weak stage control, rushed edgeguard attempts, recovery-path predictability, missed fast-fall control, weapon-throw timing, and failure to adapt. The system must require repeat occurrences across a meaningful sample before it calls something a recurring pattern.

## 6. Source recovery and project history

The recovered history contains multiple snapshots and should not be collapsed into a fictional linear product lineage.

### 6.1 Older release labels in the project record

- `forge-brawlhalla-pro-coach-v0.2.0` — early local project folder.
- v0.4.0, v1.0.0, v1.5.0, v2.0.0 — historical archive/snapshot mentions; not all were compared in the current source-recovery pass.
- v2.3.0 — reported Competitive Academy foundation.
- v2.4.0 — reported Guided Training Dojo foundation.
- v2.7.0 — described as having replay, movement-simulation, Match Vault, and broader coaching work, but the original archive was not found in the latest Library inventory.
- v9.5.0–v9.5.2 — later SAGE FORGE engineering line. The private GitHub README refers to a separate 576-file full source handoff; that complete source tree was not present in the audited repo.
- FORGE 3.0 / 4.0 — architecture/feature concepts and integration proposals, not proof of completed production code.

Do not assume v0.x, v2.x, and v9.5.x form one continuous codebase. Preserve original archives and Git histories separately.

### 6.2 Recovered v1.2.0 and v1.3.0 application

The v1.3.0 archive is the strongest recovered executable source candidate for the older replay/training product. It has real code paths for:

- `src/replay-binary.js`: local read-only native replay decoder, bounded compressed/decompressed size and record count, XOR handling after zlib inflation, packet parsing, and embedded player-data checksum validation. The decoder documents binary layouts 268–271. This is not proof every format version has independent golden-fixture coverage.
- `src/replay-adapter.js`: compatible replay-reader JSON export normalization, marked as JSON-origin rather than binary parsed.
- `src/replay-time.js`: millisecond timestamp handling.
- `src/coach-insights.js`: transparent input summaries, directional-state patterns, sample intervals, bounded pre-KO summaries, and timeline events.
- `src/match-notebook.js`: local match reports, timestamp annotations, export/import, and conflict-safe merge.
- `src/practice-cycles.js`: baseline/follow-up replay context and focused learning cycle workflow.
- `src/adaptive-coach.js`: advisory practice plans using replay summaries, progress, reflections, and feedback.
- Training Lab, Study Room, Mechanics Lab, Scenario Lab, Progress, and a 27-entry source-linked Knowledge Base.
- v1.3 UI remaster: 10 primary views, task-based navigation, command palette, responsive sidebar, dashboard driven by saved local state, drag-and-drop replay intake.

Coach Q&A is local/rules-based. No cloud AI provider or computer vision is connected in v1.3. Mechanics Lab examples can be synthetic and must remain labeled synthetic. Replay input timestamps do not prove reaction time or controller latency.

Seven core v1.2/v1.3 modules were byte-identical in the audit: replay-binary, replay-adapter, coach-insights, match-notebook, adaptive-coach, practice-cycles, and training-lab.

### 6.3 SAGE FORGE 3.1-alpha prototype line

This line contains real local prototype logic but is separate from v1.3. The audited alpha-12 source had 21 prototype files, 17 ES modules, 17 test files, and a very large `prototype/app.js` coordinating much of the UI. Main workspace persistence used browser localStorage. It was not the full React/Vite/Tauri production app or the complete 576-file v9.5.2 application.

## 7. SAGE FORGE alpha milestone history

These are milestone records for the alpha prototype. Test counts below belong to the reported milestone environment and must not be confused with Windows launch certification.

| Milestone | Main work recorded | Validation recorded |
|---|---|---|
| 3.1-alpha.3 | Evidence Registry v0.1, typed sources/observations, links from Ghost Study/review/video bookmarks, migration and delete behavior | 51 passed; 0 failed; no browser E2E or Windows runtime |
| 3.1-alpha.4 | Evidence links for ranked sets, tournament matches and sessions; Player Model aggregation and self-assessment retest | 59 passed; 0 failed |
| 3.1-alpha.5 | Knowledge Observatory v0.1, source-linked entries, user hypotheses and five-question knowledge retest | 69 passed; 0 failed |
| 3.1-alpha.6 | V10 Claim Audit Queue importing 23 fact-check rows; append-only claim review events | 81 passed; 0 failed |
| 3.1-alpha.7 | Knowledge Governance: editorial corrections, source disagreement workbench, manual source refresh tracker | 105 passed; 0 failed |
| 3.1-alpha.8 | Patch-aware Knowledge Library expansion, adaptive spaced recall, Lesson Studio, workspace schema 8 | 119 passed; 0 failed |
| 3.1-alpha.9 | Versioned lesson lifecycle, source snapshots, quiz attempts, spaced review sessions, separate learning signals | 136 passed; 0 failed |
| 3.1-alpha.10 | Windows Launcher/Resource Manager v0.1: app handoff, manifest check, Downloads audit, allowlisted tool launch | 144 passed; 0 failed |
| 3.1-alpha.11 | WinGet package workflow v0.2, fixed package IDs, explicit approval, trusted-source metadata check, staging inventory, persistent audit | 158 passed; 0 failed |
| 3.1-alpha.12 | Local-only updater/staging: version/path/manifest/ZIP checks, side-by-side staging, per-file hash verification, append-only audit; no activation | 170 passed; 0 failed |

### 7.1 Important limits in the alpha line

- Evidence records generated by manual workflows are `USER_RECORDED`; that is evidence a user entered something, not objective proof of a gameplay claim.
- Player Model reports independent counts, training totals, manual ranked outcomes, tournament outcomes, and self-reported retests separately. It does not calculate a reliable overall skill score or rank prediction.
- Knowledge Observatory was a starter library (the audited alpha-12 source reports 20 seed records: nine official Patch 11.01 source records and eleven community-maintained references), not a full game database.
- Claim Audit imported 23 ledger rows; this is a queue for review, not proof of truth.
- Correction acceptance is editorial-only. Dispute choices do not certify which source is right. Source refresh is manual; no crawler/patch watcher is connected.
- Learning Engine lesson authoring in alpha-9 exposed only one four-option MCQ per lesson; the scheduling algorithm is a transparent heuristic, not validated cognitive science.
- Tournament Director creates brackets, standings and manually entered results; it does not simulate Brawlhalla games or fetch official results.
- Ghost Study Notebook stores manual sourced observations; it does not automatically analyse professional VODs.
- Launcher package catalogue is fixed and restricted; WinGet source trust does not mean every community package manifest is publisher-verified.
- Update staging is local and side-by-side. No trusted signing key, online release feed, activation, automatic migration, or rollback is implemented.
- Native PowerShell/WinGet/UAC operations were not run on the target Windows PC.

## 8. Recent 1.4 integration and startup failures

### 8.1 Alpha.1 integration attempt

A separate integration workspace used the recovered v1.3 app as its base and attempted to port selected alpha-12 Evidence Registry and Tournament Director systems. It added an Evidence Ledger bridge, tournament storage/UI, module imports, persistence/backup wiring, release docs, tests, and a launcher. The final reported clean-package checks were 160 passed, 0 failed, 1 skipped; build passed; static HTTP smoke paths returned 200; manifest verification passed.

This did not prove browser click-through or target Windows startup. Chromium navigation was blocked in that build environment. The Windows launcher and Tauri app were not executed on the user's HP laptop. The build was not certified as a working Windows release.

### 8.2 Alpha.2 startup-hardening attempt

The follow-up attempt changed the CMD launcher to start a PowerShell loopback server on a dynamically selected port, added a startup diagnostic guard and initialization timeout, and updated version metadata. Reported validation: 163 passed, 0 failed, 1 skipped; build and syntax checks passed. The PowerShell launcher itself was statically reviewed only, not parsed/executed on Windows.

The current Library audit surfaced the alpha-2 checksum and validation record, but not the complete alpha-2 ZIP payload. Treat the package as a previous attempted build, not a trusted current baseline. The user reported errors and that the app would not run. Do not claim the root cause without the actual console/error output.

### 8.3 Stable fallback package now available

The recovered v1.3.0 source was repackaged as:

`FORGE-STABLE-FALLBACK-1.3.0-2026-11-23.zip`

- Exact size: 327,532 bytes
- SHA-256: `bf03b32c5c254b85a226704fcaa6a25f071a132713efcc1d259b988728297ea7`
- ZIP integrity check: passed
- `npm run check`: passed; 123 passed, 0 failed, 1 skipped (124 total)
- `npm run build`: passed
- HTTP smoke for app entry and core app/style/replay modules: passed
- Port collision check: second server selected 4174 after 4173 was occupied
- Clean extraction packaging check: recorded as performed
- **Not done:** execute the CMD launcher on the user's Windows laptop; build a Tauri installer; browser interactive visual click-through; execute real golden replay fixture in the final fallback package context.

The fallback `START-FORGE.cmd` requires Node.js 20+ and checks for `node`. It runs `node build.mjs` and then `node server.mjs`. The package does not require Python for this launcher. Desktop Tauri packaging has additional prerequisites and is not the normal browser launch path. Do not promise that this fallback will run on a target laptop until it is actually launched there.

## 9. Source archive and preservation register

### 9.1 Recovered original archives

| Archive | SHA-256 | Notes |
|---|---|---|
| Forge-Brawlhalla-Pro-Coach-v1.2.0.zip | `c34374005b074bc49e98fbe3371c49c115f96b3a8b22286bae52817773955520` | ZIP integrity clean; sidecar matches |
| Forge-Brawlhalla-Pro-Coach-v1.3.0.zip | `14eb71cb6ee10ef59bfb490a166a9f338b26c4bd821423f2362e115290ee8327` | ZIP integrity clean; sidecar matches |
| SAGE-FORGE-V3.1-ALPHA.12-2026-11-23.zip | `063c291fdd5034711552775ef1efa7038884f5b0539552cc1819ab730606143d` | ZIP integrity clean; sidecar matches |

### 9.2 Alpha-11/12 preservation package

- Alpha-11 release ZIP SHA-256: `b2cb0bba06e2fe4131e539fa8b96eab7001191facbf4f8f4327e6d2d8ef115b5`
- Alpha-11 working checkpoint ZIP SHA-256: `e68771bbc17d7cebdb6de155a2f9c2efb7e607d1954b2f1548f8c8593fcbc952`
- Alpha-12 release ZIP SHA-256: `063c291fdd5034711552775ef1efa7038884f5b0539552cc1819ab730606143d`
- Portable Git history bundle SHA-256: `765ad69cbcd78b0a4b39a59ed01e6fa58ebb6e9495f5138d7a7c8810e04b0647`
- Original project prompt transcript: 410,630 bytes; 13,275 lines; SHA-256 `f7ad05f12052ba82d6936979cf05d81d6a911d9425826f281da71e28eb9d9981`.
- Alpha-12 portable history branch: `history`; alpha-11 checkpoint tag `v3.1.0-alpha.11-working-checkpoint`; alpha-12 tag `v3.1.0-alpha.12`; alpha-12 final commit `c5061bebd814419d30bee3cf08a37734c22a4217`.

All historical archives should remain immutable. New work starts from a fresh clone/copy and new branch. Re-run checksums before use.

## 10. What exists, what is specified, and what is missing

### 10.1 Implemented in recovered v1.3 source (module/build-level verification)

- Local native replay intake/parser for documented layouts 268–271 with bounded processing and checksum logic.
- Compatible replay-reader JSON export adapter.
- Normalized replay metadata/input/KO timeline summaries.
- Local rules-based Coach Insights and Q&A.
- Match Notebook reports, notes and backup/import/export.
- Practice Cycles with baseline/follow-up summaries and three focused sessions.
- Adaptive Coach local recommendations using recorded replay summaries/history/reflection/feedback.
- Training Lab, Study Room, Mechanics Lab, Scenario Lab, Knowledge Base, Progress.
- Local MP4/WebM video player and manual time alignment/bookmarks.
- Responsive remastered UI, command palette, drag-and-drop replay intake.

### 10.2 Implemented in SAGE FORGE 3.1-alpha.12 prototype (module/static-test verification)

- Today/profile/training session workflow and eight self-reported assessment categories.
- Manual ranked-set logger and manual opponent observations.
- Tournament brackets/standings/manual scores for single-elimination, double-elimination, round robin, and Swiss formats.
- Ghost Study manual notebook.
- Evidence Registry with source/observation records and provenance.
- Player Model that aggregates separate domain summaries without total skill score.
- Knowledge Observatory starter catalog, search/filters, user hypotheses, knowledge retests.
- 23-row Claim Audit queue and append-only review events.
- Knowledge Governance corrections, disagreement review and manual source refresh.
- Lesson Studio, versioned lesson snapshots and spaced-review scheduler.
- Launcher/resource manager catalogue, local file checks, package approval gates and WinGet staging prototype.
- Local updater inbox, archive inspection, side-by-side staging and hash recheck.

### 10.3 Implemented in the recent 1.4 integration attempt (not trusted for runtime)

- Selected alpha-12 Evidence Registry and Tournament Director contracts/logic integrated into v1.3 shell.
- New Evidence Ledger bridge and Competition Workspace storage/UI.
- Replay import and Match Notebook report links into the Evidence Ledger.
- Backup/restore wiring and startup diagnostic experiments.

This branch must be repaired or selectively re-integrated only after stable v1.3 launch is confirmed.

### 10.4 Specified or partially implemented; do not overclaim

- Complete 120-system source blueprint.
- Full production React/Vite/Tauri app and original v9.5.2 source.
- Full Brawlhalla Knowledge Observatory/encyclopedia and move-level authoritative database.
- Advanced opponent intelligence, matchup database and robust 2v2/team analytics.
- Vision-based Watch Along, VOD/YouTube pipeline, OBS/FFmpeg capture/clip pipeline.
- Official ranked history/rank API mirror and live tournament/event feeds.
- Native hardware/sensor/frame-time/network telemetry providers.
- Full research/simulation Foundry, self-play/RL, and validated Player Digital Twin.
- Reusable SAGE Engine kernel/services and production SFS ecosystem.
- SAGE OS/Droid common runtime integration.

### 10.5 Missing/blocking inputs

1. Complete v9.5.2 production source tree (historically described as 576 files) is not in the audited private GitHub tree.
2. v2.7.0 archive was not found in Library inventory.
3. Other v0.x/v2.x archives and the cited v3.0 archives/checksum pair still need recovery/inspection.
4. No dedicated golden replay fixture pack was available for complete layout-version compatibility certification. A historical v1.3 status note mentions a separate format-271 check; this does not certify every layout 268–271.
5. No target-machine Windows launch/error log has been captured in the work summarized here.
6. No successful full browser click-through/visual E2E is recorded.
7. No complete Tauri Windows installer build/install test is recorded.
8. No GitHub alpha-12/1.4 push/merge/release publication was performed in the audited history.

## 11. Knowledge, data, and trust architecture

### 11.1 Evidence types must stay separate

- `ReplaySample` — native parser output such as recorded input samples.
- `ReplayEvent` — event actually exposed by the replay format.
- `VideoObservation` — visible event from a sampled frame/video segment.
- `ManualObservation` — user-authored note.
- `CoachInterpretation` — reasoned interpretation linked to evidence.
- `PerformanceSample` — device/network reading with units and collection method.
- `KnowledgeClaim` — sourced technical statement with patch scope and verification status.

Do not collapse these into a generic event, and never promote a user note into measured truth.

### 11.2 Required provenance fields

Every evidence/knowledge/coach item should carry source ID, source type, origin/provenance, timestamp or sample window, patch/game version, parser/model version, confidence, validation status, human confirmation/correction state, created/reviewed date, and limitations where applicable.

Provenance labels used across the project include `USER_RECORDED`, `MEASURED`, `OFFICIAL_SOURCE`, `INFERRED`, `UNAVAILABLE`, `PERMISSION_REQUIRED`, and `AI_HYPOTHESIS`. Use them consistently and explain what each means.

### 11.3 Knowledge governance

- Official publisher facts and community-maintained references must be clearly distinguished.
- A URL existing does not independently verify its content.
- Published-claim corrections are editorial overlays, not factual certification.
- Dispute preferences do not automatically rewrite the Knowledge Library.
- Manual source refresh is not automatic monitoring.
- Knowledge quiz scores measure recall of stored questions, not in-game execution or overall mastery.
- Exact frame/move claims require patch scope, reliable source, reproducible validation and review history.

## 12. Device, network, and performance intelligence

The target should eventually support read-only hardware inventory: CPU, cores/threads, RAM, GPU/driver, display/refresh rate, storage, OS/build, network adapter, battery/power state, and any reliable sensors actually exposed. Missing sensors must report `UNAVAILABLE` or `PERMISSION_REQUIRED`; never fabricate values.

Performance samples should include measured FPS/frame-time distribution, stutter events, CPU/GPU/RAM/disk load, supported temperatures/clocks, capture impact, and a repeatable benchmark protocol. Network readings need named endpoints, units, time and method. Generic internet RTT must not be labelled Brawlhalla server ping.

Planned Windows providers include supported CIM/WMI, DXGI/PDH, PresentMon and optional LibreHardwareMonitor where available. A read-only scanner and reversible recommendations are mandatory; no automatic game-file modification.

## 13. Tournament, pro study, and external game data

- Tournament Director's present prototype records local brackets/results manually.
- Future work includes seed policies, best-of series, draws/tiebreakers, region/ruleset settings, event scheduling, team/2v2 profiles, result evidence/dispute workflow, and organiser/broadcast helpers.
- Official rank data should be a read-only dated snapshot with API provenance, caching, rate limits and a clear error state. Do not overwrite historical snapshots.
- Pro Study should support user-selected public VOD references, timestamps, source metadata, manual notes, side-by-side comparison, and later vision observation of actual selected frames. No automatic pro-style extraction is implemented today.
- Community posts are opinions/context, not evidence of game mechanics.

## 14. Research & Simulation Foundry

A future advanced area inside the existing product pillars, not a separate navigation silo:

- Data Foundry: versioned replay/video/screenshot/annotation datasets, quality reports and splits.
- Perception Studio: frame observations, event candidates, confidence and human correction.
- Environment Lab: movement-only educational simulations, each with explicit fidelity level.
- Agent Research Lab: isolated research agents and behavior-learning experiments.
- Training Orchestrator: reproducible runs, config, checkpoints, and resource limits.
- Evaluation Arena: held-out tests, baselines, regression checks and statistics.
- Model Registry: model version, datasets, config, evaluation report and approval state.
- Coach Intelligence Bridge: only validated findings reach the player-facing coach.

Coaching AI and experimental research agents are different systems. A movement simulator is not the full Brawlhalla game engine. Simulation results cannot be presented as live-client facts without validation.

## 15. SAGE Engine and SAGE Format System (future platform direction)

### 15.1 Seven-layer SAGE Engine concept

1. Kernel — stable runtime/contracts.
2. Platform adapters — Windows, Android, Linux, web and external app interfaces.
3. Runtime — lifecycle, module loader, service registry and permissions.
4. Services — data, events, commands, jobs, workflows, connectors, notifications, media.
5. Intelligence — model gateway, retrieval, memory, automation.
6. Experience — shared UI components, themes, accessibility and dashboards.
7. Studio — developer tools, project builder, visual editor and diagnostics.

Shared service concepts include Kernel, Runtime, EventBus, CommandBus, Data, Jobs, Workflow, Identity, Secrets, Config, AI, Knowledge, Connect, Media, Assets, Script, Observe, Update, Test, SDK, Format System and Package Manager.

Potential technology split: Rust for privileged/core services, TypeScript for interfaces/UI, Lua for constrained extensions, Python isolated workers for analysis, Kotlin for Android-native adapters, and WebAssembly as a later sandbox option. This is a proposal, not current implementation.

### 15.2 SAGE Format System (SFS)

SFS is specified as a future format registry/schema/version/migration/integrity framework, not a complete implemented file ecosystem. `.sagepack` in alpha prototypes is an experimental JSON envelope/workspace backup, not production SFS. Proposed SAGE extensions include `.sageproj`, `.sagecfg`, `.sagedata`, `.sagepack`, `.sageplugin`, `.sagemod`, `.sagescript`, `.sagemodel`, `.sageasset`, `.sagelib`, `.sagelog`, `.sagereport`, `.sagesnapshot`, `.sagebackup`, `.sagestream`, `.sagearchive`. Proposed FORGE formats include `.forgeplayer`, `.forgematch`, `.forgereplay`, `.forgecoach`, `.forgetraining`, `.forgetournament`, `.forgeknowledge`, `.forgeworkspace`. Check names for collisions before registration.

SFS safety requires file signatures/registered identifiers where relevant, schema validation, bounded decompression, path-traversal protection, dependency checks, integrity hashes, optional encryption using mature libraries, trusted signatures, safe migration/recovery, and no automatic script execution on import.

## 16. Roadmap — what we are about to do

### P0 — Stop the release churn and prove a stable Windows baseline (NOW)

1. Use the recovered v1.3 fallback as the baseline candidate; do not overlay alpha1/alpha2 or alpha12 files on top of it.
2. Verify Node.js 20+ is installed on the target laptop. The launcher prints a clear message if `node` is missing.
3. Extract to a new directory and launch `START-FORGE.cmd` from that directory. Keep the terminal window open.
4. Capture the exact CMD/PowerShell/browser error and the first failing module/request; do not infer the root cause from test counts.
5. Confirm the browser reaches the app shell and that navigation, replay import, Coach Desk, Notebook, Training Lab, Study Room, Knowledge Base, and Progress each work.
6. Export a backup and verify it can be restored before any new feature integration.
7. Record Windows build, Node version, browser, exact command, error and screenshot/console output.

**Acceptance gate:** launch from clean extraction, repeat launch twice, no uncaught startup/module error, all core pages load, one real supported replay fixture imports, one note persists after restart, backup restores successfully. Do not call it stable until this is run on the user's laptop.

### P1 — Recover missing source and lock a single source of truth

- Recover v9.5.2 full source, v2.7.0, older archive snapshots and replay fixtures if available.
- Preserve source archive hashes, Git remotes, branches, tags, lockfiles, package manifests, build scripts and tests.
- Build a feature-to-file map. Reconcile conflicting inventories (historical 431, 175, 446, 1,320-item counts) without summing duplicates or treating names as code.
- Decide which systems remain in v1.3 and which alpha12 systems should be ported. Preserve both source lines untouched.
- Establish one capability ledger with implementation/test/runtime proof for every status.

### P2 — Complete the replay-to-coaching vertical slice

- Golden fixtures for each officially supported replay layout; valid, corrupt, truncated, oversized and unsupported-format tests.
- Parser → normalized replay → timeline → evidence → notes → Coach Insight → drill → practice cycle → follow-up comparison.
- Persist user data and verify export/import/migration parity.
- Build browser E2E tests for actual navigation/forms/reload.
- Explicitly display the parser's real limits; never infer unprovided game events.

### P3 — Integrate alpha12 evidence/knowledge/tournament systems into the stable shell

- Port one module at a time behind a tested adapter.
- Evidence Ledger should link the replay/Notebook/Practice Cycle records to alpha-style evidence without changing the original record semantics.
- Import Player Model, Knowledge Observatory, Claim Audit, Knowledge Governance, Learning Engine and Tournament Director only after schema and persistence migration tests exist.
- Keep tournament manual-entry vs official result provenance distinct.
- Do not import alpha12's launcher/updater until Windows host validation and signed release design are complete.

### P4 — Complete Academy and source-backed knowledge

- Multi-question lesson builder and import/export.
- Expand patch-aware Knowledge Observatory using official sources first and clearly labeled community references second.
- Add full Legend roster metadata and game glossary after data-source plan.
- Build verified mechanics curriculum and game-test audit process.
- Keep source date, patch scope, review status, and correction history on every claim.

### P5 — Match/VOD/vision pipeline

- Replay Passport and explicit replay/video timecode offset workflow.
- User-approved OBS capture, FFmpeg/ffprobe metadata, frame extraction, and selected clip export.
- Video AI Watch Desk only after a vision provider actually receives sampled frames/video.
- Store timestamped observations, confidence, provider/model version and human correction.
- Multi-VOD/pro-player study, comparison, style cards and public-source citations.

### P6 — Player development, competition and 2v2

- Team/partner identity and separate team stats.
- Tournament seeding, best-of, draw/tiebreaker, event settings and dispute workflow.
- Official Rank Mirror with caching, limits and dated snapshots if API conditions allow.
- Better opponent study and post-set debrief.
- Training calendar, reminders and team practice planning.

### P7 — Performance Centre and game runtime bridge

- Windows read-only hardware inventory and sensor provider.
- PresentMon frame-time provider where technically available.
- Endpoint-labelled RTT/jitter/loss probe; do not claim real game-server ping without an appropriate endpoint.
- Repeatable before/after benchmark workflow.
- Supported external game launch/handoff and capture observation only; no process-memory manipulation, anti-cheat interference, or input injection.

### P8 — Research & Simulation Foundry

- Recover/audit any existing movement simulator before rebuilding.
- Dataset registry, scenario composer, experiment tracking, model registry, evaluation arena and environment-fidelity report.
- Keep research agents separate from human coaching AI.
- Evaluate models on held-out evidence; no research result enters advice without review.
- Player Digital Twin only after data, uncertainty, sample-size and evaluation requirements are satisfied.

### P9 — SAGE Engine / SFS shared foundation

- Define Kernel/runtime/service registry, versioned contracts, events/commands, permissions, config/secrets, jobs/workflows, logging and diagnostics.
- Define Game Adapter and Extension SDK.
- Build SFS 1.0 registry/schema/package/validation/migration/integrity contracts.
- Only then integrate shared platform capabilities into FORGE, SAGE OS and SAGE Droid.

### P10 — Desktop release and broader ecosystem

- Production React/Vite/Tauri architecture only after full source reconciliation; retain Tauri 2 if original source confirms it, do not restart in Electron without evidence.
- SQLite/versioned migrations, native dialogs, controlled file access, backup/restore, logs and signed updates.
- ForgeCreative assets, screenshot annotation, player/team cards, broadcast graphics, Community Radar, creator/pro directory, custom dashboards and declarative Builder.
- Windows 10/11 test matrix including 1366×768, keyboard-only access, low-memory operation, install/uninstall, update/rollback.

## 17. Hard release and quality gates

No alpha number or “done” status is allowed to substitute for these gates.

1. **Source gate:** immutable baseline tag/archive, Git status, source inventory, exact diff.
2. **Build gate:** clean install/build from fresh extraction; record exact versions and commands.
3. **Unit gate:** domain logic, schemas, imports, edge cases, corrupt inputs.
4. **Integration gate:** parser, data store, evidence, coach, notebook and training interfaces.
5. **Browser E2E gate:** click through main user paths, refresh/reopen persistence, backup restore, responsive layout and keyboard interaction.
6. **Windows gate:** run CMD/PowerShell on target Windows; capture stdout/stderr, browser console, process exit and ports; verify no external dependencies missing.
7. **Replay gate:** real golden fixtures for every claimed supported layout; unsupported/corrupt/oversized files fail safely.
8. **Privacy gate:** local-first behavior confirmed; user media/account data are not silently uploaded.
9. **Performance gate:** cold start, memory footprint and representative workflow on target HP EliteBook class device.
10. **Packaging gate:** manifest hashes, ZIP CRC, sidecar digest, clean extraction, exact release notes, rollback path.
11. **Honesty gate:** report passed, failed, skipped, not run, blocked. Never describe a skipped test as passing.

## 18. Multi-agent engineering plan: ChatGPT/SAGE + Grok + Mistral Vibe + Z.ai

### 18.1 Shared source-of-truth

All agents use this dossier and the root `AGENTS.md`. The root file is intentionally concise, durable, and actionable. Each specialist workflow is an open Agent Skills-style `SKILL.md`. The canonical skill source is `.agents/skills/`, which is a portable shared location supported by current Grok Build, Mistral Vibe Code CLI, and Z.ai ZCode documentation. Platform-specific locations can be used as copies if a product version does not discover the common folder.

### 18.2 Suggested responsibilities

- **Project owner:** decides priorities, approves destructive/irreversible changes, provides local runtime evidence, owns personal media/data and final release decision.
- **ChatGPT / SAGE (integration lead):** maintain dossier and capability ledger, resolve conflicting advice, design migration boundaries, review diffs, coordinate tasks, verify claims and produce integrated release artifacts. Do not claim local Windows access or tests not run.
- **Grok Build (source investigator / debugger):** fast repository navigation, source lineage and dependency audit, root-cause investigations, replay parser forensic review, targeted bug fixes, test generation, and independent diff review. It must read project rules/skills first.
- **Mistral Vibe Code (implementation specialist):** scoped multi-file implementation, modularization, UI work, adapters, test writing, build/debug loops, and PR-ready diffs. Use project-level Agent Skills and Vibe's `/reload` after adding skills.
- **Z.ai ZCode (long-context planner / verification reviewer):** turn a scoped issue into a stepwise plan, inspect wide source changes, implement isolated modules, run tests and provide a skeptical review of assumptions and regressions. Use `AGENTS.md` and Skills page/imported project skills.

These are default lanes, not vendor rankings. Any agent may challenge another agent's conclusions, but only the integrator should merge final changes.

### 18.3 Coordination rules

1. One canonical repository and one agreed baseline tag.
2. Every task gets a unique ticket and branch/worktree. Example: `agent/grok-replay-fixture-audit`, `agent/vibe-evidence-adapter`, `agent/zcode-launch-smoke-tests`.
3. Never let two agents edit the same live working tree simultaneously.
4. No agent independently changes app architecture, package manager, runtime framework, database, or major dependencies without an approved design note.
5. Each task must state: objective, allowed files, forbidden files, input contract, acceptance tests, and handoff format.
6. Agents report files changed, rationale, commands run, exact test counts, failed/skipped/not-run tests, known regressions, and commit/diff hash.
7. Submit diffs or commits on isolated branches. Integrator performs cherry-pick/rebase only after reviewing conflicts and rerunning tests.
8. Never copy API keys, tokens, private match files, account IDs, or raw personal recordings into prompts, Git, issue comments, or public reports.
9. Do not allow autonomous agent permissions for broad shell deletion, drive-wide changes, publishing, package deployment, or remote Git push. Ask the owner for approval.
10. End each work session with a short machine-readable handoff so another agent can continue.

### 18.4 Task ticket template

```text
TICKET: FORGE-XXX
BASELINE: <tag/archive/commit>
OBJECTIVE: <one measurable result>
SCOPE: <allowed files/modules>
DO NOT TOUCH: <protected paths/features>
CURRENT EVIDENCE: <logs/tests/fixtures>
IMPLEMENTATION PLAN: <short ordered steps>
ACCEPTANCE: <specific user journey and tests>
OUT OF SCOPE: <explicit exclusions>
HANDOFF: <diff/commit, files, test output, residual risks>
```

### 18.5 Agent acceptance standard

A task is not complete because an agent says “implemented.” It is complete only when the requested behavior exists in code, the real flow is exercised, automated tests pass, and remaining runtime limitations are stated. Any skipped or unavailable validation must remain visible in the handoff.

## 19. Custom skill library included in this kit

The ZIP contains ten portable Agent Skills folders under `.agents/skills/`:

1. `forge-project-orientation` — load the current project context, separate code lines, and identify correct baseline.
2. `forge-source-recovery` — immutable archive recovery, manifest/hash/Git/source inventory and lineage report.
3. `forge-replay-pipeline` — replay parser safety, normalization, golden fixtures, timeline semantics and video separation.
4. `forge-evidence-knowledge` — provenance, knowledge governance, patch scope, claims and evidence links.
5. `forge-coach-engine` — evidence-linked recommendations, training cycles, feedback and no-fabrication rules.
6. `forge-ui-runtime-debugging` — reproduce startup errors, inspect launcher/ports/module imports and debug user-visible runtime failures.
7. `forge-test-release-certification` — unit/integration/E2E/Windows/replay/release acceptance and truthful test reports.
8. `forge-game-research` — source-grounded Brawlhalla and pro-study research with patch/version checks.
9. `forge-curriculum-tournament` — training plans, Academy, events, brackets, 1v1/2v2 and provenance separation.
10. `forge-multi-agent-handoff` — ticketing, branch isolation, diff handoff and merge control.

The skill kit includes root `AGENTS.md`, agent-specific starting prompts for Grok, Mistral Vibe, and ZCode, platform installation notes, and a coordination guide. Do not assume that installing a skill grants tools or permissions. It gives the agent reusable instructions only.

## 20. Platform setup notes (checked 24 November 2026)

### 20.1 Grok Build (xAI)

Current Grok Build documentation describes project rules in `AGENTS.md` and reusable skills under `.grok/skills/` and `.agents/skills/`. The docs also mention compatibility with Claude/Cursor skill locations. Skills are auto-invoked when applicable or can be called by slash command; Grok's `/create-skill` can draft new skills. Run `grok inspect` in the repo to check which rules/skills were discovered. Use a trusted project folder before enabling local rules. This kit places the canonical skills in `.agents/skills/` so they are shared with the other agents.

### 20.2 Mistral Vibe Code CLI (the assumed meaning of “Vibe AI”)

Mistral's current Vibe Code CLI documentation describes skills in `.vibe/skills/` and `.agents/skills/`, and global skills in `~/.vibe/skills/` or `~/.agents/skills/`. Vibe follows the Agent Skills format. Add/change skill files while in a trusted project, then use `/reload` if they do not appear. The CLI also loads `AGENTS.md` after folder trust is granted. Its configuration supports custom `skill_paths`, `enabled_skills`, and `disabled_skills`.

**Naming caveat:** “Vibe AI” can refer to more than one product. This adapter assumes the user means **Mistral Vibe Code**, not the separate Vibe Work/web product or unrelated Vibe AI websites. The portable `.agents/skills/` and `AGENTS.md` are the safest shared starting point. If the intended Vibe product is different, only the platform installation section needs replacing; the skills themselves remain portable.

### 20.3 Z.ai ZCode

Z.ai's ZCode documentation supports skills in `.zcode/skills/` and `.agents/skills/`, plus `~/.zcode/skills/` for user-level skills. It reads the workspace-root `AGENTS.md`; its current guide says it does not scan nested AGENTS files or expand imports, so keep the project's most important instructions in the root file. Skills can be enabled from Settings → Skills, selected with `$skill-name`, or auto-activated by description. ZCode also has workspace memory, which is optional and off by default in the documented flow.

### 20.4 Cross-platform installation strategy

- Keep canonical shared skills in `.agents/skills/` and root rules in `AGENTS.md`.
- If the app needs local duplicates, mirror the same directories into `.grok/skills/`, `.vibe/skills/`, or `.zcode/skills/` only after checking that discovery works in the installed version.
- Never maintain three different versions of the same skill. The common copy is canonical; provider copies are generated mirrors.
- Inspect skill discovery after installation and test one explicit skill invocation before relying on auto-trigger.

## 21. First prompts for the three coding agents

### Grok Build

> Open `AGENTS.md` and the `forge-project-orientation` skill. Inspect the repository and identify the exact current branch, commit, app entry point, launcher, runtime dependencies, build/test commands, and existing uncommitted changes. Do not edit files yet. Compare the code you find with this dossier and report: (1) which source line this checkout belongs to, (2) the last verified baseline, (3) the smallest reproducible startup path, (4) the first concrete launch/runtime risk, (5) missing fixtures/dependencies, and (6) a minimal ticket with acceptance criteria. Do not call anything fixed or launch-verified without executing it in the target environment.

### Mistral Vibe Code

> Read root `AGENTS.md` and activate `forge-project-orientation` plus `forge-ui-runtime-debugging`. Work only in the assigned branch/worktree. First map the startup path from `START-FORGE.cmd` through build/server/app entry to first-render modules. Reproduce the issue using available tools. Do not refactor or add features before identifying the first failure. Make the smallest reversible fix, add a regression test, run the focused test and full suite, then provide a diff and exact test output. Never change unrelated modules or package dependencies.

### Z.ai ZCode

> Read root `AGENTS.md`, inspect the full repository context, and use `forge-project-orientation` and `forge-test-release-certification`. Treat this as a recovery/debugging task, not a feature request. Independently audit launch prerequisites, script compatibility, port selection, browser module imports, persistent data paths, and Windows-specific behavior. Produce a skeptical findings report with reproducible evidence and ranked fixes. If asked to implement, change only the assigned files, create regression coverage, and report exactly which checks were run versus not run.

## 22. Immediate open issue / next working session

**Current blocker:** user reports that the 1.4 build produced too many errors and did not run. The specific first error has not yet been captured in this consolidated record. The v1.3 fallback is packaged and archive-verified but its Windows launcher is still untested on the target HP machine.

The next session must start by determining whether Node.js 20+ is installed, then launching the fallback from a clean extraction while keeping its terminal visible. Capture the exact first CMD output, Node error, server exception, browser console error, or failed network request. Fix that one failure and rerun the core workflow. Do not create alpha.3 or add a new feature before this is resolved.

The minimum first successful user journey is:

- app opens in browser with no startup exception;
- sidebar/navigation and Command Centre render;
- open Replay Review and import a valid supported replay (test fixture supplied by the user);
- view parser summary/timeline and add a Match Notebook note;
- open Training Lab or Study Room and save a session;
- refresh/restart and confirm data persists;
- export and restore a backup;
- complete with a repeatable launch from a clean folder.

## 23. Naming, release, and change-control policy

- Product names: **SAGE Engine**, **FORGE**, **SAGE FORGE 3.1**, and **FORGE Brawlhalla Coach** only where version/source context is clear.
- Never label a prototype alpha as production-complete.
- Keep historical archives, source bundles and sidecars immutable.
- New release means new directory, new tag/branch, new manifest, new checksum, change log, and rollback note.
- Use semantic versions consistently; do not invent overlapping `v1.4`, `3.1-alpha`, or `v9.5` lineage relationships.
- A release report must state the target OS and tests actually run, plus every skipped/unavailable check.
- GitHub push, merge, publication, and deployment require explicit project-owner approval.

**Operating principle:** recover before rebuilding; preserve before refactoring; prove one end-to-end working slice before adding more dashboards; cite evidence before coaching; test the real target before calling a release stable; and use multiple AI agents as isolated contributors to one disciplined project, not as competing sources of truth.

## 24. References and source register

### Recovered project artifacts and records

- **Core audits and brief:** `MASTER_PROJECT_BRIEF_2026-11-23.md`, `SOURCE_RECOVERY_AUDIT_2026-11-23.md`, `SOURCE_CODE_REALITY_AUDIT_2026-11-23.md`, `PRESERVATION_AUDIT_2026-11-23.md`.
- **Milestone history:** `MILESTONE_V3_1_ALPHA_3_IMPLEMENTATION_REPORT.md` through `MILESTONE_V3_1_ALPHA_12_IMPLEMENTATION_REPORT.md`; alpha-11/12 developer handoffs; `ROADMAP.md`, `ROADMAP(1).md`, `ROADMAP(2).md`.
- **User-supplied product inputs:** original `Write_Brawlhalla_Coach_Prompt.txt` transcript (preserved unchanged), corrected Patch 11.01 Competitive Development Handbook, and historical V10/V10.2 playbooks.
- **Recovered code artifacts:** `FORGE-STABLE-FALLBACK-1.3.0-2026-11-23.zip` with sidecar; v1.2, v1.3 and alpha-12 preserved archives; alpha-11/alpha-12 portable Git bundle.

### Current platform documentation

- Grok Build skills: https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/08-skills.md
- Grok Build project rules: https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/12-project-rules.md
- Mistral Vibe Code skills: https://docs.mistral.ai/vibe/code/cli/skills
- Mistral Vibe Code configuration: https://docs.mistral.ai/vibe/code/cli/configuration
- Z.ai ZCode skills: https://zcode.z.ai/en/docs/skill
- Z.ai ZCode project instructions: https://zcode.z.ai/en/docs/agents


