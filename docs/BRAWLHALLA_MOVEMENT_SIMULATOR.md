# Brawlhalla Movement Simulator — Forge v2.8.0

**Reference review:** 7 November 2026  
**Scope:** movement-only sandbox, Legend stance reference data and repeatable calibration.

## What this is

Forge contains an original 2D platform movement sandbox beside its manual Brawlhalla Training Environment planner. The simulator uses original canvas graphics and a fixed 60 Hz update loop. It is a learning and calibration tool; it is not a Brawlhalla client, emulator, game clone, process reader or source of live match telemetry.

## Stance-derived study physics (v9.1.0)

The calibration panel gains a **Stance-derived study physics** action. When pressed, the sandbox derives its movement constants from the published stance stat table (the same `MOVEMENT_LEGENDS` reference data) through a documented linear mapping:

- **Speed** → `maxRunSpeed` (+0.18 per point over 6), `airAcceleration` (+0.012/pt), `groundAcceleration` (+0.02/pt).
- **Dexterity** → `dashBoostMultiplier` (+0.02/pt).
- **Defense** → `gravity` (−0.012/pt), `maxFallSpeed` (−0.18/pt): higher defense feels heavier.
- **Strength** → deliberately **not mapped**. In the real game Strength affects damage, not movement; inventing a movement coupling would teach a false mechanic. The mapping printout says so explicitly.

Baseline stat is 6 (midpoint of the published 2–10 range): a 6-everything reference produces exactly the default sandbox values. The full mapping for the current Legend/stance is printed on the status line every time the action is used, and the result flows through the same normalization and challenge physics-signature path as every other profile, so challenge records stay comparable and honest. This closes the earlier KNOWN_LIMITATIONS note that per-legend physics were never derived from stance stats — while the top-line honesty label is unchanged: **these are Forge study approximations, not game telemetry; the real game's per-stat movement constants are not published.**

## Movement and stage features

- Grounded horizontal movement, air steering, ground jump, two sandbox aerial jumps, side-wall jumps and a fast-fall input.
- One-way elevated platforms, drop-through, landing detection, moving-platform carry and stage reset.
- Ground dash input, forward/backdash event labelling, a nine-frame dash-jump input window and temporary dash-jump carry.
- Six original abstract stage layouts: Forge Training Grid, Brawlhaven Small/Standard, Great Hall Small/Standard and Mammoth Fortress Small.
- Five practice scenarios: Free Movement, Platform Circuit, Precision Landing, Stage Return and Wall Return.
- Pause/resume, speed selection, fixed-frame stepping, trail display and trajectory preview. The preview includes the sandbox's current air steering, fast-fall input and remaining dash-jump carry.

The public Movement reference describes forward dash, backdash, dash-jumping within a nine-frame window, holding down for fast-fall and wall contact refreshing aerial movement options. It also distinguishes dash from dodge: dash is a movement burst and does not itself grant dodge invulnerability. Forge's dash timing/velocity and its carry profile remain adjustable estimates; only the named input window is treated as a documented mechanic.

## Legend and stance reference catalogue

The simulator includes Hattori, Yumiko and Petra. Each Legend has separate stat tables for:

- Base stance.
- Strength, Dexterity, Defense and Speed standard stances.
- Super Strength, Super Dexterity, Super Defense and Super Speed.
- Challenge Stance.

The stat reference is displayed as STR / DEX / DEF / SPD. Standard and Super stance unlock levels are shown in the UI. Super Stances were introduced for every Legend in Patch 10.06; the official notes state that each is unique, adds two points to a selected stat and removes two points from one or two other stats. Challenge Stance is unlocked at Legend level 40 and removes two points from every stat. Current Hattori, Yumiko and Petra tables are checked against their current Legend reference pages.

Stat values are reference information only. Forge does not claim that one stat point maps to a known pixel speed, acceleration, gravity or jump impulse. Speed's relationship to movement is described in public reference material, but the numeric conversion curves required to reproduce the engine are not published through the API.

## Repeatable calibration workflow

Forge stores a separate calibration profile for every selected Legend/stance pair. A legacy global movement profile is read as a starting point for a new profile; it is not overwritten.

Each comparison requires three to five observations. Forge calculates:

- Median: the comparison value used against the deterministic sandbox sample.
- Mean, minimum and maximum: a compact description of the observations.
- Standard deviation and coefficient of variation (CV): a consistency check.
- Reliability label: CV at or below 3% is "Consistent trials"; above 3% through 7% is "Some trial variation"; above 7% is "Repeat recommended".

Inputs are cleared when the movement sample, Legend, stance or stage changes. This prevents an observation from a different setup being accidentally reused. Changing a physics slider does not clear the entered trials, so the same measured sample can be compared against a tuned sandbox profile.

### Seven measurement samples

| Sample | Procedure | Measurement |
|---|---|---|
| 60-frame ground run | Start stationary and hold one direction for 60 game frames. | Character widths travelled |
| Ground jump to apex | Count from take-off to the first apex frame. | Frames |
| Apex to landing with down held | Begin the down input at the apex and count to platform contact. | Frames |
| 30-frame right air-steer | Jump and hold right for 30 total airborne frames. | Character widths travelled |
| 9-frame forward dash | Count the dash input as frame 1 and measure nine total frames. | Character widths travelled |
| 30-frame dash-jump travel | Count the dash input as frame 1; jump within the documented window. | Character widths travelled |
| 30-frame wall-jump clearance | Count the wall-jump input as frame 1 and measure 30 total frames. | Character widths travelled |

For repeatability, keep the Legend, stance, stage, starting location, facing, camera view and initial grounded/airborne state consistent. Character-width normalisation is entered manually; it is not an official game unit.

## Controls

- A / Left Arrow: move left.
- D / Right Arrow: move right.
- Space / W / Up Arrow: jump or use an available sandbox aerial jump.
- S / Down Arrow: fast-fall input while airborne; Down + Jump drops through an elevated soft platform.
- Shift + direction: sandbox dash input.
- Jump shortly after a forward dash: sandbox dash-jump.
- Jump while touching a side boundary: sandbox wall-jump.
- Touch controls: directional, jump, down and dash controls.
- Frame +1: advance exactly one fixed 60 Hz simulation frame while paused.

The keyboard mapping is Forge's default. Use the equivalent in-game input in Brawlhalla when recording comparison trials.

## Accuracy boundaries

The following are **Forge calibration estimates**, not official game constants:

- Ground/air acceleration, maximum run speed, friction, air drag, gravity, jump impulse and fall speeds.
- Dash boost, dash-jump carry strength and carry duration.
- Stage collision dimensions and the Mammoth Fortress platform interpolation/hold timing.

The simplified movement model also omits several Brawlhalla systems: recovery actions outside the movement-only model, attack/state transitions, dodge invulnerability, action lockouts and exact dash/backdash cooldown/chain timing. It models a two-aerial-jump sandbox baseline and wall refresh, not the full in-game movement-resource/action system. No combat simulation or live game input is implemented.

## Sources

- Official Brawlhalla Patch 10.06 — Super Stances and Challenge Stance: https://www.brawlhalla.com/news/may-the-4th-be-with-you-new-content-gameplay-changes-patch-10-06
- Official Brawlhalla Patch 11.00 — current published release checked for this review: https://www.brawlhalla.com/news/patch-1100
- Brawlhalla Wiki — Movement: https://brawlhalla.wiki.gg/wiki/Movement
- Brawlhalla Wiki — Hattori: https://brawlhalla.wiki.gg/wiki/Hattori
- Brawlhalla Wiki — Yumiko: https://brawlhalla.wiki.gg/wiki/Yumiko
- Brawlhalla Wiki — Petra: https://brawlhalla.wiki.gg/wiki/Petra
- Brawlhalla Wiki — Speed/stat overview: https://brawlhalla.wiki.gg/wiki/Speed
- Brawlhalla Developer API — Static Data: https://dev.brawlhalla.com/v0/endpoints/staticdata/

Reference pages are subject to change. In-game observations from the current live build should take precedence over older community-maintained explanations. Where exact engine data is not available, Forge leaves values adjustable and labels them as estimates.
