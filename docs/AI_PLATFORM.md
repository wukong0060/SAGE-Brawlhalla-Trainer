# AI gameplay intelligence platform — architecture

Status: **Phase 2 of 9 has shipped** — Phase 1 adopted the architecture in
`3.0.0-remake.17` (ADR 0012–0016), and Phase 2 in `3.0.0-remake.18` added
local video import, validation, metadata and playback in **My Gameplay**. No
frame sampling, analysis, YouTube, pro-database or coaching code ships yet;
this page fixes the architecture those phases build against. Binding rules are
the [ADRs](decisions/README.md); this page explains how they fit together.

## Goal

Turn SAGE FORGE from a training logger + local video viewer into a local-first
coaching platform: analyse authorised gameplay recordings, study professional
play through official YouTube methods, compare the player's tendencies against
a chosen recording when the two are comparable, and coach from evidence —
without ever presenting an estimate as game state or a guess as a fact.

## Superseded decisions

| Old rule | New rule | What changed |
| --- | --- | --- |
| [ADR 0003](decisions/0003-explicit-only-network.md) — one host only | [ADR 0012](decisions/0012-network-external-services-and-consent.md) | Explicit-press requests stay; named providers (Brawlhalla API, official YouTube embed, YouTube Data API v3 with the player's key, consented cloud AI) join by phase; CSP moves narrowly per phase; no telemetry/accounts/background calls. |
| [ADR 0004](decisions/0004-replay-boundary-and-viewer.md) — no frame extraction | [ADR 0013](decisions/0013-authorized-media-analysis.md) | Authorised local recordings may be decoded and frame-sampled for `visual-estimate` output; `.bhreplay`/`.replay` still never opened; no audio, no game hooks; the note-taking viewer stands. |
| [ADR 0005](decisions/0005-file-type-registry-and-exports.md) — catalogued = never opened | [ADR 0014](decisions/0014-capability-based-file-handling.md) | Validation ladder (extension → magic → header probe → size → typed reader); levels rise only with shipped code and tests (`media-analyze`, `import-data` added); never execute; exports unchanged. |
| [ADR 0009](decisions/0009-user-provided-file-contracts.md) — synthetic PPM only | [ADR 0015](decisions/0015-analysis-pipeline-and-evidence.md) | Real local video analysis through a modular pipeline with four evidence labels and confidence; no bundled model or dependency without a proposal; sidecar stays a stub. |
| — | [ADR 0016](decisions/0016-pro-database-comparison-and-platform-state.md) | Local pro database, comparability gates, section mapping and additive state under schema v3. |

Old ADRs stay in `docs/decisions/` as history and are marked superseded.
ADRs 0001, 0002, 0006 (desktop shell/CSP, amended by 0012 per phase), 0007,
0008, 0010 (same-origin service worker, reaffirmed by 0012) and 0011 still
apply.

## Pipeline

```
Media Input            player-picked local file, or an authorised study source
   v
Media Validation       extension hint -> magic bytes -> header probe -> size cap
   v
Video Decoding         built-in <video> player (WebCodecs sampler only where present)
   v
Frame Sampling         timestamps, resolution, window -> still frames (session-only)
   v
Object Detection       HUD / legend / object boxes with method + confidence, or unavailable
   v
Player Tracking        association across samples -> tracks, or unavailable
   v
Event Estimation       dodge, recovery, approach, edge, hit-like change: visual-estimate
   v
Pattern Analysis       spacing bands, frequencies, tendencies, momentum: visual-estimate
   v
Coaching Engine        deterministic rules (local) -> ai-interpretation with evidence ids
   v
Dashboard              My Gameplay / Match Analysis / Player vs Pro / AI Coach
```

Each stage is an independently testable module:

| Stage | Where | Status |
| --- | --- | --- |
| Types, evidence labels, pipeline driver, sampling plan | `packages/core/src/analysis/` | Phase 1 planned (types only when Phase 4 starts) |
| Media validation + clip metadata | `packages/core/src/media.ts` (extends `headerProbes`, `fileSignatures`) | Phase 2 shipped (`validateMedia`, `probeMp4Tail`, clip metadata helpers, `media.test.ts`) |
| Browser playback and frame sampler | built-in `<video>` on an object URL in `apps/web/src/features/MyGameplay.tsx` and `Replays.tsx`; a sampler (`apps/web/src/shared/analysis/frameSampler.ts`) | Phase 2 shipped playback only; Phase 4 sampling |
| Detector and tracker interfaces | `packages/core/src/analysis/detector.ts`, `tracker.ts` | Phase 4 |
| Event estimation and patterns | `packages/core/src/analysis/events.ts`, `patterns.ts` | Phase 4 |
| Coaching engine | `packages/core/src/analysis/coach.ts` + `/AI Coach` | Phase 7 |
| Pro database and comparability gates | `packages/core/src/pros.ts`, `compare.ts` | Phase 5–6 |
| YouTube embed, search, studies | `packages/core/src/youtube.ts` + `/YouTube Study` | Phase 3 |

## Evidence model

Every displayed value carries one label (ADR 0015 item 2):

| Label | Source | Example | Must not be used for |
| --- | --- | --- | --- |
| `verified-data` | Reproducible facts | clip duration/dimensions; the player's logged sets; an API value with source + date | anything inferred from pixels |
| `visual-estimate` | Method from pixels, confidence 0–1 | "approach frequency ≈ 6/min (confidence 0.42, 2 of 4 players tracked)" | exact positions, hitboxes, frame data, damage, inputs |
| `ai-interpretation` | Rule or AI over evidence | "you retreat to the edge after losing neutral — see 0:42–0:51" with evidence ids | facts or predictions stated as certain |
| `unknown` | Not enough evidence | "legend not identifiable at this sampling rate" | a guess, a default or a pro comparison |

Existing bundled-content provenance (`authored` / `community` / `verified` /
`deprecated` in [`content-policy.md`](content-policy.md)) is unchanged and
separate: it describes built-in content, not per-user analysis output.

## Pro database and comparison

- `proPlayers` records public information only (`source`, `retrievedAt`),
  video references (official URLs + timestamps), legend/weapon picks with a
  source, and observed tendencies stored as estimates/interpretations with
  clip id, timestamp range, method and confidence (ADR 0016).
- A comparison first runs comparability gates — mode, matchup, patch,
  perspective, camera/UI scale, resolution, coverage. A failed or unknown gate
  yields `not-comparable` / `low-confidence` with reasons; no skill score or
  "plays like" claim is produced.
- Side-by-side playback uses authorised local files or the official YouTube
  embed loaded on press; nothing is downloaded or copied.

## Privacy and network

| Action | Trigger | Leaves the device |
| --- | --- | --- |
| Stats sync / legend refresh / tracker lookups | button press | the ID/region already sent today |
| YouTube embed | **Load player** press per study item | normal embedded-player request; no Forge data |
| YouTube search / metadata | **Search** press with the player's own key | search terms, the player's key |
| Cloud AI (optional, later phase) | per-request consent dialog | only the payload categories the dialog names |

Local video, frames, analysis results, pro-database rows and coaching history
never leave the device. The service worker caches the same-origin shell only.
Secrets (API keys) stay in local state, are never written to exports/backups
shown in previews, and can be removed in Settings.

## Sections (UX)

| Expansion section | In the app | Phase |
| --- | --- | --- |
| 1. Dashboard | Home plus a dashboard summary card | 7–8 |
| 2. My Gameplay | new section: import, validate, play (shipped in Phase 2); per-clip analysis (Phase 4) | 2, 4 |
| 3. Pro Players | new section: local pro database and study notes | 5 |
| 4. YouTube Study | new section: official embed, search, bookmarks, study sessions | 3 |
| 5. AI Coach | new section: evidence-linked Q&A, drill suggestions, plans | 7 |
| 6. Match Analysis | new section: clip report with timeline and confidence | 4–6 |
| 7. Player vs Pro | new section: gated comparison + side-by-side | 6 |
| 8. Training Plans | existing Train + weekly plan + coach-generated suggestions | 7–8 |
| 9. Progress Tracking | existing Progress (+ improvement over time) | 8 |
| 10. Settings | existing Settings (+ API key, consent log, analysis settings) | 2–7 |

Existing views (Train, Lab, Ranked, Tracker, Review, Replays, Library, Help)
remain reachable throughout.

## Phases

| Phase | Deliverable | State after `3.0.0-remake.18` |
| --- | --- | --- |
| 1 | ADRs 0012–0016, this architecture page, rule and doc updates | **Done** |
| 2 | Local video import, validation, metadata and playback in My Gameplay (video rows stay at `viewer`; `media-analyze` stays unused until frame sampling ships in Phase 4) | **Done** |
| 3 | Authorised YouTube integration: click-to-load embed, search with local key, bookmarks/study sessions, CSP update | Next |
| 4 | Analysis pipeline: media validation, frame sampling, detector/tracker interfaces, event/pattern estimates, Match Analysis report | Planned |
| 5 | Local pro database, import/curate by hand, observed-tendency records | Planned |
| 6 | Player vs Pro comparison with comparability gates and side-by-side playback | Planned |
| 7 | AI Coach (local evidence engine; optional consented cloud), drills/plans | Planned |
| 8 | Personalised training plans and progress tracking over time | Planned |
| 9 | Performance and reliability: sampling cost, caching of derived results, long-clip handling | Planned |

## Testing strategy

- Pure stages in `packages/core` tested on synthetic frames, scripted timelines
  and golden fixtures; no real footage in the repository.
- Web adapters (canvas/WebCodecs/iframe) verified in the in-app browser with
  the bundled synthetic sample clip; limits reported honestly.
- Tests assert the negative rules too: no detector → `unavailable`; every
  estimate has confidence and method; every insight references existing
  evidence; CSP has only allowed directives; no cross-origin request without
  a press; no request in tests.
- Each release bumps the shared version, adds a CHANGELOG entry and updates
  `docs/roadmap.md`; capability levels in `file-types.json` move only in the
  phase that ships them.

## What stays closed

- Input injection, process memory access, game hooks, anti-cheat bypass and
  ranked automation (Brawlhalla stays the authoritative runtime).
- Decoding `.bhreplay` / `.replay` game replays (input-only format, no
  official layout); they stay `filename-only`.
- Downloading, proxying, recording or bypassing YouTube media or access
  restrictions.
- Inventing results, presenting estimates as game facts, or claiming exact
  game state from pixels.
- Accounts, telemetry, analytics and background network requests.
- Bundling model weights or new dependencies without a written proposal and
  owner approval.
