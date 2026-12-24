## 2026-11-27 — v16.0.0 "Visual Remaster" session decisions

1. **The hero surfaces render original SAGE artwork, per the guide's own asset rule.** The visual reference guide orders "an original dark-fantasy / violet-blue visual" for the hero and allows "original SAGE artwork or assets with recorded rights and attribution" — the v15 official-roster banner is allowed by that rule too, but it cannot deliver the target's dark-fantasy mood. Two original compositions were created for this project (violet-moon swordsman banner; training-stance key art) with rights + provenance recorded in `docs/ASSET_SOURCES.json` and an on-panel provenance line. The official Brawlhalla assets stay on the avatar, player card, orb and Atlas with their attribution; the retired v12.4 generated files still render nowhere (contract-pinned).
2. **Gold leaves the decorative layer, stays in the semantic layer.** The reference system's two accents are violet (identity) and cyan (interaction); gold appears in the target only as genuine rank/achievement colour. So `--ember-gradient`, `--aurora-line` and the page's bottom wash lose their gold stops, while rank labels, warning flags and the matrix intensity bands keep the `--gold` tokens. Historical token names (`--orange`, `--ember-*`) are unchanged — values define the identity, as since v12.5.
3. **Desktop window controls stay the native frame's job.** The Tauri window ships OS decorations; duplicating minimize/maximize/close inside the shell would need `decorations:false` + dragging regions for zero visual gain and real risk. The guide's "desktop window controls where supported" is satisfied natively; recorded here so the choice is visible.
4. **The illustrative numbers become a test contract, not just a convention.** The guide's data caveat (Gold IV / 68% / 68W–32L / +2.3% / 72% are artwork-only) is now pinned by `tests/v16-visual-remaster.test.js` — the strings cannot ship in the shell or the coach workspace, and the honest empty states must stay.
5. **The page contract is enforced in the browser, not by a static grep.** The first static audit over-indexed (views render their controls dynamically); the permanent E2E journey walks all 30 sidebar destinations and asserts identity + a live affordance on the ACTIVE surface — the same evidence standard as the rest of the suite.

## 2026-11-25 — v14.0.0 "Six Pillars & The Chosen Path" session decisions

1. **The sidebar restructure follows the six-pillar mandate, not the artwork's eight flat entries.** The customer's newest order ("look exactly like the screenshot and txt", "extremely different but based on the screenshot") plus the workspace AGENTS file both name the six pillars; the artwork remains the visual master (hero band, topbar, composer, tokens). Every entry maps to a real destination; the §12 registry is untouched — recorded as the same presentation-only boundary as v11 placements.
2. **"One Hattori" means removing the second surface, not merging two transcripts.** The floating chat's brain moved into the companion engine; the orb becomes a launcher; the retired localStorage transcript is actively removed on mount and dropped from the backup registry (chat is memory-only by contract).
3. **Required Chosen Path gates are attempt-backed or they are nothing.** A note-only exit cannot clear Hard/Extreme/Chosen; `cleanWin` is derived from `win + hitCount===0 + source≠unknown`; corrections keep an audit trail and retract exits they invalidate; a blocked capstone records `blocked_by_game_availability` instead of substituting the Forge simulator. This is the spec's §1.2/§8.2 honesty contract, implemented structurally (test-enforced), because the customer's "no more limitations" order never licenses fabricated evidence.
4. **The ladder's lower tiers become optional calibration (spec ARC-003), migrating the v14-in-flight sequential unlock.** v1 stores migrate in place; a started lower-tier gate remains the active rung if the player chose it, else the first uncleared REQUIRED gate.
5. **The ForgeScript library bug is fixed in the engine, not the example.** `luaL_requiref` now registers base/table/string/math as globals (the bare `luaopen_*` calls only pushed the modules — `string` was nil inside every script). The SDK starter pack runs against the real engine so this class of drift is test-caught.
6. **Perf budgets are re-baselined with recorded justifications** (app-engine 455→465 KiB: pillar engine + course integration + settings panel; dist-total 6200→6350 KiB: the authored course pack) — the v11/v12 precedent, never silent growth.

# DECISIONS — decision record (SAGE FORGE)

Format: context → decision → consequence. Numbered continuously; DEC-041 starts at the v12.1.0 audit/implementation session (2026-11-24). Earlier decision history lives in the release notes and `KNOWN_LIMITATIONS.md`.

## DEC-041 — Audit first, then implement, in one session

**Context:** the current directive set contains both "do not modify code yet / wait for approval" (the audit prompts) and "after the audit, proceed through the implementation prompts… do not stop after producing a mockup" (the final operative instruction), plus "continue without asking further questions" from the session contract.
**Decision:** run the audit to completion and record it (this file set), then implement the two concrete engineering tasks named by the directive's first line — library expansion (per-legend gameplans, matchup theory) and persona-into-server-prompt wiring — while touching nothing else structurally.
**Consequence:** the audit exists as durable docs rather than a chat message, and implementation stayed inside the audit-proven gaps. No approval gate was inserted mid-session; the deliverables are reviewable as a whole.

## DEC-042 — Per-legend gameplans are composed doctrine, not hand-typed prose per legend

**Context:** "per-legend gameplans" for all 70 recorded legends; the platform's hard boundaries forbid frame/damage/win-rate specifics; hand-typing 70 entries invites drift, duplication and quietly inconsistent quality.
**Decision:** compose one deterministic plan per legend from exactly two recorded inputs (weapons + stat spread of the official wiki snapshot) through two exported, hand-written doctrine tables (15-weapon neutral/kill doctrine; 4 stat-archetype bands with a documented tie-break). Methodology lives in 10 hand-written LG entries. Provenance prints the composition in every entry's source line.
**Consequence:** full-roster coverage that survives patches (qualitative doctrine), audit-exported tables (`LEGEND_GAMEPLAN_WEAPON_DOCTRINE`, `LEGEND_GAMEPLAN_STAT_DOCTRINE`), and tests that pin per-legend coverage and table completeness. New legends need only an Atlas row + (if a new weapon) one doctrine row.

## DEC-043 — LG id scheme: methodology LG-001…010, composed plans LG-101…170

**Context:** the knowledge library's id format is `<CODE>-<3 digits>`; atlas legends are a stable, alphabetically ordered, generated dataset.
**Decision:** reserve the 1xx band for the composed plans (index = atlas order), keeping the low band for future hand-written entries.
**Consequence:** deterministic, collision-free ids; Hattori = LG-119; a legend added mid-alphabet shifts later plan ids, which is acceptable because ids are internal citations inside a versioned snapshot, and the tests re-pin coverage on every change.

## DEC-044 — Persona wiring: fail-closed validation, silent default only when absent

**Context:** the dock must carry the player's chosen voice mode to the server without breaking older clients or letting a client bug silently change the coach's voice.
**Decision:** `personaMode` absent/null/empty → companion default `balanced` (backward compatible); a non-string or unknown string → HTTP 422 with the supported-mode list; the 200 payload echoes `persona: { id: "hattori", mode }` so the UI can print the voice it got.
**Consequence:** old clients keep working; mode changes propagate from the Companion panel's selector with no second UI; tests pin all three branches.

## DEC-045 — Debrief keeps its factual JSON voice

**Context:** "so both layers share one voice" targets the conversation; the replay debrief is a structured report writer with a strict JSON contract and its own validation.
**Decision:** only the chat surface gets the persona system prompt; the debrief system prompt is unchanged.
**Consequence:** the debrief's parseable, evidence-bound contract stays machine-checkable; the persona governs where a persona makes sense — the conversation.

## DEC-046 — SAGE Engine and SAGE Workout stay embedded/specified — no repos invented

**Context:** the ecosystem pack asks for a reusable engine and a separate fitness product; the workspace contains neither as a repository.
**Decision:** document both honestly (`PROJECT_LINEAGE.md`, `PROJECT_ARCHITECTURE.md`) — the engine exists as embedded FORGE foundation modules; the workout product is specified-only; no sibling repo, no Arise connector, no consent bridge is fabricated.
**Consequence:** no fake integrations; the audit set is the artifact the ecosystem work will start from when a second product actually exists.

## DEC-047 — Concept register unchanged at 465 rows for v12.1.0

**Context:** prior releases bumped the register when new platform capabilities shipped; v12.1.0 deepens already-registered capabilities (companion knowledge, persona consistency).
**Decision:** no register regeneration; the delta is recorded in the release notes, `PROJECT_STATUS.md` and `CAPABILITY_REGISTER.md`.
**Consequence:** the register stays a capability registry rather than a changelog; its CSV/JSON twins remain in sync.

## DEC-048 — E2E companion journey asserts structure, not counts

**Context:** the old journey pinned "126 entries · 7 domains" and broke honestly when the library grew.
**Decision:** assert the chip's structure (entries · domains · four tiers) plus the nine-domain registry, not specific entry counts.
**Consequence:** future library growth cannot break E2E; a domain-count regression still fails loudly.

## 2026-11-25 — v13.1.0 "Patchwatch" session decisions

1. **Agent-kit install reconciliation.** The FORGE Master Dossier & Agent Kit's INSTALL guide mandates copying `AGENTS.md`, the dossier and `.agents/` into the repo root. Decision: install the dossier (root) + the ten skills + the coordination/install guides into `docs/`, and **reconcile rather than replace** the root `AGENTS.md` — the v12.2.0 rewrite is newer and accurate, so the kit's durable rules (skill-loading map, multi-agent rules, test-truth vocabulary) were merged while its stale v1.3-era assumptions (recovered-lineage baselines, "Windows startup of v1.3" top priority) were replaced by the current 13.x truth. The kit text is point-in-time; the repo's AGENTS.md is the living authority.
2. **M-E scope discipline.** The official 11.01 notes rotate the *Tournament* and *Standard* pools; the community-documented 31-stage ranked set is not listed as changed and none of the removed Standard-pool names appears in it (verified against the official Maps catalogue). Decision: record the rotation as sourced records (`patch-11-01`, `inGameTournaments`) and **leave the ranked pool untouched** — no guessing a pool membership the sources do not state. Engines quoting the 11.00 notes keep their authored scopes because 11.01 changed no balance.
3. **Binary inspection honesty scope.** The File Hub's new `inspectBinaryFile()` claims exactly what a signature sniff can prove: container family + extension agreement, first-64-bytes bound, payload never parsed or executed. Decision: unknown signatures are honest `ok:false` results (not throws), mismatches warn (never reject), and deep decode stays with the per-workflow players. No codec-level claim is made anywhere.
4. **Codex fail-closed validator is a feature.** The 240-char fact cap rejected an oversized 11.01 fact during development. Decision: split the fact; never weaken the validator to fit content.
