# SAGE FORGE

**Local-first Brawlhalla training, match review, and player development.**

[![CI](https://img.shields.io/badge/CI-checks_documented-blue)](#quality-and-verification) ![Version](https://img.shields.io/badge/version-3.0.0--remake.19-orange) ![Storage](https://img.shields.io/badge/storage-local--first-green)

SAGE FORGE helps players plan practice, log ranked matches, review recordings, follow their progress, and turn observations into next steps. The current release runs locally, needs no SAGE FORGE account, and has no analytics or cloud synchronization.

> **Current release:** `3.0.0-remake.21`. **Future direction:** a companion that can launch the **official Brawlhalla client** for Training Mode, with optional evidence-based coaching and professional gameplay study. These future capabilities are **not shipped**.

## Quick start

Requires **Node.js 20+**.

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run check     # TypeScript, tests, production build
```

The static web build is written to `apps/web/dist`. `wrangler.jsonc` is configured to serve that directory as static assets through Cloudflare Workers. Deployment requires your own Cloudflare account.

The Tauri 2 desktop shell lives in `apps/desktop`. Its Rust code passes `cargo check` in CI, but an installed desktop window and installer have **not yet been runtime-verified**. See [`apps/desktop/README.md`](apps/desktop/README.md).

## Features available today

| Area | Shipped capability |
| --- | --- |
| **Home & Progress** | Ranked snapshot, Elo history, weekly digest, goals, trends and self-reported improvement. |
| **Train** | 26 drills including variants, timers, rotation, templates, session logs and suggested next exercises. |
| **Ranked** | Session and set logs, opponent notes, stopping rules, scrims, season archives and event debriefs. |
| **Review & Replays** | Timestamped replay notes, search, marker ranges, sidecar imports/exports, and local video playback with loops and frame stepping. |
| **My Gameplay** | Local video import with byte/header validation before playback, verified clip properties, a saved clip list (metadata only — never the video, its path or frames) and built-in playback. |
| **Tracker** | Manual public-API player lookup, tracked players, leaderboard snapshots and CSV export. |
| **Library** | Legend roster, weapon tags, portraits, comparison cards, articles, provenance-labelled guides and a 62-link community guide directory (links only). |
| **Lab (legacy prototype)** | An original 60 Hz Forge simulator, dummy tools, notation trials, Bifrost export readers and bounded file-header inspection. **Not the Brawlhalla game.** |
| **Planning** | Weekly calendar, in-app reminders, printable practice sheets, goals and read-only week-plan sharing. |
| **Settings** | Five themes, accessibility options, local backups, restore preview, section clearing and data exports. |

See [`docs/roadmap.md`](docs/roadmap.md) for what was tested, what remains unverified, and the full release ledger.

## Roadmap: official Brawlhalla Training Mode companion

The next major Lab direction is **not** to create a Brawlhalla clone. SAGE FORGE will remain a separate coaching application and use the player's installed **official Brawlhalla** client for actual gameplay.

Proposed training workflow:

1. Choose a training objective in SAGE FORGE.
2. Review a suggested legend, weapon and practice setup.
3. Explicitly launch the installed Brawlhalla client from the desktop app.
4. Enter and configure Brawlhalla Training Mode **manually**.
5. Practice using the official game's own mechanics and tools.
6. Return to SAGE FORGE to log results and review authorized recordings.
7. Use the observations to choose the next practice session.

**Integration boundary:** The planned launcher does not inject into, patch, automate, or control the game. There is no verified official interface for automatically entering or configuring Training Mode. Game launching, AI analysis, ForgeTube and pro-comparison features are proposals, not present-day capabilities.

Phase 1 of the AI gameplay-intelligence expansion is adopted in `3.0.0-remake.17` as ADRs 0012–0016 (superseding ADRs 0003, 0004 item 8, 0005 and 0009); the architecture, evidence labels and phases 1–9 are in [`docs/AI_PLATFORM.md`](docs/AI_PLATFORM.md). Phase 2 ships in `3.0.0-remake.18`: **My Gameplay** imports, validates and plays local video and keeps only clip metadata. No frame sampling, analysis, YouTube, pro-database or coaching code has shipped yet.

### Proposed phases

| Phase | Goal | Status |
| --- | --- | --- |
| 0 | Architecture decisions, security and desktop runtime verification | Planned |
| 1 | Explicit launch of installed official Brawlhalla from Tauri | Planned |
| 2 | Lab redesign with Training Mode setup guides and session review | Planned |
| 3 | Evidence-linked coaching plans and session tracking | Planned |
| 4 | Authorized local video analysis | Planned |
| 5 | In-app YouTube study using official embedding and permitted media workflows | Planned |
| 6 | Pro gameplay study, comparisons and practice recommendations | Planned |
| 7 | Integrated coaching, testing, accessibility and release validation | Planned |

The existing Forge simulator will remain labelled as a legacy prototype until any migration is completed and verified.

## Project structure

| Path | Purpose |
| --- | --- |
| `packages/core` | Pure TypeScript state, migrations, planning, ranked data, reports, statistics, simulator and import contracts. |
| `packages/content` | Versioned drills, guides, roster, guide-directory links and provenance metadata. |
| `apps/web` | React + Vite interface and installable web shell. |
| `apps/desktop` | Tauri 2 desktop wrapper; runtime verification pending. |
| `services/sidecar-python` | Optional sidecar design stub and synthetic-frame measurement prototype; not launched by the app. |
| `tests/fixtures` | Synthetic test data. |
| `docs` | Architecture decisions, technical contracts, roadmap, research and backlog. |
| `scripts` | Icon generation, sample clip generation, roster verification and generated documentation. |

## Data, privacy and security

- Saved app state uses the localStorage key `sage-forge.state` (schema v3).
- Backups use checksums and a confirmation-first restore preview.
- The web shell has no background synchronization, telemetry, or push notifications.
- Current API requests happen only after explicit player actions such as Sync, Refresh, or Fetch leaderboard.
- Local replay videos are played on-device and are not uploaded or copied into saved state.
- `.bhreplay` / `.replay` files are currently referenced by name only, not decoded.
- The Lab's synthetic frame extractor does not decode real gameplay videos.
- File signature recognition is not permission to execute, unpack, or import a file.
- The official game and third-party assets remain subject to their respective terms and permissions.

For complete rules, see [`AGENTS.md`](AGENTS.md), [`docs/content-policy.md`](docs/content-policy.md) and [`docs/decisions/`](docs/decisions/).

## Brawlhalla data and artwork

SAGE FORGE uses explicit user-triggered requests to the public Brawlhalla v1 API for ranked statistics, tracked players, ladders and legend roster updates. Local snapshots power trends and comparisons; derived estimates are labelled and are not official placements.

Bundled legend portraits, weapon icons and rank banners are Brawlhalla game artwork, not open-licensed assets. Their use and redistribution must be reviewed against the relevant rights and terms. The roster verification script last recorded **49/49** legend matches and **49/49** matching portrait files on **24 December 2026** (per the repository's release ledger); this is not a claim of current live coverage.

## Quality and verification

The documented `3.0.0-remake.21` baseline is **520 Vitest tests in 36 files** (including an asset guard that checks every bundled legend portrait and roster weapon icon is a real PNG with provenance), TypeScript checks for core and web, and a production Vite build. GitHub Actions also runs `cargo check` for the desktop shell. The first documented green CI run was **24 December 2026** (`51596359394`). These figures describe the release ledger in [`docs/roadmap.md`](docs/roadmap.md), not a new verification run.

```bash
npm run check
npm run test:watch
node scripts/verify-roster.mjs
python3 services/sidecar-python/sidecar.py --manifest
python3 services/sidecar-python/extractor.py --selftest
```

`verify-roster.mjs` requires network access. The Python prototype self-test uses synthetic PPM frames.

## Documentation

| Document | Contents |
| --- | --- |
| [`docs/AI_PLATFORM.md`](docs/AI_PLATFORM.md) | Architecture of the AI gameplay-intelligence platform (ADR 0012–0016, phases 1–9). |
| [`docs/roadmap.md`](docs/roadmap.md) | Shipped, verified, unverified and open work. |
| [`docs/decisions/`](docs/decisions/) | Binding ADRs 0001–0016 for the current release (0012–0015 supersede 0003/0004/0005/0009). |
| [`docs/FORGE_SIMULATOR.md`](docs/FORGE_SIMULATOR.md) | Existing Forge-owned simulator and training schemas. |
| [`docs/BIFROST_INTEGRATION.md`](docs/BIFROST_INTEGRATION.md) | Current user-picked Bifrost export readers and limitations. |
| [`docs/MEASUREMENT_PIPELINE.md`](docs/MEASUREMENT_PIPELINE.md) | File signatures, header probes and synthetic extractor. |
| [`docs/content-policy.md`](docs/content-policy.md) | Evidence vocabulary and content rules. |
| [`docs/recommendations.md`](docs/recommendations.md) | Feature candidates and status. |
| [`docs/remaining-backlog.md`](docs/remaining-backlog.md) | Owner-gated and closed work. |
| [`docs/status.md`](docs/status.md) | Register status by area, generated from `docs/recommendations.md`. |
| [`docs/inventory-triage.md`](docs/inventory-triage.md) | Classification of every planning-inventory line. |
| [`docs/proposals/`](docs/proposals/README.md) | Draft ADR amendment proposals — not adopted. |
| [`CHANGELOG.md`](CHANGELOG.md) | Version history. |
| [`AGENTS.md`](AGENTS.md) | Contributor and agent instructions. |

Generated references: [`docs/file-types.md`](docs/file-types.md), [`docs/file-signatures.md`](docs/file-signatures.md) and [`docs/status.md`](docs/status.md) must be regenerated from their data tables rather than edited by hand.

## Themes and accessibility

Five themes ship: **Midnight**, **Noir**, **Arena**, **Blueprint paper**, and **Contrast**. Settings also provide font sizing, reduced motion, larger targets, plain-language mode, remappable shortcuts, an optional timer chime and calendar event themes (on by default: seasonal and holiday windows tint the dark themes’ accents, while Paper and Contrast keep their palette). Theme tokens live in `apps/web/src/styles/tokens.css`.

## Versioning and contributing

Workspace, application, content and Tauri versions are aligned at `3.0.0-remake.21`. The state schema and export formats have separate version numbers and change only with tested migrations or format updates.

Before contributing, read [`AGENTS.md`](AGENTS.md), preserve provenance and privacy boundaries, and run `npm run check`. New official-client integration work must be documented in superseding ADRs **before** old restrictions are described as removed.

---

**SAGE FORGE is an independent player-development project. It is not an official Brawlhalla client or a Ubisoft product.**
