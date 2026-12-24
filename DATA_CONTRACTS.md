# DATA_CONTRACTS — SAGE FORGE audit extract (2026-11-24)

The full data dictionary lives in `DATA_DICTIONARY.md`; store inventory in `src/workspace-backup.js` (51 keys, machine-verified). This file records the versioned protocol/schema constants the audit confirmed, in one place.

## AI protocols (server-side, fail-closed)

| Constant | Value | Notes |
|---|---|---|
| Coach chat protocol | `forge.coach-chat.v1` (`AI_COACH_PROTOCOL_VERSION`) | reply is plain validated text; 200 payload: `{ status, reply, persona:{id,mode}, model, protocol, disclaimer }` |
| Coach chat persona | `hattori` (`COACH_CHAT_PERSONA_ID`) | mode ∈ `disciplined \| balanced \| encouraging`; absent/empty → `balanced`; unknown/non-string → 422 (`normalizePersonaMode`) |
| Chat system prompt composition | `personaSystemPromptExtension(mode)` + layer note + `COACH_CHAT_SYSTEM_PROMPT` | built by `buildCoachChatSystemPrompt(mode)`; evidence rules unchanged |
| Chat limits | 12 turns, 2 000 msg chars, 6 000 reply chars, 14 000 context chars, 700 max tokens, temp 0.4 | `COACH_CHAT_LIMITS`, `AI_CHAT_*` |
| Debrief protocol | `forge.debrief.v1` | requires verified import diagnostics; evidence-registry-bound; invented IDs → discard |
| Analyst protocol | `forge.recommendation.v1` (via `analyst-bridge.js`) | registry-bound evidence IDs |

## Companion schemas

| Constant | Value |
|---|---|
| Knowledge library schema | `forge.companion-knowledge.v1` — v12.1.0 snapshot: 222 entries, 9 domains (`GF/BH/LG/MU/RC/TS/PE/MH/FP`), 4 tiers, ids `<CODE>-<3 digits>`; LG composed plans are `LG-101…LG-170`, one per Atlas legend |
| Personality schema | `forge.companion-personality.v1` — 3 modes, 7 pinned rules, trust 0–100, check-in 15–240 min |
| Memory / reminders / state stores | `forge.companion.memory.v1`, `forge.companion.reminders.v1`, `forge.companion.state.v1` |

## Replay & workspace

- Replay format: **268–271** accepted, everything else rejected with bounded messages (25-test failure contract).
- Workspace export: `forge.workspace-export.v1`; backup archives validated against the 51-key registry with fail-closed bounds.
- Dashboard placements: `forge.dashboard.placements.v1`.

## Data-domain boundaries (audit-confirmed)

- One canonical player profile per store family; products/modules never read each other's private stores — cross-module reads go through exported engine functions.
- Evidence classes stay separate end-to-end: recorded facts / official API / parsed replay / video observation / user notes / derived stats / AI interpretation — the AI prompt and the UI both enforce the labels.
- Personal data stays local by default; the only egress paths are the two outbound surfaces in `INTEGRATION_MAP.md`.
