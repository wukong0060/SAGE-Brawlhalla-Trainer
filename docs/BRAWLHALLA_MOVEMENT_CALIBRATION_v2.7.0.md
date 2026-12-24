# Brawlhalla Movement Calibration — Forge v2.7.0

**Checked:** 7 November 2026  
**Scope:** movement-only calibration for Hattori, Yumiko and Petra; abstract stage layouts; manual game-to-simulator comparisons.

## What this feature does

Forge v2.7.0 extends the v2.6.0 60 Hz movement sandbox. It adds:

- separate local physics profiles for each supported Legend and stance;
- published base attribute values for Hattori, Yumiko and Petra, with the two relevant stance adjustments displayed as reference data;
- six selectable stage layouts (one original Forge grid and five abstracted Brawlhalla map variants);
- four repeatable movement samples for comparing observations from Brawlhalla Training with the same sample produced by the Forge sandbox;
- a local comparison history, bounded to the latest 60 records.

This is still a movement-only simulator. It does not reproduce Brawlhalla's art, exact collision geometry, characters, attacks, hitboxes, damage or full game engine. The map geometry is deliberately abstract and is not extracted from game files.

## Legend reference data

The values below are the published base attributes used by the Forge reference card. Attribute order is Strength / Dexterity / Defense / Speed.

| Legend | STR | DEX | DEF | SPD |
|---|---:|---:|---:|---:|
| Hattori | 4 | 6 | 4 | 8 |
| Yumiko | 4 | 7 | 4 | 7 |
| Petra | 8 | 4 | 4 | 6 |

The selectable stance adjustments are:

| Stance | Speed adjustment | Dexterity adjustment |
|---|---:|---:|
| Base | 0 | 0 |
| Speed | +1 | −1 |
| Dexterity | −1 | +1 |

Strength and Defense do not change under the two stances shown here. These displayed attributes are references; Forge does not convert a Speed or Dexterity point into an invented acceleration, friction, gravity or jump-impulse multiplier. Public game references describe Speed as affecting run speed, acceleration and friction, but do not provide the complete numeric movement curves needed to calculate the engine's exact physics.

Sources:

- [Brawlhalla Developer API — Static Data](https://dev.brawlhalla.com/docs/)
- [Brawlhalla Wiki — Stats](https://brawlhalla.wiki.gg/wiki/Stats)
- [Hattori](https://brawlhalla.wiki.gg/wiki/Hattori)
- [Yumiko](https://brawlhalla.wiki.gg/wiki/Yumiko)
- [Petra](https://brawlhalla.wiki.gg/wiki/Petra)

## Calibration profiles and migration

Profiles are stored locally under `forge.movement-simulator.profiles.v1`. Each key is a lower-case `legend:stance` pair, for example `hattori:base` or `petra:speed`.

- Changing Legend or stance loads that profile and resets the sandbox to the selected scenario.
- Saving writes only the active Legend/stance profile.
- Restoring baseline returns the active profile to the Forge baseline; it does not erase other Legend/stance profiles.
- The previous v2.6.0 general calibration key (`forge.movement-simulator.v1`) remains readable. When no per-Legend profile exists, its values are offered as a starting point and are not copied over or deleted automatically. Saving the selected profile creates its own independent entry.
- Comparison records are stored separately under `forge.movement-simulator.comparisons.v1`; the list is bounded to 60 records.

The six sliders control Forge's sandbox model only: ground acceleration, air acceleration, maximum run speed, gravity, jump impulse and fast-fall gravity. Other normalized model settings remain bounded in code. A Legend's displayed attributes do not silently modify these values.

## Stage layouts

Forge currently offers:

| Layout | Abstracted feature | Source-derived description vs Forge assumption |
|---|---|---|
| Forge Training Grid | Original main platform with three raised platforms | Entirely Forge-authored practice geometry. |
| Brawlhaven — Small | One flat main platform | Based on the public Small variant description; exact dimensions are Forge-authored. |
| Brawlhaven — Standard | Main platform, two raised side platforms and a thin upper centre platform | Shape is based on the public map description; positions, widths and heights are Forge-authored. |
| The Great Hall — Small | Main platform, two side soft platforms and a longer central soft platform | Shape/order are based on the public map description; dimensions are Forge-authored. |
| The Great Hall — Standard | Longer main platform with a longer, higher central soft platform and side platforms | Relative layout is based on the public map description; dimensions are Forge-authored. |
| Mammoth Fortress — Small | Flat main platform and one moving soft platform | Four broad waypoint positions follow the public sequence description. Forge uses a 21-second dwell and one-second linear interpolation for transitions. The dwell is a midpoint approximation of the published 20–22-second interval; the one-second transition is a Forge assumption, not a verified game timing. |

Map references:

- [Brawlhalla Wiki — Maps](https://brawlhalla.wiki.gg/wiki/Maps)
- [Brawlhaven](https://brawlhalla.wiki.gg/wiki/Brawlhaven)
- [The Great Hall](https://brawlhalla.wiki.gg/wiki/The_Great_Hall)
- [Mammoth Fortress](https://brawlhalla.wiki.gg/wiki/Mammoth_Fortress)

The simulator uses original abstract collision platforms. It does not claim pixel-perfect stage proportions, exact collision boundaries, moving-platform timing or full map fidelity. Small and Standard layouts are separate selections where implemented; other size variants are not implied to exist in this version.

## Repeatable comparison workflow

The comparison tool runs the selected sample using the currently active Forge physics profile and records the user's measured Brawlhalla result beside it. Use the same Legend, stance, starting point, direction and in-game Training conditions for repeated attempts. Where available, use Training's frame-stepping tool to control frame counts rather than estimating from real-time seconds.

### 1. 60-frame ground run

Start grounded on a clear flat section. Hold right for 60 game frames. Estimate horizontal travel using the character's on-screen width as a visual ruler. Forge runs 60 fixed simulation frames and reports distance in its own avatar-width units.

### 2. Ground jump to apex

Start grounded. Tap jump once. Count from take-off until the first frame in which the character begins descending. Forge reports the equivalent frame count to its apex transition.

### 3. Apex to landing with down held

Start grounded. Jump once. At the apex, hold down until landing. Count frames from the first down input to platform contact. Forge repeats the same input in its model and reports the elapsed frames.

### 4. 30-frame right air-steer

Jump from a flat section and hold right for the first 30 airborne frames. Estimate horizontal travel in character-width units. Forge reports equivalent distance using its own avatar width.

### Interpreting differences

The percentage difference is a comparison aid, not an accuracy certification. Character-width estimates are manually measured and are not official Brawlhalla world units. Differences can arise from measurement uncertainty, frame-counting error, starting-position mismatch, game-version changes, input timing or a real gap between the sandbox model and the game. Repeat a sample before changing calibration values, and change one relevant parameter at a time.

Forge saves the sample, Legend, stance, stage, Forge result, game-entered value and difference. These entries are local training notes. They do not verify game telemetry or establish that the simulator is an exact clone.

## Known limits

- The full Brawlhalla movement engine and its numeric physics constants are not available through the public Developer API.
- Attribute values are shown as references; there is no fabricated direct stat-to-physics formula.
- Current stage geometry is simplified and dimensioned by Forge.
- Mammoth Fortress transition duration is a clearly labelled approximation.
- Manual measurements and character-width normalisation have inherent uncertainty.
- This release does not recreate combat, weapons, hitboxes, hurtboxes, damage, KO physics or live Brawlhalla matches.
