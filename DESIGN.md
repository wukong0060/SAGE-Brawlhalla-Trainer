# Forge UI and interaction design

Current release: **5.0.0 — Complete Remake**. The app is organised around six connected systems: Command Centre, Training Dojo, Legend & Account Library, Match & Replay Lab, Pro Study & Tournament Intelligence, and Adaptive Coach & Performance.

## v5.0.0 design system — "Aurora Glass"

- **Identity change, token-first.** The ember-on-charcoal palette was replaced at the `:root` token layer of `src/styles.css`: deep-space navy (`--bg:#05070d`) with cyan/indigo ambient glows, glass panel surfaces (`rgba` + blur), and a cyan→indigo primary gradient (`--ember-gradient: #22d3ee → #818cf8`) used for CTAs, the brand mark, active navigation, focus states and gradient headline text. Every legacy ember hotspot in the component library, shell and module stylesheets was re-pointed; zero hardcoded ember values remain.
- **Component library additions.** Notification bell + reminder panel, Settings hub with animated flag toggles, technique-library cards, movement-programme cards with checkpoint lists, scenario attempt-replay panel and attempt-summary stats, Codex change-queue rows, data-driven system-strip cards, and the simulator debug-overlay toggle.
- **Honesty is part of the design language.** Every evidence surface carries its boundary text in place: input flags are "recorded input flags, not confirmed attacks", the stage "shows recorded inputs — never positions, hitboxes or footage", the debug overlay reads "Forge approximation — not game telemetry", diagnostics "describe the import, never the players", and reports embed their boundaries in every export.
- **Data-driven surfaces.** The command-centre hero paragraph, the six-system product strip (`SYSTEM_STATUS_ROWS` in `src/app.js`), the release lane and the Codex/Knowledge counts are generated from live local state instead of static marketing copy.

## v4.0.0 design system (carried over)

- **Tokens first.** `src/styles.css` defines the palette and component library: layered panel surfaces with top-edge highlights, a mono font stack (`--mono`) for timestamps and data readouts, and semantic greens/blues/ambers/reds for evidence labels.
- **Components.** Buttons (primary/quiet/danger), labels and status chips, panels with headings, metric cards, forms, tables, empty states, upload intake, bottom-note callouts, and the Replay Studio components (stage frame, annotation/clip entries, library rows, diagnostics fact grid, report output).
- **Shell.** `src/remaster.css` owns the layout: fixed sidebar with active notches and icon tiles, sticky blurred topbar with breadcrumb and command palette trigger, view transition, command-centre hero and product map, breakpoints at 980 px and 520 px, and a `prefers-reduced-motion` block that disables animation.
- **Carried rules.** Workspace-internal v3.x rules were preserved automatically and consume the new tokens; module stylesheets (replay-viewer, competitive, movement simulator, …) are unchanged consumers of the tokens.

The interface should:
- distinguish current functionality from foundations and future ideas;
- keep local-first behaviour and explicit export controls visible;
- preserve replay evidence boundaries and avoid turning missing data into confident conclusions;
- make personal learning goals, session reflections and review history easy to find;
- make saved research browsable through collections, type filters, source context, timestamps and a study log;
- keep direct observations separate from personal interpretations and open questions;
- work across desktop and smaller screens with keyboard-accessible controls;
- show clear success, error, duplicate and conflict states for save/import/export flows.

See `docs/PRODUCT_ARCHITECTURE.md` for the capability matrix and product roadmap.

## v2.2.2 Replay Data Viewer Import Flow

- The companion video offset is now evaluated as a tested timestamp mapping. When the recording begins later than replay time zero, video playback waits and starts once the replay clock reaches the configured offset.
- Manual video pause disables automatic following until playback resumes; failed playback and source clearing are handled without discarding the replay data.
- Stop loop is disabled when no loop is active.
- JSON replay file reading is exercised through the same bounded import function used by the UI.
- The full provided format-271 replay is tested through binary intake, timestamped data playback, JSON export, file-based JSON re-import and final viewer snapshots.

## v2.2.0 Replay Viewer Rebuild

The Match & Replay Lab now separates structured replay data from optional recorded footage. The Replay Viewer scrubs timestamped input-state snapshots for every known participant, exposes the recorded 14-bit state and decoded flags, and navigates distinct input/KO timestamps. Playback is indexed once and uses binary search rather than repeatedly scanning full sample arrays. The companion video remains optional and is synchronized only when a supported local file has loaded successfully. A native `.replay` file is not rendered gameplay footage and is not presented as such.

JSON imports preserve their timestamped input arrays, including Forge's own decoded JSON exports. Re-imported JSON does not inherit a fresh binary checksum verification. The supplied format-271 sample is the release's real fixture: 4 participants, 993 input samples, 26,287 ms declared length and a 27,152 ms last input sample.

## v2.1.0 Advanced Match Intelligence

The Match & Replay Lab adds a local opponent-review notebook, report/timestamp evidence links, support/counterexample status gates, combined recorded/user-authored review timeline, and context-aware input comparisons. User-authored observations remain hypotheses until manually reviewed; the app does not automatically profile opponents or infer intent.

## v2.0.0 Pro Study workspace

The Pro Study workspace adds a personal research desk above the existing dated Knowledge Base. Users can create, rename, archive, restore and delete collections; save HTTPS references, videos, replay links, player-profile records, tournament/event records and match/set records; attach manual timestamps; add source metadata and tags; and link saved material to a Forge Knowledge Base reference.

Each saved material record distinguishes direct observations, personal interpretation, an open question and a next study step. Study sessions separately record their date, duration, linked item or collection, source evidence, interpretation and next step. Search and filters operate on local records. A portable JSON backup supports validation, preview, duplicate skipping and conflict-blocked merge import.

The workspace does not download or scrape external pages, fetch external videos, verify the identity of a source, or create an automatic professional-player archive. External source classifications are user-entered. Media and replay file bytes stay outside the backup.

## Preserved interface systems

Replay Review, Replay Intelligence, Match Vault, Watch Lab, Training Studio, Timing & Review Lab, Competitive Academy, Account & Legend Data, Pro Study workspace, Adaptive Practice and Settings & Privacy retain their existing navigation and data boundaries.


## v2.9.0 guided movement challenge loop

The Movement Simulator now supports five repeatable objectives with a deterministic 60 Hz attempt clock, progress, clear-quality labels, saved local history and exact-profile personal-best comparisons. Attempt controls lock the selected Legend, stance, stage and physics profile until completion or reset. The target, grade labels and collision layouts are Forge practice constructs, not official Brawlhalla scoring or exact game-engine behaviour. Completed attempts can be logged to the existing Progress history with their result and coaching note.

## v2.7.0 movement simulator direction

The Movement Simulator is a distinct 2D workspace, not a reskin of Brawlhalla and not a live game integration. It uses original abstract stage graphics and models platform movement only. The fixed 60 Hz loop, discrete frame step, Legend/stance reference data, independent calibration profiles and manual game-to-simulator comparisons make the model inspectable. Numeric defaults remain provisional until measured against the installed game. Published Legend attributes do not imply a known numeric physics formula. Dash is distinguished from dodge invulnerability; only its input event and dash-jump window are represented, while velocity/carry and chain timing remain provisional. Stage geometry and moving-platform transitions are simplified and labelled. The feature remains movement-only and excludes combat systems.

## v2.6.0 movement simulator foundation

The first simulator release added its fixed-step movement model, keyboard/touch controls, calibration sliders and five movement scenarios. v2.7.0 extends that foundation rather than replacing it.
