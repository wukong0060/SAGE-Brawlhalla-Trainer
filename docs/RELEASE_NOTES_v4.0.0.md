# Release notes — SAGE FORGE 4.0.0 "Studio Remake"

**Date:** 7 November 2026
**Baseline:** 3.0.1 (Real-Replay Validation) on the certified Forge v2.9.1 codebase.

## Summary

Version 4.0.0 completes the Replay Studio module set defined in Master Spec §6.3 and rebuilds the interface on a new design system. The Replay Data Player gains a **Replay Stage** — an honest canvas visualization of recorded input samples — and the missing studio modules (Annotation Layer, Clip Book, Import Diagnostics, Replay Library, Review Report) are now implemented, tested and wired end-to-end.

## Added

| Module | Master Spec | Engine | Tests |
|---|---|---|---|
| Replay Stage (input lanes + KO markers + click-to-seek) | §6.3.3/§6.4 | `src/replay-stage.js` | 10 |
| Annotation Layer | §6.3.5 | `src/replay-annotations.js` | 6 |
| Clip Book | §6.3.8 | `src/replay-clips.js` | 6 |
| Import Diagnostics + Replay Library | §6.3.2/§6.3.1 | `src/replay-diagnostics.js` | 7 |
| Review Report | §6.3.9 | `src/replay-report.js` | 5 |
| Replay Studio UI wiring contract | §6.3 | `src/app.js` + `index.html` | 8 |

- **Replay Stage:** one input lane per participant, recorded samples in a playhead-centred window (±4 s default, 480-sample cap per lane), recorded KO markers as diamonds, clamped track math, device-pixel-ratio-aware rendering. Clicking the stage seeks the data player within the visible window. The renderer only issues standard 2D-context calls and is unit-tested with a recording stub.
- **Annotation Layer:** tagged notes (Observation / Mistake to review / Good play / Open question / Adaptation idea) bound to the replay's identity (embedded checksum or filename), timestamp seek buttons, fail-closed localStorage persistence with a 400-note cap, portable JSON packs with duplicate-skipping merge.
- **Clip Book:** point clips expand to a ±4-second interval (120-second cap), overlap detection for duplicate warnings, per-replay listing with seek-to-start buttons, same persistence/export contract as annotations.
- **Import Diagnostics:** parser path, format version and supported-range status, checksum result, file size, declared vs. viewer-covered duration, per-participant sample tables (first/last sample, counts), embedded quality checks, coverage notes and parser warnings — rendered in Replay Review after every successful import.
- **Replay Library:** local import-history metadata (filename, size, format, checksum status, coverage, import count, tag) capped at 50 entries; re-importing the same replay refreshes its entry instead of duplicating; tags, removal and metadata export included. Replay and video contents are never stored.
- **Review Report:** combines import facts, annotations, clips and an author note into one document; copy-to-clipboard or .txt download; the evidence boundaries ("recorded data: timestamps and input states only…", "annotations are user-authored observations…") are embedded in every report.

## Changed

- **Interface remake.** `src/styles.css` is now a token + component design system (ember-on-charcoal palette, layered panel surfaces, redesigned buttons, labels, forms, tables, metric cards, empty states, transport and stage components). `src/remaster.css` is the redesigned shell: sidebar with active notches and group structure, glassy sticky topbar, view transition, command-centre hero and product map, command palette, 980 px/520 px breakpoints and reduced-motion rules. Workspace-internal v3.x rules were carried over and consume the new tokens; rules redefined by the new system were removed (`scripts/merge_legacy_css.py`).
- The import success path now refreshes diagnostics, library and studio panels in addition to the previously tested viewer/lab/intelligence renders. The failure path is unchanged: a failed import keeps its error message, never navigates away and never discards a retained valid replay.
- Version 4.0.0 across the shell title, `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and the eleven version-pinned UI contract tests.

## Explicitly not included (unchanged boundaries)

- The stage draws recorded input flags — **not** positions, hitboxes, damage, attacks or rendered gameplay. A native `.replay` file still cannot be rendered as footage.
- Annotations, clips and reports never claim to contain facts extracted from the replay; they are user-authored review artefacts and are labelled as such in the UI and in exports.
- No death markers existed in the verified sample replay, so no winner or outcome is inferred anywhere.
- Formats beyond 268–271 still require their own real-sample gate (§16.3) before any claim of support.
- The five BLOCKED replay-analytics concepts (world positions, approach patterns, risk/commitment, neutral phases, advantage states) remain out of scope.

## Evidence

- Automated suite: **425 tests — 424 passed, 0 failed, 1 skipped** (the optional real-replay fixture test without `FORGE_REPLAY_SAMPLE`).
- Real-sample gate: `FORGE_REPLAY_SAMPLE="[11.00] SmallWasteland (7).replay" npm run test:sample` — **passed** (format 271, checksum 93/93 valid, 2 participants, 72 input samples, 542,132 ms, lossless JSON round-trip).
- Production build: **passed**.
- Live-browser verification (2026-11-07, Chromium via agent-browser, viewport 1560×950), all with the real replay and **zero page errors**:
  - Dashboard renders the new hero, focus card, metric cards and product map; title reports 4.0.0.
  - Import via the file picker navigates to the viewer with `FORMAT 271 · CHECKSUM VERIFIED`; stage reports the live window and sample counts ("59 recorded samples in view" at 0:04.240); moment navigation lands on 0:04.304.
  - Playback animates the replay clock and stage; pause works.
  - Annotation saved at 0:04.304 (tag "Mistake to review"); clip saved (0:00.304 → 0:08.304, "Opening dash timing"); both persisted to localStorage and re-attached to the same replay after reload and re-import.
  - Review report built from real facts (72 samples, checksum valid, review time 0:04.304) with the annotation and clip included.
  - Import diagnostics show parser/format/checksum/size/coverage facts; Replay Library shows "1 import recorded" with correct dedupe on re-import.
  - Codex view renders 30 records under the new theme; command palette, movement simulator and remaining views unaffected.
