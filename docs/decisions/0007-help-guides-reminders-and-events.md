# 0007 — Help guides, in-app reminders and event debriefs

## Context

Three additions arrived together in `3.0.0-remake.*`:

1. Players asked where everything about the trainer is explained. Information
   was spread across onboarding, Settings and the roadmap.
2. Two community practice guides (training mode and replay review) were adopted
   as content, and they needed a home, a format and a content-policy status.
3. Two gaps on the roadmap — a weekly calendar with reminders and a
   tournament/event debrief — were closed.

## Decision

* **Help is a first-class view** (`Help`, sidebar position 8, also reachable
  from the top bar) and holds all trainer information: how the trainer works in
  five steps, what each view does, what the Replay viewer can and cannot do,
  data and privacy, keyboard shortcuts, the practice guides, a FAQ and a short
  "what's planned" list. Version strings are shown so the copy can be matched to
  a build.
* **Guides are content, not UI copy.** A guide is a `HelpGuide` with
  `GuideSection`s and typed `GuideBlock`s (`paragraph`, `list`, `steps`,
  `callout`, `table`) in `packages/content/data/guides.json`, each with
  provenance and a status. Both adopted guides are marked `community`: they are
  generalised from community texts, with legend names, weapon-specific combos
  and frame numbers removed to satisfy the content policy. They are rendered by
  one `GuideArticle` component and are covered by content tests (structure,
  provenance, no weapon/legend/frame identifiers).
* **Weekly calendar and reminders live in `packages/core/src/calendar.ts`.**
  Weeks are Monday-first in local time; planned sessions are drawn only for
  today and later; a reminder is one-off or weekly; ticking a reminder stores
  `doneAt` and counts for that local day only. Reminders are **in-app only**:
  Forge never requests notification permission, never runs in the background and
  never sends system notifications. The UI states this in the calendar, on
  Home and in Help.
* **Event debriefs live in `packages/core/src/events.ts`.** A debrief is a
  user-typed record (name, date, event type, format, placement, sets won/lost,
  what held up, what to fix, one next action) with totals derived purely from
  those numbers. Forge does not run brackets, fetch tournament results or rate a
  placement.
* **Storage stays at schema v3.** `reminders`, `events` and (added later the
  same way) `goals` are additive top-level arrays handled by the existing array
  repair: missing fields resolve to `[]` without marking the state as repaired;
  non-arrays are repaired and reported. No migration step is needed, and the
  fields travel with backups.
* **Goals are measured, never enforced** (`packages/core/src/goals.ts`). A goal
  reads one number from state the player already logged: a weekly count over
  the current Monday–Sunday week, the latest check-in score for an area, or the
  latest synced rating. An optional deadline can only mark a goal as missed. No
  goal is created automatically (the onboarding `goal` stays a preference), and
  a goal never changes the daily plan or any generated content.
* **Help carries the trainer's own documentation.** Alongside the guides, the
  Help view holds the six-step training loop and a plain-language glossary. That
  copy is static UI text (version-stamped), not content, so it needs no
  provenance record; its factual claims about behaviour are covered by the
  tests for the features they describe.

## Why

Keeping the chatty, explanatory material inside one dedicated view keeps the
working screens (Train, Ranked, Review) quiet. Modelling guides as typed content
gives them tests and provenance instead of letting prose drift inside JSX.
Keeping reminders in core and in-app matches the explicit-only promise of this
product: there is nothing to ask the OS for, nothing to schedule in the
background and nothing that can fire when the app is closed.

## What this does not promise

* No system notifications, no background execution and no e-mail reminders.
* No automatic reminders created from plans (the user adds them).
* No bracket management, live event results or ranking calculations.
* The adopted guides are community material, not verified instruction; they
  deliberately contain no legend-specific, weapon-use or frame-data claims.
* Reminders and events are not yet included in the Markdown/CSV exports (they
  are in backups and the JSON event log); see
  [`docs/recommendations.md`](../recommendations.md) R20 and R48.

## Update (2026-12-24)

Help now carries four practice guides in the same typed format (register item
R52): the two community guides named above plus *Screen and controls: set up
your practice space* (`community` — in-game menus as documented on the Brawlhalla
Wiki on 24 Dec 2026 plus community preferences, with a `patchScope` that says to
check the current menu) and *Session structure: how long to practise and how to
progress* (`authored` — Forge's own method, patch-independent). The decision that
guides are content with provenance is unchanged; the guide tests now accept
`authored` or `community` (never `verified`). The "community material" wording
in the decision and in "What this does not promise" describes the two guides
adopted at the time and is kept as written.

Update (2026-12-24, `3.0.0-remake.12`): Help carries a fifth practice guide in
the same typed format — *Checking a move yourself: a Training Mode observation
procedure* (`authored`, register item R52, unblock roadmap phase P2). It is
Forge-authored method, patch-independent, and bundles no frame numbers,
damage values or true-combo claims; the guide tests assert its `authored`
status and that it contains no numeric frame claims. The decision that guides
are content with provenance is unchanged.

## Follow-ups

* See `docs/recommendations.md` items R31–R40 (planning and habits) and
  R91–R100 (help and onboarding).
