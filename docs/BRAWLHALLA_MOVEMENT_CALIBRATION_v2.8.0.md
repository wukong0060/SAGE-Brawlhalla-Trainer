# Brawlhalla Movement Calibration — Forge v2.8.0

**Review date:** 7 November 2026

## Release summary

Forge v2.8.0 upgrades the v2.7.0 Legend Calibration & Stage Lab with:

1. Per-Legend stance references for Hattori, Yumiko and Petra, including the four standard stances, four Super Stances and Challenge Stance.
2. Corrected Legend-specific data, including the current Yumiko Super Speed values.
3. Dash input, forward/backdash event labelling, a documented nine-frame dash-jump input window and provisional dash-jump carry.
4. Seven repeatable measurement samples, each designed for three to five in-game observations.
5. Median-based comparisons with mean, min/max, standard deviation, coefficient of variation and a reliability label.
6. Context protection: measurement fields clear when the sample, Legend, stance or stage changes.
7. Dash-jump-aware trajectory preview and Progress logs that include Legend attributes and dash counts.

## Reference data

Stat order in code and UI: Strength, Dexterity, Defense, Speed.

### Hattori

| Stance | Unlock | STR | DEX | DEF | SPD |
|---|---:|---:|---:|---:|---:|
| Base | Default | 4 | 6 | 4 | 8 |
| Strength | 4 | 5 | 6 | 3 | 8 |
| Dexterity | 6 | 3 | 7 | 4 | 8 |
| Defense | 3 | 4 | 6 | 5 | 7 |
| Speed | 8 | 4 | 5 | 4 | 9 |
| Super Strength | 13 | 6 | 6 | 3 | 7 |
| Super Dexterity | 15 | 4 | 8 | 4 | 6 |
| Super Defense | 11 | 4 | 5 | 6 | 7 |
| Super Speed | 17 | 3 | 5 | 4 | 10 |
| Challenge | 40 | 2 | 4 | 2 | 6 |

### Yumiko

| Stance | Unlock | STR | DEX | DEF | SPD |
|---|---:|---:|---:|---:|---:|
| Base | Default | 4 | 7 | 4 | 7 |
| Strength | 3 | 5 | 6 | 4 | 7 |
| Dexterity | 8 | 4 | 8 | 4 | 6 |
| Defense | 4 | 3 | 7 | 5 | 7 |
| Speed | 6 | 4 | 6 | 4 | 8 |
| Super Strength | 11 | 6 | 6 | 4 | 6 |
| Super Dexterity | 17 | 4 | 9 | 3 | 6 |
| Super Defense | 13 | 3 | 6 | 6 | 7 |
| Super Speed | 15 | 3 | 7 | 3 | 9 |
| Challenge | 40 | 2 | 5 | 2 | 5 |

### Petra

| Stance | Unlock | STR | DEX | DEF | SPD |
|---|---:|---:|---:|---:|---:|
| Base | Default | 8 | 4 | 4 | 6 |
| Strength | 8 | 9 | 4 | 3 | 6 |
| Dexterity | 3 | 7 | 5 | 4 | 6 |
| Defense | 6 | 8 | 4 | 5 | 5 |
| Speed | 4 | 8 | 3 | 4 | 7 |
| Super Strength | 17 | 10 | 4 | 3 | 5 |
| Super Dexterity | 11 | 6 | 6 | 4 | 6 |
| Super Defense | 15 | 8 | 3 | 6 | 5 |
| Super Speed | 13 | 7 | 3 | 4 | 8 |
| Challenge | 40 | 6 | 2 | 2 | 4 |

Patch 10.06 introduced four unique Super Stances per Legend, each adding two points to one selected stat and removing two points across one or two other stats. Challenge Stance at Legend level 40 removes two points from every stat and is not a competitive stat upgrade. The UI keeps this separate from the standard and Super Stance groups.

## Dash and aerial movement

The reference movement page describes dash as a grounded Dodge-button input with a side direction, and identifies the dash-jump window as nine frames. Dash is not the same as dodge invulnerability. Forge recognises the dash input and opens the nine-frame jump window. Its dash velocity, carry and carry duration are sandbox estimates rather than extracted engine values. Exact dash/backdash repeat cooldowns, state lockouts and all transition rules are not modelled.

The model's aerial movement is intentionally reduced to ground jump, two sandbox aerial jumps and a side-wall refresh. It does not model the full set of in-game action resources or recovery actions outside the movement-only model.

## Calibration protocol

1. Select the same Legend and stance in Forge and Brawlhalla.
2. Select the corresponding Forge stage, then perform the equivalent game observation in the selected game mode.
3. Reset to the same position/facing and reproduce the same input sequence.
4. Enter three to five results. Do not combine samples collected with different Legends, stances, maps or starting states.
5. Compare the median game value to the deterministic Forge sample.
6. Use the CV label to decide whether the observation set is consistent enough to tune against.
7. Adjust one calibration parameter at a time, then repeat the same sample. Save only after recording the comparison you intend to keep.

CV thresholds are descriptive workflow guidance, not an externally validated measure of player execution quality.

## Migration and storage

- Existing v2.6 global physics settings remain readable through the legacy key `forge.movement-simulator.v1`.
- Per-Legend/stance profiles use `forge.movement-simulator.profiles.v1`.
- Comparisons use `forge.movement-simulator.comparisons.v1` and are capped at 60 newest-first records.
- Comparison history and calibration profiles remain local to the browser. No replay or game process is read to produce a comparison.
- Previously saved profiles remain valid. The new stance catalog produces new independent keys for the additional stance IDs.

## Known limitations

- The simulator does not contain the game-engine source or authoritative numerical physics constants.
- Legend stats are accurate reference data, but are not converted automatically into physical coefficients.
- The abstract stage geometry is not extracted from game collision data.
- Mammoth Fortress's moving-platform timing uses a Forge interpolation assumption.
- The app has not been certified through a full interactive browser run in this build environment.
