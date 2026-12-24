# RELEASE NOTES — v12.0.0 "Hattori Companion" (SAGE FORGE)

**Date:** 2026-11-24

## The release in one sentence

The AI Coach destination gains **Hattori** — an offline, deterministic companion coach (126-entry provenance-tagged knowledge library across gaming, Brawlhalla systems, ranked competition, training science, pro play, mindset and Forge itself; reminders, timers and daily training alarms; capped local memory with honest forgetting; a trust meter; a seven-state original-art mascot) — so the coaching conversation now works **with zero AI providers configured**, while the existing fail-closed LLM layer stays exactly as it was.

## Architecture inspiration, honestly labelled

The companion architecture is **inspired by [Capri Desktop](https://github.com/lachydotmcg/capri-desktop)** (the open desktop-companion project): a named character with a personality definition, selectable voice modes, mascot states, a memory of past chats plus editable player notes (Capri's `me.md` → Forge's player-notes document), date/time reminders and timers, a charm meter (Forge's trust meter), and check-ins that appear on their own cadence. The character is **Hattori from Brawlhalla** — but the voice, rules and art are **Forge's own original interpretation**: no game dialogue is copied, no official artwork is copied (the mascot art is generated original vector work captioned "not official artwork"; the official portrait that appears beside it is the already-recorded wiki asset with its provenance in `docs/ASSET_SOURCES.json`). The Capri features that require screen capture, call joining, or OS automation are **deliberately not ported** — they would collide with the platform's no-automation and privacy boundaries; the port is scoped to persona, states, memory, reminders, check-ins and the trust meter.

## New module family `src/companion/`

- **`knowledge.js` — the knowledge library (126 entries, 7 domains, 4-tier honesty ladder).** Domains: gaming fundamentals (18), Brawlhalla systems (26), ranked & competition (20), training science (18), pro play & esports (16), mindset & health (14), using Forge (14). Every entry carries `provenance: { tier, source, checkedOn }` with tiers `official-notes` / `community-referenced` / `public-science` / `forge-doctrine`, mirrors the Research Hub's trust ladder, and answers cite entry ids (`[BH-006 · COMMUNITY-REFERENCED]`). **Zero frame-data, zero damage values, zero invented win rates — test-enforced**: the only numeric windows reused are the platform's already-documented weapon-throw trio (11f pickup / 10f fadeout / ~15f follow-up target); a regression test rejects any other `NNf` token and any damage-value phrasing. Retrieval is deterministic keyword scoring with tier weighting; tips are seeded picks (same day ⇒ same tip).
- **`personality.js` — the persona engine.** Identity block (Hattori, "the Demon Sensei"), three voice modes (Disciplined / Balanced / Encouraging) that change temperature but never honesty, the seven persona rules (ground every claim, never invent frame data, say "recorded input flags", exactly one next action, no hype/emojis, label interpretations, the player's evidence outranks the persona), the trust meter (0–100 with per-event deltas and bands), check-in cadence (15–240 min, default 45) with deterministic openers, time-of-day greetings, and a `personaSystemPromptExtension()` so the optional LLM dock speaks under the same rules.
- **`memory.js` — local memory.** Player notes (60 cap, 240 chars, kind-inferred: fact/preference/focus/goal), a bounded chat-turn diary (40 turns), retention windows (7/30/90 days) with **honest forgetting** past the window, keyword recall, fail-closed normalization (forged/duplicate/oversized records rejected), a `me.md`-equivalent player-notes document renderer, per-note forget and a full wipe (which also resets trust).
- **`reminders.js` — reminders & timers.** A fail-closed natural-language parser (timers, "remind me at 7pm to…", "remind me on 2026-12-05 at 9am to…", "remind me in 30 minutes to…", "every day at 8pm remind me to…") that returns `needsDetail` with examples instead of guessing; 24-active-item cap; due/fired/done/cancel lifecycle; daily items advance instead of finishing; and a **missed-while-closed sweep** that reports (never silently drops) reminders whose time passed while Forge was shut — with the boundary printed on-panel and pinned by tests: *alarms fire only while Forge is running; no background service, no push, no telemetry.*
- **`mascot.js` — the state machine.** Seven states (idle, attentive, talking, coaching, celebrating, napping, alarmed) driven by a deterministic, test-pinned transition table; unknown events keep the current state; nap transition after 20 idle minutes; the persisted companion state (`forge.companion.state.v1`) fails closed to defaults.
- **`engine.js` — the intent brain.** Twelve intents routed deterministically (greet, help, reminder, timer, reminder-list, reminder-cancel, memory-store, memory-recall, tip, focus, knowledge, unknown); knowledge answers cite their entries and always end with **one next action**; unknown questions fail closed with "I will not invent an answer"; the focus intent reads the Training Director's live focus when wired; memory and trust updates flow back as next-state payloads the UI applies.
- **`ui.js` + `companion.css` — the panel.** Mounted as a second panel in destination 02 (`#forge-companion`, stacked under the LLM dock): official-portrait header with recorded provenance, live mascot art per state, trust bar with band tooltip, voice-mode select, quick chips, the offline chat log, the reminder board (✓ done / ✕ cancel per row), the memory inspector (per-note forget, retention select, copy-notes-as-document, wipe), banner alarms for fired reminders, and the boundary line printed under everything. The panel works with the server unreachable — it never calls a model, never fetches, never uploads.

## Assets

- `scripts/generate_companion_art.mjs` generates **seven original SVG mascot states** (18.4 KiB total) in the Forge Bifrost palette — horns flare, visor glow, oni-mask crest, fire-cloth scarf — each captioned "original Forge interpretation · not official artwork", plus a provenance README. Recorded in `docs/ASSET_SOURCES.json` under `companionMascot`. Zero third-party files added.
- The official Hattori portrait (`assets/img/atlas/hattori.webp`) is reused with its existing recorded provenance — no new fetch.

## Integration

- Destination 02 layout gains `#forge-companion` stacked under the analyst dock (responsive single-column below 1100 px).
- `src/app.js` inits the panel with `escapeHtml`, the browser storage and a live `getFocus()` bridge to the Training Director.
- **Backup registry grows 48 → 51 keys** with a new "Hattori Companion" family (`forge.companion.memory.v1`, `forge.companion.reminders.v1`, `forge.companion.state.v1`) — the machine-verified both-ways scan passes unchanged (`tests/workspace-backup.test.js` updated to pin 51 keys / six families).
- `package.json check` gains `node --check` entries for all seven companion modules.
- The persona rules are exported as a system-prompt extension; when an LLM provider is configured, the existing fail-closed chat can speak under the same persona — the offline engine remains the always-available layer.

## Register + limitations

- Concept register: **465 rows — 177 VERIFIED / 128 PARTIAL / 155 SPECIFIED_ONLY / 5 BLOCKED** (COMPANION-001…007 added VERIFIED with module + test + E2E evidence; CSV and JSON twins regenerate from one RFC-4180 parse and now match exactly).
- KNOWN_LIMITATIONS: the AI-coaching practical gap ("chat needs a configured provider to be useful") is **closed by this release**; the file's preamble now states that no open, code-resolvable limitation remains — every remaining entry is a data-format fact, an operator/environment input, or a deliberate honesty boundary. Boundary count unchanged at 26 (none weakened; boundary 6 now says the deterministic companion always works without a provider).

## Validation (2026-11-24)

- **Node tests: 875 — 874/0/1** (45 new companion tests: knowledge honesty contract, reminder parser/lifecycle/missed-sweep, memory caps/retention/recall/wipe, persona/trust/check-ins, mascot transitions, engine persona-contract sweep over six questions).
- **Backend pytest: 58/58** (untouched by this release, re-run for the record).
- **E2E: 66/66 journeys** (3 new: companion render+identity+library chip; knowledge citation + timer create/cancel; memory store + boundary print) with **zero uncaught page errors**.
- Build + budgets respected: atlas-assets 2182.7/2343.8 KiB (+18.4 KiB of original SVG), app-engine 425.1/429.7 KiB, dist-total 5342.1/5761.7 KiB.
- Version 12.0.0 across package.json, Tauri, Cargo, shell branding and `APP_VERSION` (historical v11.1.0 annotations deliberately preserved).
