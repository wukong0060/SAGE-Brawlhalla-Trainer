# 0015 — Gameplay analysis pipeline, evidence model and AI coaching

- **Status:** Accepted (supersedes ADR 0009; builds on ADR 0008 and ADR 0013)
- **Date:** 2026-12-25
- **Code (when each phase ships):** `packages/core/src/analysis/*`, `apps/web/src/features/MyGameplay.tsx`, `apps/web/src/features/MatchAnalysis.tsx`, `apps/web/src/features/AiCoach.tsx`, `packages/core/test/analysis*.test.ts`

## Context

ADR 0009 admitted only a by-hand synthetic-PPM extractor, a header probe and
offline importers, and kept video frame decoding, OCR and any real analysis
closed. The owner's brief replaces that narrow opening with a modular pipeline
and an AI coaching assistant whose outputs must be honest about what they are.
The risk is not the pipeline itself but a fabricated result: a model or
heuristic that presents a guess as game state, or an AI answer that invents
evidence.

## Decision

1. **Modular pipeline, one testable stage per module.** The stages are:

   `Media Input → Media Validation → Video Decoding → Frame Sampling →
   Gameplay Object Detection → Player Tracking → Gameplay Event Estimation →
   Behavioral Pattern Analysis → AI Coaching Engine → Interactive Dashboard`

   Pure logic (types, thresholds, track association, event estimation,
   metrics, evidence assembly) lives in `packages/core/src/analysis/` as
   deterministic TypeScript with no DOM and no network. Browser-facing
   decoders (canvas, `requestVideoFrameCallback`, WebCodecs) live in
   `apps/web/src/shared/analysis/` behind narrow interfaces so each stage can
   be tested with synthetic frames, recorded timelines or fixtures. The
   dashboard only displays what earlier stages produced.

2. **Four evidence labels, never mixed silently.** Every value that reaches
   the UI carries one of:

   | Label | Meaning |
   | --- | --- |
   | `verified-data` | Reproducible facts: the player's own logs, official API values with source and date, decoded media properties such as duration, dimensions and sampled timestamps. |
   | `visual-estimate` | Derived from pixels by a named method (detector, tracker, heuristic) at a confidence in 0–1, with its limits. |
   | `ai-interpretation` | Coaching statements produced by a deterministic rule or an AI model from evidence; must reference the evidence ids/samples it used. |
   | `unknown` | Not enough evidence. Shown as unknown; never filled with a guess or a default pro comparison. |

3. **No fabricated results.** A stage with no configured detector, model or
   sufficient frames returns `unavailable` with a reason. Heuristics state
   their assumptions and emit low confidence; thresholds live in one place
   and are documented. The coaching engine may say less; it may not invent an
   event, a timestamp, a number, a player or a source. Every insight lists the
   evidence it rests on (clip id, timestamp range, sample ids, metric values,
   confidence).

4. **Models and dependencies need a proposal.** No machine-learning runtime,
   model weights or new dependency ships under this ADR. The deterministic
   core, browser APIs and simple image heuristics (colour/edge/region tests
   over sampled frames) are the allowed baseline; any bundled model or new
   package needs an owner-approved proposal first (and an update here). The
   Python sidecar stays a stdlib-only stub plus the synthetic prototype unless
   a later ADR replaces ADR 0006 item 7.

5. **Local by default, cloud only with consent.** Analysis runs on-device.
   A cloud model or OCR service is reachable only through the per-request
   consent dialog of ADR 0012, receiving derived text/numbers (or, if a future
   phase allows, a clip excerpt only when the dialog says so and the player
   accepts). The pro database and user logs are never uploaded automatically.

6. **The simulator and mechanics database are untouched.** ADR 0008 stays:
   the Lab runs Forge's model placeholders, mechanics records become
   `training-mode-observed` only through the change queue with a written
   `testProcedure`. A visual estimate from a video is never a mechanics fact
   and never enters bundled content; generated coaching insights carry the
   provenance of their evidence.

7. **The AI coach answers from evidence.** `/AI Coach` answers gameplay
   questions, explains analysed moments, recommends drills from the existing
   drill list, builds training plans and tracks improvement over time. Each
   answer names which evidence class it is using and what is unknown; a
   question the data cannot answer gets "unknown" or a request for more
   evidence, not an improvised answer. Drill recommendations come from the
   authored drill catalogue; nothing is written to the plan without the
   player pressing a button.

8. **Tests pin honesty.** Synthetic clips (or scripted timelines) prove each
   stage in isolation; tests assert that missing detectors produce
   `unavailable`, that every estimate has a confidence and method, that every
   insight references existing evidence, and that no stage emits a label it
   did not earn. No test uses real footage.

## Consequences

- The pipeline grows stage by stage; each phase ships its own stage, level
  and tests, and the dashboard shows honestly what is not available yet.
- Players get explainable estimates and coaching that point back to moments
  in their own recordings, without the app pretending to know game state.

## What this does not claim

- It does not claim pixel analysis can recover exact inputs, hits, damage,
  positions or frame data in Brawlhalla; that information is not in the video
  at that precision, and where it is not visible the answer is unknown.
- It does not ship any AI model, OCR engine or cloud service by itself.
- It does not turn estimates into game facts or content.
