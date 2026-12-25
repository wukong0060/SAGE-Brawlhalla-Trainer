# Proposal — own-footage observation pipeline (ADOPTED IN PRINCIPLE, ADR 0013/0015)

**Status:** Drafted 25 Dec 2026; adopted in principle the same day by
[ADR 0013](../decisions/0013-authorized-media-analysis.md) and
[ADR 0015](../decisions/0015-analysis-pipeline-and-evidence.md) in response to
the owner's expansion brief. Build only what those ADRs and
[`docs/AI_PLATFORM.md`](../AI_PLATFORM.md) schedule, phase by phase; OCR, ML
models, weights and new dependencies still need a written proposal (ADR 0015
item 4). Kept as the record of the original question.

**Answers the inventory items:** Unblock roadmap P1 (replay ingest), P3b
(OpenCV on own recordings), P5 (OBS capture handoff); the client plan's vision
pipeline steps 1–3; Bifrost H1's extractor and audit harness; ranked list #3.

## The boundary today

- ADR 0004 refuses decoding `.bhreplay` / `.replay` game replays, extracting
  video frames, overlaying hitboxes and analysing audio.
- ADR 0009 allows one narrow exception: a by-hand, stdlib-only Python prototype
  fits colour-mask boxes in **synthetic PPM frames** passed on the command line
  (`services/sidecar-python/extractor.py`), the core reads an **AVI header**
  without decoding frames, and Bifrost frame logs are low-confidence
  candidates that never enter the mechanics DB directly.
- A record becomes `training-mode-observed` only through the mechanics change
  queue with a written `testProcedure` (ADR 0008, `docs/FORGE_SIMULATOR.md`).

Everything that follows — decoding frames of real footage, OCR of a real damage
readout, an automated extractor or audit harness — is refused today.

## What the amendment would allow

A **player-owned footage pipeline** that turns clips the player recorded of
their own Training Mode session into *candidates* for the change queue:

1. **Capture recipe (no software change).** The player records with OBS or a
   phone following a written recipe (fixed arena position, hitboxes shown, a few
   damage levels, slow or frame-stepped runs). No game hooks, no live capture by
   Forge, no process introspection — the file is the only input.
2. **Frame extraction, explicitly chosen files only.** The player picks their
   own video file through a file dialog; Forge (or an optional, separately
   approved helper) reads frames from that file, on this device, with no
   network. Only the four viewer formats are candidates; `.bhreplay` and
   `.replay` remain closed.
3. **Box fitting and damage readout OCR.** Colour-mask box fitting for
   hitbox/hurtbox rectangles (the existing `extractor.py` idea, now on decoded
   frames) and an OCR step that reads the damage counter. The OCR stub stays a
   stub until an OCR dependency is approved as its own line item.
4. **Audit harness.** Every extracted candidate is shown beside the source frame
   with its values; a human accepts or rejects. Precision/recall over an
   owner-provided labelled set is reported before anything is admitted, and a
   threshold the owner sets decides whether a run can propose records at all.
5. **Change queue.** Accepted candidates enter as `training-mode-observed`
   **candidates** with provenance (capture recipe, app version, patch tag from
   the player, clip hash) and only become records through the existing queue
   with a written `testProcedure`.

## What it would not change

- No `.bhreplay` / `.replay` decoding, ever, in this proposal.
- No live capture, screen recording, overlays during play, game hooks, process
  memory, input injection or audio analysis of clips (ADR 0004, ADR 0008).
- No background work, no network request, no telemetry (ADR 0003); frame data
  never leaves the device.
- No invented values: a candidate is labelled as such until audited; the
  Wukong manual's `[DESIGN]` numbers and community frame claims stay out.
- The Forge simulator keeps running on `forge-trainee` model placeholders; a
  measured record enters it only through the queue and is labelled observed.
- No new dependency by default: frame decoding must be feasible with what an
  approved toolchain provides, and OCR/vision libraries are a separate decision.

## Decisions requested

- Is frame decoding of the player's own video authorised? If yes, with which
  component (core, or a helper the player runs by hand)?
- Is OCR of the damage counter authorised? If yes, which dependency (for example
  `opencv-python`, `numpy`, a pure-Python OCR) and who owns pinning and
  vulnerability updates?
- Which labelled clips may be used for the audit, and what agreement threshold
  admits a candidate?
- Does the capture recipe become a Help guide (authored method, no Brawlhalla
  art)?

## Acceptance criteria (if adopted)

- A new ADR names ADR 0004 item 2–4 and ADR 0009 item 5 as amended, and says
  plainly what stays refused.
- Tests on synthetic frames and on one owner-provided clip; audit harness
  reports its counts and thresholds in the UI next to every candidate.
- `AGENTS.md`, `docs/remaining-backlog.md`, `docs/roadmap.md` and
  `docs/MEASUREMENT_PIPELINE.md` updated in the same commit as the ADR.
- Nothing enters `packages/content` as a fact until it has passed the queue.
