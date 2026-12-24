# Release Notes — SAGE FORGE 9.2.0 (2026-11-13)

## Theme: Blueprint D — Offstage Control & Research Intelligence

The next batch of the master prompt's feature catalog ships as three provenance-printed study engines: the **Edgeguard & Ledge-Control Lab** (Blueprint D Module 1), the **Weapon-Throw & Unarmed Conversion Lab** (Module 2), and the **Multi-Source Research & Patch Intelligence Hub** (Module 3, offline shell index + Python sidecar mirror). The nine destinations, every store/contract, and the fail-closed discipline are untouched. Register unchanged this cycle: **156 VERIFIED / 128 PARTIAL / 157 SPECIFIED_ONLY / 0 MISSING / 5 BLOCKED** (446 rows) — the new capability rows (EDGE-*, WTH-*, RES-*) land as VERIFIED with evidence in the next register sync; no status was inflated silently.

## 1. Edgeguard & Ledge-Control Lab — `src/edgeguard-engine.js` + R4 tab 11

- **Four documented ledge states** (`wall-stall`, `high-double-jump`, `ledge-hop-aerial`, `open-side-low`) with qualitative cover families and per-state risk notes — community-referenced (Tier 3 wiki), never framed data.
- **Wall-slip countdown model**: a *qualitative stage model* of the community-documented exclamation sequence (clean → warned → critical → jump revoked → dodge revoked). The wiki publishes no exact counter, so none is invented — the model says so on-panel and clamps instead of guessing past the last stage.
- **15 weapon edgeguard gameplans**: stance (hold/zone/carry), offstage risk tier 1–5, and per-state coverage notes for every weapon; each plan carries the full provenance record (`sourceKind: "community-referenced"`, checked 2026-11-07, 90-day horizon, `awaitingValidation: true`).
- **Seeded ledge-trap training matrix**: 8 deterministic reps cycling the four states per weapon (`mulberry32`, same seed = same cycle, printed).
- **Two-role offstage gauntlet** (simulator scenario generator): Role A — the Edgeguarder denies a bot respawning offstage at a seeded HUD damage band (110–160%) with a seeded recovery habit from the four families; Role B — the Recoverer starts deep in the corner with exactly **1 jump + 1 recovery + 1 dodge** against a seeded trap coverage. Both roles print their objective, fail condition (reverse-edgeguard over-commit), the Forge-sandbox note ("Forge 60 Hz sandbox… Not game telemetry") and the explicit **no bot-label equivalence with native Training AI** disclaimer.
- Fail-closed: unknown weapons/roles throw typed errors; `validateEdgeguardEngine()` enforces determinism, the 4-state invariant and the 1+1+1 recoverer resources at import.

## 2. Weapon-Throw & Unarmed Conversion Lab — `src/weapon-throw.js` + R4 tab 12

- **The documented modifier trio, exactly**: standard 1.0×, hammer 0.85× (slower/heavier arc), spear 1.10× (faster/linear) — `classifyWeaponThrowProfile()` maps all 15 weapons (hammer → heavy, spear → linear, everything else standard) and fails closed on unknown ids.
- **The documented windows, exactly**: 2-bounce active hitbox limit, 11-frame self-pickup window, 10-frame fadeout (model total 21) — rendered as a per-frame lifecycle strip with the four phases printed (active / pickup-closing / fadeout / despawned-after-21).
- **Trajectory comparison**: pure-math arc study model at 60 Hz in arbitrary units — hammer travels slower, spear faster than standard, charge pushes further. Labelled "study units… plot-only, not game telemetry, no hitbox truth" on-panel and in the data.
- **Charge ramp**: direction-only (more charge → faster/heavier, wiki-documented); magnitudes are a labelled bounded approximation, never presented as game values.
- **Throw → unarmed rhythm drill**: the community-documented **~15f** follow-up window is treated as a *target window, not a guarantee* (`FOLLOWUP_HITSTUN_MODEL.frames === "~15"`, `qualitative: true`), with a 4-step 60 Hz plan and early/on-time/late bands.
- **Setup catalog**: the four documented families (up-throw recovery cover, down-throw confirms, slow-throw ledge wall, platform bounce & weapon-starve control) — each with the "Verify in Training Mode" procedure attached.
- **Patch 11.00 three-zone spawn rules**: sourced to the official patch notes (`sourceKind: "official-notes"`, 30-day horizon); the zone geometry is explicitly a qualitative study rendering, not a coordinate table.
- Regression-enforced honesty: the validator bans attack-frame and damage patterns from the serialized engine; the only numbers allowed are the documented trio + windows + ~15f target.

## 3. Research & Patch Intelligence Hub — `src/research-hub.js` + R4 tab 13 + `backend/research_engine.py`

- **The 5-tier trust hierarchy from RESEARCH_SOURCES.md, enforced in code**: Tier 1 official, Tier 2 in-game verified, Tier 3 community wiki, Tier 4 engineering reference, Tier 5 user/AI — with per-tier default review horizons (30/90/90/180/0 days).
- **Fail-closed record store**: every record validated on the way in (tier 1–5, HTTPS-only source URLs, strict YYYY-MM-DD calendar dates — "2026-13-01" rollovers are rejected). 7 seed records sourced from the repo's own source register (dash-jump window, gravity cancel, throw modifiers, the official Patch 11.00 record, replay format docs, dodge i-frame wording, wall-slip sequence). Nothing invented.
- **Staleness flags**: `checkedDate + reviewHorizonDays < today` → STALE badge; without a reference date the flag is an honest `null`, never a guess.
- **Deterministic cross-source synthesis** (offline, no model needed): groups matches by tier, cites every line with its `[Tier N …]` tag, flags stale rows, names the gaps (Tier 2 = "verify in Training Mode before relying", Tier 5 = "connect the optional sidecar"), and suggests a Training-Lab drill preset. Tier tags are never merged; empty matches produce an explicit "nothing is invented" answer. Search uses whole-token scoring with a stopword list — substring hits ("all" inside "wall") cannot fabricate matches.
- **Python mirror (`backend/research_engine.py`)**: Pydantic `ResearchRecord`, SQLite FTS5 index (token-scoring fallback), the same tier/staleness/synthesis contracts; new sidecar routes `GET /api/research/tiers`, `POST /api/research/query`, `POST /api/research/synthesize`. The GLM layer adds a **separately-labelled Tier 5 interpretation only when `ZAI_API_KEY` is configured**; the reply must carry a `[Tier` citation tag and pass the anti-hallucination guardrail or it is *visibly discarded with reasons*. Without a provider the route reports the rejection reason honestly and the deterministic synthesis above is unaffected. Nothing is auto-written to evidence stores.
- **UI (R4 tab 13)**: tier legend with click-to-filter, live search with STALE badges, the synthesis card, and an honest sidecar status line (`SIDECAR INDEX LIVE (n records · sqlite-fts5)` vs `SIDECAR NOT RUNNING — OFFLINE INDEX ACTIVE`).

## 4. Wiring & packaging

- R4 workspace rail: 10 → **13 destinations** (11 Edgeguard Lab, 12 Weapon-Throw Lab, 13 Research Hub); three new E2E journeys exercise all three tabs (matrix + role toggle, modifier trio + lifecycle strip + provenance, tier legend + search + synthesis + honest sidecar state).
- Dashboard release lane + roadmap card updated to 9.2 · SHIPPED "Offstage Control & Research".
- Version 9.2.0 across `index.html` (title, patch pill, deck chip, release label, footer), `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `backend/main.py` (`BACKEND_VERSION`), `src/app.js` (`APP_VERSION` + lane copy), and 36 version-pinned contract assertions across 14 test files (escaped-regex pass included; the 127.0.0.1 guard re-applied). Historical feature labels ("Runtime performance (v9.1.0)", "Stance-derived study physics (v9.1.0)") intentionally keep their birth versions.

## 5. Validation (2026-11-13)

- **667 tests — 666 passed, 0 failed, 1 skipped** (29 new: 9 edgeguard, 11 weapon-throw, 9 research-hub).
- **58 pytest backend** (8 new research-engine tests: tier hierarchy, fail-closed records, FTS5/token search, staleness, tier-tagged deterministic synthesis, no-invention empty answers).
- **51/51 E2E journeys** (3 new) with zero uncaught page errors.
- Build passed; performance budgets respected (shell-html 162.4/253.9 KiB · atlas-assets 2164.2/2343.8 KiB · app-engine 419.5/429.7 KiB · styles 116.1/117.2 KiB · shell-css 30.1/58.6 KiB · ui-layer 496.0/1367.2 KiB · dist-total 4788.2/5761.7 KiB — the three new React chunks add ~53 KiB raw).
- Release gate: `node scripts/package_release.mjs` (stage → zip → sha256 → clean-extract install/test/build/budget).
