# COMPLETE_CONCEPT_REGISTER — SAGE FORGE (431 concepts)

**Version:** 2.9.1-audit-1 · **Audited:** 2026-11-07 · **Machine-readable truth:** [`concept-register/CONCEPT_REGISTER_431.csv`](concept-register/CONCEPT_REGISTER_431.csv) · [`.json`](concept-register/CONCEPT_REGISTER_431.json)

## 1. Source of the register

The unified traceability register from the SAGE FORGE Expanded Concept Pack v2.0 (`docs/concept-pack/19_MASTER_CONCEPT_REGISTER_431.csv|json`): **143 legacy requirements** preserved from the v1.0 baseline (PROD/KNOW/MOVE/TRN/RPLY/INTEL/COACH/PRO/COMP/SIM/DATA/QA prefixes) plus **288 expanded concepts** (72 foundations FND, 72 suites TSS, 72 capability modules CAP, 72 recommendations REC). Pack-internal figure discrepancies (directive §22's "463") are corrected in favour of the artifact: **431 IDs, all preserved**.

## 2. Register fields

`id · catalogue · domain · name · priority · status · evidence · gap · pack_baseline_status`

- **status** — audited status in this baseline (`VERIFIED / PARTIAL / SPECIFIED_ONLY / MISSING / BLOCKED`; full vocabulary in `docs/concept-pack/03_STATUS_AND_EVIDENCE_MODEL.md`).
- **evidence** — source files, test files, views, docs, or browser-E2E notes supporting the status.
- **gap** — what is missing to reach VERIFIED, or the boundary that blocks it.

> **Post-R1 update (v3.0.0):** register re-run after the Game Codex landed — **73 VERIFIED / 159 PARTIAL / 186 SPECIFIED_ONLY / 8 MISSING / 5 BLOCKED**. The per-ID CSV/JSON is the current truth.

## 3. Audited status distribution

| Status | Count | Share | Reading |
|---|---:|---:|---|
| VERIFIED | 73 | 16.9% | Source + tests (+ browser E2E where UI) + honest boundaries |
| PARTIAL | 159 | 36.9% | Real implementing code; scope narrower than the concept |
| SPECIFIED_ONLY | 186 | 43.2% | Requirement documented; no implementing code yet |
| MISSING | 8 | 1.9% | Legacy v1.0 promise with no implementing code |
| BLOCKED | 5 | 1.2% | Impossible without fabricating data the formats don't contain |

Per catalogue: LEGACY 45/70/14/9/5 · CORE 22/37/13 · FOUNDATION 2/23/47 · SUITE 0/18/54 · RECOMMENDATION 4/5/63 (order: VERIFIED/PARTIAL/SPECIFIED_ONLY/MISSING/BLOCKED).

## 4. Example rows (illustrative)

| ID | Concept | Status | Evidence (abridged) |
|---|---|---|---|
| RPLY-004 | Replay Parser | VERIFIED | `src/replay-binary.js`; synthetic format-271 fixture; checksum validation |
| COACH-001 | Training Director | VERIFIED | `src/training-director.js`; 9 tests; Command Centre card |
| KNOW-012 | Patch History | MISSING | No patch records exist in any store |
| FND-019 | Match phase awareness | SPECIFIED_ONLY | No authored foundation content yet |
| RPLY-012 | Position Inspector | BLOCKED | Input-only format contains no positions |

## 5. Maintenance rule

Every development cycle must update this register (script: `scripts/parity_map.py` in the development workspace) — statuses move only with evidence paths. A feature is never marked complete without its acceptance evidence recorded here. The register is the product's **feature acceptance registry** (CAP-071) and closes part of that capability gap by existing.
