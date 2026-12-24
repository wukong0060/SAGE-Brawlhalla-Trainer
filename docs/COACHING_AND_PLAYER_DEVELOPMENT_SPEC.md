# COACHING_AND_PLAYER_DEVELOPMENT_SPEC — SAGE FORGE

**Date:** 2026-11-07 · **Implements/extends:** COACH-001..015, INTEL-001..014, CAP-037..048, REC-025..030/043..048 · **Reconciles:** pack §07, v1.0 §10/§11

## 1. Coaching output contract (normative — implemented v2.9.1)

Every recommendation is a `forge.recommendation.v1` record: **Observation → Interpretation → Evidence → Confidence → exactly ONE focus → Success criterion → Review trigger**. Validation is fail-closed (`src/contracts.js`): empty evidence only for explicit general lessons; `insufficient` confidence cannot cite evidence; a focus is a single object (a list of tips cannot validate). AI analyst output that fails the contract or cites unregistered evidence is **never displayed**.

## 2. Training Director (implemented v2.9.1)

Deterministic priority ladder: `review-due → user-override → repeated-tendency → adaptive-fallback → cold-start`. Exactly one current focus; unreviewed focus gates new advice; confidence maps to evidence sample size; user can accept/review/override. This satisfies COACH-001/004/011/013 as VERIFIED.

## 3. Coaching workflow (pack §07 — adopted)

`Observation → evidence check → alternative explanations → learning objective → exercise selection → session result → later review`

Current support: evidence check = replay studio + quality panel; alternative explanations = scenario lab (fact-vs-inference) + interpretation field; exercise selection = Dojo/Academy assignments + planner + sandbox; session result = practice cycles + attempt history; later review = focus review gate + journal.

## 4. Analysis capability boundaries

| Analysis | Allowed source | Status |
|---|---|---|
| Input-derived summaries (sample counts, active-input descriptions) | replay input bitmaps, labelled as input-derived | VERIFIED |
| Habit/tendency language | ≥ repeated independent observations per notebook rules | VERIFIED (rules) |
| Movement consistency | sandbox calibration only, labelled approximation | PARTIAL |
| Positioning/neutral/advantage analytics | **blocked** — no positional data in format | BLOCKED |
| Psychological traits / mental-health inference | **forbidden** — voluntary self-reflection only | boundary |

## 5. Player profile model (v1.0 §10.3)

Preferred legends/weapon classes · current learning objectives · completed activities · review history · self-reported focus · source-backed metrics only · open hypotheses + known data gaps. **No** opaque "pro potential" score, **no** rank estimation from unsupported data. Implementation is currently spread across stores (PROD-002 PARTIAL); a consolidated profile view is scheduled with R3 curriculum work (it needs the skill graph decision first — deliberately not a score graph).

## 6. Assessment types (v1.0 §11.2 — kept distinct)

Knowledge check · simulator assessment · training checklist · replay review · video review · match-transfer review. Progress shows domain bands + sample size + confidence; no false-precision composite score.

## 7. Habit & opponent safeguards (v1.0 §10.4 — implemented in notebook + contracts)

Incident ≠ habit; counterexamples can challenge hypotheses; changed behaviour reopens patterns; "likely tendency" never becomes "always"; pseudonymous by default.

## 8. Curriculum linkage (R3 dependency)

Recommendations must link to concrete next actions (Codex lesson / Academy block / Dojo programme / native checklist / sandbox challenge / replay-review task). The Game Codex (v3.0.0) adds the missing link target for knowledge-side actions; curriculum packs (R3) complete the loop for foundations/suites.

## 9. Acceptance criteria

1. Any new recommendation-producing path emits contract-valid records (tested).
2. Every recommendation displays evidence + confidence + success criterion + review trigger.
3. No recommendation fabricates evidence; AI output stays strictly validated and subordinate to rule-based advice.
4. Review gate prevents unfocused advice stacking; overrides are recorded.
