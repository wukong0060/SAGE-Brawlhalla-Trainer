# Release notes — SAGE FORGE 5.0.0 "Complete Remake"

**Date:** 8 November 2026
**Baseline:** 4.0.0 (Studio Remake) on the 3.0.1 real-replay-validated codebase.

## Summary

Version 5.0.0 is the direct answer to the product-owner review: *everything too basic, missing features, placeholders, and a design that had to change.* This release closes every MISSING row in the 431-concept feature register (8 → 0), rebuilds the visual identity, converts the placeholder-heavy surfaces (static Settings, dead analyst button, frozen hero copy, decorative product map, dead-end study cards) into working features, wires the designed-but-unimplemented Codex change queue, expands Codex coverage, and adds in-repo browser automation. Register distribution is now **81 VERIFIED / 159 PARTIAL / 186 SPECIFIED_ONLY / 0 MISSING / 5 BLOCKED**.

## The eight MISSING concepts — implemented, tested, wired

| Concept | Module | What it does | Tests |
|---|---|---|---|
| PROD-008 Notifications | `src/notifications.js` | Local notification centre: review queue, stale Codex records, practice-cycle progress, rank-goal snapshots, idle-practice nudges — computed on-device, dismissible with a persisted 200-id cap, surfaced in a topbar bell and an overview panel. Nothing is sent or fetched. | 5 |
| MOVE-011 Anti-passive | `src/movement-programmes.js` | "Anti-passive initiative": three sessions over existing deterministic simulator challenges; a session only completes when every self-review checkpoint is confirmed ("I never held a full stop longer than two seconds…"). | 5 |
| MOVE-013 Edgeguard | `src/movement-programmes.js` | "Edgeguard & stage return": Stage Return → Wall Return variation → written stage-space review; movement-only boundary stated in the UI. | (shared) |
| TRN-019 Scenario replay | `src/scenario-recording.js` | Every scenario submission is recorded as an ordered step list (prompt, your call, evaluation, outcome) with a step-through replay panel and an attempt-history summary; fail-closed portable parse; 100-attempt cap. | 6 |
| PRO-005 Technique library | `src/technique-library.js` | Sourced, qualitative catalogue: 12 seed entries (movement, neutral, defence, offstage, weapon play, training tools) each carrying source kind/title/URL/checked date; user entries are hypothesis-labelled unless sourced; a validator rejects frame counts, damage numbers and combo-truth claims; search, category filters, add form, JSON export. | 5 |
| SIM-006 Debug overlay | `src/movement-debug.js` | Opt-in canvas overlay in the Movement Simulator: frame counter, grounded state, position, velocity, jump/dash counters and the model signature, labelled "Forge approximation — not game telemetry". | 3 |
| QA-005 Perf budgets | `scripts/perf_budget.mjs` | Byte budgets (shell, engine, styles, dist total) enforced by `npm run check:budget`; a test runs the check and fails on breach. The first run caught real growth and the budget is now part of the release gate. | 2 |
| QA-009 Feature flags | `src/feature-flags.js` | localStorage-backed flags with defaults and fail-closed parsing; live toggles in Settings; unknown keys dropped; a test asserts honesty boundaries are never flag-gated. | 4 |

Also new: `src/codex-change-queue.js` (4 tests) — the knowledge-review store's editorial decisions (mark reviewed / flag / imported entries / new techniques) now enqueue explicit change suggestions surfaced in a Codex "Editorial bridge" panel; applying one is a human act and the queue never rewrites sourced records itself.

## Placeholders and incomplete work — closed

- **`renderStats()` boot TypeError** (`#stat-score` dangling selector): every metric selector is null-guarded; progress rendering runs on every boot again.
- **Settings & privacy** was 100% static with decorative OFF chips: now a functional hub — workspace flags, storage facts (`N forge.* stores, ≈ KiB`), one-click JSON export of every local store, confirmed wipe with reload, and the fail-closed analyst-bridge contract.
- **"Ask AI analyst"** was permanently dead in the browser build: hidden while no `FORGE_AI_API_KEY` is configured (title tooltip explains activation); Settings states the same condition.
- **Command centre** hero copy was frozen v4 release text: now generated from live local stats. The seven static marketing cards are replaced by a data-driven six-system strip (`SYSTEM_STATUS_ROWS`) and an honest release lane; a new "Local reminders" panel shows real computed notices.
- **Training-lens cards** were dead ends with AVAILABLE badges: each now deep-links into the technique library's matching category filter.
- **Codex + Knowledge counts** are computed, not hard-coded HTML.
- **Scenario lab** shows the recorded-attempts panel (TRN-019) instead of a decorative arena illustration being the only "visual".

## Design change — "Aurora Glass"

The ember-on-charcoal identity was replaced wholesale at the token layer:

- Deep-space navy base (`#05070d`) with cyan/indigo ambient glows; glass panels (`rgba` surfaces + blur) with cool top-edge highlights.
- Primary accent is a cyan→indigo gradient (`--ember-gradient: #22d3ee → #818cf8`) applied to CTAs, active nav, focus states, brand mark and the h1 gradient text; every legacy ember hotspot in the shell, component library and module stylesheets was re-pointed to the new palette (zero hardcoded ember values remain).
- New components styled for v5: notification bell + panel, settings hub with animated flag toggles, technique cards, programme cards with checkpoint lists, attempt-replay panel, attempt summary stats, Codex change queue, system-strip cards, debug-overlay toggle.
- All existing module stylesheets (replay viewer, competitive, academy, movement simulator, …) consume the same tokens, so the re-theme propagated without breaking their layout contracts; reduced-motion and responsive rules carry over.

## Infrastructure and automation

- **In-repo browser automation (W4):** `scripts/e2e.mjs` + `npm run e2e` — headless Chromium drives all 15 views plus the feature journeys (scenario attempt recording, technique search, programme checkpoint gating, flag persistence, settings hub) and, when a replay is supplied, the full real-replay leg (import → `FORMAT 271 · CHECKSUM VERIFIED` → stage lanes → playback → annotation).
- **Codex coverage:** 30 → 36 sourced records (Strikeout, Brawl of the Week, Custom Online rooms, cross-play, lore frame, event titles) mirrored from the workspace's dated wiki research snapshot; still zero frame/damage claims.
- Version 5.0.0 across the shell title, `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and the twelve version-pinned UI contract tests.

## Explicitly not included (unchanged boundaries)

- The stage and debug overlay draw recorded input state — **not** positions, hitboxes, damage, attacks or rendered gameplay.
- The technique library records no frame data, damage or combo truth; those require the Codex evidence bar.
- Notifications are local-only; there is no push service, no background scheduler and no telemetry.
- v2.10.0 "Interactive Training Arena" remains reserved (documented-but-unverified; no source supplied).
- The five BLOCKED replay-analytics concepts remain out of scope — input-only replay data cannot support them.
- Tournament/team workspaces (R4) and the curriculum engine (R3) remain the declared next phases.

## Evidence

- Automated suite: **460 tests — 459 passed, 0 failed, 1 skipped** (the optional real-replay fixture test without `FORGE_REPLAY_SAMPLE`). Re-run 2026-11-08.
- Real-sample gate: `FORGE_REPLAY_SAMPLE="[11.00] SmallWasteland (7).replay" npm run test:sample` — **passed** (format 271, checksum 93/93 valid, structural invariants).
- In-repo E2E: `npm run e2e` — **27/27 journeys passed** on 2026-11-08, zero uncaught page errors, including the real-replay leg (`[11.00] SmallWasteland (7).replay`).
- Performance budgets: `npm run check:budget` — **all budgets respected** (shell 140.5/214.8 KiB, engine 392.0/429.7 KiB, styles 108.5/117.2 KiB, shell-css, dist total).
- Production build: **passed**.
- Feature register: 8 MISSING rows re-statused to VERIFIED with source/test/E2E evidence paths in the same change (`docs/concept-register/CONCEPT_REGISTER_431.csv|json`).
