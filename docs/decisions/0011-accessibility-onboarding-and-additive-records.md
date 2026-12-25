# 0011 — Accessibility, onboarding and additive records

- **Status:** Accepted
- **Date:** 2026-12-25
- **Code:** `packages/core/src/{types,storage,appmeta,print,exportAll,extras,plan,calendar,habits,progress,ranked,bots,replays,reports,brawlhalla,index}.ts`, `packages/content/data/{drills,guides}.json`, `apps/web/src/shared/{chime,plain,tour,helpLink,print,charts,legend}.ts(x)`, `apps/web/src/features/*`, `apps/web/src/styles/{tokens,app}.css`, `apps/web/src/App.tsx`, `apps/web/src/state/store.tsx`, tests in `packages/core/test/release15.test.ts` and the extended core test files, `packages/content/test/content.test.ts`
- **Amends:** ADR 0007 (adds a synthesised in-app chime as an optional setting, still in-app only), ADR 0010 (sidecar and notes-bundle formats move to v2 with an optional marker end time; ranked-set and reminder CSV gain one trailing column each) — only as stated below
- **Builds on:** `docs/recommendations.md` (section A of `docs/remaining-backlog.md`, 56 items plus the R23, R41, R52 and R93 remainders), `docs/roadmap.md`

## Context

Release `3.0.0-remake.15` builds the whole buildable-now list from section A of
the remaining backlog: practice and planning tools (drill variants, rotation
mode, session templates, plan pins and skips, rest days, multi-day plans), a
richer ranked log (pre-ranked checklist, stopping-rule warning, archetype tags,
session timestamps, season archives, crew/scrim log), ranged replay markers
and a loop, a Keyboard shortcut sheet, Progress comparison and small multiples,
accessibility settings (font size, high-contrast theme, plain-language mode,
larger targets, keyboard focus, reduced motion, data-table fallbacks, colour
glyphs), print sheets, Library-wide search, "Try it in Train" links, glossary
terms, guided tours and a "What's new" card, shortcut remapping, and an
in-app synthesised chime.

Each of these touches either saved state, a shared file format, or a boundary
already set by an earlier ADR (what plays sound, what is printed, what a
shortcut can do), so the choices are recorded here. The schema version does
**not** change: `sage-forge.state` stays at schema v3 and every new field is
additive, defaulted on load and repaired like the rest.

## Decision

1. **New state fields are additive under schema v3.** `PersistedState` gains
   `planPins`, `planSkips`, `restDays`, `sessionTemplates`, `scrims`,
   `seasonArchives`, `preRankedChecklists`, `weeklyReviewSeen`, `toursSeen` and
   `seenWhatsNew`; existing records gain optional fields (`Drill.variant`,
   `RankedSet.archetype`, `ReplayMarker.endSec`, `Reminder.drillId`,
   `GuideSection.drillIds`). `settings` gains `fontSize`, `plainLanguage`,
   `largeTargets`, `chime` and `shortcuts`. `createEmptyState` seeds every new
   field, `repairState` fills a missing or invalid one with its default and
   reports it to the repair log, and a backup without the fields restores with
   the same defaults. No field is required for older data to keep working.
2. **The `.forge.json` sidecar and the `sage-forge-replay-notes` bundle move to
   version 2.** `SIDECAR_VERSION = 2` and `BUNDLE_VERSION = 2` add the optional
   `endSec` on a marker ("0:42–0:51", R21). Readers accept v1 and v2; new files
   are written as v2. `endSec` must be a finite number at or after `atSec`
   when present, and a future version is still refused. `markerRangeLabel`,
   `hasMarkerRange` and `markerLoopRange` in `packages/core/src/replays.ts`
   share the rules; a marker with no end time behaves exactly as before.
   `planshare.ts` and `ics.ts` are unchanged.
3. **Two CSV exports gain one trailing column each; existing column order is
   kept.** `buildRankedSetsCsv` appends `archetype` (the player's tags joined
   with `; `, empty when none) and `buildRemindersCsv` appends `drill_id`
   (the linked drill, empty when none). Both stay export-only, use the same
   quoting and formula prefix as ADR 0005, and are never imported back.
4. **The chime is synthesised and off by default.** `apps/web/src/shared/chime.ts`
   plays a short tone with the Web Audio API only when `settings.chime` is
   on and only while the page is open: for a due reminder (R40) and at the end
   of a drill or rotation block (R07). No audio file is bundled or fetched.
   Turning the chime on is a Settings choice; the `.ics` export still carries
   no `VALARM`, and reminders stay in-app only (ADR 0007).
5. **Printing is local text through the browser dialog.** `buildPracticeSheet`
   (weekly plan, R60) and `buildGuidePrintText` (one guide, R79) in
   `packages/core/src/print.ts` rearrange text that is already on screen; the
   web app puts it in a print-only element and calls `window.print()` on the
   player's press. Nothing is uploaded, saved or turned into a PDF by Forge,
   and no PDF library is added.
6. **"Try it in Train" links are authored content, not advice.** A guide
   section may carry `drillIds` (R54); the Help guide renders a button that
   opens that drill in Train. The ids must exist in the drill list, guides
   stay `authored` or `community` (never `verified`), and content tests pin
   both. Two practice guides are added in the same typed format ("Building a
   warm-up", "Reviewing a loss", R52 remainder) and the glossary gains 20
   terms, 43 in total (R57).
7. **Shortcut remapping is local and in-app only.** `SHORTCUT_DEFS`,
   `resolveShortcuts` and `shortcutForPressed` in `packages/core/src/appmeta.ts`
   define the view shortcuts and the `?` overlay; `settings.shortcuts` holds
   single-character overrides keyed by shortcut id, a duplicate key keeps the
   earlier shortcut, and *Reset to defaults* clears them. Capture is disabled
   while typing in an input, the overlay ignores keys typed in fields, and no
   OS-level or global shortcut is registered — Tauri global shortcuts stay
   owner-gated (R90).
8. **Themes and reading options stay tokens and settings.** The fifth theme
   `contrast` is a new `[data-theme]` token block (R72). Font size sets
   `data-font-size` on the root (Compact / Comfortable / Large, R71); large
   targets sets `data-large-targets` (R80); plain-language mode swaps labels
   through `pickPlain` (R78). Reduced motion and `prefers-reduced-motion`
   cover the newer charts and transitions (R75) and the Elo graph and rhythm
   strip gain `<details>` data tables with screen-reader labels (R74).
9. **Tours and the "What's new" card are remember-once UI state.** First-visit
   tours and the first-sessions walkthrough (R96, R10) are recorded in
   `toursSeen`; the Home card (R92) shows `WHATS_NEW[0]` until dismissed and
   records `seenWhatsNew`. Both live in saved state, travel with backups, and
   send nothing.
10. **The Help network table is documentation of existing requests, not a new
    one.** The table in Help → Data & privacy (R97) lists the four endpoint
    shapes the app already uses (stats sync, legend refresh, tracker lookup,
    ladder fetch) with the button that starts each. It is static copy; no
    request is added and none runs without the player's press (ADR 0003). The
    FAQ "ask a question" note (R95) is a plain link the player presses.
11. **"Export everything" reuses the existing exports.** `buildAllExports` in
    `packages/core/src/exportAll.ts` (R63) returns the same backup, CSV,
    Markdown and calendar files the individual buttons produce; the Settings
    tab downloads them one after another on the press, so a browser may ask
    once for permission to download several files. No new file kind, no
    archive format and no upload.

## Consequences

- A player can tune reading (font size, contrast, plain language, large
  targets), navigate by keyboard with remappable shortcuts and a `?` sheet,
  print a week or a guide, and find any concept through Library search or Help
  search — while every new state field is optional and backed up.
- Two shared formats changed version in one release: sidecar/bundle v1 files
  still import, new files are v2, and the two CSVs gained a trailing column.
  Tests cover both directions and the older fixtures still parse.
- The chime is the only new sound path; it synthesises tones in the browser,
  ships no audio file and never runs while the setting is off.
- Desktop-only items (global shortcuts, tray, autostart, installer builds) stay
  owner-gated; nothing here changes ADR 0006.
