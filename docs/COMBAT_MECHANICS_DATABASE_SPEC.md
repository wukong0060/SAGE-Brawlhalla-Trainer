# COMBAT_MECHANICS_DATABASE_SPEC — SAGE FORGE

**Date:** 2026-11-07 · **Scope:** how combat-specific knowledge (moves, frames, combos, dodge windows, damage) may EVER enter the platform · **Status:** specification; the current database contains **zero** records of this class, deliberately

## 1. Prime directive

**Never invent missing information. Never mark unverified information as confirmed.** (v1.0 §8; pack §06; guardrails §22.) A mechanics database with 10 sourced records is healthy; one with 1,000 unsourced records is a liability that poaches user trust and coach credibility.

## 2. Record classes and their minimum evidence

| Class | Example | Minimum source to admit |
|---|---|---|
| Move taxonomy | "Gauntlets: light ground string, aerial, signature categories" | Official roster/wiki taxonomy, dated |
| Frame data | "Sig X startup N frames" | Officially published data OR in-game Training-Mode observation procedure with recorded method; community-only numbers are admitted as `community-referenced` + `low` confidence, never `verified` |
| Damage/force values | "This move deals N damage at 0 defence" | Same bar as frame data; stored with defence-normalization note |
| True combos | "A → B is true at low damage" | Documented test procedure (Training Mode dodge test) + patch scope + tester notes; superseded on relevant patch change |
| Dodgeable strings | "C → D can be dodged in direction X" | Same procedure; dodge-direction conditions recorded explicitly |
| Kill confirms / follow-ups | branching routes | Same procedure; branch conditions structured (position, damage, dodge read) |
| Recovery routes / weapon-throw follow-ups | options list | Reputable reference + dated check |
| Matchups | "Legend A vs Weapon B considerations" | Structured template with evidence links and counterexamples; auto-generated "counterplay" text is forbidden |

## 3. Required fields (extends Codex record)

- `testProcedure` — how the fact was verified (method, setup, samples).
- `conditions` — structured branch/condition data for combos and follow-ups (JSON, not prose).
- `patchScope` — `{ since, until }`; every patch-affected record gets a **change-queue entry**, not an in-place silent edit.
- `supersedes` / `supersededBy` — historical chain preserved.

## 4. Patch process (v1.0 §8.3, operationalized)

1. New official patch note → new **proposed change record** (never overwrite current facts).
2. Affected record IDs enumerated via `affectedAreas` (legends/weapons/mechanics/modes).
3. Each change marked `confirmed | awaiting-in-game-validation | unresolved`.
4. Dependent content (combos, matchup notes, curriculum entries) flagged for review through the knowledge-review store; stale warnings surface automatically.
5. Historical values retained for old replay/video context.
Current known patch: **11.00 (2026-10-13)** — recorded in the Game Codex patch timeline with source link, `awaiting-in-game-validation`.

## 5. Why frame data is absent today (honesty note)

The audit found **no in-workspace source** for frame-accurate values: the public API has no frame endpoint; wiki values are community-maintained and patch-fragile; in-game observation requires a documented procedure this workspace does not yet have. Adding such numbers now would violate the accuracy boundary. The database schema above is ready for them the moment a verified source/procedure exists.

## 6. Relationship to coaching output

Coach recommendations may cite mechanics records as **interpretation support** only with their verification labels attached ("community-referenced · patch 10.xx"). A recommendation must never present an unsourced mechanic as fact. The `contracts.js` evidence registry accepts Codex record IDs as evidence references only when the record's verification is `officially-documented` or `training-mode-observed`; otherwise it is attached as `interpretation`, not `evidence`.

## 7. Acceptance criteria for any future mechanics record

1. Passes `validateCodexRecord` + mechanics-specific field validation.
2. Source URL + checked date + patch scope present.
3. Verification class justified by the recorded procedure.
4. Appears in UI with correct provenance chips; historical chain navigable.
5. Register IDs (S10/S12/S13 suites, P5 phase) updated with evidence paths.
