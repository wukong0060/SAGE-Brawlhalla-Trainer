# Wukong manual — notes

> Research file (24 Dec 2026). Reference only. The manual is an owner-supplied
> PDF; it is **not** in the repository and must not be redistributed. See
> [README.md](README.md).

## Provenance

- Title: "WUKONG — Brawlhalla Mega Training Manual", Merged Master Edition 4.0,
  dated 14 December 2026, subtitled as a training system plus research digest.
- The manual uses its own honesty tags: `[SOURCED]`, `[DESIGN]`,
  `[UNVERIFIED]`.
- It was read in the session only as a design-level reference. Nothing from it
  was imported into code, tests or content.

## Structure seen

- Parts 1–8 (sections 01–26), a research digest R1–R8, "A Verification
  Ledger: What Is Confirmed and What Is Not" (p. 71) and a glossary (p. 68–69).
- Pages 5–12: training system and player profile.
- Pages 28–30: "R4 Spear Patch Timeline and the 11.02 Test Sheet" — a Spear
  patch timeline (`[SOURCED]`/`[DESIGN]` mix), a **`[DESIGN]` Spear test sheet
  for 11.02**, a `[SOURCED pre-patch]` sword combo starter table, a
  `[SOURCED]` "is sword the most broken weapon" tier table, and Section 11
  "Defence and Dodge Management".

## Training system (pages 5–12)

- Core loop: **Position → Observe → Decide → Act → Recover → Review**.
- Skill stack: **Control / Awareness / Decision / Conversion / Consistency**.
- Player profile example: Hattori; Gold-level starting point; closeness camera;
  60 Hz laptop.
- Session programmes for 20 / 35 / 60 minutes.
- Deliberate-practice cycle: **Define → Isolate → Execute → Measure → Adjust →
  Transfer**.
- Progression gates: **A Understand → B Repeat → C Adapt → D Transfer**.
- Movement control vocabulary, "05A Stutter-Step Micro-Control", and
  Hattori (Spear/Sword) applications with stutter-step drills.

## The 11.02 Spear test sheet — why it was not imported

- The manual tags its 11.02 Spear test sheet **`[DESIGN]`** — not official — and
  it contains **numeric force values**. Numeric values from a design-level
  source must not enter the repository's code, tests or content.
- What the sheet does describe, in direction only: Down Light with slightly
  more force and a larger max DI angle in repeat combos; Neutral Air and Side
  Air threat coverage up. Its suggested procedure is reusable as *method*
  (`[DESIGN]`, not a fact): turn on Show Stun, pick one starter and one
  follow-up, test at three damage levels, record, then re-test.
- The official 11.02 Spear direction is in the official notes; see
  [patch-11-02-meta.md](patch-11-02-meta.md).

## What may be reused

- **Method-level ideas** (the core loop, the practice cycle, progression gates,
  session-length suggestions) fit the content policy as `authored` training
  design, written in Forge's own words.
- **Not reusable as content:** anything weapon-combo, legend-specific or
  numeric (`[DESIGN]` and `[SOURCED pre-patch]` tables in particular) — the
  content policy forbids weapon-use instructions, legend-specific drill text,
  frame data and true-combo claims.
- The manual's own verification ledger is a good example of provenance-first
  writing and worth imitating in style, not copying.
