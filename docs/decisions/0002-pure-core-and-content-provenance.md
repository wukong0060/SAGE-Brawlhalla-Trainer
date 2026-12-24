# 0002 — Pure TypeScript core; content ships with provenance

- **Status:** Accepted
- **Date:** 2026-12-24
- **Code:** `packages/core`, `packages/content`, `apps/web`

## Context

The previous application mixed UI, server routes and a Python service, which made
the coaching rules hard to test on their own. The rebuild brief also requires
that every claim in the product says where it comes from and how sure it is —
the failure mode to avoid is authored coaching text that reads like measured
fact.

## Decision

1. **Three layers with one direction of dependency.**
   - `packages/core` — domain logic: state, migrations, drills, planning, ranked
     logging, coach insights, progress maths, Brawlhalla API parsing, rank tiers,
     backup/restore, exports, player-clock helpers. **No DOM, no network, no
     storage API, no React.** Inputs are plain values (including `Date` and a
     `KeyValueStore` interface) so everything is deterministic under test.
   - `packages/content` — versioned data (drills, bot gates, library articles,
     legend roster, weapons, file-type registry). Each record carries a
     `provenance` object. Content never imports UI.
   - `apps/web` — React + Vite UI. It calls core functions and renders content; it
     does not re-implement domain rules.
   - `packages/core` never imports `packages/content`; where the UI needs the two
     together (e.g. drill minutes) it composes them.
2. **Provenance is a required field.** `Provenance` has `origin`, `status`
   (`authored` | `community` | `verified` | `deprecated`), `patchScope`,
   `evidence`, `confidence`, `limitations`, `retrievedAt`, and an optional
   `iconSource` for official artwork. The status vocabulary and the rules for
   using it are in [`docs/content-policy.md`](../content-policy.md).
3. **Version everything visible.** `CONTENT_VERSION` is exported next to the data
   and shown in Library; `APP_VERSION` is exported from core. A change to content
   or to the meaning of a record bumps the version.
4. **Tools stay ordinary npm workspaces.** TypeScript everywhere, Vitest for
   tests, one `npm run check` for typecheck + tests + production build. The
   Python code, if it ever becomes real, is an optional sidecar and not part of
   the core path (see ADR 0006).

## Consequences

- Domain bugs can be reproduced with a unit test and a plain object; most tests
  do not mount a component.
- Two copies of a rule (one in core, one in content or UI) are treated as a bug.
- Type-checking `packages/core` covers its tests too, so tests cannot drift from
  the public API.

## What this does not claim

- "Pure core" does not mean every function is pure: ID generation and clock
  helpers are isolated in `ids.ts` and `player.ts`/feature modules, and the store
  keeps React state.
- Content provenance is an authoring discipline enforced by tests for presence
  and vocabulary, not a claim that every statement was independently fact-checked.
