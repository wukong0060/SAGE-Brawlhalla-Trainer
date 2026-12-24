# Release Notes — SAGE FORGE 9.1.0 (2026-11-13)

## Theme: working on the KNOWN_LIMITATIONS

Every item in this release closes or reduces a named entry in `KNOWN_LIMITATIONS.md` (v9.0.0 state). Nothing else changed shape: the nine destinations, all stores/contracts, and the fail-closed discipline are untouched. Register moves: **156 VERIFIED / 128 PARTIAL / 157 SPECIFIED_ONLY / 0 MISSING / 5 BLOCKED** (446 rows) — five rows closed VERIFIED (SIM-001, TRN-015, MOVE-018, FND-066, FND-071) and QA-005's evidence extended.

## 1. Assessment types 5 & 6 authored (Master Spec §11.2) — closes "Assessment types without authored rubrics"

- `src/curriculum.js` now ships **all six distinct assessment types**: knowledge check, training checklist, simulator assessment, replay review, **video review**, and **match-transfer review**. Each new type carries its own validator rules (fail-closed), band semantics and record shape.
- **Video review** (type 5): the pack validator *requires* a boundary note saying the video is graded by a human — automated video understanding is never claimed — plus a `captureGuide` describing which visible game-state observations to record. Results must cite a `vodRef` (video source label) and written `observations`. One completed review caps at **developing** (interpretive sample, same class as replay reviews); three earn **consistent**; review-only progress never reaches transfer-ready.
- **Match-transfer review** (type 6): the validator *requires* a self-report boundary note. Results record the practice `intention`, `matchCount` (1–50), an honest **applied / not-applied** answer and an `evidenceNote`; every record is stamped `source: "self-report"` and the progress method prints that self-reports are never verified by the workspace. Applied records band **consistent**, not-applied band **emerging** — honest negatives are data. Unlike interpretive reviews, match-transfer records observe the actual transfer event and count toward transfer-ready.
- **Authored content:** domain L (mindset/deliberate practice) gains two subskills — *Reflective practice* (FND-066, video-review assessment + capture guide + cross-check practice into the Replay Data Player) and *Transfer assessment* (FND-071, match-transfer-review assessment, progression-gated behind Attention control). Full pack now validates at **12 domains / 46 subskills** (`forge.curriculum.v1` pack version 1.1.0).
- **UI:** `src/curriculum-ui.js` renders dedicated forms for both types (video-source label, observations, capture guide display; intention, match count, applied radio, evidence note) with the boundary acknowledgements enforced before recording.
- **Tests:** 7 new engine tests + 2 UI contract tests (validators reject broken boundary notes; band caps; self-report stamping; transfer-ready path; review-class separation).

## 2. Runtime performance instrumentation — closes the "no runtime instrumentation" debt

- New `src/perf-instrumentation.js` (`forge.perf.v1`): a ring-buffered span recorder with declared budgets. The shell measures `boot:first-render` (budget 1200 ms) and `view:render` spans (budget 250 ms) in `navigate()`.
- The **Settings hub** gains a *Runtime performance* panel: count / last / avg / max per measure, an OVER BUDGET flag when a declared budget was breached, and the printed note that timings are client-side and never uploaded. Without a monotonic clock the recorder fails closed to an explicit disabled state — it never guesses timings from wall-clock time.
- Honesty contracts test-enforced: thresholds only count when declared; buffers cap (default 40 samples); `measure()` records even when the wrapped function throws; availability is evaluated once so sampling never advances a monotonic reading. QA-005 evidence extended (budgets + runtime spans). 6 new tests.

## 3. v2.10.0 "Interactive Training Arena" — formal claim withdrawal — moves to Resolved

- The claim (documented in release notes as a v2.10.0 "Interactive Training Arena" with a 348-test suite, never present in any source archive) is **formally withdrawn, dated 2026-11-13**: nothing named "Interactive Training Arena" is claimed by this workspace; the standalone practice capability ships as the Movement Simulator + Scenario Lab + movement challenges (browser E2E evidence). The version number stays retired.
- Recorded in `CHANGELOG.md` (9.1.0), `DEVELOPMENT_ROADMAP.md` (standing constraint updated), the three point-in-time documents that referenced the reservation (EXPANDED_MASTER_PRODUCT_SPEC, PRIORITIZED_RECONSTRUCTION_ROADMAP, IMPLEMENTATION_GAP_REPORT — each carrying a dated footnote), and the register: **SIM-001 closed VERIFIED** on the shipped capability with the withdrawal note in the gap column.

## 4. Stance-derived study physics — closes the "per-legend physics are not derived from stance stats" clause

- `src/movement-simulator.js` gains `deriveStancePhysics()`: a documented, deterministic **linear mapping** from the published stance stat table to the sandbox's own constants — Speed → maxRunSpeed/airAcceleration/groundAcceleration, Dexterity → dashBoostMultiplier, Defense → gravity/maxFallSpeed, baseline stat 6 = zero delta.
- **Strength is deliberately NOT mapped**: in the real game Strength affects damage, not movement, and inventing a coupling would teach a false mechanic. The mapping printout says so explicitly.
- The Movement Simulator calibration panel gains a **Stance-derived study physics** action; the full mapping for the current Legend/stance is printed on the status line every time it is applied — never silently. Results flow through the same normalization and physics-signature path as every other profile, so challenge records stay comparable. Fidelity labels unchanged: Forge study approximation, not game telemetry (`docs/BRAWLHALLA_MOVEMENT_SIMULATOR.md` updated). 4 new tests (determinism, baseline-zero, monotonicity, strength-unmapped).

## 5. Atlas vector art mode — reduces the third-party-artwork dependency

- New **Local vector art** mode for the Legend Atlas: `scripts/generate_atlas_vector_art.mjs` generates 70 deterministic SVG stand-ins (`assets/img/atlas-vector/`) with **zero third-party assets** — name-hash palette, crossed weapon glyphs from the legend's own weapons row, published stat bars, and the caption "FORGE VECTOR · generated stand-in · not official artwork" on every file.
- The Atlas filter bar gains an artwork-source toggle (*Official wiki artwork* — default, fan/reference use — or *Local vector art*), persisted in `forge.atlas-art-mode.v1`; both modes are labelled where artwork appears. Regeneration is byte-identical (test-enforced). `docs/ASSET_SOURCES.json` documents the vector set as Forge-generated with no third-party rights involved.
- Selecting the vector mode lets the workspace run with no © Blue Mammoth Games / Ubisoft artwork at all; the licensing note remains for the default mode. 3 new tests.

## Also in this release

- **Map-pool honesty already closed in 8.0.0** (patch-removed stages tracked as `removedStages` with patch citations) — no change required; the limitation text stands.
- **Register:** SIM-001, TRN-015, MOVE-018, FND-066, FND-071 → VERIFIED; QA-005 evidence extended. Distribution: **156 VERIFIED / 128 PARTIAL / 157 SPECIFIED_ONLY / 0 MISSING / 5 BLOCKED** (446 rows).

## Validation (2026-11-13)

- **638 Node tests — 637/0/1** (22 new: 7 curriculum engine + 2 curriculum UI + 6 perf instrumentation + 4 stance derivation + 3 vector art; the E2E subskill-count pin updated 44→46 with the pack growth).
- **50 backend pytest** (sidecar untouched apart from the version constant).
- **48/48 E2E journeys**, zero uncaught page errors across all 18 views.
- Build + budgets respected (`atlas-assets` absorbed the 232 KB vector set; no re-baseline needed).
- Version 9.1.0 across `index.html` (5 sites), `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `backend/main.py`, `src/app.js` (`APP_VERSION`), and the version-pinned test contracts.
