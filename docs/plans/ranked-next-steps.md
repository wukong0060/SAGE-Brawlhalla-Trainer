# Ranked next steps (value ÷ risk, v17-era)

> **Status in the remake: legacy only as written.** Ranked on 24 Dec 2026 against
> the v17 application (`legacy/v17-app`) while the host had no Node installed.
> The remake notes below say what each item maps to today.

| # | Item | What it is | v17 reference | Remake note |
| --- | --- | --- | --- | --- |
| 1 | **File-type registry + generated File Types page** | Repair the stale/contradictory reference page; make the file hub's claims truthful; backbone for the 120+ formats plan. Pure JS, no new deps. | `file-hub.js`, generated capability page | Already satisfied in the remake: `packages/content/data/file-types.json` (113 types) is the registry and ADR 0005 makes it policy only. There is no separate capability page to generate yet. |
| 2 | **Bifrost file-contract importers** | Import `replay-stats/<name>.json`, `replay-notes.json`, `replay-index.json`, frame-data logs — stats, KO timelines, notes, move logs with real provenance. Zero game integration, fully local. | adapters next to T-202 | Needs an ADR change (ADR 0005 import path; provenance rules). See [bifrost-bridge.md](bifrost-bridge.md). |
| 3 | **Vision mechanics extractor + audit harness** | The only rule-compliant route to real frame/damage/hitbox data: OpenCV mask/track/OCR on recorded Training-Mode footage, cross-checked against the damage readout, feeding mechanics records. Higher cost; needs `opencv-python` approval and a labelled-recording session. | Python sidecar, `COMBAT_MECHANICS_DATABASE_SPEC` | Needs an ADR change (ADR 0004 frame extraction; ADR 0006 sidecar). See [client-plan.md](client-plan.md). |
| 4 | **Training-parity schemas (Track B)** | `fg-notation` numpad parser, `fg-trial`, dummy-script and drill-pack schemas; makes the Training Room Tekken/SF-style with no external dependencies. | Track B0 | Needs a simulator subsystem and an ADR. See [file-hub-and-parity.md](file-hub-and-parity.md). |
| 5 | **Habit detection from existing data** | Turn input/movement/rhythm summaries into time-windowed habit triggers ("dodges in after two losses", "never DI's up"). Cheap and visible. | `coach-insights.js` | Compatible in principle; in the remake the data source would be the player's own logs, not decoded replays. Roughly register item R23. |
| 6 | **Ghost sparring in Forge's own simulator** | Feed recorded input samples back through the 60 Hz simulator as a "ghost" opponent — no game integration; movement-only ghosts work without move data. | `decodeInputSample`, `movement-simulator.js` | Needs the simulator subsystem and decoded inputs; ADR change first. |
| 7 | **Rival dossiers from parsed replays** | Aggregate per-opponent input summaries across replays into prep cards ("this player dodges in after every loss"). | `summarizePlayerInputs`, `summarizeInputRhythm` | Needs replay decoding (ADR 0004) or manual opponent notes; not compatible as written. |
| 8 | **Mistake → drill auto-compiler** | Wire flagged patterns so each mistake generates a scenario/drill entry in the Training Room instead of a text note; closes OBSERVE → TRAIN. | replay analysis + Training Room | Compatible in principle as suggestions from the player's own logs; roughly R23/R24 territory. |
| 9 | **Status docs generated, not hand-written** | The stale page was a symptom: capability and limitation pages drift when humans maintain them. Generate them from the same registry and test results so docs "can't lie" structurally. | registry + test output | Compatible in principle; the remake's roadmap and register are still hand-maintained. |
| 10 | **Live tournament feeds via start.gg** | Declared next phase at the time; GraphQL API, bracket/opponent data feeds rival dossiers. | R5 | Compatible in principle, but any network call must be an explicit user press (ADR 0003) and the token must stay local; new feature with tests. |
| 11 | **Forge-session recorder** | Record the player's own inputs inside the Forge simulator so the ghost library can hold "past-self" runs. | `ghost-study.js` | Needs the simulator subsystem; ADR first. |

**Main tradeoff recorded at the time:** sequence 1 → 2 → 4 → 3, not 3 first —
items 1, 2 and 4 were days of work with zero new dependencies; item 3 was weeks
and needed two owner approvals.

**If only two:** item 6 (ghost sparring — makes it a client, not just a
workbench) and item 8 (closes the coaching loop). Item 9 is the one that
prevents repeating the stale-page problem.
