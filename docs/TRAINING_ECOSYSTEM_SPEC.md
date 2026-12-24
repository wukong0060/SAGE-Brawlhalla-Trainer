# TRAINING_ECOSYSTEM_SPEC — SAGE FORGE

**Date:** 2026-11-07 · **Implements/extends:** TRN-001..020, TSS-001..072, FND-001..072 (curriculum), CAP-025..036 · **Reconciles:** pack §05, v1.0 §4/§7

## 1. Three environments (boundaries are the product)

| Environment | Reality | Status |
|---|---|---|
| **A. Native Training Companion** | Planner for real Training Mode: named bot difficulties, behaviour selection, Frame Step, Power/Force display, presets, Pushover caveat, manual checklists | VERIFIED (`brawlhalla-training-environment.js`) |
| **B. Forge Movement Sandbox** | Original 60 Hz fixed-step simulator; abstracted stages; per-legend/stance calibration; 5 guided challenges; deterministic, settings-locked attempts; results labelled "Forge simulator result" | VERIFIED (`movement-simulator*.js`, `movement-challenges.js`) |
| **C. Scenario & Decision Lab** | Authored evidence-check scenarios ("make the call before the coach evaluates"); replay/bookmark-anchored reflection | VERIFIED (`coach-engine.js`, scenario view) |

Every suite declares which environment(s) it uses. A Forge simulation is never described as the Brawlhalla engine; native bot labels are never used for Forge difficulty.

## 2. Suite contract (all 72 suites follow this)

`objective → prerequisites → baseline → setup (exact, native or sandbox) → guided drill → variable/randomized variant → applied challenge → debrief notes → re-test → real-match transfer checkpoint`

Current coverage: 18/72 suites have real exercising capability (PARTIAL) — movement/landing/aerial/timeline/evidence/confidence families; 54 remain SPECIFIED_ONLY pending the curriculum engine (R3). **The suite backlog is a content programme, not a code problem** — the correct implementation is a data-driven suite schema + authoring, not 54 hand-built pages.

## 3. Curriculum engine (R3 — next major build)

- `CurriculumRecord` per foundation: definition, observable subskills, lesson notes, example situations, practice methods, assessment rubric, progression links, provenance (like all content).
- Foundation/suite content ships as validated JSON packs (same philosophy as knowledge packs: bounded, schema-checked, importable, versioned).
- Assessments stay type-distinct (v1.0 §11.2): knowledge check · simulator assessment · training checklist · replay review · video review · match-transfer review — never merged into one opaque score.
- Progress hierarchy stays: Foundation → Subskill → Objective → Lesson → Suite → Session → Evidence → Assessment → Next objective.

## 4. Scheduling & sustainability (v1.0 §11.3)

Weekly availability planning is specified-only (TRN-020 PARTIAL: practice-cycle active windows exist). Rules when built: user-owned schedule; rest/short sessions are valid outcomes; no streak pressure; limited concurrent priorities; recommendations can be paused/edited/declined (override already verified in the Training Director).

## 5. Bot & archetype boundary

Native bot catalogue (six named difficulties + behaviour options, Pushover caveat) is reference data — verified. Forge-authored opponent archetypes (TRN-009, CAP-034) remain specified-only until an evidence-backed, deterministic, transparent implementation is justified; positional reference patterns are non-combat movement references, not opponents.

## 6. Simulation fidelity manifest (pack §05 requirement)

Every simulated feature must publish `VALIDATED | APPROXIMATED | UNSUPPORTED | NOT_IMPLEMENTED`. Current manifest:

| Feature | Fidelity |
|---|---|
| Fixed-step 60 Hz movement integration | APPROXIMATED (deterministic sandbox) |
| Abstracted stage dimensions (5 maps) | APPROXIMATED |
| Dash input window (9-frame reference) | APPROXIMATED (community-sourced reference constant) |
| Per-legend physics from stance stats | UNSUPPORTED (explicitly no stat→physics formula) |
| Combat/hitboxes/damage | NOT_IMPLEMENTED (out of scope by boundary) |

## 7. Acceptance criteria

1. Every new suite/curriculum record validates and carries provenance.
2. Attempt results remain deterministic with recorded model signature.
3. No suite claims native-bot parity or engine fidelity.
4. Register updates with evidence paths per landed suite.
