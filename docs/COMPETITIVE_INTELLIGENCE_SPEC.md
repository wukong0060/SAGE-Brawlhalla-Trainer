# COMPETITIVE_INTELLIGENCE_SPEC — SAGE FORGE

**Date:** 2026-11-07 · **Implements/extends:** COMP-001..010, PRO-001..009, CAP-049..054, REC-031..036 · **Reconciles:** pack §08, v1.0 §9/§12

## 1. Stance

Competitive intelligence is **preparation and retrospective review**, not a live tournament platform. Every event/tournament claim requires a current official source; professional statistics are never invented (profiles start empty and grow only from user-supplied, dated evidence).

## 2. Current verified state

| Capability | Module | Status |
|---|---|---|
| Ranked/account data (1v1/2v2/3v3, legends, leaderboards) with allowlist + TTLs + rate guards | `competitive-data.js` | VERIFIED |
| Ranked snapshot history (365) + trend context | `competitive-data.js` | VERIFIED |
| Pseudonymous opponent scouting notebook (hypotheses, evidence links, counterexamples, sample-size rules) | `match-notebook.js` | VERIFIED |
| Pro Study workspace: collections, saved references, validated MM:SS bookmarks on video/replay/match-set items, notes | `study-organization.js` | VERIFIED core / PARTIAL depth |
| Practice blueprints (observation, video literacy, stage-space, input-data literacy) | `study-room.js` | VERIFIED |
| Competitive Academy tracks + assignments | `competitive-academy.js` | VERIFIED |

## 3. Build-out plan (R4)

1. **Tournament ruleset registry** (CAP-052): sourced ruleset records (format, map/legend legality, ban/strike rules, patch lock) with review dates; empty state = "add a ruleset from its official source".
2. **Set-preparation planner** (CAP-053): opponent dossier assembled only from existing verified records (notebook + replays + API snapshots); game-plan template; between-game adjustment notes.
3. **Team review workspace** (CAP-054): partner role notes, 2v2/3v3 review templates, coordination concepts; no fake live-team integration.
4. **Side-by-side study** (PRO-007): two study items compared on the same observation template; visible-action vs interpretation separation enforced by field structure.
5. **Set notebook** (REC-031) and **ruleset-change alerts** (REC-033) ride the same sourced-records layer.

## 4. Video intelligence maturity (v1.0 §9.3, normative)

Level 1 bookmarking and Level 2 structured study are the supported levels today. Level 3 (assisted sync) exists for local companion video in Replay Studio. **Level 4 (automated video understanding) is not claimed**; if ever added it must retain evidence links and pass legal/privacy review.

## 5. Anti-fabrication rules

- Player/event records render "unverified" until they carry a source + date.
- Opponent "tendencies" require repeated observations per notebook rules; one event is an incident.
- Tournament records without an official source stay in a clearly separated "unverified claims" state, excluded from prep views.

## 6. Acceptance criteria (R4 exit)

Ruleset/set-planning/team workspaces functional with honest empty states; comparison worksheets produce diff views from structured fields only; all new records provenance-gated; register updated with evidence paths.
