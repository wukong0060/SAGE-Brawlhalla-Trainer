# RELEASE NOTES — SAGE FORGE v12.2.0

**Date:** 2026-11-24 · **Codename:** "Honest Wire" · **Scope:** the v12 handoff-pack customer review's ordered fix list (P0 → P2) executed in full, then milestone **M-A** — all through the standing release gate.

## 1. Why this release exists

The 2026-11-24 customer review of the v12 handoff pack found five live, code-resolvable defects and one stalled roadmap milestone, and ordered them P0 → P3. This release executes that list in order, adds its own regression tests for every fix, and ships the previously gated M-A (legend gameplan lines into the Training Director's one-focus flow). **M-B (SAGE Workout) and M-C (consent bridge) remain gated** — no second product was created.

## 2. P0 — Provider contract (one voice of truth for model + key)

- **One canonical model default:** `glm-5.3-flash` on **both** engines (`src/ai-provider.js` `AI_PROVIDER_DEFAULTS.model` and `backend/provider.py` `AI_MODEL_DEFAULT`), owner-overridable via `FORGE_AI_MODEL` everywhere. A cross-engine mirror test fails the build if the two defaults ever drift again.
- **One key-resolution order, both engines:** `FORGE_AI_API_KEY` first (canonical), `ZAI_API_KEY` accepted as a **labelled alias** — `resolveApiKey()` in Node, mirrored in Python; when the alias supplied the key, the provider `detail` string says so. `backend/.env.example` lists both in canonical order; the sidecar's 501 setup message names both.
- **Status routes report the real model:** unchanged payloads (`model` field) — but every UI label is now derived from them (see P0-2).
- **New contract doc:** `docs/AI_PROVIDER_CONTRACT.md` — the single tie-breaker, referenced from both engine files.

## 3. P0 — The floating chat is honest (badge route = send route)

- **One send path** (`src/ui/bridge.js aiChatSend`): the floating coach now posts through the *same source class* its badge probe found (sidecar or Node route), with a documented cross-fallback to the other route before the deterministic offline coach. The old hole — a badge that could turn "online" from the Node route while the composer could only reach the sidecar — is closed and test-pinned.
- **No hardcoded model names anywhere in UI source:** badge labels, reply evidence tags and empty-state copy all derive from the payload the route actually returned (`owner-configured-model ONLINE`, or an honest "AI provider ONLINE" when no model is reported). Three test files enforce the absence of model-name literals in `bridge.js` / `FloatingCoachChat.jsx` / `SystemHubPage.jsx`.
- **Guardrail rejections stay visible:** the sidecar `rejected` and Node `invalid` protocol shapes are normalized and still print their reasons verbatim; nothing is silently rewritten.
- **History rides along:** the Node chat path receives the capped, role-normalized conversation (coach → assistant), grounded with the loaded replay summary bundle — and sends no invented `personaMode` (server default applies).

## 4. P1 — Sidecar story resolved: wired, with the desktop scope in writing

- **Frontend wiring exists:** `resolveSidecarBaseAsync()` invokes the Tauri `start_python_sidecar` command once (fail-soft), accepts the shell-provided URL via `window.__FORGE_SIDECAR_BASE__`, validates it is loopback-only (`setSidecarBase`), and falls back to the documented dev port 8000 in the browser. The ephemeral desktop port is no longer dead code.
- **CSP follows the port:** both `server.mjs` and `src-tauri/tauri.conf.json` allow `http://127.0.0.1:* http://localhost:*` for connect-src — the previous pinned-8000 CSP would have blocked the dynamic port the Rust shell actually picks.
- **Window opens at the stated target:** the Tauri window is 1366×768 (was 1440×940), matching the product's stated desktop baseline.
- **Scope in writing:** the installer does **not** bundle Python or the `backend/` tree; on an installed machine the sidecar starts only with a system Python + repo checkout (or a staged `backend/` beside the install dir), otherwise the app says "offline mode". KNOWN_LIMITATIONS boundary 11 states this; installer-level bundling stays the owner's Windows-host milestone (M-D).

## 5. P1 — Governance documents reconciled to the v12 reality

- **ARCHITECTURE.md** rewritten: hybrid React 18/Vite R4 layer + vanilla shell, 16 R4 workspaces, nine destinations, AI route map, provider contract, 884+ tests — replacing the v3.0.0-era "framework-free monolith, 379 tests" text.
- **MASTER_SPEC.md** current-release line set to 12.2.0 with the full 12.x/11.x/… lineage (was stuck at 9.0.0).
- **AGENTS.md** rewritten: the phantom `.agents/skills/` instructions (that tree does not exist) replaced with the real document map; the recovered v1.3/3.1-alpha baselines explicitly archived as historical context; the current fix-list/M-A/M-gating state recorded.
- **KNOWN_LIMITATIONS.md**: the false "no open, code-resolvable limitation remains" sentence replaced by an honest account of what was false, what v12.2.0 fixed, and what genuinely remains.

## 6. P2 — Roster reconciled: 71 legends, Morgwyn synced

- Verified against official sources: **Morgwyn the Dreadknight is the 71st legend**, shipped with **Patch 11.01 on 2026-11-18** (not 11.00 as our own note claimed) — brawlhalla.com patch notes + official wiki infobox.
- **Atlas row added** (`src/atlas-legends-data.js`) from the official infobox: Greatsword & Gauntlets, 5/8/3/6 stats, official stance takeaways, release 11.01 — with the sync provenance comment in the generated file. Live atlas: **613 provenance-gated records** (71 legends + 142 legend-weapon records + the rest unchanged); Morgwyn's stance calculator renders 5 stances from official takeaways.
- **Official portrait** fetched from the wiki, converted to the atlas 292×320 WebP convention (`assets/img/atlas/morgwyn.webp`), provenance row added to `docs/ASSET_SOURCES.json`; **local vector art regenerated** — 71 stand-ins.
- **Every count moved together:** atlas tests (70→71), portrait-asset test, Legend Guide heading (now count-derived), e2e journey (610→613), `forge-core` inventory, companion library entries (BH-026 patch note corrected 11.00→11.01 + "now in the Atlas"; FP-005 count), knowledge-library version string. The composed gameplan layer picked up **LG-171 (Morgwyn)** automatically from the count-derived builder — one gameplan per Atlas legend now 71/71.
- The knowledge library grows 222 → **223 entries**; every companion count in tests is structural and needed no manual pin.

## 7. M-A — Legend gameplans into the Training Director's one-focus flow

- **Structured accessor** (`getLegendGameplan` / `legendGameplanOptions` in `src/companion/knowledge.js`): every Atlas legend resolves (by id, name or LG id) to `{ entryId, legendId, legendName, archetype, weapons[2], lines[4] (verbatim opening/closing doctrine per weapon), statement, doctrine, provenance }`. The compact one-focus statement always fits the recommendation contract's 400-char limit; the verbatim doctrine lines never get truncated.
- **New director rule `"legend-gameplan"`** (`src/training-director.js`), slotted after `user-override` and before `repeated-tendency`: a deliberately chosen doctrine plan outranks the automatic evidence ladder but never the review gate or a hand-pinned focus. The recommendation cites the LG entry as `hypothesis`-kind evidence (doctrine is a testable claim, not a recorded fact), keeps confidence `low`, carries `drillRef: LG-xxx`, and the director state gains `gameplan: { entryId, legendName }`. Malformed selections **warn and fall through** instead of vanishing.
- **Dashboard wiring** (`index.html` + `src/app.js` + `remaster.css`): a compact legend picker + "Run this gameplan today" + "Clear gameplan focus" controls in the Training Director panel; the four verbatim doctrine lines render under the focus when the rule fires.
- **Bonus fix found during the work:** the `user-override` rule had referenced a `safeText` that was never defined — **any object-form override crashed the director** (`ReferenceError` → "Director unavailable") since v1. A local guard now exists and the override path is exercised by tests.
- **Weapon Matrix → matchup doctrine** (`src/builder-ui.js` + `src/companion/ui.js` + app.js dep): a selected pair cell gains a "Matchup doctrine →" bridge that opens the AI Coach destination and asks the companion for the closest **matchup-theory** entries by deterministic keyword search — with an honest "nothing matches, and I will not invent a verdict" fallback. No pair data is fabricated anywhere.
- **Tests:** `tests/director-gameplan.test.js` (9 tests: accessor over all 71 legends, rule order, gate precedence, malformed-input warning, ledger round-trip, static wiring) + updated ladder pin in `tests/training-director.test.js`.
- **Browser proof:** new E2E journey — pin Morgwyn's gameplan on the dashboard → rule `LEGEND-GAMEPLAN` fires with 4 doctrine lines → accept → review → clear → ladder resumes (`ADAPTIVE-FALLBACK`).

## 8. Version + validation (exact, this session)

- 12.2.0 across `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, shell branding (title, patch-pill, deck-chip, footer) and `app.js` `APP_VERSION` via `scripts/bump_12_2_0.py` (quoted pins, escaped regex pins, regex-literal pins, v-prefixed titles; historical annotations deliberately preserved; the `127.0.0.1` trap re-checked).
- **Node suite:** `npm test` → **908 tests — 907 pass / 0 fail / 1 skipped** (the pinned Windows/Tauri desktop-config case; 24 new tests since 12.1.0: provider contract 4, UI honesty 12, M-A gameplan 9 minus 1 absorbed pin update — see `TEST_MATRIX.md`).
- **Python:** `pytest backend/tests` → **58/58**.
- **Browser:** `npm run e2e` → **67/67 journeys** (66 pre-existing + the M-A journey), zero uncaught page errors.
- **Build + budgets:** `npm run build` success; `node scripts/perf_budget.mjs` all seven budget lines `[ok]` (app-engine 428.1/429.7 KiB — within budget).
- **Release gate:** `node scripts/package_release.mjs` passed (stage → zip → sha256 → clean-extract install/test/build/budget).

## 9. What this release does NOT claim

- No SAGE Workout product, no consent bridge, no SAGE Engine package split (M-B/M-C gated; `SPECIFIED_ONLY` by design).
- No Windows/Tauri desktop build or installer (no Rust toolchain in this environment — owner-run gate unchanged).
- No OBS/PresentMon/native-sensor integrations; no AI vision over real video frames; no direct Arise sync.
- The Atlas snapshot body (stages, tiers, glossary) still carries its 2026-11-13 checked date; only the legend roster was re-verified to 71.
