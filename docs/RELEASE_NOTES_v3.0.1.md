# Release notes — SAGE FORGE 3.0.1 (Real-Replay Validation)

**Released:** 2026-11-07 · **Baseline:** Forge v2.9.1 (certified) · **Roadmap phase:** closes the §16.3 real-sample gate; R1 evidence set extended

## Summary

A consented real Brawlhalla replay was supplied to the workspace and validated through the complete replay release gate. No product behavior changed; this release turns the last unexercised verification layer — real binary replay intake — into a permanently re-runnable conformance test, and corrects that test's contract.

## Changed behavior

1. **`tests/replay-sample.test.js` rewritten from fixture magic numbers to structural invariants.** The previous test hardcoded values from one specific recording (`[11.00] SmallFortressof (4).replay`, referenced in the v2.0.0 release notes but not present in this repository: checksum 148, 4 players, 993 inputs, 26,287 ms). Any other valid replay failed those assertions. The test now verifies, for **any** replay supplied via `FORGE_REPLAY_SAMPLE`:
   - format version inside the supported 268–271 range, binary parse provenance;
   - embedded checksum internally consistent (`checksumStored === checksumCalculated`, `checksumValid === true`);
   - participant count consistency (records match summary, no `playerId` exposure);
   - input-stream consistency (per-player counts equal stream lengths, sums equal the reported total, timestamps ordered and well-formed);
   - quality classification `decoded` with passing checksum/format checks and honest coverage messaging;
   - coach brief and watch timeline derived from the real input stream;
   - viewer duration semantics `max(metadata length, latest input sample, latest death)`;
   - final snapshot surfaces every participant's last recorded state; adjacent-moment navigation matches the real recorded event set;
   - JSON export → re-import (in-memory and file-style) preserves all input streams byte-identically and never inherits binary verification.
   The supplied file's SHA-256, format version, checksum, participant count, input count and viewer duration are logged as test diagnostics on every run.

2. **Timeline-marker defects fixed (found by live-browser verification with the real replay).** The real replay has all 38 recorded events inside the first 1.7% of a 9:02 track, which exposed two shipped defects:
   - `computeTimelineMarkerOffsets` corrected cluster overflow by shifting every cluster left by the largest overflow — for a cluster overflowing the track's left edge this doubled the negative offset, rendering markers at negative percentages (off the track, offscreen, unclickable). The spread band now shrinks to fit: it is capped at `MARKER_MAX_CLUSTER_SPREAD_PERCENT` (10%) and, near a track edge, at twice the distance from the cluster mean to that edge. Cluster centres never move; recorded order is preserved; a dense burst renders as a tight, honest band at its true location.
   - Markers were positioned as a plain percentage of the visual container while the visible track bar is inset 10px per side, so markers near the edges missed the bar. Marker positions now use `calc(10px + (100% - 20px) * f)` — the bar's own scale.
   - New regression tests: dense start-of-replay bursts (the real-replay shape), mid-track cap behaviour, and end-of-track clusters. Suite grew from 379 to **381 tests**.
   - Documented boundary (unchanged): markers in an extremely dense burst overlap physically; the event list, filters and Previous/Next-moment stepping remain the navigation tools there — verified live (Review button seeks to the exact event and builds the drill; Next moment steps 4240 → 4304 ms).

3. **Documentation and release metadata updated to 3.0.1** (README, CHANGELOG, PROJECT_STATUS, `KNOWN_LIMITATIONS.md` — the "Real `.replay` fixture" missing input moved to Resolved, `AUDIT/REPLAY_STUDIO_DIAGNOSIS.md` gate-closure addendum, npm/Tauri/Cargo manifests, shell version strings).

## Evidence (2026-11-07)

- Sample: `[11.00] SmallWasteland (7).replay` · 810 bytes · SHA-256 `b5e684823ab3d3da2aa2479be83294653e5d38756d77ef34443e648903492846`
- Decode: format 271 · checksum 93/93 valid · 2 participants (`G1izzy`, `nerfed wukong`) · 72 input-state samples · length 542,132 ms (1v1 Unranked) · 0 death markers · 0 result entries · quality `decoded`
- Regression: coach brief 5 insights from the real stream; 38 timeline events; lossless JSON round-trip
- Live-browser verification (agent-browser against the local server): replay imported through Replay review → auto-opens the Replay Data Player with "FORMAT 271 · CHECKSUM VERIFIED"; playback advanced the scrubber at 1× wall-clock; Review on event 0:04.240 seeked the player and built the drill (Sample 2/6); Next moment stepped 4240 → 4304 ms; snapshot panels showed G1izzy Light and nerfed wukong Right active at 0:04.304; all 38 markers rendered inside the track after the fixes; **zero console errors**. Screenshot: `download/replay-player-verified.png` (session artifact).
- Suite: **381 tests — 380 passed, 0 failed, 1 skipped** (sample test without the env var); `test:sample` passed against the real replay; production build passed

## Explicitly not included (honesty boundaries)

- No new product features; the replay pipeline remains input-state evidence, not rendered gameplay.
- The decoded sample contains no death or result markers; Forge reports that fact instead of inferring a winner.
- Supporting a future format version (>271) still requires the §16.3 gate with a consented real sample of that version.
