# Forge 2.0.0 — Study Organization

## Release objective

Turn the Pro Study foundation into a practical personal research workspace. v2.0.0 does not claim to ship a curated, independently verified professional-player archive or automatic media analysis.

## Delivered features

### Collections

- Create and describe personal research collections.
- Rename, archive, restore and delete collections.
- Browse saved material by collection.
- Collection deletion removes membership links while preserving saved items and study notes.

### Saved study material

Six user-managed material types are supported:

1. General reference.
2. Video.
3. Replay link.
4. Player-profile record.
5. Tournament/event record.
6. Match/set record.

Records may contain an HTTPS source URL, source name, user-labelled source class, source status, source checked date, event date, player/event/set context, manual bookmark timestamp, tags and an optional link to a curated Forge Knowledge Base entry.

### Structured research notes

- Direct observations remain separate from personal interpretation.
- Open questions and next study steps are preserved explicitly.
- A study session has a date, duration and optional saved-item/collection references.
- Study history can be searched and read without requiring the original source to be online.

### Backup and restore

- Export all collections, bookmarks and study sessions as a portable JSON pack.
- Validate and preview imported packs before merge.
- Skip identical records; stop on conflicting IDs; never overwrite automatically.
- Validate all record relationships and limits before saving.

## Data and source boundaries

- Local storage key: `forge.study.workspace.v1`.
- Pack format: `forge-study-workspace`, version `1`.
- Pack size limit: 1,000,000 bytes.
- Workspace limits: 80 collections, 400 saved items and 600 study sessions.
- Source URLs must be credential-free HTTPS links.
- Source class and status are user-labelled metadata, not independent verification.
- Bookmark timestamps are manual offsets; linked video/replay content is not parsed.
- The workspace stores URLs and notes, not replay/video bytes, local file paths, browser object URLs or account credentials.
- No automatic scraping, media downloading or network synchronization is introduced.

## Preserved systems

Replay Intelligence 3.0, Match Vault, Watch Lab, Competitive Academy, Training Dojo, Player Development Journal, Learning Workflow, Adaptive Coach and the six-system product layout remain in place.

## Validation

See `PROJECT_STATUS.md` and the release validation recorded at packaging time for exact automated test, build, replay fixture, archive, checksum, local HTTP, and static HTML audit results. Native Tauri installer compilation and pixel-level screenshot review are not implied by a successful web build.

## Release validation — 5 November 2026

- `npm run check`: 234 tests passed, 0 failed, 1 fixture-dependent test skipped in the general suite.
- `FORGE_REPLAY_SAMPLE='/mnt/data/[11.00] SmallFortressof (4).replay' npm run test:sample`: 1 real format-271 replay regression passed; stored and calculated checksums both matched.
- `npm run build`: passed.
- Static HTML audit: 340 IDs, no duplicate IDs, no broken non-empty in-page anchors.
- Local HTTP smoke tests: `/`, `/index.html`, `/src/app.js`, `/src/study-organization.js` and `/src/styles.css` returned HTTP 200; an unsupported API endpoint was rejected with HTTP 400.
- Browser screenshot capture was attempted with headless Chromium but timed out; no pixel-level visual review is claimed.
- Native Tauri installer compilation was not attempted because Cargo/Rust is not installed in the environment.
- The final ZIP is integrity-tested and checksum-verified; its extracted copy is re-tested and rebuilt as the final package gate.
