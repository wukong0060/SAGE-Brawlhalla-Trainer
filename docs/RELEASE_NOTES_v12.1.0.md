# RELEASE NOTES — SAGE FORGE 12.1.0 "One Voice, Deeper Library"

**Date:** 2026-11-24 · **Baseline:** 12.0.0 (Hattori Companion) · **Type:** minor feature release

## 1. Knowledge library expansion — 222 entries / 9 domains

The Hattori Companion's library (`src/companion/knowledge.js`, schema `forge.companion-knowledge.v1`) grows from 126 entries / 7 domains to **222 entries / 9 domains**, with two new Brawlhalla-specific domains:

### legend-gameplans (LG · 80 entries)
- **LG-001…LG-010 — hand-written gameplan methodology:** what a gameplan is (a default plan, not a script), reading the recorded stat spread before the plan, two weapons with one leading weapon per game, gameplans as hypotheses with patch re-testing, conversion into a one-focus session, kill conditions (every plan ends in a read), depth before breadth, stance reshaping, failure labelling (neutral / closing / role), and the provenance boundary entry (what the plans cite and refuse to claim).
- **LG-101…LG-170 — one composed gameplan per Legend Atlas legend (70/70):** deterministically composed at module load from exactly two recorded inputs — the legend's weapons and its four-stat spread from the official wiki snapshot 2026-11-13 (`src/atlas-legends-data.js`) — through two hand-written doctrine tables that are exported for audit:
  - `LEGEND_GAMEPLAN_WEAPON_DOCTRINE` — neutral plan + kill condition for all **15 weapons** the atlas records (Sword, Spear, Hammer, Bow, Blasters, Rocket Lance, Scythe, Gauntlets, Axe, Orb, Greatsword, Katars, Cannon, Chakram, Battle Boots; atlas spelling variants like `chakram`/`lance` are canonicalized by an alias table that fails closed on unknown weapons).
  - `LEGEND_GAMEPLAN_STAT_DOCTRINE` — four role bands (tempo skirmisher / heavy finisher / durable anchor / technical rusher) with a documented deterministic tie-break (speed > strength > defense > dexterity on strict-greater comparison).
  - Each plan: topic with both canonical weapons, a role sentence from the spread, opening + closing doctrine per weapon, six substantive key points, tags carrying the legend id and archetype, and related links into LG/MU/BH/FP.
- Example: Hattori's plan is **LG-119 — "Gameplan — Hattori (Sword & Spear)"**, role *tempo skirmisher* from the recorded 4/6/4/8 spread.

### matchup-theory (MU · 16 entries)
Win conditions (MU-001), reach vs speed (MU-002), disjoint vs inside pressure (MU-003), the trade economy (MU-004), read weapons vs dodge dependence (MU-005), zoning vs approach (MU-006), linear bursts vs lateral movement (MU-007), timing-warp vs rhythm players (MU-008), offstage recovery ledgers (MU-009), platform stages (MU-010), flat stages and corner pressure (MU-011), mirrors as habit differentials (MU-012), the Weapon Matrix as memory-not-truth (MU-013), one-variable adaptation between games (MU-014), 2v2 lane matchups (MU-015), and naming/drilling your bad matchups (MU-016).

### Honesty contract unchanged and extended
Every new entry is `forge-doctrine` tier with the composition printed in its source line ("composed from the Legend Atlas official wiki snapshot 2026-11-13; recorded weapons and stat spreads only; no frame or damage data"). The test contract now enforces: LG/MU id codes in the domain-code regex, **exactly one plan per atlas legend** (unique legend tag, 70/70), every plan topic naming both canonical weapons, doctrine-table completeness against every weapon the atlas records, the four-band archetype set, and the pre-existing zero-frame / zero-damage / zero-win-rate boundaries (the only numeric windows remain the documented throw trio). Library-wide totals remain test-pinned ≥120 entries with every domain ≥12 entries and all related links resolving.

## 2. One coach, one voice — persona wired into the LLM dock's server-side system prompt

Until 12.1.0 the two layers of the AI Coach destination shared rules but not a voice: the offline Hattori Companion spoke with its persona engine while the server-side LLM chat used a generic "Forge coach" system prompt. They are now one coach with two engines:

- `buildCoachChatSystemPrompt(personaMode)` (new, `src/ai-coach.js`) composes the request system message as: the persona's own `personaSystemPromptExtension(mode)` from `src/companion/personality.js` (the exact text the offline panel uses, including the mode's temperature line and the seven pinned persona rules), a "one coach with two engines" layer note, then the unchanged evidence-rule prompt (registry-only citations, "recorded input flags", one next action, ≤220 words, evidence outranks the persona).
- `buildCoachChatMessages(history, bundle, { personaMode })` stamps `PERSONA MODE: <mode>` into the context message.
- `handleAiChat` (`src/ai-server-routes.js`) validates `body.personaMode` **fail-closed**: unknown non-empty string or non-string → HTTP 422 with the supported-mode list; absent/null/empty → the companion default (`balanced`); a valid mode rides through untouched. The 200 payload echoes `persona: { id: "hattori", mode }`.
- The browser dock (`src/ai-ui.js`) sends `personaMode` from the live companion state via the new `getPersonaMode` dependency (`src/app.js` captures the companion API and reads `companionState.personalityMode`), labels assistant bubbles **"Hattori · AI"**, prints `Hattori · <mode> mode` on reply notes, and its boundary line now states the shared persona and contract. The dock header reads "FORGE AI DOCK · HATTORI VOICE".
- Switching the voice mode in the Companion panel changes both layers on the next dock message — one selector, two engines, no duplicated chat surface (the single-conversation rule is untouched).
- The replay debrief surface intentionally keeps its strict factual JSON voice (it is a report writer, not the conversation) — recorded as DEC-041.

## 3. Version, tests, release

- **Version 12.1.0** everywhere live: package.json, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, shell branding (title, patch pill, deck chip, footer build line) and `APP_VERSION` (bumped via `scripts/bump_12_1_0.py`, live-pins-only discipline; historical annotations preserved).
- **Node tests: 884 — 883 pass / 0 fail / 1 skipped** (9 new: knowledge per-legend coverage ×4, persona voice contract ×2 in the new `tests/coach-persona-voice.test.js`, chat-route persona behaviour + prompt-composition assertions in `tests/ai-coach.test.js` and `tests/ai-server-routes.test.js`). The pre-existing desktop-config skip is unchanged.
- **E2E: 66/66 journeys, zero uncaught page errors.** The companion journey now validates the library chip structurally (entries · domains · the four honesty tiers) and pins the nine-domain registry instead of the old 126/7 counts.
- **Build + perf budgets respected:** dist-total 5372.4 / 5761.7 KiB; app-engine 425.3 / 429.7 KiB; all five budgets `[ok]`.
- **Release channel:** `scripts/package_release.mjs` (stage → zip → sha256 → clean-extract → install/test/build/budget gate), the sole documented release path.

## 4. Known limitations status

No new limitation is introduced. The 26 hard boundaries of `KNOWN_LIMITATIONS.md` are unchanged and none is weakened; the library-expansion provenance rules strengthen boundary 3's enforcement surface. The concept register (465 rows) intentionally receives **no new rows**: v12.1.0 deepens already-registered capabilities (companion knowledge library, persona consistency) rather than adding new platform capabilities; the delta is recorded here and in `PROJECT_STATUS.md`.
