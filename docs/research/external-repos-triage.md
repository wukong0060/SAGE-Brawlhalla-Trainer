# External repositories — triage

> Research file (24 Dec 2026). Reference only. See [README.md](README.md).
> Triaged for what could improve SAGE and what is excluded by the rules — no
> code from any of these projects was imported.

## First pass — 14 repositories

### Replay readers — usable as MIT reference, and they settle the boundary

- **itselectroz/brawlhalla-replay-reader** (TypeScript, MIT, 2024-02, npm
  package) and **Talafhah1/BrawlhallaReplayReader** (C#, 2026-08, "based on
  itselectroz", same XOR key + deflate scheme). Between them they decode every
  section of the stream: header (seed, version, playlist, online flag), game
  settings, level ID, hero count, per-entity roster (colour, taunts, avatar,
  team, heroes, bot flag), results, deaths (entity + timestamp), victory faces,
  and per-entity inputs (`timestamp`, `inputState` bitfield), plus checksum and
  length.
- **There is no position, damage, hitbox or hit stream anywhere in the format.**
  Two independent implementations decoding the whole file and finding nothing
  else is the strongest evidence that the five blocked intel rows cannot come
  from `.replay`. Good for: a cross-check oracle for a decode (diff two
  readers field by field) and confirmation that 268–272 support matches the
  community's ≥268 support.

### Sources that do have positions / hitboxes / frame data — not admissible

- **nvdlove/brawlhalla-dumper** (Rust, Windows, "read-only" dumper) reads the
  game's process memory (Adobe AIR/Tamarin runtime) and exports a snapshot with
  position, velocity, air/ground state, dodge state, stun timers, active move
  and cast-frame timing, hitbox geometry, hit parameters, input masks. It
  forbids itself from writing or hooking, but the rule is flat: no process
  memory access, even read-only. It is proof that these values live only in
  the live process.
- **Saorax/bifrost** (ActionScript, MIT) + **Saorax/bifrost-app** (C#
  installer): a modified client on a different engine (HashLink) with its own
  servers; frame-data view, hitbox trail, saved states, bot DI, replay lists.
  Its own README warns a modified client risks a ban. Rejected for integration;
  useful as a picture of what in-engine training tools look like, and — as
  user-provided *files only* — as a data source described in
  [bifrost-bridge.md](../plans/bifrost-bridge.md).
- **brawlgym/brawlgym** (Python, Apache-2.0): patches the game SWF with a hook,
  injects a DLL and steps the live game with raw input masks — client
  modification + input injection. Rejected as live-game integration. Kept from
  it: the component model (observation builder / action parser / reward /
  state setter / terminal condition) as a template for an environment over
  SAGE's own simulator.

### Official Brawlhalla API ecosystem — relevant to R5 only

All talk to Brawlhalla's official developer API; none touch replays or in-game
telemetry.

- **NicKoehler/brawlhalla_api** (Python, MIT) — small async client for
  rankings/player stats; endpoint-map reference.
- **NickTacke/brawltome** (TypeScript, GPL-3.0) — rankings, clans, opponent
  overlay, Discord bot, Postgres worker; feature reference only.
- **djobbo/corehalla** (TypeScript, GPL-3.0) — stats/rankings site; feature
  reference only.
- **barbarbar338/bh-open-api** (MPL-2.0) — self-hosted key-pooling proxy; skip
  (against local-first; key pooling is questionable).
- **Sentinent/BrawlhallaNet** (C#, 2017), **barbarbar338/brawlhalla-stats**
  (Electron, GPL, 2021) — stale, skip.

### Skip

- **ksrikanthcnc/BrawlHalla_ComboHelper** (Python, 2023, no licence) — a global
  key overlay suggesting combos from a JSON file with no provenance; no licence,
  wrong shape.
- **rlgym.org** — conceptual ancestor of Gym-style env APIs; nothing
  Brawlhalla-specific.

### What the triage changed

1. Replay work is corpus registration + cross-validated decode + input→timeline
   alignment, with the MIT reader as a diff oracle; no positions expected
   (input-only confirmed by two independent decoders).
2. Computer vision on the player's own recordings (or player annotation) is the
   only legitimate route to positions, stocks and damage.
3. A simulator-native environment can follow the component separation, running
   entirely on SAGE's own simulator; adding Python RL dependencies would need a
   written proposal.
4. R5 candidate: a server-side, key-gated official API adapter — nothing in the
   browser, nothing committed.
5. Reject list recorded: brawlhalla-dumper, bifrost, bifrost-app, brawlgym
   (live-game side) — memory / injection / modified-client boundary.

## Second scan — beyond the first 14

- **Slippi ecosystem (Smash Melee)** — closest living precedent to the replay
  plan. `slippi-js` (LGPL-3.0, TypeScript) computes built-in stats: reference
  for stat categories (openings, conversions, punish situations, stock/kill
  summaries). `slippilab` (MIT) — browser replay viewer with instant seek,
  frame-by-frame, slow-mo and automatic moment detection. `slippi-ai` (MIT,
  Python) — behaviour-cloning ghost AI trained from human replays; its README
  also bans bots on ranked ladders, matching the no-ranked-automation rule.
  Key contrast: Slippi replays carry per-frame positions and action states
  because the emulator state is dumped; Brawlhalla's `.replay` is input-only.
- **Fighting-game training references (Track B).** `fatsfvframedatajson`
  (GPL-3.0) — the JSON used by Frame Assistant Tool, a real-world shape for
  `fg-move-record` (schema study only). `sf6-frame-data-extractor` — some games
  publish official frame data; for those, records could be `official`-class,
  unlike Brawlhalla. `Ikemen-GO` — open-source fighting engine; reference for
  move state machines and training-room features. `Justin-Tol/FrameData` —
  screen capture → action detection → rule-based mistakes → overlay: closest
  existing "AI coach" pattern, but inferred action recognition only, licence to
  check.
- **Tournament feeds for R5.** start.gg GraphQL API supports Brawlhalla
  tournaments, brackets and sets; `Automeleec` (TypeScript) shows the
  live-update pattern; `startgg_tracker` (MIT) and `LukeBotFanClub/startgg`
  (Python) are client references. Buildable as a key-gated, read-only adapter
  with the token kept local and every call a user press.
- **CV stack (vision pipeline).** OpenCV (Apache-2.0) as the core; RapidOCR or
  Tesseract (Apache-2.0) or fixed-font template matching for the damage
  readout; ffmpeg (check build licence) for frame extraction; OBS as the
  capture side. Avoid Ultralytics YOLO (AGPL-3.0) for a shipped local pipeline
  — rectangle detection does not need ML.
- **More Brawlhalla repos — nothing new is admissible.** A mod loader, input
  bots / gold-XP farming macros and another bot project surfaced; all in the
  excluded category (modified client / input automation / possible memory
  access). Confirms the first triage.

**Top items to act on at the time:** Slippi-style stat categories and moment
detection in the replay viewer; the Frame Assistant Tool JSON shape as the
`fg-move-record` design reference; the SF6 extractor as the official-source
precedent; R5 on start.gg; CV stack locked to OpenCV + Apache-licensed OCR;
Brawlhalla modding repos kept out. None of it changes the core conclusion: no
external project supplies Brawlhalla frame data — that stays on the
observation/vision path.

## Where it stands in the remake

- The remake decodes no `.replay` files and extracts no video frames (ADR
  0004), so the replay-reader, Slippi and vision notes are reference for a
  future ADR change only.
- The official-API client pattern is already how the remake talks to the
  Brawlhalla API (explicit user press only, ADR 0003).
- The reject list is current policy: no memory access, injection, modified
  clients, input automation or ranked automation.
