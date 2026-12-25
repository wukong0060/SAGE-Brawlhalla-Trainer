# 0013 — Authorized gameplay media analysis

- **Status:** Accepted (supersedes ADR 0004 items 8 and its opening frame-extraction refusal; keeps the rest of ADR 0004 as history and still borrows its viewer rules)
- **Date:** 2026-12-25
- **Code (when each phase ships):** `packages/core/src/media.ts`, `apps/web/src/features/MyGameplay.tsx`, `packages/core/test/media.test.ts`

## Context

ADR 0004 refused frame extraction, overlays and audio analysis from video
because it was written for a note-taking viewer and a replay-format decoder it
would not support. The owner's expansion brief makes authorised gameplay
recordings a first-class input: local decoding, frame sampling, object
detection, tracking and behavioural estimation, all with confidence and without
claiming exact game state. This record replaces the blanket refusal with a
capability-specific rule for recordings the player is authorised to use.

## Decision

1. **Authorised input only, processed locally by default.** Analysis accepts
   a video file the player picks in the app (or an authorised recording they
   add through the same picker). The media stays on the device: it is read
   through an object URL or an in-memory buffer, never uploaded, copied into
   `localStorage`, or written back to disk. Cloud processing is possible only
   through the per-request consent of ADR 0012.

2. **Validation before decode.** Every picked file passes the ladder of ADR
   0014: extension hint, magic bytes, container/header probe where available,
   size cap, and a clear refusal message when a step fails. Unknown or
   mismatched files are not decoded. Executables, scripts, pickles, keys and
   archives are never opened, extracted or executed.

3. **Decoding and frame sampling are allowed for analysis.** The app may use
   what the runtime already provides — `<video>`,
   `requestVideoFrameCallback`, seeking, `<canvas>` / `OffscreenCanvas`
   `drawImage`, and WebCodecs where present — to sample frames at chosen
   timestamps. A sample is a still image at a known time; sampling rate,
   resolution and time window are recorded with the sample. No full-fidelity
   copy of the video or audio is kept; derived stills are session-only unless
   the player explicitly saves a snapshot or a note.

4. **Visual estimates, never exact game state.** Anything derived from pixels
   is a `visual-estimate` (ADR 0015) with a method and a confidence. That
   includes object detection, player tracking, movement trajectories,
   positioning and spacing, dodge and recovery behaviour, defensive and
   offensive patterns, momentum, decision analysis and playstyle
   classification. The app never presents these as exact positions, hitboxes,
   frame data, damage values, inputs or true-combo facts. Occlusion, UI
   overlays, camera movement, off-screen players and video compression are
   named limits. Where a detector or model is not configured, the stage
   reports `unavailable` instead of guessing.

5. **Game replays stay `filename-only`.** `.bhreplay` and `.replay` files are
   input-only recordings, not video, and are still never opened or decoded
   (ADR 0004 items 1–2 stand; the game never supplies their layout). A future
   decoder would be its own ADR and would still produce no position or damage
   stream.

6. **The recording is not touched in the game.** No screen capture, no game
   hook, no memory read, no input injection, no anti-cheat bypass and no
   ranked automation. Brawlhalla stays the authoritative game runtime; the
   player or their capture tool produces the recording outside Forge.

7. **Audio is out of scope.** The pipeline works on frames; audio streams are
   not decoded, transcribed or analysed. A later phase that needs audio must
   amend this ADR and ADR 0015 first.

8. **The note-taking viewer stays.** ADR 0004 items 2–7, 9–11 still describe
   the Replay viewer: notes by file name, markers, sidecar/bundle formats,
   A–B loop, marker-from-playhead, synthetic sample clip and Windows-safe
   playback. The new analysis path reads the same local file the viewer can
   play; existing notes and markers are user-authored records, not estimates.

## Consequences

- The player can import their own gameplay video and see evidence-linked
  visual estimates, all computed on-device, with the same honesty vocabulary
  as the rest of the app.
- Codec support is still the runtime's: MP4 (H.264/AAC) and WebM are the safe
  choices; MOV, MKV and AVI work only where the runtime decodes them.
- Analysis quality depends on the recording (resolution, camera, UI scale);
  every estimate carries that uncertainty as confidence and limits.

## What this does not claim

- Frame sampling is not frame-accurate measurement for frame-data arguments.
- A visual estimate is not a game-state fact, and a high confidence score is
  a statement about the method's self-assessment, not a guarantee of truth.
- No footage of other players is analysed unless the player is authorised to
  use it (for example, public tournament media viewed through allowed means
  or their own recordings); Forge does not obtain recordings by itself.
