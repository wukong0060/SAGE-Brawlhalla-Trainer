# RELEASE NOTES — SAGE FORGE v8.0.0 "Valhallan Tactical"

**Date:** 2026-11-12 · **Baseline:** v7.1.0 (R3 Curriculum engine) · **Register:** 437 rows — **115 VERIFIED / 138 PARTIAL / 179 SPECIFIED_ONLY / 0 MISSING / 5 BLOCKED** (six new CAP rows closed VERIFIED: CAP-073…078)

v8.0.0 is the **Valhallan Tactical** release: the interface is re-themed to the Abyssal Void / Obsidian Glass / Bifrost Cyan / Valhallan Gold identity with **real Brawlhalla artwork**, a **Legend Atlas** reference database of **610 provenance-gated records**, a **Replay Cinema** layer that renders the recorded input-state timeline into a **real WebM video file**, an **evidence-cited Replay Mentor** engine, and the Competitive Hub's **Stage Striking** and **2v2 Synergy** boards.

## 1. Legend Atlas (destination 06 · Knowledge Codex) — CAP-073

`src/legend-atlas.js` + `src/atlas-reference-data.js` + `src/atlas-legends-data.js` (generated) + `src/atlas-ui.js`.

- **610 records** across 15 families: legends (70), legend loadouts (140), weapons (15), attack-slot taxonomy (165), stages (59 incl. the community-documented Ranked 1v1 pool with patch-removal notes), ranked tiers (9), stances (4), stats (5), glossary (60), the community combo library (32), esports records (16), patch timeline (12), damage-band tokens (5), training deep-links (10), input glyphs (8).
- **Grounded data:** all 70 legends were parsed from the official wiki's MediaWiki API infoboxes on 2026-11-13 (weapons, stats, epithets, release info, and the per-legend stance takeaways). The generator lives at `scripts/generate_legends_data.mjs`; the snapshot provenance is embedded in the generated module.
- **Provenance discipline (per `docs/COMBAT_MECHANICS_DATABASE_SPEC.md`):** validation is fail-closed — an invalid record rejects the whole dataset; combo claims are admitted **only** as `community-referenced` + `low` confidence + `awaitingValidation` with the Training-Mode verification procedure printed on every row; **no frame data, damage values or force numbers exist anywhere in the Atlas** (a regression test enforces this). Every record names its source and check date.
- **UI:** searchable/filterable grid (family, weapon, verification class, confidence), detail panel with facts, patch scope, provenance block and source link; legend rows render the **official wiki portrait** (70 WebP assets) with an honest monogram fallback.
- **Stance & Stat Calculator** (the mock's "Stance Lab"): computed from the official +1/−1 stance rules and each legend's infobox takeaways; where an infobox takeaway is missing the calculator **refuses to invent a loss stat** and says so. The 22-point invariant is enforced across all 70 legends × 5 stances by a test.
- **Damage-percentage ramp** (White → Yellow → Orange → Red → Deep Crimson) ships as UI tokens and an Atlas record family — explicitly labelled visual language only, since Forge replays carry no damage values.

## 2. Real assets — CAP-078

- **70 official legend portraits** fetched from `brawlhalla.wiki.gg` via `Special:FilePath/<Legend>.png`, optimized to 320 px WebP (~1.9 MB total).
- **12 hero/scene assets** (Mordex werewolf splash, Nix splash + alt, Queen Nai, Teros card, Mirage badge + dunes backdrop, knight backdrop, roster group art, Brawlhalla logo, concept sheet, stage reference) sourced via community image search and re-hosted locally.
- Sources and licensing recorded in `docs/ASSET_SOURCES.json`; artwork remains © Blue Mammoth Games / Ubisoft, used inside the private local workspace as reference material.
- **Hero splash cutouts** with radial vignette masks: Mordex on the Command Centre hero, Nix on the Replay Cinema heading, knight art on the AI Coach destination, stage art on the Striking board, roster art available to the Atlas strip.
- `build.mjs` now copies `assets/` into `dist/` and the local server gained a WebP MIME mapping; the perf-budget config gained an `atlas-assets` line and updated totals (all budgets respected).

## 3. Replay Cinema — real video player layer — CAP-074

`src/replay-renderer.js` + the render panel in the Replay Studio data-player view.

- **"Render video" captures the input-state visualization into an actual WebM file** (canvas.captureStream + MediaRecorder at 30 fps): lanes, recorded input flags, KO events, a live timecode header — playable in the built-in player, downloadable, and one click away from the companion-video slot for side-by-side review.
- Capture runs in **real time at a chosen speed** (1×/2×/4×/8×); the plan states the capture cost up front ("a 9:02 replay at 4× takes ~2:15 of capture").
- **The honesty watermark "FORGE · rendered from recorded input states — not game footage" is burned into every frame** so the boundary survives sharing. Brawlhalla `.replay` files contain no frames to play; this renders what they do contain and says so.
- Capability detection fails closed with a specific reason when MediaRecorder or canvas streams are unavailable.
- The existing companion-footage player (user's own MP4/WebM, replay-clock sync) is unchanged and now completes the "real video player" story: your own footage, plus a rendered video of the recorded data.

## 4. Replay Mentor — evidence-cited debriefs — CAP-075

`src/mentor-engine.js`, rendered into the coach desk (#mentor-report) and reachable from the AI Coach destination.

- Deterministic rules over the decoded replay produce a structured `forge.mentor-report.v1`: **strength signals** (movement variety, attack-family mix), **focus areas** (dodge-activity extremes, narrow attack mix, long recorded gaps, KO-window reviews), **hand-picked drills** that deep-link into the live workspaces (Movement simulator, Scenario engine, Session studio, Curriculum), and an **evidence citation list** (sample counts, KO windows with coverage).
- Every advisory line cites recorded numbers and stays inside the input-state boundary; a regression test forbids positions/hitboxes/reaction-time/confirmed-hit/damage-dealt claims in the advisory content.
- The LLM layer (AI Coach destination) remains optional, server-side and fail-closed; the mentor runs with or without it.

## 5. Competitive Hub: Stage Striking + 2v2 Synergy — CAP-076/077

`src/stage-striking.js`, `src/team-synergy.js`, rendered by `src/competitive-tools-ui.js`.

- **Stage Striking Simulator:** the community-documented Ranked 1v1 map set (31 stages, with the two patch-removed stages flagged), your per-stage win rates from local notes (`forge.stage-notes.v1`), a shortlist builder, and a deterministic **1–2–1 (Bo3) / Bo5 ban pattern** with a seeded, fully disclosed opponent model. Same seed ⇒ same bans (tested). A clearly-labelled SAMPLE profile demonstrates the board; with no notes everything runs at neutral 50% and says so.
- **2v2 Team Synergy tracker:** self-reported duo sessions (`forge.team-synergy.v1`) aggregated with a **printed method** — matches-weighted averages, damage-share drift, friendly-fire trend — into an S/A/B/C sync rating. Because Brawlhalla replays carry no team-damage events, nothing here is inferred from replays; that boundary is printed on the panel.

## 6. Design retoken — "Valhallan Tactical"

- `styles.css` tokens redefined: Abyssal Void base `#07090E`, Obsidian Glass panels `#101522` with cyan-tinted lines, **Bifrost Cyan** `#00E5FF` primary accent, **Valhallan Gold** `#FFB800` for elite highlights, Bifrost gradient identity, damage-ramp tokens, emerald/crimson semantic set, larger radii.
- All legacy amber hardcodes swept to the new identity across `styles.css`, `remaster.css`, `coachdeck.css`, `movement-simulator.css`, `curriculum.css`.
- New component layer `src/valhallan.css`: splash cutouts, Atlas cards/monograms/portraits, stance calculator, striking board, synergy rating, replay-render panel, mentor report, rank-crest chips.
- Command palette gained the three new workspaces; the dashboard gained a Legend Atlas card with a live record count; the release lane now names 8.0 as shipped and R4 as next.

## 7. Version, packaging and budgets

- Version **8.0.0** across `package.json`, `index.html` (5 sites), `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src/app.js` (`APP_VERSION`) and the fourteen version-pinned contract tests; loopback strings (`127.0.0.1`) verified intact after the bump.
- Budgets re-baselined honestly for the new asset class: `atlas-assets ≤ 2,400,000 B`, `shell-html ≤ 260,000 B`, `dist-total ≤ 4,400,000 B` — all respected (dist ≈ 3.56 MB with 1.94 MB of artwork).

## 8. Validation (2026-11-12)

- **573 tests — 572 passed, 0 failed, 1 environment-gated skip** (47 new tests over the 526 baseline): atlas dataset gates, fail-closed validation, combo-honesty and no-frame-data regression, stance invariant (70 × 5), striking determinism and fail-closed notes, synergy bands and printed method, mentor boundary, renderer capability/watermark, shell contracts, asset presence (70 portraits + 10 hero assets).
- **Real-sample gate passed:** `FORGE_REPLAY_SAMPLE="upload/[11.00] SmallWasteland (7).replay" npm run test:sample` — format 271, checksum verified.
- **`npm run e2e` 42/42 journeys** (4 new: Legend Atlas browse + stance calculator, striking determinism, synergy aggregation round-trip, cinema capability state) with zero uncaught page errors.
- **`npm run check:budget` respected; production build passed** with the new asset pipeline.
- Visual verification of the dashboard, Atlas (grid + stance calculator), striking (board + simulation), synergy, cinema and AI Coach surfaces via headless-browser screenshots.

## 9. Honesty boundaries preserved

- The video render is a rendering of recorded input states — never game footage — and every frame says so.
- The Atlas combo library is community-referenced, low-confidence and awaiting in-game validation; the no-frame-data/no-damage rule is enforced by test.
- Striking win rates and synergy numbers are user-entered local data; the sample profile is permanently labelled as sample.
- AI surfaces remain optional, labelled interpretations, fail-closed without a provider.
