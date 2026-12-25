# 0016 — Pro player database, comparison validity and platform state

- **Status:** Accepted
- **Date:** 2026-12-25
- **Code (when each phase ships):** `packages/core/src/pros.ts`, `packages/core/src/compare.ts`, `packages/core/src/state*.ts`, `apps/web/src/features/ProPlayers.tsx`, `apps/web/src/features/PlayerVsPro.tsx`, `apps/web/src/features/Dashboard.tsx`

## Context

The owner's brief adds a local database of professional players and footage
references, plus comparisons between the player's own gameplay and a
professional recording. Comparisons are the easiest place to mislead: two
clips from different modes, matchups or recording conditions can produce
differences that mean nothing. This record fixes what the database stores,
how facts and interpretations stay separate, when a comparison is refused,
and how the new sections fit the existing app and state.

## Decision

1. **A local database, public information only.** `proPlayers` stores per
   player: handle, region/team/public profile links if publicly stated,
   tournament references with URLs, gameplay video references with official
   URLs and timestamps, selected legends and weapons with the source that
   says so, and observed patterns. Every fact row carries a `source` URL and
   `retrievedAt`; a row with no source is stored as `community` or `unknown`,
   never as a verified fact. Forge does not scrape around logins, rate limits
   or terms. Bundled seed entries (once a phase ships them) are curated from
   public statements and labelled `community`/`verified` per the content
   policy; user additions stay on-device.

2. **Facts and interpretations are separate records with the ADR 0015
   labels.** A player profile fact is `verified-data` only with a source and
   date. An observed tendency (movement, defence, offence, spacing) is a
   `visual-estimate` with clip id, timestamp ranges, method, confidence and
   limits, or an `ai-interpretation` that references those estimates. Coaching
   observations are interpretations. Nothing inferred is stored in a fact
   field.

3. **Comparisons are gated on comparability.** A Player vs Pro comparison
   checks before showing any metric: game mode, matchup (legends/weapons on
   both sides where known), patch if recorded, perspective/player slot, camera
   and UI settings if visible, resolution and sampling coverage. When a gate
   fails or is unknown, the comparison says `not-comparable` or
   `low-confidence` with the reasons and shows no score-like verdict. A
   comparison reports metric differences (for example approach frequency,
   spacing bands, dodge counts per window, recovery routes, edge decisions)
   with timestamps, evidence labels and confidence — never a skill rank or
   "you play like X". Missing data stays `unknown`.

4. **Side-by-side playback is local and authorised.** Two sources can be shown
   side by side when both are authorised inputs under ADR 0013: local video
   files the player picked, or the official YouTube embed for a referenced
   video (loaded on press, ADR 0012). Forge does not copy, download or sync
   playback of third-party video; timestamp-linked coaching feedback stores
   timestamps and notes only.

5. **Sections fit the existing shell.** The expansion's ten sections map onto
   the app without removing today's views: Settings and Progress Tracking are
   the existing Settings and Progress; Dashboard is the existing Home plus a
   new summary card; Training Plans builds on Train and the weekly plan;
   My Gameplay, Match Analysis, Pro Players, YouTube Study, AI Coach and
   Player vs Pro are added as new sections in the phases that implement them.
   Existing views (Train, Lab, Ranked, Tracker, Review, Replays, Library,
   Help) stay reachable. Navigation, shortcuts and Help search include each
   new section when it ships.

6. **State stays additive under schema v3.** New collections (for example
   `mediaClips` metadata, `analysisRuns`, `proPlayers` user rows,
   `youtubeStudies`, `coachSuggestions`) are optional, sanitised on load,
   repaired when malformed, reported to the player like other repairs, and
   compatible with the checksummed backup envelope (ADR 0001). No video bytes,
   audio bytes or secrets are stored; clip metadata keeps the base name and
   technical properties, not filesystem paths. An export that gains a column
   or format version gets a bump and tests on both sides.

7. **Private by default.** The pro database, studies, comparisons and
   analysis records live only on the device. Nothing is shared, published or
   uploaded without the explicit consent of ADR 0012.

## Consequences

- Pro study and comparisons rest on the same evidence discipline as the rest
  of Forge; an honest "not comparable" is a normal outcome.
- The database starts empty or with a small curated seed; it grows by the
  player's own explicit imports and references, not by silent fetching.

## What this does not claim

- It does not claim the database is complete, current or endorsed by any
  player or organiser; public information changes.
- It does not claim a comparison measures skill; it compares observed
  behaviour in authorised footage under stated conditions.
- It adds no scraping, no unofficial API and no automated data collection.
