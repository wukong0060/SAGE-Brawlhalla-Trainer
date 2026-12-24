# RELEASE NOTES — SAGE FORGE v15.0.0 "Dodge Intelligence & Live Training"

**Released:** 2026-11-26 · **Baseline patch:** Brawlhalla 11.01 (released 2026-11-18; balance baseline 11.00) · **Previous:** 14.0.0 Six Pillars & The Chosen Path

## The customer order this release executes

"DODGE INTELLIGENCE & INPUT ACCURACY SYSTEM" + "LIVE BRAWLHALLA TRAINING INTELLIGENCE EXPANSION" + "NATIVE CHOSEN BOT INTEGRATION DIRECTIVE" + the v15 surface orders (multi-language: Python / C# / JS / Lua; Brawlhalla assets for all art; collapsible taskbar; zero AI-hint text on screen).

## 1 · Dodge Intelligence workspace (Training Dojo, 17th R4 destination)

Nine working panels over pure, tested engines — no placeholders:

- **Live Dodge Monitor** — `DodgeRecognitionEngine` with two kept-apart evidence tiers: input-derived (dodge-button presses + held movement keys, decoded by the production `decodeInputState`) and frame-evidence (motion-energy bursts over capture sequences). Full directive vocabulary (spot / directional air / toward / away / up / down / diagonal / chase / none / unknown). Ambiguous windows stay unknown; every event carries the full identity block (event id, session, match, timestamps, start/end estimates, frame refs, detector version, confidence, verification state). Paste real replay-export samples, run the labelled fixture stream, export events JSON.
- **Opponent Dodge Profile** — recency-weighted (half-life decay, no history discarded) context profiles over the seven directive contexts + general; drift detection; evidence-linked predictions with a two-valued confidence vocabulary and a sample floor; one-click corrections that exclude (never delete) misclassified events.
- **Hard Read Coach** — plans a commit only after the attack descriptor's explicitly-declared coverage axes verify against the predicted direction; frame fields echoed only when supplied; outcomes tracked with misses kept visible.
- **Soft Read Coach** — requires ≥2 plausible options (it refuses to relabel a hard read), ranks candidates by option coverage then lowest declared recovery, and always lists what stays uncovered.
- **Reaction / Prediction / Execution labs** — trials built from real recognition events; reaction delays carry the evidence-resolution floor; prediction calibration is Brier-scored with certainty claims tracked, never rewarded; execution grading counts only real events (a press with no event stays state-4 unverified; a press inside the cooldown is a game-state restriction).
- **Input Accuracy Lab** — consent-gated observation scoped to the configured game controls; out-of-scope keys dropped and counted, never stored; the 16-code diagnosis catalogue with the five-category decision tree (decision / execution / input-delivery / game-state / unverified) and four kept-apart evidence states; privacy report on stop.
- **Personal Defensive Profile** — per-session distributions, repetition streaks, unnecessary-dodge counts, availability awareness and the success-vs-good-decision split, with historical comparison that refuses to judge from a single match.
- **Hattori cards** — seven rate-limited live card kinds (min interval, per-minute cap, per-kind cooldown, quiet mode) plus the post-match digest that names ONE improvement focus.

## 2 · Live Companion repaired and upgraded

- **The coordinate bug fixed:** the sampler read cropped zone buffers with full-frame dimensions. `collectZoneSignatures()` makes the full frame the single coordinate source and fails loudly if buffer and dimensions ever disagree — pinned by synthetic-buffer regression tests.
- **A REAL region-selection editor:** drag to move, corner handles to resize, arrow-key nudge (Shift = bigger step) — the "draggable" claim is now true and tested.
- **Adaptive capture pipeline:** quality tiers with hysteresis, queue + backpressure (drops counted, oldest-first), interruption recovery with marked gaps and a grace window, and the displayed capture rate is the MEASURED one.
- **Session debriefs** persisted (bounded to 20) with confirmed events, uncertainty flags and previous-session comparison.

## 3 · Chosen Path v15 layer (course engine untouched)

- **Five-stage spine** with the Medium foundation default placement: Medium foundation → Hard consistency → Extreme adaptation → Chosen familiarisation → Chosen capstone (the last two being the existing Chosen gate's two phases — no second course, IDs `forge-course-chosen-bot-mastery` and `tech-bot-ladder` preserved).
- **Requested / confirmed / verified difficulty triad** keyed by attempt; requested is never displayed as applied; verified needs a genuinely strong source.
- **Lower-stage selection never erases progress;** losing streaks trigger SUPPORT, never locks (tests pin that attempts stay openable after any streak).
- **BrawlhallaRuntimeBridge:** JS state machine (not-installed / not-running / launching / running / closed / error) + native Tauri commands (install detection incl. registry Steam path, path validation, launch, tasklist process polling — all stdlib, no memory reads/injection) + the explicit capability note: the bridge can never pick the bot difficulty for you.
- **Evidence provider:** four honest evidence kinds, immutable provenance with append-only amendments, attempt links in the Attempt Desk ref shape, and the five clean-win evidence statuses (unknown hit counts stay incomplete/unverified — never zero).
- **Patch compatibility record:** Patch 11.01 baseline (released 2026-11-18, source-checked 2026-11-25) with the Training Mode adapter boundary — future official changes have an honest place to land and nothing unshipped is claimed.

## 4 · The v15 surface orders

- **No AI-hint text on screen:** every "AI-generated interpretation" label removed from coach-view, the shell, the orb and the tour; the retired generated art is archived with provenance and renders nowhere (contract test pins both directions).
- **Official Brawlhalla artwork** on the coach hero band (roster-group), the welcome avatar, the player card and the Hattori orb (official Hattori portrait), attribution on-panel.
- **Collapsible bottom taskbar:** recent-workspace dock, collapses to a slim rail, persisted in `forge.taskbar.v1` (backup-registered).
- **Stale text sweep:** "268–271" strings corrected to the real 268–272 decode range in the onboarding tour and replay-quality panel.

## 5 · The four-language lane

- **JavaScript** — the nine engines/services above.
- **Python** — `backend/dodge_intelligence.py` (Node-twin): labelled-dataset validator, detector scorer, recency profiles, and the **Training Room calibration tuner** that names the exact gate + parameter that feels off with a proposal (routes `/dodge/dataset/validate`, `/dodge/detector/score`, `/dodge/profile/summary`, `/dodge/calibration/suggest`).
- **Lua** — ForgeScript SDK 1.1.0: the dodge-habit rules example (weighted shares, 5-sample floor, habit warning, certainty disclaimer) executed against the real fengari Lua 5.3 engine in tests.
- **C#** — `native/BrawlhallaProbe`: stdlib .NET 8 console probe (JSON on stdout, same bridge boundary). Owner-built on the Windows host — the sandbox has no dotnet toolchain, and nothing claims otherwise.

## 6 · Real-replay demonstration (measured, not claimed)

`scripts/dodge_replay_demonstration.mjs` decodes the real `[11.00] SmallWasteland (7).replay` (format 271, 72 input samples, 9.2 s span) through the production decoder and recognises **5 dodge events** (3 directional, 2 diagonal) with **precision 1.0 / recall 1.0** against an independent input-side edge count — a decoder/engine agreement check, honestly labelled as proving button presses, not animations. Evidence JSON: `download/dodge-replay-demonstration-v15.json`. The `[11.01] MishimaDojo.replay` fixture is absent from this sandbox and is reported `present: false` — nothing invented in its place.

## Gates (exact, this session)

- `npm test` → **1153 tests: 1152 pass / 0 fail / 1 skipped** (the pinned Windows/Tauri desktop-config case). Up from 1021 at v14.
- `python3 -m pytest backend/tests -q` → **76 passed** (67 baseline + 9 new).
- `npm run e2e` → **77/77 journeys, zero uncaught page errors** (up from 72; +dodge panels, +taskbar, +companion honest states).
- `npm run build` → succeeded (DodgeIntelligencePage lazy chunk: 111 KiB raw / 29 KiB gzip).
- `node scripts/perf_budget.mjs` → all eight budgets respected (app-engine and dist-total raised with recorded justification).
- Visual evidence (1366×768, live chromium): `sage-forge-v150-coach-official-art-1366.png`, `sage-forge-v150-dodge-intelligence-1366.png`, `sage-forge-v150-input-accuracy-lab-1366.png`, `sage-forge-v150-live-companion-1366.png`, `sage-forge-v150-taskbar-expanded-1366.png`, `sage-forge-v150-chosen-path-1366.png`.

## New / changed files

**New engines:** `src/dodge-intelligence.js`, `src/dodge-reads.js`, `src/dodge-labs.js`, `src/input-accuracy.js`, `src/live-capture.js`, `src/dodge-coaching.js`, `src/brawlhalla-runtime-bridge.js`, `src/evidence-provider.js`, `src/chosen-placement.js`, `src/patch-compatibility.js`.
**New UI:** `src/ui/pages/DodgeIntelligencePage.jsx`.
**New native/multi-language:** `src-tauri/src/main.rs` (bridge commands), `native/BrawlhallaProbe/{BrawlhallaProbe.cs,BrawlhallaProbe.csproj,build.ps1,README.md}`, `backend/dodge_intelligence.py`, `scripts/dodge_replay_demonstration.mjs`, `scripts/visual_check_v150.mjs`, `scripts/bump_15_0_0.py`.
**New tests:** `tests/dodge-intelligence.test.js`, `tests/dodge-reads-labs.test.js`, `tests/input-accuracy.test.js`, `tests/live-capture-companion.test.js`, `tests/dodge-support.test.js` + `backend/tests/test_dodge_intelligence.py`.
**Changed:** `src/live-companion.js`, `src/ui/pages/LiveCompanionPage.jsx`, `src/app.js` (taskbar, nav, banner), `src/ui/components/R4Workspace.jsx`, `src/ui/components/HattoriOrb.jsx`, `src/coach-view.js`, `src/replay-quality.js`, `src/workspace-backup.js` (62 keys), `src/forge-script-sdk.js`, `index.html`, `src/remaster.css`, `src/ui/styles/forge-ui.css`, `docs/ASSET_SOURCES.json`, `scripts/perf-budget.config.json`, `backend/main.py`, and the shell/test version pins (28 files via `scripts/bump_15_0_0.py`).

## Honest boundaries (unchanged and re-asserted)

Input-derived recognition proves button presses, never animations; frame-tier recognition only runs on user-authorised capture; the bridge never picks a difficulty; FORGE never downloads, invents or injects opponents into the native Chosen AI; Mimic/Mirror stay native Training Mode behaviours; replay parsing never claims positions, hit counts, damage or results; no game-memory reading, DLL injection, packet manipulation or input injection anywhere.
