# RELEASE NOTES — SAGE FORGE v12.3.0

**Date:** 2026-11-24 · **Codename:** "One Coach" · **Scope:** the AI Coach Screenshot Design Specification (`FORGE_AI_Coach_Screenshot_Design_Spec.txt` + reference mockups) implemented as a working redesign of the AI Coach destination — one unified conversation, three honest routes, four real quick actions, an evidence-honest right rail and a Training Focus section wired to the Training Director.

## 1. Why this release exists

The owner supplied the AI Coach redesign specification and its reference mockups as the product's design authority: *"these files are what the project should look like."* The spec's core diagnosis matched the angry-customer review of the same screen: the AI Coach destination hosted **two separate chat products** (the Forge AI dock and the Hattori companion panel), each with its own composer, plus a decorative splash image and three static explanation panels. The spec ordered: ONE conversation; Adaptive AI / Offline Mentor / Auto routes; no more than four quick actions, each calling a real workflow; a right rail with only useful, honest context; a Training Focus section connected to the Training Dojo; usable at 1366×768 on modest hardware; and **never invent data** — every figure comes from a real store or prints an honest empty state.

## 2. One conversation (spec §3C)

- `src/coach-view.js` (new) renders the unified workspace into `#forge-ai-dock`: a single message log, a single composer (`#coach-input`), clear speaker identity (**You / Hattori · Offline Mentor / Hattori · AI / Forge server**), expandable evidence (`<details class="coach-evidence">` listing cited library entries with their provenance tiers), an honest empty state (Hattori mascot + "Ask about a match, a decision, a weapon concept, or your next training session.") and the composer fixed at the panel bottom.
- `src/companion/ui.js` is rebuilt as the **coach-tools boards**: identity strip, mascot, trust meter, voice selector, reminder board, memory board, boundary line — **no second composer**. Every line the companion "speaks" (reminders firing, missed-while-closed sweeps, check-ins, memory notices, matchup doctrine) posts into the ONE conversation through an injected sink, queued during boot and flushed in order.
- `src/ai-ui.js` becomes the pure route client (status probe + chat/analyst/debrief POSTs, honest result objects); it renders nothing and is the only module holding the `/api/ai/*` endpoints. The analyst and debrief flows survive unchanged behind the composer (dashboard's director button still opens them via `coachApi.runAnalyst()`).
- Chat history remains memory-only; the workspace-action honesty line (reminders/memory stay on device) sits under the composer.

## 3. Three routes, honestly gated (spec §3B)

- **Adaptive AI** — answers through the configured provider via the local server; the composer is gated with a compact, non-blocking explanation when no provider is configured (Settings path named). Workspace actions (reminders, timers, memory) stay local **in every route**.
- **Offline Mentor** — the deterministic companion engine; **never disabled by a missing provider**.
- **Auto** (default) — coaching intents and workspace actions answer offline; an open question the provenance-tagged library cannot answer is escalated to the configured provider with an explicit "the offline library had no cited answer — asking your configured provider next" note.
- Every reply is labelled with the route that produced it; the route note under the selector states the current contract; the deck chip and sidebar badge keep their honest ON/⌁ contract (never ON without a real provider).

## 4. Quick actions that do real work (spec §3D)

Exactly four, all above the composer, all reading the workspace stores via the new `buildCoachData()` composer in `app.js`:
- **Review my latest match** — composes the latest Match Vault report (title, date, findings with their tags) or the loaded replay's verified import facts; honestly refuses when neither exists; offers a labelled AI interpretation when a provider is configured.
- **Find recurring weaknesses** — lists recorded tendency observations with opponent, status and evidence count; honestly refuses to invent weaknesses when none are stored.
- **Build a training session** — composes objective / why / primary drill / success criterion from the Training Director's stored focus, including the review-due pause; links to the Training Lab and ledger.
- **Explain a gameplay concept** — opens a chooser of real library topics; a chosen concept runs the normal cite-or-refuse knowledge pipeline.

## 5. Honest right rail + Training Focus (spec §3E/§3F)

- **Player Snapshot** — stored competitive profile, latest 1v1 snapshot (rating, W/L, observed snapshot delta), focus legend (pinned doctrine gameplan or a memory note), loaded replay — each row honest when absent ("Not connected — add your Brawlhalla ID in the Competitive Hub").
- **Recent Activity** — the same real feed as the dashboard (sessions, evidence checks, reflections, academy assessments, drills), extracted into `buildRecentActivityFeed()` so dashboard and coach share one source.
- **Current Training Focus** — max three priorities from the director focus, the pinned legend doctrine and loaded replay evidence. **No invented percentages anywhere** (test-enforced in E2E).
- **Training Focus section** below the conversation: objective, rule, why (the director's rationale), one drill, success criterion, review-due state, and links into the Training Dojo programme and the focus ledger.

## 6. App frame: the honest status pill (spec §2)

- A topbar **service pill** reports a real health check from `/api/ai/status`: `SERVER ONLINE · AI READY` / `SERVER ONLINE · AI NOT CONFIGURED` / `SERVER OFFLINE · RULE COACH ACTIVE` — local server reachability and external provider availability stay **two separate statements**, never merged into a mockup-style "Connected".
- The topbar stays single-line at 1366×768: the tour launcher folds ≤1500px, the R4 launcher ≤1380px (Shift+R still opens the workspace), gaps tighten, and the pill switches to its short label.
- The **R4 floating coach now rests while the AI Coach destination is active** (`body[data-forge-view]` + CSS) — it duplicated the unified conversation and covered the composer, violating spec §5 ("never allow a floating toolbar to cover the conversation, composer, or page content"). It keeps working on every other view, where the E2E journey still verifies it.

## 7. Review-driven fixes shipped with the redesign

- **Stale release lane on the dashboard** — the roadmap strip still marked **11.0 as CURRENT** and the lane copy was v11 text under the v12 version: the lane now carries 11.1 / 12.0 / 12.1 / 12.2 as SHIPPED and **12.3 · CURRENT One Coach**, with accurate lane copy.
- **Stale welcome copy** — the companion welcome said "across 7 domains" since the library grew to nine domains in v12.1.0; the count is now computed live from the domain registry (regression-tested so it cannot silently stale again).
- **Layout integrity** — long director statements (up to 400 chars) used to stretch the conversation panel across the rail column (a nowrap chip with a percentage max-width, ignored during intrinsic sizing); chips are capped, labels truncated at the data source, and the panel cannot overflow its grid column (found via a live pointer-interception probe; covered by the E2E quick-action journeys which click through the exact area).
- The decorative splash image and the three static explanation panels are gone; their honest content lives in the route note, the composer boundary line and Settings.

## 8. Spec items intentionally not implemented

- The mockup's lower promotional panel ("AI Coach Redesign / Key Improvements / Perfect for") is presentation artwork, **not** part of the app (spec: "must NOT be implemented inside the desktop app").
- The mockup's placeholder data (Gold IV, 68% win rate, 72% progress, "Connected", sample activity timestamps) is artwork only — no figure was copied; all stats come from stores or print unavailable.
- The six-pillar sidebar regrouping would conflict with the §12 nine-destination registry (a recorded boundary since v11.0.0) and with "do not create duplicate navigation systems"; the existing sidebar already satisfies the spec's enforceable requirements (AI Coach visibly active, no 30-item list, no upgrade advertisement, status + version visible).

## 9. Validation (2026-11-24)

- **919 Node tests — 918/0/1** (11 new: the One Coach contract suite `tests/coach-view.test.js` pins one-composer, route honesty, quick-action wiring, expandable evidence, endpoint containment, no-companion-composer, pill duality, floating-coach rest and live library stats).
- **70/70 E2E journeys** (rewritten AI/companion journeys for the unified structure + 3 new: route switching, quick-action workflows, rail/focus honesty with an invented-percentage guard).
- **58/58 pytest** (backend untouched). Build + all seven budget lines respected (`app-engine` re-baselined to 455,000 bytes with a recorded note; the redesign adds the data composer, health reporter and unified wiring — shipped file 435.3 KiB).
- Visual review at the spec's 1366×768 target (plus 1100px): single-line topbar, composer reachable without page scroll, no floating overlap, honest empty states everywhere.
- Release via `scripts/package_release.mjs`.
