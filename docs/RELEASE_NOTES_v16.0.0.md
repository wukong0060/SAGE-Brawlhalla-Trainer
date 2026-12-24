# RELEASE NOTES — SAGE FORGE v16.0.0 "Visual Remaster"

**Released:** 2026-11-27 · **Baseline patch:** Brawlhalla 11.01 (released 2026-11-18; balance baseline 11.00) · **Previous:** 15.0.0 Dodge Intelligence & Live Training

## The customer order this release executes

The **SAGE FORGE — Visual Reference and App-Wide Redesign Guide**: reproduce the target concept's shell composition and visual system closely, apply the same component system and visual grammar across the whole app, use original or licensed artwork only, never copy the reference screenshot's illustrative numbers into the product, and keep every page's purpose, primary action, data provenance, honest states, contextual navigation, keyboard access and tests.

## 1 · Original SAGE artwork on the two hero surfaces

- The coach hero band and the Training Focus card now render **original SAGE artwork created for this project** — `sage-hero-violet-moon.webp` (wide dark-fantasy violet-blue banner: hooded swordsman beneath a giant violet moon, left sky kept clear for the motto) and `sage-focus-drill.webp` (training-ground key art: warrior in a focused stance, violet blade energy). Both are original compositions — no game or franchise artwork copied — with rights and provenance recorded in `docs/ASSET_SOURCES.json` (`sageOriginalArtwork`) and an on-panel provenance line on the focus card. The previous official roster banner stays on disk for its reference uses; the retired v12.4 generated files still render nowhere (contract-pinned).
- The hero band's crop and overlay were tuned so the artwork reads at 1366×768 (`object-position: center 42%`, opacity 0.82, lighter right-side wash) while the motto keeps its contrast.

## 2 · The violet/cyan identity made strict

- The identity gradient is **strictly violet → cyan** (`#8B5CF6 → #6E58F2 → #4CC9F0`): the decorative gold stop is gone from `--ember-gradient`, the aurora line, and the page background's bottom wash (now cyan). Gold remains reserved for genuine rank/award/warning semantics (`--gold` tokens, rank labels, warning flags, matrix intensity bands).
- The three decorative cyan+gold gradients (deck today-bar, Valhallan featured panels, the roadmap current-row wash) are converted to cyan+violet.
- Body typography pinned at 14px/1.55 — the guide's "do not shrink typography to fit extra cards" is a contract now.

## 3 · The target's dashboard patterns completed

- **Quick Actions** moved into the target's violet-tinted container with the "Quick Actions / Each one runs a real workspace workflow" label row; the four tiles keep their real workflow wiring and the featured first tile.
- **Forge Modules** keeps the target's 2×3 launchpad grid (Analysis, Training, Research, Replay, Device, More) — every tile routes into a real workspace, "More" opens the Ctrl K directory.
- **Your Stats / Recent Activity / Current Training Focus** keep the honest data contract: real persisted values or explicit empty states; the illustrative reference numbers (Gold IV, 68% win rate, 68W–32L, +2.3%, 72% progress, "Seiten Taisei") are now **test-banned** from the product (`tests/v16-visual-remaster.test.js`).
- **Window controls:** the desktop build ships native OS window decorations (Tauri window frame); the in-app shell deliberately does not duplicate the OS title bar's controls — "where supported" is satisfied by the native frame, recorded as a decision.

## 4 · The page contract, enforced in the browser

- A new permanent E2E journey walks **all 30 sidebar destinations** and asserts each lands on a real ACTIVE surface with a visible identity (page heading / hero band / deck greeting) and at least one live affordance. R4 deep-link destinations (Device Intelligence, Ghost Studio, Frame Academy, Dodge Intelligence) are checked through the workspace header.
- A new unit suite (`tests/v16-visual-remaster.test.js`, 9 tests) pins: the violet→cyan-only identity gradient, the converted decorative gradients, the two original artwork files with their manifest entries, the banned illustrative numbers, the quick-action container, the one-global-navigation rule (the six-pillar sidebar + page-local dest-tabs), the 14px body, the destination→surface resolution contract (view sections + R4 deep-links + the Home→Coach alias), and the module launchpad's wiring.
- The static page-contract audit (`scripts/page_contract_audit.py`) checked every view section for identity / purpose / primary action / provenance; every destination carries provenance wording (the audit's narrower first pass was over-strict — the browser journey is the enforcement).

## 5 · Release engineering

- Version moved **only** via `scripts/bump_16_0_0.py` (package.json, tauri.conf.json, Cargo.toml, index.html ×5 pins, app.js APP_VERSION + the release-lane banner, test pins incl. the unescaped title-pin regexes and the SDK fixture). The roadmap strip's 15.0 row reads SHIPPED and the 16.0 row is CURRENT.
- The release-lane banner on the R4 dashboard now describes the Visual Remaster.

## Gates (exact, this session)

- `npm test` → **1162 tests: 1161 pass / 0 fail / 1 skipped** (the pinned Windows/Tauri desktop-config case). Up from 1153 at v15.
- `python3 -m pytest backend/tests -q` → **76 passed**.
- `npm run e2e` → **79/79 journeys, zero uncaught page errors** (up from 77; +the page-contract journey over 30 destinations, +the v16 surfaces journey).
- `npm run build` → succeeded; `node scripts/perf_budget.mjs` → all eight budget lines `[ok]` (dist-total 6700.8 / 6738.3 KiB — the two new artwork files fit inside the v15 baseline).
- Visual evidence (1366×768, live chromium, overflow probe "no horizontal overflow"): `download/sage-forge-v160-coach-remaster-1366.png`, `sage-forge-v160-training-focus-1366.png`, `sage-forge-v160-deck-1366.png`, `sage-forge-v160-chosen-path-1366.png`, `sage-forge-v160-dodge-intelligence-1366.png`, `sage-forge-v160-settings-1366.png`.
- Release produced through `scripts/package_release.mjs` (the only release channel) with its SHA-256 sidecar.

## Preserved (verified unchanged in behaviour)

The six-pillar sidebar and all 30 destinations, the single Hattori conversation, the Chosen Path course and its Attempt Desk provenance gates, the Dodge Intelligence nine panels and engines, the Live Companion pipeline, the replay honesty boundaries (input-only, formats 268–272), the ForgeScript sandbox, the native launcher assets, every pre-existing E2E journey, and the five BLOCKED replay concepts (data-fact boundaries — nothing fabricated to unblock them).
