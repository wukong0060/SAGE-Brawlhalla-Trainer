# GAME_KNOWLEDGE_ARCHITECTURE — SAGE FORGE Game Codex

**Date:** 2026-11-07 · **Implements:** KNOW-001/003/010/011/012/014/015, CAP-007..012, TSS-043/045/047/048, REC-008/055 · **First implementation:** `src/game-codex.js` (v3.0.0)

## 1. Purpose

One searchable, patch-aware, provenance-gated reference for game knowledge — replacing scattered static text — per the pack's codex spec (`docs/concept-pack/06_GAME_AND_RULES_CODEX_SPEC.md`). The Codex is a **bounded-context store**: pure data + query API + validator; the UI is a consumer.

## 2. Data model (v1)

```
CodexRecord {
  id: string                  // stable, kebab-case
  category: enum              // legend | weapon-class | universal-mechanic | stage |
                              // game-mode | terminology | patch | rules
  title: string
  summary: string             // original short text, not mirrored wiki prose
  facts: string[]             // bounded-length bullet facts
  provenance: {
    sourceKind: enum          // official-api | official-patch-note | in-game-training-observation |
                              // reputable-reference | community-reference | user-submitted
    sourceTitle, sourceUrl: string
    checkedOn: date           // ISO yyyy-mm-dd
    reviewDays: number        // staleness horizon
  }
  patch: { since: string, until: string|null }   // patch applicability; null until = still current
  verification: enum          // officially-documented | training-mode-observed |
                              // community-referenced | user-submitted | unverified
  confidence: enum            // high | medium | low
  relatedView: string         // in-app deep link
  tags: string[]
}
```

## 3. Hard rules (enforced by `validateCodexRecord`)

1. **No record without provenance** — `sourceTitle`, `sourceUrl`, `checkedOn` are mandatory; validation fails closed.
2. **No fabricated specifics** — damage values, frame data, combo validity are *never* recorded without a reliable source; the v1 seed contains **zero** such records, which is the correct state until sources are verified.
3. **Patch scoping mandatory** — every record declares `patch.since`; superseded facts become historical records (`until` set), visibly labelled historical, never deleted.
4. **Staleness visible** — `isRecordStale(record, today)` flags records past `reviewDays`; the UI shows a stale badge and the record keeps rendering with its label (data is not hidden, it is marked).
5. **Official ≠ community** — `sourceKind` and `verification` are independent fields; a community fact can never render as officially documented.

## 4. Query API (pure functions, tested)

- `searchCodex(records, query)` — case-insensitive across title/summary/facts/tags.
- `filterCodex(records, { category, verification, sourceKind, includeStale })`.
- `codexPatchTimeline(records)` — patch records sorted for the patch-history view (KNOW-012).
- `validateCodexRecord(input)` / `validateCodexStore(records)` — fail-closed, bounded sizes (store ≤ 1,000 records; mirrors knowledge-pack bounds philosophy).

## 5. Seed content policy (v3.0.0)

The seed contains only what the audit could source:
- **Universal mechanics and control vocabulary** — community-reference grade (wiki), qualitative facts, no frame numbers.
- **Weapon classes** — the fourteen weapon class names with qualitative role summaries, community-reference grade.
- **Game modes / ranked queues** — modes the API client already constrains (`1v1/2v2/3v3`) plus casual/offline categories from the curated knowledge base, cross-linked.
- **Terminology** — curated entries carried over from `knowledge-base.js` (single source of truth remains there; Codex links, not duplicates).
- **Patch records** — Patch 11.00 (2026-10-13) as a patch-timeline entry sourced to the official patch-notes page, marked *awaiting in-game validation*; no invented balance-change details beyond the spec's recorded fact (Training Mode weapon-spawn viewer + weapon balance changes).
- **Legend stance stats** — **not duplicated**; the Codex links to the Legend & Account Library (API static legends) and the calibration profiles (verified 3-legend data), avoiding a second copy that could drift.

## 6. UI contract

New **Game Codex** view in the Legend & Account Library group: search box, category filter, verification/source chips, stale badges, per-record source citation (copyable), historical badge for superseded records, honest empty state ("no records match — coverage is partial and grows only with verified sources"). No dead filters; every chip corresponds to a query parameter.

## 7. Relationship to existing modules

- `knowledge-base.js` remains the curated long-form knowledge store (provenance-rich). The Codex indexes and cross-links it; a future cycle may merge them behind one store.
- `competitive-data.js` remains the only official-API channel (allowlist/TTLs). The Codex never calls the API itself.
- `knowledge-intelligence.js` pack format stays the user-contribution channel; user-submitted Codex records must pass the same validator and carry `sourceKind: user-submitted`.

## 8. Acceptance criteria (v3.0.0)

1. Every seeded record passes `validateCodexRecord`; the store validates as a whole.
2. Search/filter return correct subsets (tested, including no-match and stale-filter cases).
3. Stale detection turns a record stale exactly after `reviewDays`.
4. Patch timeline renders 11.00 with its source and awaiting-validation label.
5. UI view renders with zero console errors; chips/filters/badges reflect the query API.
6. Register IDs listed in §1 move to PARTIAL/VERIFIED with evidence paths in the next register run.
