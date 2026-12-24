# Registry Changelog — v3.0 (2026-11-27)

## UD-004 — registry expansion to 1000+ research-grounded tasks

Owner directive: build, update the zip, exceed 1000 items, all lead-agent-recommended, grounded in internet research and every uploaded file (incl. the 11.01/11.00 replay pair). Executed without renumbering any stable ID.

## What changed
- Appended band **T-815..T-1030 (216 tasks)** across **10 new workstreams WS17-WS26**; registry total 814 -> **1,030**.
- Task Registry sheet: 1,030 rows, 12 columns, autofilter A1:L1031.
- Overview: totals, UD-004 row, WS17-WS26 count rows, Low-priority row added.
- Workstreams: 10 new main-table rows + v3.0 additions block.
- Phases & Milestones: P1-P4 workstream lists extended; M3-M6 exit criteria gain v3.0 arms.
- Traceability: **Block E (E1..E8)** research-grounded clauses bound.
- Red Lines: enforcing/verifying lists extended for RL-01/02/03/04/05/07/09/13/14/15/20/21/22.
- QA & Acceptance: 4 new rows (research grounding, patch-refresh honesty, perf budgets, registry size).
- New sheet **Research Grounding** (14 dated sources).

## New workstreams
| WS | Name | Range | Tasks | Phase | Milestone |
|----|------|-------|-------|-------|-----------|
| WS17 | Research-Backed Training Science | T-815..T-850 | 36 | P2 | M4 |
| WS18 | Replay Intelligence Expansion (11.01/11.00 Corpus) | T-851..T-880 | 30 | P1 | M3 |
| WS19 | Meta & Patch Intelligence | T-881..T-904 | 24 | P2 | M4 |
| WS20 | Coach Chat Intelligence (Grounding & Guardrails) | T-905..T-928 | 24 | P3 | M5 |
| WS21 | Wellness & Sustainable Training | T-929..T-948 | 20 | P3 | M5 |
| WS22 | Trust, Safety & Fair-Play Ops | T-949..T-964 | 16 | P4 | M6 |
| WS23 | Performance, Reliability & Telemetry Ops | T-965..T-984 | 20 | P4 | M6 |
| WS24 | Community, Content & Growth Ops | T-985..T-1000 | 16 | P4 | M6 |
| WS25 | Accessibility & Inclusive Design Expansion | T-1001..T-1014 | 14 | P3 | M5 |
| WS26 | Data Science & Analytics Platform | T-1015..T-1030 | 16 | P3 | M5 |

## Status changes during v3.0 execution (honest ledger)
- T-851 SAMPLE-001 intake report — **Done** (download/SAGE_FORGE_Replay_Intake_v3.0/).
- T-853 corpus integrity manifest — **Done** (sha256 both files).
- T-854 zlib decompression probe — **Done** (layer-1 decode: 6,849 B / 803 B payloads).
- T-852 format spec v0 / T-855 byte census — **In Progress** (layer-2: high-entropy binary, no plaintext tables; two u32 constants shared across patches recorded as leads).
- T-882 patch baseline snapshot — **Done** (11.01 content vs 11.00 balance; owner baseline doc re-checked 2026-11-27).

## Traceability Block E (v3.0 clauses)

- **E1** Practice organization offers random (high contextual interference) and blocked modes, records the mode used, and compares outcomes only above minimum evidence.  _enforcing: T-818;T-819;T-820;T-830 — verifying: T-848_
- **E2** Drill retests follow spaced-repetition scheduling with retention overlays; unknown retest outcomes stay unknown.  _enforcing: T-817;T-827;T-844 — verifying: T-848;T-878_
- **E3** Session structure applies deliberate-practice principles (defined goals, immediate feedback, refinement reps) with difficulty held in a productive band.  _enforcing: T-815;T-816;T-824;T-826 — verifying: T-846;T-849_
- **E4** Dodge modeling uses official documented mechanics (75-frame ground-touch cooldown reset; hitstun dodge lockout; spot-dodge invulnerability) with dated citations; undocumented behavior is labelled assumption.  _enforcing: T-857;T-858;T-861 — verifying: T-880;T-1023_
- **E5** Patch intelligence is version-aware: content vs balance patches distinguished; M-E fires on balance patches only; superseded claims are marked, never overwritten.  _enforcing: T-882;T-883;T-888;T-889;T-897 — verifying: T-901;T-898_
- **E6** Coach answers are grounded and cited or state unknown; out-of-scope refused; replay-derived text sanitized; Chosen-boundary claims blocked.  _enforcing: T-908;T-909;T-910;T-911;T-919 — verifying: T-906;T-922;T-923_
- **E7** Fair-play posture aligns with the official anti-cheat stance: no injection, macros, memory access or X-ray/auto-aim class tooling anywhere in FORGE.  _enforcing: T-949;T-950;T-951 — verifying: T-952;T-964_
- **E8** Every research-backed feature binds a dated source in the Research Grounding sheet and renders citations in-app; stale sources degrade to labelled states.  _enforcing: T-839;T-841;T-842;T-898 — verifying: T-849;T-901_
