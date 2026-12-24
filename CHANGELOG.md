# Changelog

Notable changes to SAGE FORGE. One version string covers the workspace
manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
(`apps/desktop/src-tauri`). What is checked and what is still open is tracked
in [`docs/roadmap.md`](docs/roadmap.md).

## 3.0.0-remake.5 — 2026-12-24

First recorded entry; the earlier `3.0.0-remake.1`–`.4` iterations were not
logged here.

### Added

- **Local-first core** — one `localStorage` key (`sage-forge.state`, schema v3)
  with ordered v1 → v2 → v3 migrations, repair-on-load, a blocked screen for
  newer or unreadable data, and checksummed backup/restore.
- **Views** — Home (ranked mini-profile, tier banner, Elo trend line), Train
  (20 authored drills, scoring, timers, drill log, *Surprise me*), Ranked
  (session and set logging, opponent observations, stopping rule, event
  debriefs), Tracker (Brawlhalla v1 API lookup by player ID, up to 12 tracked
  players, cached 1v1/2v2/3v3/solo 2v2 ladders, filters, CSV export, power
  rankings), Review (replay notes with `.forge.json` sidecar export/import),
  Replays (local video playback, frame step, marker rail, session-only A–B
  loop, bundled synthetic sample clip), Progress (Elo graph, rating stats,
  dimensions, goals, Monday-first calendar, in-app reminders), Library
  (provenance-first articles, legend roster with official portraits, legend
  cards with PNG export, compare and roll), Help (six-step loop, 22-term
  glossary, shortcuts, 15-question FAQ, two community practice guides),
  Settings (stats sync, legend refresh, exports, backup/restore, reduce
  motion, four themes), About.
- **Content** — 20 drills, 5 bot gates, 8 library articles, 2 practice guides,
  49 legends, 14 weapons (12 API-confirmed, 2 community tags), 113 file types,
  each with provenance. Content version `3.0.0-remake.5`.
- **Desktop shell** — Tauri 2 wrapper in `apps/desktop` (no custom commands,
  `core:default` only, CSP restricted to `https://api.brawlhalla.com` plus the
  app's own assets). `cargo check` passes in CI; the window has not been
  launched yet.
- **Sidecar contract** — stdlib-only Python stub in `services/sidecar-python`
  printing a JSON capability manifest (`--manifest`); not started by the app.
- **Repo plumbing** — GitHub Actions `CI` (`.github/workflows/ci.yml`: web
  check on Node 20 and Tauri `cargo check`), `AGENTS.md`, `CHANGELOG.md`,
  `.editorconfig`, `.gitattributes` (LF text, binary media), `docs/recommendations.md`,
  `scripts/verify-roster.mjs`.

### Changed

- The v3 remake lives at the repository root; the earlier PowerShell/FastAPI
  v17 application is kept on the `legacy/v17-app` branch.
- Workspace manifests, `APP_VERSION`, `CONTENT_VERSION` and the Tauri package
  all read `3.0.0-remake.5` (previously `.1` in the manifests, `.3` for
  `APP_VERSION`, `.5` for content, `3.0.0` for Tauri).
- Documentation corrected to match the code: content version in
  `docs/content-policy.md`, ADR 0006 status with a dated update note, the
  live-API note in `docs/roadmap.md`, and register rows R81, R88, R89 and R98.
  The README gained a documentation index and a versioning section.
- The initials unit test (`apps/web/src/shared/format.test.ts`) uses neutral
  sample names instead of a player tag.

### Verification (this workspace, 2026-12-24)

- `npm run check` — PASS: typecheck (core + web), 263 Vitest tests in 21 files,
  production Vite build.
- `node scripts/verify-roster.mjs` — PASS against the live API and CMS: 49/49
  legends matched on name, weapon pair and base stats; 49/49 portraits
  byte-identical.
- GitHub Actions CI — first run 51596359394 and run 51597260139 passed both
  jobs (`web`, `desktop`).
- Preview browser smoke — PASS: 11 views rendered in the preview browser (Home,
  Train, Ranked, Tracker, Review, Replays, Progress, Library, Help, Settings,
  About) and the Replay viewer decoded and played the bundled sample clip. The
  desktop window and browser-side live API calls were NOT RUN; see
  [`docs/roadmap.md`](docs/roadmap.md) for the unverified parts.
- Relative links in Markdown — PASS: one-off script, 60 links in 18 files,
  0 broken.
