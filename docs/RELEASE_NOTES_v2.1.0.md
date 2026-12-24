# Forge v2.1.0 — Advanced Match Intelligence

**Release date:** 5 November 2026  
**Release type:** Feature release

## Overview

Forge v2.1.0 expands Match & Replay Lab with a manually maintained opponent-observation notebook, evidence-linked match review, a combined review timeline and context-aware comparison. It preserves the existing Match Vault, Replay Intelligence, Training Dojo, Competitive Academy, Player Development Journal, connected learning workflows and Pro Study workspace.

## New capabilities

- **Opponent labels and observations:** create local pseudonymous labels and user-authored observations, grouped by review category, context, confidence and status.
- **Evidence links:** attach supporting evidence or counterexamples to a saved Match Vault report and an in-match timestamp. References to deleted reports remain visible as unresolved.
- **Review status rules:** observations begin as hypotheses. `Repeated` requires supporting evidence from at least two distinct saved reports. `Challenged` requires at least one counterexample. Adding new evidence resets the status to hypothesis.
- **Combined review timeline:** view recorded KO markers and manually authored timestamp annotations together across saved Match Vault reports.
- **Context-aware comparisons:** compare recorded metrics and eight input-state shares when their source fields and sample counts are available. The comparison also reports mode, map, replay format and source-integrity context.
- **Separate backup and restore:** export/import the opponent notebook with payload validation, preview, duplicate skipping and conflicting-ID protection.

## Evidence and privacy boundaries

- Opponent labels are intended to be pseudonyms. Do not enter real names, account IDs or contact details.
- Forge does not automatically identify opponents, detect tendencies, infer intent or verify a linked video/reference URL.
- Companion links are bookmarks only and must use HTTPS.
- Input-state percentages describe recorded input samples. They are not accuracy, reaction time, skill ratings, causes of a KO or proof of improvement.
- Missing input fields, unavailable match context and deleted report links remain unavailable/unresolved; they are not converted to zero or silently replaced.
- The Match Intelligence notebook is stored separately from Match Vault reports. Back up both separately when preserving evidence links across devices.

## Validation

- `npm run check`: **249 passed, 0 failed, 1 skipped**. The skipped test is the external-fixture replay test, which is run separately below.
- `FORGE_REPLAY_SAMPLE='/mnt/data/[11.00] SmallFortressof (4).replay' npm run test:sample`: **1 passed, 0 failed, 0 skipped**. The supplied format-271 replay decoded and its checksum matched the expected value.
- `npm run build`: passed.
- Static HTML audit: **358 IDs, 0 duplicates, 0 broken non-empty anchors**; all six linked local CSS/JS assets are present in `dist`, with 27 workspace/navigation targets checked.
- Local HTTP smoke test: `/`, `/src/app.js`, `/src/match-intelligence.js`, `/src/match-notebook.js`, `/src/replay-intelligence.css` and `/src/styles.css` returned HTTP 200; an unsupported Brawlhalla API endpoint returned HTTP 400 as expected.
- The production output contains the opponent notebook markup and the Match Intelligence module. These static/runtime checks are not substitutes for interactive visual review.

## Known limitations

- No native Windows installer was compiled as part of this release. The Tauri configuration is present, but native packaging requires a suitable Rust/Cargo and Windows build environment.
- Pixel-level visual review via a browser screenshot was not completed; static markup checks and HTTP smoke checks do not guarantee identical rendering across browsers.
- Match & Replay Lab still does not reconstruct character world positions, hitboxes, damage or full game state from input samples alone.
- Opponent observations are entered and reviewed by the user; automatic video understanding or automatic pattern detection is not implemented.
- No GitHub commit or push was performed as part of this release.
