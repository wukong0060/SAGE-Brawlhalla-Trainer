# AUDIT/REPLAY_STUDIO_DIAGNOSIS — Replay pipeline diagnosis

**Audited on:** 2026-11-07 · Baseline: v2.9.1 · Release-blocking per directive §7: **cleared**

## 1. History of the "broken viewer" report

| Cycle | Finding |
|---|---|
| v2.9.0 audit (2026-11-06) | Viewer healthy in browser E2E; one real defect found — event-list buttons occluded by `.watch-timeline-marker` elements when events were close in time |
| v2.9.1 | Defect fixed (`computeTimelineMarkerOffsets` spreads near-coincident markers around their mean; recorded timestamps unchanged); binary intake regression-tested with a Forge-authored format-271 fixture |
| This audit | Re-ran full suite (367 pass / 0 fail / 1 skipped). No replay-path failures. |

## 2. Verified workflow (directive §7 checklist)

| Step | Status | Evidence |
|---|---|---|
| Replay selection / import | VERIFIED | `index.html#view-replays`, `src/app.js`, browser E2E 2026-11-06 |
| File validation | VERIFIED | `src/replay-adapter.js` fail-closed; JSON imports never marked binary-verified |
| Replay decoding | VERIFIED | `src/replay-binary.js`, format ≥268 (bounded 268–271), embedded-checksum validation; `tests/fixtures/synthetic-format271.replay` |
| Participant identification | VERIFIED | participant records + "No sample yet" state (no zero-substitution) |
| Event & input extraction | VERIFIED | timestamped input bitmaps + KO/death/result events; warnings preserved |
| Timeline construction | VERIFIED | millisecond clock (no invented frame conversion) — `src/replay-time.js` |
| Playback & scrubbing | VERIFIED | `tests/replay-viewer.test.js` + browser E2E |
| Prev/next recorded moments | VERIFIED | `src/replay-viewer.js` |
| Speed controls | VERIFIED | viewer controls, `tests/watch-ui-contract.test.js` |
| Companion video sync + offsets | VERIFIED | `src/replay-video-sync.js` (positive/negative offset semantics), 7 contract tests |
| Annotations | PARTIAL | report-level annotations (`match-intelligence.js`: observation/question/hypothesis + timestampMs); **no in-viewer annotation capture bound to the scrubber** |
| Saving / exporting reports | PARTIAL | JSON replay export (`downloadReplayJson`); no CSV/HTML report export yet |

## 3. What the viewer honestly does NOT do (accuracy boundary, by design)

- No character positions, hitboxes, damage telemetry or rendered gameplay — the `.replay` format (post-10.09 reader layout) carries **input-state snapshots + events**, not game-state streams.
- No "attack hits", "accuracy", "reaction time" or combo counts derived from input samples.
- No position trail reconstruction; no hitbox overlay from replay data alone.

## 4. Remaining gaps (priority order)

1. **In-viewer annotation layer** (capture at current timestamp → feeds evidence registry) — highest user value.
2. **Report export formats** (Markdown/HTML review report with evidence links).
3. **Real `.replay` fixture** — the only unexercised layer (`FORGE_REPLAY_SAMPLE=… npm run test:sample`). Everything else is tested synthetically; a real sample would close the release gate in Master Spec §16.3.
4. Side-by-side replay comparison view (logic exists, UI is summary-level).

## 5. Verdict

Replay Studio is **not release-blocking**. The pipeline is verified, fail-closed, and honestly labelled. Remaining work is enhancement (annotations, exports), not repair. Any future parser change must keep the §16.3 release gate: synthetic tests + a consented real sample per newly claimed format version + binary→normalized→viewer→export→re-import regression.

## Addendum — 2026-11-07 (v3.0.1): real-sample gate closed

A consented real replay was supplied and validated through the full §16.3 gate:

- **File:** `[11.00] SmallWasteland (7).replay` · 810 bytes (zlib) · SHA-256 `b5e684823ab3d3da2aa2479be83294653e5d38756d77ef34443e648903492846`
- **Decode:** format **271**, embedded checksum **93/93 valid**, 2 participants (`G1izzy`, `nerfed wukong`), **72** input-state samples, length metadata 542,132 ms (1v1 Unranked playlist), 0 death markers, 0 result entries — quality classification `decoded`, all core checks pass, evidence-coverage honestly limited to recorded fields.
- **Regression:** binary → normalized → coach brief (5 insights from the real stream) → timeline (38 events) → viewer duration semantics (`max(metadata 542132, latest input 9168)`) → final snapshot → adjacent-moment navigation → JSON export → re-import (in-memory and file-style), inputs preserved byte-identically.
- **Test contract change:** `tests/replay-sample.test.js` previously hardcoded the lost v2.0.0 fixture's values (`[11.00] SmallFortressof (4).replay`: checksum 148, 4 players, 993 inputs, 26.3 s) and therefore failed for any other valid replay. It now asserts structural invariants valid for **every** supported real replay and records the supplied file's SHA-256 and decode facts as test diagnostics. The original magic numbers were correct only for that one file, which is not in the repository.
- Gap #3 above is **resolved**; items 1 (annotation layer), 2 (report export formats) and 4 (side-by-side view) remain enhancement work.
- **Live-browser verification (same day, v3.0.1) found and fixed two shipped marker defects.** With this replay all 38 events fall in the first 1.7% of the track, which exposed: (1) `computeTimelineMarkerOffsets` pushed left-edge clusters to negative percentages (markers offscreen/unclickable — the overflow shift inverted direction); (2) markers were scaled to the visual container while the track bar is inset 10px per side, so edge markers missed the bar. Both fixed (band-shrink spread capped at 10%, cluster centre pinned to the recorded mean; bar-scale `calc()` positioning) with regression tests; the player itself — playback pacing, seek, snapshot panels, drill building, moment stepping — verified correct end-to-end with zero console errors. Dense-burst markers still physically overlap by design; list/filters/stepping remain the navigation path for that case.