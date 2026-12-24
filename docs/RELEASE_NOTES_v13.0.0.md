# RELEASE NOTES — v13.0.0 "Training Room" (SAGE FORGE)

**Date:** 2026-11-25 · **Over:** 12.6.0 Artwork Exact · **Chosen file:** the customer's project brief txt (`ultimate prompt.txt`, §5 "ACCURATE BRAWLHALLA TRAINING MODE RESEARCH & SIMULATOR") — selected this round as the single file to completely transform the project around.

## The order this release executes

The customer pointed at the brief and said: *"in the txt you will know on how to do the brawlhalla simulator."* §5 specifies an accurate Brawlhalla Training Mode research section plus an **interactive 2D training room** — a spawnable, configurable training dummy built on the documented bot difficulties and reactions, a movement-tech practice suite (dash, dash-jump, fast-fall, ledge cancel, gravity cancel, chase dodge), and input-habit/spacing analysis. v13.0.0 delivers exactly that, wired into the existing 60 Hz movement sandbox and the Training Director's one-focus flow, with the honesty boundary intact and test-enforced.

## The Training Room (`src/training-room.js`, new engine)

1. **All six documented bot difficulties** — Pushover · Easy · Medium · Hard · Extreme · Chosen — each with a Forge-calibrated reaction-delay window `[min,max]`, aggression and move-speed scale. Chosen reacts no slower than Pushover at every bound (test-pinned).
2. **Four behaviours** — Stand (still reference), Jump (interval jumps), Evasive (opens distance when threatened, corner-hops instead of wall-hugging) and Difficulty AI (behaviour mix driven by the profile).
3. **The documented eleven-option Dodge Reaction ladder** — None · Random · Neutral/Spot · In · Out · Up · Down · Up-In · Up-Out · Down-In · Down-Out. Random rolls are seeded (mulberry32, state on the dummy): the same seed + same inputs reproduce the same run byte-for-byte (test-pinned).
4. **Attack Reaction** — None · Attack · Random (aggression-gated). The dummy queues a reaction only after its difficulty's delay window elapses, honours cooldowns (no chain dodges), and its swing arc is rendered.
5. **Position Reset / Damage Reset** — exact, separate semantics: position reset returns the dummy to spawn and clears velocities/states while keeping damage; damage reset zeroes damage and moves nothing (test-pinned both ways).
6. **Damage + stun + knockback model** — Forge calibrations only (base damage, stun that scales with damage, knockback that grows with damage). The swing resolves at most once and honours spot-dodge invulnerability.
7. **Simulator overlays** — Hitbox (the dummy's active swing arc), Hurtbox (body rectangle) and Stun (bar under the damage readout), each behind its own toggle and labelled as simulator-local geometry.

## Player tools in the movement sandbox (`src/movement-simulator.js`)

- **Practice attack (J / ATTACK button)** — a bounded 14-frame swing with a 24-frame cooldown and a rendered arc.
- **Spot dodge (K / DODGE button)** — a grounded 14-frame window with drawn bounds; a second dodge cannot start inside an active one.
- **Gravity cancel** — jump pressed inside the spot-dodge window cancels into a jump and increments its own counter.
- **Chase dodge** — dodging inside the nine-frame dash window keeps forward momentum and counts once.
- **Ledge-cancel drill** — a fast landing within 46 px of the main-stage edge records the drill (the sandbox models no landing lag anywhere, so the metric is honestly framed as a habit counter, not a preserved-speed mechanic).
- New telemetry: ATTACKS/HITS · SPOT DODGES · GRAVITY CANCELS · CHASE DODGES · LEDGE-CANCEL DRILLS in the run readout.

## Training Room panel (Movement simulator page)

- Dummy controls: spawn toggle, difficulty/behaviour/dodge/attack selects — persisted under `forge.training-room.v1`.
- Overlay toggles (hitbox / hurtbox / stun), Position reset / Damage reset buttons, live dummy damage + state + habit readouts.
- **Spacing readout**: close (≤118 px) / mid (≤260 px) / far bands sampled every 6 frames over a rolling 3600-sample window, rendered as percentage bars with average/closest distance in the summary. The band thresholds mirror the documented strike/mid/far grouping of the brief.
- The boundary sentence is rendered in the panel status, under the spacing bars, in the page caveat and in the engine constant (`TRAINING_ROOM_BOUNDARY_LINE`).

## Setup planner upgraded to schema v2 (`src/brawlhalla-training-environment.js`)

- Adds the same dodge-reaction ladder and attack-reaction options to the **in-game setup planner** (the v1 stored payloads load untouched and gain the new fields — test-pinned).
- The in-game tools catalogue now also documents Show Hitboxes / Show Hurtboxes / Show Stun (labelled as documented options; menu labels can differ by patch).
- One-click **"Open the live Training Room →"** jumps from the planner to the playable room.

## Coaching integration

- **Session feed:** logging a sandbox session now carries a Training Room section (dummy config, spacing bands, habit counters) into the Progress history — labelled "Forge simulator calibrations, not game data" (test-asserted).
- **Training Director "training-room" rule:** the logged summary (`forge.training-room.summary.v1`, backup-registered) deterministically produces a one-focus candidate — habit gaps first (dodges without gravity cancels, swings with zero connects, dashes without chase dodges), then dominant spacing bands. The rule slots **between repeated-tendency and adaptive-fallback** (simulator evidence stays below match evidence), confidence capped at "low", malformed summaries warn instead of vanishing, and a quiet session fires nothing (all test-pinned).

## Asset provenance

The dummy avatar is an **original Forge canvas rendering** (Hattori-inspired colour scheme — mask-dark head plate, crimson body) drawn in code. It is not an official sprite, not extracted art, and its provenance is recorded in `KNOWN_LIMITATIONS.md`. Official assets (portraits, hero art) remain in their recorded-provenance paths.

## Honest boundaries (unchanged, test-enforced)

- Every Training Room constant — reaction delays, damage, stun, knockback, hit shapes, band thresholds — is labelled a Forge simulator calibration. Nothing is extracted from Brawlhalla; nothing claims game accuracy.
- The artwork-exact sample data (Seiten Taisei / Gold IV / 68% / 68W-32L / Upgrade to Pro) remains unimplemented sample data.
- Replay decoding stays input-only (formats 268–272); the BLOCKED concepts stay blocked.

## Validation

- 1012 Node tests, **1011 pass / 0 fail / 1 skipped** (42 new: 24 training-room engine tests, 6 movement-tech tests, 6 planner schema-v2 tests, 5 director rule tests, 1 backup registry).
- Build green; 72/72 E2E; seven/seven perf budgets respected.
- Backup registry 52 → 54 keys (Training Room config + summary), machine-verified both ways.
- Visual evidence: `download/sage-forge-v130-training-room-1366.png`.
