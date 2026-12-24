# Forge — Product Architecture

*(v7.0.0: the shell implements the nine-destination map at the end of this section; the historical six-system analysis below remains accurate for module-level boundaries.)*

## v7.0.0 destination map (normative shell structure)

Since 7.0.0 the implemented shell mirrors the master prompt's nine major destinations; every workspace lives in exactly one destination and grouped workspaces switch through in-view destination tabs:

| # | Destination | Workspaces (view ids) |
|---|---|---|
| 01 | Main Dashboard | `overview` |
| 02 | AI Coach | `ai` |
| 03 | Training Lab | `pro`, `scenario`, `library`, `simulator` |
| 04 | Replay Studio | `replays`, `watch` |
| 05 | Match Intelligence | `notebook`, `intelligence` |
| 06 | Knowledge Codex | `codex` |
| 07 | Pro Academy | `knowledge` |
| 08 | Competitive Hub | `competitive`, `academy` |
| 09 | Progress Centre | `progress` |

Settings & privacy (`settings`) remains a workspace utility, not a destination. The mapping is contract-tested (`tests/product-architecture-ui.test.js`) and enforced by the `DESTINATIONS` registry in `src/app.js`.


**Current release:** 2.9.0 — Guided Movement Challenge Loop  
**Purpose:** Keep the website, feature inventory and roadmap aligned. This document describes shipped capabilities, foundations and the next safe product-development milestones.

## Product principles

1. **One coherent player-development product.** Guided learning, account records, match review, study references and performance history should share a consistent learning loop.
2. **Visible maturity labels.** Live, foundation and limited-data systems must not be presented as equivalent.
3. **Evidence before claims.** Recorded replay facts, video observations, sourced references and personal reflections remain distinct.
4. **Source awareness.** Version-sensitive reference claims require a clear source, checked date and confidence label.
5. **Local-first and user-controlled.** Replay/video processing and personal development records remain local by default. Exports are user initiated.
6. **No invented data.** Missing, ambiguous or unsupported facts remain unavailable rather than being filled with guesses.

## Six product systems


### Brawlhalla Training Environment — v2.5.0

The Training Environment is a local setup planner, not a game integration. It records bot difficulty, general movement behaviour, supported training route, planned review tools, session objective and notes. The in-game settings must be applied by the player. Forge does not observe or grade the actual session.

- Bot labels: Pushover, Easy, Medium, Hard, Extreme and Chosen; Pushover is treated as a Training AI option rather than a universal lobby setting.
- Movement-only bot configuration: Stand, Jump, Evasive and selected difficulty AI, with general jump responses.
- Supported routes: Standard Training, Training Mode in Queue, Bot Match, Custom Bot Lobby, Tutorial, Challenges and Offline Tournament.
- Training tools: Frame Step and Show Force.
- Five deterministic presets, local setup persistence, checklist copy and Progress session logging.
- Scope remains general movement and observation; it does not mirror every in-game Training tab or all match configuration.

### Playable Movement Simulator — v2.6.0 foundation, expanded in v2.9.0

The Movement Simulator is a self-contained, movement-only 2D platform sandbox. It is separate from the manual Training Environment setup planner and does not control the Brawlhalla client. v2.9.0 adds a guided challenge attempt loop on top of the movement model.

- 60 Hz fixed-step simulation with pause, resume, single-frame stepping and 0.5×/1×/2× speed.
- Grounded horizontal movement, air steering, configurable jumps, fast-fall input, platform landings and stage resets.
- Five movement scenarios: Free Movement, Platform Circuit, Precision Landing, Stage Return and Wall Return. A separate five-item Guided Movement Challenge catalogue adds objective and completion rules, including Dash-Jump Landing.
- The movement baseline includes two aerial jumps, side-wall jumps, fast-fall input and one-way platform drop-through.
- Run metrics include simulation frames, speed, ground/aerial/wall jumps, landings, falls, maximum height and player-authored distance (moving-platform carry is excluded).
- v2.7.0 added Hattori/Yumiko/Petra attribute references, independent calibration profiles per Legend/stance and five abstracted map variants.
- v2.8.0 extends the stance catalogue to Base, four standard stances, four Super Stances and Challenge Stance for each supported Legend, with source-backed values and unlock levels.
- v2.8.0 recognises dash and the nine-frame dash-jump input window, but leaves dash velocity/carry and chain/cooldown details as explicit estimates or unsupported states.
- v2.8.0 adds seven repeatable comparison samples. Three-to-five game observations are summarised with median, mean, range and CV; stale values are cleared when comparison context changes.
- Trajectory preview accounts for the sandbox's remaining dash-jump carry, and Progress notes record selected Legend stats plus dash/jump counts.
- v2.9.0 adds fixed-step challenge attempts, objective completion checks, execution-quality labels, locally stored history and exact-profile personal-best comparisons; setup controls lock during an active attempt.
- A legacy v2.6 calibration is read as a starting point for new profiles; it is not deleted or overwritten.
- Values remain sandbox estimates. The public Developer API does not provide the full movement-physics engine or exact numeric curves; no direct stat-to-physics formula is invented.
- Map geometry and Mammoth movement timing are simplified estimates based on published descriptions. Original abstract graphics only; combat, weapon, attack and hitbox simulation are not included.

See `docs/BRAWLHALLA_MOVEMENT_SIMULATOR.md`, `docs/BRAWLHALLA_MOVEMENT_CALIBRATION_v2.8.0.md` and `docs/MOVEMENT_CHALLENGES_v2.9.0.md` for current sources, sample procedures, migration and known limits.

### 01 — Forge Command Centre

**Status: Live.** The Command Centre is the product home and map of the whole system.

Current functions:
- Current learning focus and a next-step suggestion.
- Practice totals, session count, evidence exercises and recent activity.
- Active practice-cycle state and system maturity labels.
- Coach reliability and data-boundary reminders.
- Six-system product map and links to existing workspaces.

Direction: a unified home for current goals, recent reviews, upcoming practice, personal development summaries and cross-system recommendations.

### 02 — Training Dojo

**Status: Foundation active.** Current implementation combines general-learning programmes, evidence-literacy training and a researched in-game practice setup planner.

Current functions:
- Training Studio with adaptive local recommendations, session building and explicit user feedback.
- Twelve general foundation drills focused on observation, consistency, review habits, timing vocabulary and evidence literacy; individual drills can be linked to Academy assignments and personal goals.
- Competitive Academy: six focused tracks, six original four-question assessments and eighteen guided practice blocks (three per track), with local logging and Progress integration.
- New track areas include relative stage position, movement awareness, dash/dodge distinction, fast-fall awareness and evidence-led return-to-stage review.
- Scenario Lab for evidence quality, confidence calibration and decision reflection.
- Practice Cycles linking a baseline review, three logged sessions and a different follow-up review; cycle sessions can create linked journal entries.
- Brawlhalla Training Environment planner with six bot difficulty labels, movement-focused behaviour settings, supported practice routes, Frame Step/Show Force planning, five presets and Progress logging.
- Competitive Academy with six learning tracks, guided practice blocks, readiness check-ins, rank goals and assignments that can create goals and launch practice cycles.
- Journal forms can link an assignment, a personal goal and a practice cycle with cross-link validation.

Direction: connect each general learning path to a sourced reference, manageable session, reflection and follow-up review.

### 03 — Legend & Account Library

**Status: Limited data foundation.** This system is the account and public profile-data workspace.

Current functions:
- Official API static Legend identity and four general attributes.
- Selected account-level per-Legend statistics.
- Player profile aggregates, ranked snapshots, 2v2 team context, guild records and leaderboard pages.
- Local opt-in snapshots and export/removal controls.

Direction: improve source labels, checked dates, data freshness, profile history clarity and non-instructional reference organization. The system should remain clear about which fields are available and which are not.

### 04 — Match & Replay Lab

**Status: Advanced review active.** This is Forge's strongest implemented analytical system.

Current functions:
- Local replay import and structural inspection.
- Format-aware parser intake for documented formats 268–271; a real format-271 sample has been used for regression validation.
- Recorded participant input-state summaries, event timeline and KO markers.
- Bounded input context windows around recorded events.
- Match Vault with compact reports, timestamp notes, backups, imports and descriptive comparisons.
- Replay Viewer with timestamped participant input-state snapshots, play/pause, playback speed, millisecond scrubbing, distinct input/KO navigation and a timeline extended to the latest recorded timestamp.
- Optional local MP4/WebM companion video with manual timestamp offset, event seeking and KO lead-up loops; this is a separate source from the `.replay` data.
- Two-report comparisons covering eight input-state shares, field availability, match context and source integrity.
- Opponent pattern notebook with pseudonymous labels, user-authored hypotheses, report/timestamp evidence, supporting samples and counterexamples.
- Combined review timeline joining recorded KO markers with user-authored annotations across saved reports.

Known limitations:
- The current parser does not perform world-position reconstruction, hitbox/hurtbox reconstruction, damage attribution or confirmed hit detection.
- Automatic video scene understanding and automatic match annotation are not implemented.
- Cross-match summaries are descriptive, require explicit same-participant confirmation and do not prove causation or predict results.

Direction: make evidence, source context, saved observations and learning assignments easier to connect without inventing unsupported game-state details.

### Replay Data Viewer Import Flow — v2.2.2

The reliability patch adds a separately tested replay-to-video clock mapping. Positive video offsets now wait until the replay time reaches the start of the recording; the video starts following at that point, while timestamps beyond the clip stop automatic following. Manually pausing companion footage suspends automatic following until playback resumes. The separate data player remains fully usable without a video.

### Replay Viewer Rebuild — v2.2.0

The previous Watch Lab entry was primarily a companion-video viewer. v2.2.0 adds a separate structured Replay Viewer that works directly from the imported `.replay` or compatible JSON data.

- Every participant's recorded input-state timeline can be scrubbed independently of companion footage.
- At the selected timestamp, the viewer shows the latest sample at or before that timestamp, the raw 14-bit state, decoded flags, sample index/count and sample age.
- Play/pause advances through replay timestamps; the speed selector offers 0.25×, 0.5×, 1×, 2× and 4×. Previous/next moves to the nearest distinct recorded input or KO timestamp.
- Input streams are indexed once per replay. Snapshot lookup and adjacent-moment navigation use binary search so a large sample file is not filtered from scratch on every playback update.
- Viewer duration is the maximum of declared match length, last valid input timestamp and last KO timestamp; timestamps beyond metadata are preserved and shown with a warning.
- Forge's decoded JSON export can be re-imported with inputs intact, but JSON re-import is not treated as fresh binary/checksum verification.
- Local video remains optional and separate. The `.replay` container does not contain rendered gameplay frames, world positions, hitboxes or damage; the player is a data scrubber rather than a reconstructed game simulation.

The supplied format-271 regression fixture contains four participants and 993 input records. Its metadata length is 26,287 ms, while the last input record is at 27,152 ms; the viewer explicitly extends the timeline to include it.

### Advanced Match Intelligence — v2.1.0

The `src/match-intelligence.js` module adds a local, user-authored opponent review notebook.

- Opponent labels are pseudonyms/shorthand, not account identifiers.
- Each observation stores category, context, self-rated confidence, a statement and one initial supporting Match Vault report/timestamp.
- Additional supporting evidence and counterexamples must link to saved report timestamps.
- `Repeated` requires supporting evidence from at least two distinct reports. `Challenged` requires a linked counterexample. Fresh evidence reopens the item as a hypothesis for manual reassessment.
- The combined review timeline joins recorded KO markers and user-authored annotations across reports, with a direct route back to the relevant Match Vault report.
- Two-report comparisons now show eight input-state fields only when available, plus field coverage and mode/map/format/source-integrity context checks. Unknown values remain unknown rather than being treated as zero or a match.
- The opponent notebook uses its own validated JSON backup. Match Vault reports must be exported separately for evidence references to resolve on another browser/device.

The notebook does not automatically profile opponents, infer intent, verify companion video links or identify real people. The optional URL is a user-provided bookmark. The current replay format does not expose full world position, hits or damage.

### 05 — Pro Study & Tournament Intelligence

**Status: Personal workspace active; curated archive remains foundation.** v2.0.0 adds a practical research desk, but it does not claim to supply verified external profiles or independently reviewed tournament archives.

Current functions:
- Local collections with create, rename, archive, restore and delete controls.
- Saved references, video URLs, replay links, player-profile records, tournament/event records and match/set records.
- Manual video/replay timestamps, event dates, source title/class/status, source checked date, context, tags and optional links to the curated Knowledge Base.
- Separate direct-observation, interpretation, open-question and next-step fields.
- Study-session logs with date, duration, optional linked item/collection and structured reflection.
- Search, material-type and collection filters.
- Local JSON backup and conflict-aware merge import.
- Existing curated Knowledge Base with source labels, checked dates and an editorial review queue.

Data and verification boundaries:
- Saved source classes and statuses are user-entered labels, not independent verification by Forge.
- External URLs must use credential-free HTTPS; Forge does not scrape pages, synchronize them automatically or download remote media.
- Local replay/video bytes remain outside the study workspace and its backups.
- Player-profile, event and set records are user-organised research notes, not a curated professional-player database or verified tournament archive.
- Manual timestamps are bookmarks only; Forge does not infer the contents of the linked video.

Not implemented: a curated archive of independently checked professional-player profiles, attributed playstyle studies, verified tournament results or a verified match-set catalogue. Personal player-profile and event/set records are user-organised notes, not a verified professional-player archive.

Direction: build sourced public profiles, attributed and reviewable study notes, and tournament-set records only when each fact can be tied to an inspectable source and a checked date.

### 06 — Adaptive Coach & Performance

**Status: Rules-based active.** Forge can make local recommendations based on selected replay metadata, practice history, cycles and user feedback.

Current functions:
- Adaptive session suggestions and explicit usefulness/difficulty feedback.
- Practice Cycle baseline, session and follow-up record.
- Readiness check-ins, assessments and rank goals.
- Progress history and activity summary.
- Player Development Journal with session preparation, self-reflection, personal goals, focus ratings and local backup.
- Learning Workflow panel joining Academy assignments, goals, cycles, journal entries and Match Vault report references.
- Adaptive suggestions that continue a recent active linked Academy objective when no practice cycle is active; linked IDs and source report references travel into the session and completion can create a linked reflection.

Direction: combine evidence and user reflection into transparent recommendations that explain their basis and leave final choices to the player.

## Player Development Journal — v1.8.0 foundation, connected in v1.9.0

The journal adds a structured record of personal session preparation and reflection.

Entry fields:
- Session type and selected personal-development focus.
- Planned and actual minutes.
- Before/after focus self-ratings on a five-point scale.
- Break/reset marker.
- Session intention, reflection and one next step.
- Optional links to a personal goal, Academy assignment, practice cycle and Match Vault source report IDs.

Goal fields:
- Short title and focus category.
- Target number of sessions (1–30).
- Count of linked journal entries.
- Active, paused or completed status.
- Optional Academy assignment, practice-cycle IDs and source-report IDs.

Data rules:
- Up to 300 journal entries and 30 goals.
- Text is length-bounded and stripped of control characters.
- Data is stored locally in browser storage.
- Standalone JSON backup is user initiated and can be merged back into the local journal; duplicate journal entries are skipped, matching goals retain their local definition, linked-entry counts are recalculated and conflicting record IDs block the import. Progress backup also includes this store.
- Focus ratings are subjective reflections, not automated performance or health measurements.
- Link records store identifiers and compact descriptions only; replay/video file bytes are never copied into the Player Development store.
- The read-only workflow join layer reports missing/orphaned references rather than silently repairing or inventing records.

## Connected Learning Workflows — v1.9.0

The `src/learning-workflow.js` module composes existing local stores without mutating them. It joins:

- Academy assignments to personal goals using the stored assignment/goal relationship IDs.
- Assignments to practice cycles and linked journal entries.
- Assignment source report IDs to Match Vault reports, with unavailable IDs shown as unresolved.
- Training Dojo completions to their Academy assignment and a generated journal reflection when that drill has been linked.
- Completed practice-cycle and Adaptive Studio sessions to journal entries, retaining any associated assignment, goal, cycle and source-report references.

The Progress page presents active assignments, linked goals, cycles and reflections, recent connected activity and link-integrity warnings. Adaptive Coach prioritises an active practice cycle. Without one, it can continue a recent active Academy assignment that has an active linked personal goal; the base practice plan remains user-editable. On completion, a linked adaptive session records a Player Development reflection.

## Cross-system learning loop

`Match & Replay Lab -> Academy assignment -> personal goal -> Training Dojo or Adaptive Studio -> practice cycle and/or journal reflection -> Adaptive Coach follow-up -> later evidence check`

A path may omit a step when the relevant data is unavailable. Forge must not invent source records or claim outcomes that the stored evidence cannot establish.

## Navigation and interface mapping

| Sidebar system group | Current workspaces | Current role |
|---|---|---|
| **01 · Forge Command Centre** | Command centre | Product home, activity and capability map |
| **02 · Training Dojo** | Training Studio, Scenario Lab, Timing & Review Lab, Competitive Academy | Six guided Dojo programmes, general learning foundations, linked assignments, guided practice and evidence exercises |
| **03 · Legend & Account Library** | Account & Legend Data | Limited official Legend identity/attribute and account-statistics foundation |
| **04 · Match & Replay Lab** | Replay Review, Replay Intelligence, Replay Viewer, Match Vault | Local replay data scrubbing, event, input-summary, note and optional companion-video review |
| **05 · Pro Study & Tournament Intelligence** | Knowledge & Study Library | Attributed references and general study blueprints |
| **06 · Adaptive Coach & Performance** | Progress & Coach History; Adaptive Practice is surfaced in Training Studio | Rules-based suggestions, connected assignments/goals/cycles/reflections and local history |
| **Workspace settings** | Settings & Privacy | Privacy, local-storage and reliability controls |

## Roadmap

| Release | Focus | Exit criteria |
|---|---|---|
| **1.7.1** | Product realignment | Navigation, dashboard, maturity labels, metadata and docs describe current functionality consistently |
| **1.8.0** | Player Development Journal | Shipped: structured reflections, personal goals, summaries, local storage, backup export and conflict-aware restore |
| **1.9.0** | Connected learning workflows | Shipped: assignment, goal, cycle, Training Dojo completion, journal and source-report links with integrity checks |
| **2.0.0** | Study organization | Shipped: collections, six saved-material types, timestamps, structured notes and local backup/restore |
| **2.1.0** | Advanced match intelligence | Shipped: report-linked opponent observation notebook, support/counterexample gating, combined match review timeline and context-aware input comparisons |
| **2.2.0** | Replay Viewer rebuild | Shipped: timestamped input snapshots, indexed playback, adjacent-event navigation, JSON round-trip and optional video companion |
| **2.2.2** | Replay Data Viewer import flow | Shipped: successful native/JSON import opens the viewer after all panels render; failed imports preserve the error and prior valid replay |
| **2.3.0** | Six-Track Competitive Academy | Shipped: six learning tracks, 24 assessment questions, 18 practice blocks, track overview actions and filtering; existing local store/backup schema retained |
| **2.4.0** | Guided Training Dojo | Shipped: six structured programmes, 18 checkable blocks, session completion gating, programme-aware Progress history and Training Progress schema v3 migration |
| **2.5.0** | Brawlhalla Training Environment | Shipped: six bot labels, movement-focused bot settings, route catalogue, Frame Step/Show Force planning, presets and Progress logging |
| **2.6.0** | Playable Movement Simulator | Shipped: 60 Hz movement sandbox, scenario routes, calibration profiles, telemetry and Progress logging |
| **2.7.0** | Legend Calibration & Stage Lab | Shipped: Hattori/Yumiko/Petra reference attributes, independent stance profiles, five abstract map variants, repeatable game-to-sandbox movement samples and bounded comparison history |
| **2.8.0** | Legend Stance & Movement Calibration | Shipped: ten stance references per supported Legend, dash/dash-jump model, seven repeated-trial calibration samples, context-safe inputs and richer Progress records |
| **2.9.0** | Guided Movement Challenge Loop | Shipped: five objective-based movement challenges, fixed-step progress, completion grading, exact-profile personal-best comparisons, locally saved history and Progress integration |
| **2.3.1** | Browser interaction certification | Repeatable browser-level interaction checks for replay import, viewer playback, and Academy workflows; expand replay compatibility only with additional real fixtures |

## Release acceptance rules

- A feature is marked **live** only when its UI, data path and tests are present.
- A feature is marked **foundation** when useful prerequisites exist but the end-to-end system does not.
- A feature is marked **limited** when only a narrow subset of the intended data is present.
- A future roadmap item is never represented as a working control.
- Source data must be reviewed for correctness, attribution, version and permitted use.
- UI labels, command-palette names, docs and package metadata must agree before packaging.
- Web build success does not certify the native Windows desktop installer; that requires a separate supported toolchain run.


## Pro Study workspace — v2.0.0

The `src/study-organization.js` module stores a validated local workspace with `collections`, `items` and `sessions`. The UI supports reference, video, replay, player-profile, tournament-event and match-set record types. Each item can include a credential-free HTTPS URL, source name, user-labelled source class/status, checked date, event date, manual timestamp, context, tags, collection IDs and an optional Knowledge Base reference ID.

Study items and study sessions keep source observations separate from personal interpretation. Both can preserve open questions and next steps. Collections group items; sessions can link to an item and/or collection. Collection deletion removes membership links without deleting items or study notes; item deletion unlinks sessions while retaining their text.

The versioned JSON backup contains local metadata and source URLs only. Imports are size-limited, fully validated, previewed and merged additively. Identical records are skipped, conflicting IDs stop the merge, and existing records are never overwritten automatically.
