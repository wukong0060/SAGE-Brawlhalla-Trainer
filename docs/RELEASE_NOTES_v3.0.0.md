# Release notes — SAGE FORGE 3.0.0 (Concept Parity Audit & Game Codex v1)

**Released:** 2026-11-07 · **Baseline:** Forge v2.9.1 (certified) · **Roadmap phase:** R1 of the reconstruction roadmap
**Note on versioning:** v2.10.0 remains reserved by the documented-but-unverified "Interactive Training Arena" release documentation; this release therefore jumps to 3.0.0.

## New features

1. **Concept-parity register (431 IDs).** Every concept from the SAGE FORGE Expanded Concept Pack v2.0 — 143 legacy requirements + 72 foundations + 72 suites + 72 capability modules + 72 recommendations — is now mapped to source files, tests, views or an explicit non-implemented status, with truthful statuses and evidence paths: `docs/concept-register/CONCEPT_REGISTER_431.csv` / `.json`. Distribution after this release: **73 VERIFIED / 159 PARTIAL / 186 SPECIFIED_ONLY / 8 MISSING / 5 BLOCKED**. No concept remains NOT_AUDITED.
2. **Game Codex store** (`src/game-codex.js`). A patch-aware, provenance-gated game reference:
   - Fail-closed validation: kebab-case IDs, category/verification/confidence enums, mandatory provenance (source kind, HTTPS source URL, check date, review horizon 7–365 days), patch scope (`since`, nullable `until`), deep-link view whitelist.
   - Query API: `searchCodex`, `filterCodex` (category/verification/source-kind/staleness), `codexPatchTimeline`, `getCodexCategories`, `countStaleRecords`, `isRecordStale`.
   - 30 sourced seed records: Patch 11.00 (2026-10-13, official source, awaiting in-game validation), 3 universal-mechanics records, 2 legend-knowledge boundary records, 14 weapon-class records (qualitative, community-referenced), 3 game-mode records, 6 terminology records, 1 tournament stage-selection record.
3. **Game Codex view** (Legend & Account Library group; command-palette entry `X`). Stats header (records/categories/patch entries/stale), search across titles/facts/tags, category and verification filters, stale badges, historical patch-scope labels, copyable source citations, deep links into Training Lab / simulator / scenario lab / account data, honest partial-coverage empty state.
4. **Reconstruction documentation set** (`docs/`): `COMPLETE_CONCEPT_REGISTER.md`, `CONCEPT_PARITY_AUDIT.md` (the 8-point report), `EXPANDED_MASTER_PRODUCT_SPEC.md`, `GAME_KNOWLEDGE_ARCHITECTURE.md`, `COMBAT_MECHANICS_DATABASE_SPEC.md`, `TRAINING_ECOSYSTEM_SPEC.md`, `COMPETITIVE_INTELLIGENCE_SPEC.md`, `COACHING_AND_PLAYER_DEVELOPMENT_SPEC.md`, `SYSTEM_INTEGRATION_MATRIX.md`, `IMPLEMENTATION_GAP_REPORT.md`, `PRIORITIZED_RECONSTRUCTION_ROADMAP.md`; plus the `AUDIT/` evidence set and the full Expanded Concept Pack preserved verbatim under `docs/concept-pack/`.

## Changed behavior

- Product identity renamed to **SAGE FORGE — Brawlhalla Player Development Platform** (page title, README, project status). The local-first privacy posture and all functionality are unchanged.
- Command palette, navigation and section names include the Game Codex; breadcrumb system label "03 · LEGEND & ACCOUNT LIBRARY".
- Version strings across the shell updated to 3.0.0 (title bar, product map, footer, Tauri/Cargo manifests).

## Explicitly not included (honesty boundaries)

- **No frame data, damage values or combo-truth claims** in the Codex — the evidence bar any such record must clear is defined in `docs/COMBAT_MECHANICS_DATABASE_SPEC.md`, and a regression test fails the suite if a codex fact ever crosses that boundary.
- Patch 11.00 balance specifics are **awaiting in-game validation**; no balance values are asserted.
- The five data-blocked analytics concepts (positions, approach patterns, risk/commitment, neutral phases, advantage states) remain BLOCKED; v2.10.0 Arena remains documented-unverified.

## Test evidence

- Automated suite: **379 tests — 378 passed, 0 failed, 1 skipped** (optional real-replay fixture test; runs with `FORGE_REPLAY_SAMPLE=… npm run test:sample`). Re-run 2026-11-07.
- New suite `tests/game-codex.test.js` — 11 tests: whole-store provenance validation, unique IDs/bounds, 14-weapon coverage, patch-timeline semantics, rejection of unprovenanced/invalid records, search, filters, deterministic staleness horizons, the mechanics-evidence boundary, and historical patch-scope closure.
- Production build: **passed** (`npm run build`).
- Browser E2E (agent-browser, 2026-11-07): Codex view renders 30 records / 7 categories / 1 patch entry / 0 stale; search "scythe" → 1 result; "Weapon class" filter → 14 results; deep-link navigation works; empty state verified; **zero console errors**.
- Server smoke: `/` and `/src/game-codex.js` return HTTP 200.

## Migration

None. No storage schema changed; v2.9.1 data remains compatible.

## Known limitations

- Codex coverage is partial by design (30 sourced records; roster directory remains API-dependent); stale badges appear only for codex records.
- The patch change-queue (affected-area enumeration → dependent-content review) is designed in `docs/COMBAT_MECHANICS_DATABASE_SPEC.md` but not yet wired to the knowledge-review store.
- Knowledge contributions (`knowledge-intelligence.js` packs) do not yet enter the Codex store; a future cycle will unify the channels.
