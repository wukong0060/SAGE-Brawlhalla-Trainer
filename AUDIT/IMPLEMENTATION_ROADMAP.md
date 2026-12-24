# AUDIT/IMPLEMENTATION_ROADMAP — Dependency-first reconstruction roadmap

**Audited on:** 2026-11-07 · Feeds `docs/PRIORITIZED_RECONSTRUCTION_ROADMAP.md` (user-facing version)

Consolidated from: Master Spec §17 roadmap, pack directive §22 sequence, and this audit's gap ranking. Phases P0–P3 of the original master roadmap are **complete** (P0 baseline v2.9.0 → certified; P1 replay hardening → v2.9.1; P2 contracts → `contracts.js`; P3 Training Director → `training-director.js` + analyst bridge). The roadmap below continues from the audited state.

| Phase | Goal | Key register IDs | Exit criteria |
|---|---|---|---|
| **R1 — Game Codex v1** *(this cycle)* | Patch-aware, provenance-gated game reference with search; seed from verified sources only | KNOW-001/003/010/011/012/014/015, CAP-007..012, TSS-043/045/047/048, REC-008/055 | Every codex fact traceable to source+date; patch records exist (11.00); stale-record warnings; tests; UI view |
| **R2 — Evidence surface completion** | In-viewer annotation capture → evidence registry; Markdown/HTML review report export | RPLY-014/018, REC-019/024, COACH-003 | Annotations captured at scrubber timestamps appear as registered evidence; report export tested |
| **R3 — Curriculum engine** | Data-driven foundation/suite content (structured JSON, provenance-gated) instead of 101 hand-written pages; assessment rubrics; linked drills | FND-001..072, TSS-001..072 (content), CAP-025/026/029 | Each authored foundation has: definition, subskills, practice methods, assessment criteria, progression links; loader + validator + tests |
| **R4 — Study & competitive workspaces** | Tournament ruleset registry, set-preparation planner, team review, side-by-side study | CAP-052/053/054, PRO-007/008, COMP-002..010, REC-031 | Workspaces functional with honest empty states; no invented event data |
| **R5 — Product infrastructure** | Notifications (local-only), capability health page, feature flags, browser-automation harness, performance budgets | PROD-008/010, QA-005/009, CAP-069, REC-049 | Automated E2E in-repo; health page reflects register statuses |
| **R6 — Desktop & release readiness** | Windows packaging validation, clean-archive pipeline (already exists), accessibility pass | PROD-009, QA-004, REC-067 | Installer validated on Windows; a11y checklist automated |

**Permanent boundaries (never scheduled):** RPLY-012, INTEL-004/007/008/009 (position/phase analytics from input-only replays); rank automation; input injection; fabricated frame data. Re-open only when a real data source exists (e.g., a future replay format with game-state streams).

**Explicitly deferred (documented-unverified):** v2.10.0 "Interactive Training Arena" remains documentation-only until its source is supplied.

## Immediate next actions (dependency order)

1. ✅ R1 Game Codex v1 (implemented this cycle — see `CHANGELOG.md` 2.10.0-dev entry → released as **v3.0.0** since v2.10.0 is already reserved by documented-unverified Arena docs).
2. R2 annotation capture (builds directly on `contracts.js` evidence registry).
3. R3 curriculum engine schema + first 12 foundations authored (domain A–B) with validator tests.
4. Real `.replay` fixture request remains open (closes the last test layer).
