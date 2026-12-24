# IMPLEMENTATION_GAP_REPORT — SAGE FORGE

**Date:** 2026-11-07 · Source data: `docs/concept-register/CONCEPT_REGISTER_431.csv` · Companion: `AUDIT/CONCEPT_PARITY.md`

## 1. Gap profile

| Status | Count | Interpretation |
|---|---:|---|
| VERIFIED | 73 | Done with evidence |
| PARTIAL | 153 | Real code, narrower scope — each row in the register names the missing slice |
| SPECIFIED_ONLY | 191 | Documented, not built |
| MISSING | 9 | Legacy promises with no code |
| BLOCKED | 5 | Impossible without new data sources |

## 2. Gap clusters (by impact on the product promise)

### G1. Game knowledge breadth — *highest impact, first targeted*
KNOW-001/003 (roster breadth), KNOW-010/011/014 (stages/modes/terminology), KNOW-012 (patch history), CAP-008/009/010/011/012, TSS-043/045/046/047/048, REC-007/008/009/011/012.
**Action taken this cycle:** Game Codex v1 (`src/game-codex.js`) — patch-aware records, provenance validator, search/filter, staleness, patch timeline, UI view. KNOW-012's MISSING status is closed; breadth grows only as verified sources are added.

### G2. Evidence surface completion (replay studio depth)
RPLY-014 (in-viewer annotation capture), RPLY-018 (Markdown/HTML report export), REC-019/022/023/024.
**Scheduled:** R2.

### G3. Curriculum content (foundations + suites)
47 foundations + 54 suites specified-only. **Not a page-building exercise:** R3 delivers a curriculum schema + authoring pipeline; content lands in prioritized domain order (A. inputs → B. movement → I. replay literacy first, since adjacent verified capabilities anchor them).

### G4. Study & competitive workspaces
CAP-052/053/054, PRO-005/007/008, COMP-002..010 (mostly), REC-031..036. **Scheduled:** R4.

### G5. Product infrastructure
PROD-008 (notifications), PROD-010/REC-049 (health page), QA-005 (performance budgets), QA-009 (feature flags), CAP-069 (browser harness), CAP-062 (migration manager). **Scheduled:** R5.

### G6. Legacy oddities
MOVE-011 (anti-passive), MOVE-013 (edgeguard), TRN-019 (scenario replay recording), SIM-006 (debug overlay), PROD-008 — absorbed into R3/R5 or closed as not-needed with rationale.

## 3. Blocked gaps (permanent boundaries unless a new source appears)

RPLY-012 positions · INTEL-004 approach patterns · INTEL-007 risk/commitment · INTEL-008 neutral phases · INTEL-009 advantage states. All require positional/combat telemetry the input-only replay format does not contain. The product's honesty model treats these as out-of-scope, and the register records them BLOCKED with rationale.

## 4. Missing inputs required from outside the workspace

1. **One consented real `.replay` file** — closes the skipped test layer (`FORGE_REPLAY_SAMPLE=… npm run test:sample`) and satisfies Master Spec §16.3's real-sample gate for future format claims.
2. **v2.10.0 source archive** — until supplied, the Interactive Training Arena remains documented-unverified and version 2.10.0 stays reserved. *(Update 2026-11-13, v9.1.0: the claim is now formally withdrawn instead — see CHANGELOG 9.1.0; SIM-001 closed VERIFIED on the shipped simulator capability.)*
3. Verified frame-data source or a documented in-game observation procedure — precondition for any COMBAT_MECHANICS_DATABASE records of class "frame data / damage / true combo".

## 5. Gap-closure accounting

- This cycle closes: KNOW-012 (MISSING→implemented via Codex patch timeline), partial closure of KNOW-001/010/011/014, CAP-008/011/012, TSS-043/047/048, REC-008/055 (statuses to be re-run in the register with evidence paths).
- Register discipline: every closure writes evidence paths; no status changes without them.
