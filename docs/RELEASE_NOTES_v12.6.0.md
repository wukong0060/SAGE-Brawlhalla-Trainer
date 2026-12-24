# RELEASE NOTES — v12.6.0 "Artwork Exact" (SAGE FORGE)

**Date:** 2026-11-25 · **Over:** 12.5.0 Hattori Deck · **Chosen file:** `SAGE FORGE AI Coach Interface.png` (the customer's approved interface artwork, selected this round as the single file to completely transform the project around)

## The order this release executes

The customer picked the interface artwork as the transformation spec and had already ordered, in capitals: *"make the project look exactly like the project or dashboard in the picture."* v12.5.0 rebuilt the coach page as artwork components; 12.6.0 finishes the **shell** — sidebar, topbar, landing behaviour and fold — to the same artwork, with every element wired to the real engines and the honesty boundary untouched.

## Shell changes

1. **Sidebar = the artwork's eight entries, in artwork order:** Home · AI Coach · Replay Theater · Analytics · Device Intelligence · Research Foundry · Ghost Studio · Frame Academy. No `01–09` numbering, no `DESTINATIONS` header, no status chips (`ON`, `GROWING`) — the artwork's clean icon+label list. The 壽 brand lockup, the FORGE Core card (opens the real R4 workspace) and the honest ecosystem footer stay, as in the artwork.
2. **Device Intelligence / Ghost Studio / Frame Academy are real deep links.** `navigate()` maps them to `forge:open-r4` with `tab: "system-hub" | "ghost-study" | "frame-academy"` — the artwork's sidebar opens the actual System Hub (device report, capability health, backup), Ghost Study and Frame Academy React pages. No dead nav entries.
3. **Home is the artwork landing.** Boot lands on the coach workspace (`view-ai`, `navigate("home")` at boot, `body[data-forge-view="ai"]` so the R4 floating coach rests). `Home` is a nav alias of the AI Coach section; highlight follows the clicked entry. The nine-destination registry (`DESTINATIONS`), all engines and all stores are unchanged; the briefing deck ships on intact as the **Coach Deck** directory destination, and a one-line sidebar note points to the Modules grid + Ctrl K directory for everything else.
4. **Topbar = the artwork line-up:** "Brawlhalla • Pro Coach" + **Connected / Offline pill** (green/red dot) + **v12.6.0 chip** + reminders bell + settings gear. The pill is a real health check with one honest meaning — the local Forge server's reachability — and its tooltip says the provider state is reported separately by the coach chip (the 12.3.0 two-checks contract survives, split across the two honest surfaces). Breadcrumb system/section chips remain in the DOM `hidden` so tooling contracts keep their data.
5. **Removed chrome, kept features:** R4 launch chip → Shift+R / FORGE Core card / coach deep links; Intro tour chip → command-palette footer button (and first-run auto-launch); "Jump to anything" chip → Ctrl K + the coach More tile; "Help & privacy" chip → the gear. The artwork's window controls are delivered by the native Tauri title bar — no fake in-page buttons (dead UI in the browser, duplicated chrome on desktop).

## Coach page fold (artwork exact at 1366×768)

- Skeleton reordered: welcome card → route note → conversation → **quick actions** → **composer** → powered-by line; context chips and the analyst/debrief/clear row sit below as secondary state.
- The pre-seeded greeting bubble is gone; the at-rest conversation is **one honest compact line** (scope, route labelling, the `help` command). The artwork's fold — welcome card, four quick actions, composer — is reachable without scrolling.
- Composer rebuilt as the artwork's bordered card: placeholder **"Ask me anything about Brawlhalla…"** (enforced in every non-disabled route state), three real shortcut tools (import replay / data player / pattern analysis) bottom-left, purple send bottom-right.
- First quick action carries the artboard's featured border; Training Focus gains the artwork's **Your Progress** head over the honest contract-completeness ring and checklist; the hero band grows to the artwork's key-art height.

## Honest boundaries (unchanged, test-enforced)

- The artwork's sample data — Seiten Taisei, Gold IV, 68% win rate, 68W-32L, +2.3%, "Upgrade to Pro" — remains **sample data in the customer's picture**, never implemented. Every slot binds to real local stores and prints honest empty states (`tests/artwork-exact-shell.test.js`, `tests/coach-deck-artboard.test.js`, `tests/ui-ai-honesty.test.js`).
- The Connected pill never claims AI readiness; the coach chip and route note carry the provider truth.

## Tooling fixed along the way

- E2E rewritten to the real user paths (nav / Ctrl K palette / gear / destination tabs); its R4 journey enters through the FORGE Core card; headless chromium gets `--disable-dev-shm-usage` (sandbox runs stopped cascade-crashing).
- The dashboard roadmap strip — stale at "12.3 · CURRENT", missing 12.4/12.5 — now carries the full shipped trail through "12.6 · CURRENT".
- A raw `&nbsp;` and a CSS-overridden `hidden` chip in the new shell markup were caught by the 1366×768 visual pass and fixed.

## Validation (2026-11-25)

- **970 Node tests — 969 pass / 0 fail / 1 skip**, including the new `tests/artwork-exact-shell.test.js` (10 checks pinning sidebar order, R4 deep links, artwork landing, topbar line-up, composer card, featured quick action, no hardcoded sample data).
- **72/72 E2E journeys**, zero uncaught page errors across 22 views.
- Build green; all seven performance budgets respected (dist total 5845.2 / 6054.7 KiB).
- 1366×768 visual verification against the artwork: `download/sage-forge-v126-home-artwork-1366.png` (Home) and `download/sage-forge-v126-deck-1366.png` (Coach Deck via the directory).
- Released through `scripts/package_release.mjs` (the only release channel) with the sha256 sidecar.
