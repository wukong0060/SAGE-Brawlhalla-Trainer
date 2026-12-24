# AUDIT/CONCEPT_PARITY — Concept-parity audit (431 IDs)

**Audited on:** 2026-11-07 · Baseline: v2.9.1 · Register: `docs/concept-register/CONCEPT_REGISTER_431.csv` / `.json`

> **Post-R1 update (v3.0.0, 2026-11-07):** after the Game Codex landed, the register re-ran to **73 VERIFIED / 159 PARTIAL / 186 SPECIFIED_ONLY / 8 MISSING / 5 BLOCKED** (KNOW-012 closed from MISSING; CAP-011/071, TSS-047/048, REC-008 advanced to PARTIAL). Figures below are the pre-R1 audit snapshot.

## 1. Method

1. Loaded the pack's unified register (`19_MASTER_CONCEPT_REGISTER_431.json`, 431 items; the pack README's 431 is correct — directive §22's "463/175" figures are stale and are corrected here).
2. Re-verified the v2.9.1 baseline (tests/build/E2E history; see `AUDIT/BASELINE.md`).
3. Mapped every ID to source files, tests, views, docs — or an explicit non-implemented status — using the pack's truthful status vocabulary. No ID remains `NOT_AUDITED`.
4. Status semantics: `VERIFIED` = source path + automated test (+ browser evidence where UI-visible) + honest boundary; `PARTIAL` = real code, narrower scope; `SPECIFIED_ONLY` = documented requirement, no implementing code; `MISSING` = legacy v1.0 promise with no implementing code; `BLOCKED` = cannot be implemented without fabricating data the formats do not contain.

## 2. Result by status

| Status | Count | Share |
|---|---:|---:|
| VERIFIED | 73 | 16.9% |
| PARTIAL | 153 | 35.5% |
| SPECIFIED_ONLY | 191 | 44.3% |
| MISSING (legacy) | 9 | 2.1% |
| BLOCKED (by data availability) | 5 | 1.2% |
| **Total** | **431** | 100% |

By catalogue:

| Catalogue | VERIFIED | PARTIAL | SPECIFIED_ONLY | MISSING | BLOCKED |
|---|---:|---:|---:|---:|---:|
| LEGACY_REQUIREMENT (143) | 45 | 70 | 14 | 9 | 5 |
| CORE (72) | 22 | 37 | 13 | — | — |
| FOUNDATION (72) | 2 | 23 | 47 | — | — |
| SUITE (72) | — | 18 | 54 | — | — |
| RECOMMENDATION (72) | 4 | 5 | 63 | — | — |

## 3. What this means

- The **core product loop is verified**: replay evidence → contracts → one-focus Training Director → review gate → progress. All 19 REPLAY_STUDIO legacy concepts are VERIFIED or PARTIAL; zero fabricated metrics were found.
- The **parity gap is breadth, not depth**: the 288 expanded-catalogue concepts (foundations/suites/capabilities/recommendations) are 44% specified-only — they are curricula, labs and workspaces that have not been authored yet. This matches the user's statement that "all the concepts aren't here".
- The **five BLOCKED concepts are permanent boundaries**, not defects: input-only `.replay` data cannot yield positions, approach patterns, risk/commitment, neutral phases or advantage states. The product's honesty model requires keeping them out until a real data source exists.

## 4. Highest-impact gaps (verified against source)

1. **Patch-aware Game Codex** — no patch records at all (KNOW-012, CAP-011, REC-008). *Selected for implementation this cycle.*
2. **Knowledge breadth** — 3-legend stance data vs. full roster; terminology minimal (KNOW-001/003/014).
3. **In-viewer annotations + report exports** (RPLY-014/018).
4. **Curriculum authoring** for foundations/suites (47 + 54 specified-only items) — a content programme, not a code problem; needs a data-driven curriculum module rather than 101 hand-written pages.
5. **Tournament/team workspaces** (CAP-052/053/054, COMP-002..010) — specified only.
6. **Notifications, performance budgets, feature flags, browser-automation harness** (PROD-008, QA-005, QA-009, CAP-069).

## 5. Contradictions found in the pack itself

- README says 431 register IDs; execution directive §22 says 463 (175 legacy + 288). Actual file: **431 (143 legacy + 288)**. Resolved in favour of the artifact.
- Directive §22 asks for `AUDIT/` documents *before* broad changes — done here in the required order.
- No other internal contradictions with the v1.0 spec were found; the pack is a consistent superset that deliberately drops "specialized action-reference requirements" (stated in its README).

## 6. Parity verdict

**Concept parity is NOT declared achieved** — by design of this audit's honesty rules, 44% of the catalogue remains specified-only. What IS achieved: every supplied requirement is now **mapped, accounted for, and traceable**, with an evidence-backed register and a dependency-first reconstruction roadmap. Parity becomes achievable as curriculum content and secondary workspaces land in the prioritized order of `AUDIT/IMPLEMENTATION_ROADMAP.md`.
