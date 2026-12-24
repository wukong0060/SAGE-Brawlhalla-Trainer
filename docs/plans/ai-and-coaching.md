# AI and coaching — honest split and the "AI Mode" transcript audit

> **Status in the remake: analysis; nothing adopted.** Written against v17
> (`legacy/v17-app`). The remake has no AI layer, no coach engine and no
> simulator; its coaching help is authored content.

## AI trainer — honest "now / later / never" (v17 status at the time)

1. **AI trainer actually coaching — already possible from inputs.** The v17
   coach built a per-player brief from the decoded replay (inputs, movement
   patterns, input rhythm), ran a plan → session → feedback loop and emitted
   rate-limited dodge-coaching cards, all under an evidence-class contract
   (every statement tagged, nothing invented). A live-companion path gave
   in-match cues from screen capture — stock loss and damage tiers by
   pixel-zone signatures, explicitly approximate. What makes a coach talk about
   *situations* rather than input rhythm is the observation upgrade: once a
   vision pipeline yields per-frame positions/hits/damage, the same coach can
   say "punished after whiffing side-light" or "dodges in most of the time at
   ledge" instead of "your inputs cluster".
2. **AI playing against you.**
   - Inside real Brawlhalla: **never.** No input injection, no automation. Real
     sparring is Brawlhalla's own bots; Forge coaches the replay afterwards.
   - In SAGE's own simulator: **later, and labelled as a model.** A sparring
     ghost needs the combat core plus a behaviour source — a scripted opponent
     or a policy cloned from the player's own replays (the slippi-ai pattern).
     Ghost Studio at the time was a study tool only: it compared replays, VODs,
     past-self and rivals, and had no way to insert a ghost into a live match.
3. **When can it tell your habits?**
   - Tier 1 — **now, from replay inputs** (in v17): input rhythm, movement
     summaries, dodge-direction distribution, misinput chains, repeated
     sequences after specific events, counts and timing. Limits: no positions
     or hits in the file, so it is input-adjacency evidence — claims print
     "n of m occurrences", never "always", and want several matches before
     calling it a habit.
   - Tier 2 — **after the vision pipeline**: situational habits (spacing,
     punish conversion, hit-confirm behaviour, recovery/DI choices,
     dodge-after-hit), per legend/weapon, numbered and provenance-tagged; or
     earlier via a Bifrost stats importer (string lengths, damage per
     conversion).
   - Tier 3 — **live, mid-match: not now.** Real-time habit callouts need
     real-time CV on capture — feasible later, rate-limited and labelled
     inference.
4. **Watching your replays from inside Brawlhalla.** Two honest channels: the
   game's saved `.replay` files (decoded inputs only — input lanes, KO timeline,
   coach brief; never characters or positions, and the render says so on every
   frame) and screen capture of the game's own replay playback (the
   authoritative visuals; align the footage to the input timeline via
   timestamps, then let the vision pipeline extract per-frame data). SAGE
   cannot read the game's state while it plays or drive its replay viewer.

## "Can an AI just watch the recording and coach accurately?"

Not on its own. A vision-language model sampling a five-minute match sees a
handful of frames with no timestamps, no pixel measurements and no audit trail;
it will produce plausible qualitative notes and occasionally confident wrong
specifics. Under the evidence rules that can only ever be a hypothesis, never a
coaching fact. Anything that genuinely "sees fully" has to turn pixels into
structured numbers — the extraction step, done by colour masks instead of a
model, and more auditable. The reliable split: **machine does the watching
(vision extractor + audit), AI does the narrating** (prioritises and explains
the measured facts).

## Audit of the "AI Mode" transcript (3,806 lines, pasted by the owner)

The transcript pitched "the ultimate Brawlhalla trainer" — real-time coach,
in-game sparring partner, RL agent, Ghost AI, AAA training modes, pro study,
optimal play programme, replay player, file types. Reading it against the v17
code gave this verdict: **treat it as a wishlist to audit, not a spec to
follow.** It never saw the codebase, described "what you'd need to build" as if
from zero, and invented facts freely (for example a frame-advantage number with
"no references" at the bottom, a `.bhreplay` format, YOLO hitbox detection).

| Transcript pitch | Reality (v17 at the time) |
| --- | --- |
| Replay player, timeline, annotations, reports | Shipped: replay viewer, replay adapter, replay binary decoder, Replay Studio, input-lane export, MD/CSV/HTML report exports |
| AI coach | Coach engine, adaptive coach, mentor engine, offline companion library (126 provenance-tagged entries), optional LLM layer behind explicit provider config |
| Adaptive curriculum / drills / "programs for anything" | Curriculum (12 domains, 46 subskills), practice cycles, movement programmes, The Chosen Path course, training lab, ForgeScript (sandboxed Lua 5.3 + permissioned Python sidecar) |
| Dodge reaction/read drills, "panic dodge" detection | Dodge intelligence, dodge reads, dodge labs, dodge coaching, input accuracy |
| Frame data, hitbox visualization, combo trials, punish training | Frame Academy, edgeguard engine, combo router, technique library, weapons catalog — **concept teaching, not move data** |
| Ghost AI that plays like you / fights you | Ghost study only (study of recordings, self-report) |
| Sparring partner with difficulty sliders | In-app Training Room simulator — Forge's own approximation, not Brawlhalla's bot AI |
| Real-time coach | Live companion + live capture — local, player-calibrated screen-zone heuristics; labelled approximate |
| Matchup knowledge, tournament prep | Legend atlas, game codex, knowledge graph, research engine (answers only from indexed records with tier tags), tournament simulation centre |
| Scripting/mod formats, file hub | `.forgepack` format, file hub, media inspector |

Where the transcript contradicted the hard boundaries: "AI coach sees the game
and tells you punish window detected" (`.replay` is input-only — no positions,
hitboxes, hits, damage, so spacing errors / missed punishes / bad recovery /
panic dodge cannot come from replays); "sparring partner / RL agent / input
controller" (no input injection, no memory reading, no automation; there is no
public bot-control endpoint); invented frame data (zero frame/damage/combo
facts until the evidence bar is met); "ghost AI learns your habits and imitates
you" (no interface to insert a recorded player into a live match); "AI vision /
YOLO over frames" (specified only, never claimed); "ghost AI files
`.pt/.onnx/.pkl`" (no local ML pipeline; pickle-based formats are a
code-execution risk).

Directionally right and worth planning: the goal statement "the bot trains
itself only so it can train you better" matches Forge's evidence-first
philosophy; **habit modelling from decodable inputs is the honest sliver**
(dodge frequency/direction tendencies, button patterns, misinputs); pro-study /
optimal-play curriculum; in-app sparring and dummy scripting as Forge's own
labelled approximation; a modern offline format.

## Where it stands in the remake

- Compatible in principle, all new features with their own tests: habit
  detection from the player's own logs (the remake has no replay decoder, so
  only logged training/ranked data would be the source), mistake → drill
  suggestions, and coaching help written as authored content.
- Closed by rule, unchanged: input injection or automation in the real game,
  in-game bots or overlays, frame facts or true combos derived from replays,
  any claim of "seeing" a match without a measured, audited extractor.
- Anything that decodes `.replay`, extracts frames or runs an ML model needs an
  ADR change first ([ADR 0004](../decisions/0004-replay-boundary-and-viewer.md),
  [ADR 0006](../decisions/0006-desktop-shell-artwork-and-sidecar.md)).
