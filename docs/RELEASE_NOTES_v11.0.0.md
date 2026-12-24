# RELEASE NOTES — SAGE FORGE 11.0.0 "Bifrost Rebuild"

**Date:** 2026-11-24 · **Type:** design overhaul + dashboard placements engine · **Code name:** Bifrost Rebuild

## Summary

v11.0.0 is the appearance release the platform has been building toward: the dashboard is rebuilt around a **placements engine** with a re-placed default layout, and every visual layer — tokens, shell, deck, panels, buttons, labels, tabs, forms — is remastered to the **Bifrost Rebuild** identity. No engine, store, contract or destination changes: the §12 nine-destination registry is untouched and every existing id the tests and E2E journeys pin survives.

## New capability: dashboard placements

- `src/dashboard-placements.js` — the single registry of the dashboard's **ten named bands**:
  `briefing` (greeting + status chips) · `vitals` (metric cards + week bars) · `focus` (one-focus hero + cycle ring) · `today` (three-step rail) · `ai` (AI Coach strip) · `actions` (next step / cycle / Atlas cards) · `notices` (local reminders) · `director` (Training Director) · `activity` (recent work + reliability card) · `product-map` (nine destinations + release lane).
- **Shipped default order** = `briefing → vitals → focus → today → ai → actions → notices → director → activity → product-map`. The deliberate re-placement: **vitals now sits above the focus hero**, so the day's numbers greet you before the day's plan.
- **Settings hub → "Dashboard layout (v11.0.0)":** every band has up/down controls; the order is validated fail-closed (unknown ids dropped, missing bands re-appended in default order, malformed payloads fall back to defaults) and persisted locally under `forge.dashboard.placements.v1`. A one-click reset restores the shipped order.
- `applyPlacements()` reorders the `data-band` wrappers inside `#view-overview` at boot; dynamically injected loose nodes stay attached to the band they originally trailed.
- **Boundary 25 (KNOWN_LIMITATIONS):** placements are presentation-only — nothing else in the product moves with them.

## Visual remaster (appearance-wide)

- **Token layer (`styles.css`):** deeper abyssal canvas `#05070D`; faint 26px runic grid texture under aurora glows (cyan / violet / gold); `--ember-gradient` rebuilt as the aurora ramp Bifrost Cyan `#00E5FF` → Runic Violet `#7C5CFF` → Valhallan Gold `#FFB800`; new `--violet` (`#A78BFA`), `--violet-dim`, `--violet-line`, `--grid-line`, `--aurora-line` tokens; radius scale 14/10/7; deeper shadow scale. Token **names** unchanged for module compatibility.
- **Panels:** glassier surfaces with an aurora hover edge (`.panel::after`), rebuilt headings.
- **Buttons:** primary = aurora gradient with dark ink text; quiet/danger re-tuned.
- **Labels:** new `.label-violet` variant joins green/orange/red/blue/muted.
- **Shell (`remaster.css`):** sidebar active state is a cyan→violet wash with an aurora left rail; avatar/focus-arrow ink updated; `.dash-band` + `.dash-band-head` placement-band styles with gradient section markers; director grid full-width; section-head spacing normalised to band rhythm.
- **Coach deck (`coachdeck.css`):** rail cards get glass surfaces, hover lift and gradient step markers; week bars recoloured cyan→violet with a cyan→gold "today" bar; hero aura shifts to violet; focus-ring SVG gradient now cyan→violet.
- **Dashboard HTML (`index.html`):** rebuilt into ten `dash-band` wrappers with the new band-head markers; training vitals re-placed; release lane names 11.0 as current and 10.0 as shipped.

## Compatibility

- Every pinned element id, class, media-query and accessibility-preset rule survives (validated by the suite).
- `forge.dashboard.placements.v1` is additive; no existing store migrates or changes shape.
- Version 11.0.0 aligned across `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, shell strings and `APP_VERSION`.

## Validation (2026-11-24)

- **Node tests: 782 — 781 pass / 0 fail / 1 sample-gated skip** (8 new placements tests).
- **Real-sample gate:** `FORGE_REPLAY_SAMPLE` run passed (format 271, checksum verified, lossless round-trip).
- **E2E: 62/62 journeys passed** in headless Chromium (boot with zero page errors across 22 views, replay import → data player, AI analyst honest offline state, v8/v9/v10 feature journeys, placements-bearing dashboard).
- **Build + budgets:** all respected (styles budget raised 120 → 126 KiB with a recorded note; shipped 119.8 KiB).
