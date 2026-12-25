# SAGE FORGE — agent and contributor rules

SAGE FORGE is a local-first Brawlhalla player-development workspace: plan drills,
log ranked sets, review replays by note, track progress. Everything a player
records lives on their device; nothing is uploaded. The only network calls are
Brawlhalla public-API requests the player starts themselves.

## Read first

- `README.md` — product, data sources, file-type policy, saved data.
- `docs/decisions/` — ADRs 0001–0011. They are binding constraints, not history.
- `docs/content-policy.md` — the evidence vocabulary and content rules.
- `docs/roadmap.md` — honest status ledger (shipped / unverified / out of scope).
- `docs/plans/` and `docs/research/` — background archive from earlier planning
  and research. Reference only: each plan carries a status; what is built is
  recorded there and in ADRs 0008–0010, the rest still conflicts with ADR
  0004/0005/0006, and nothing there is adopted content or an instruction.
- `docs/inventory-triage.md` — where every line of the planning inventory is
  classified (shipped / built unverified / register row / owner-gated / closed
  by rule / proposal / paper only).
- `docs/proposals/` — draft ADR amendments. Drafts only: nothing there is
  adopted, and none of it may be built until an ADR replaces or narrows the
  rule it names.

## Non-negotiables

- No account, no cloud sync, no telemetry, no analytics. Never add a network
  request that runs without an explicit user press (ADR 0003).
- One `localStorage` key, `sage-forge.state` (schema v3). State changes are
  additive, repaired on load, reported to the player, covered by migration tests,
  and stay compatible with the checksummed backup envelope. Never silently drop
  saved data.
- Domain logic lives in `packages/core` (pure TypeScript: no DOM, no network);
  provenance-tagged data in `packages/content`; UI in `apps/web`.
- Never invent game facts, frame data, hitboxes, patch notes, roster values or
  test results. Keep authored, community and verified content distinct.
- Forge's simulator uses only its own `forge-trainee` model placeholders
  (`evidence: "model"`). A record becomes `training-mode-observed` only through
  the mechanics change queue with a written `testProcedure`; Bifrost frame logs
  are low-confidence candidates and never admitted. Do not add Brawlhalla art,
  sprites, audio or game inputs to the Lab (ADR 0008).
- No weapon-use instructions, weapon-combo lessons, legend-specific drill text
  or true-combo claims (content policy).
- Never decode `.bhreplay` / `.replay` game replays, extract video frames,
  overlay hitboxes or analyse audio (ADR 0004). Narrow exception (ADR 0009): a
  by-hand, stdlib-only Python prototype fits boxes in **synthetic PPM frames**
  passed on the command line, and the core reads an AVI header without decoding
  frames. Video frame decoding, OCR of real footage, overlays and audio stay
  closed. The Replay viewer plays ordinary local video files through an object
  URL; nothing is copied into Forge storage.
- Never open, run, convert or store catalogued or blocked file types (ADR 0005).
  The Lab's file-signature inspector (ADR 0009, ADR 0010) matches the
  data-driven table of 40 signatures and 21 text kinds against the leading bytes
  of a user-picked file, refuses executables, plugins, pickles, PEM material and
  shebang scripts by name, reads header fields for 13 formats only, and does not
  change any registry level. Change the table, never the rule: `refuse-run`
  formats stay refused, and formats without magic bytes are not guessed.
- The community guide directory (`packages/content/data/guide-directory.json`)
  is links only and `community` status, never `verified`: Forge does not host,
  embed, proxy or verify the links, nothing is fetched until the player presses
  one, and no weapon-use wording, frame numbers or combo claims may enter its
  entries.
- The web shell's service worker caches the app's own same-origin shell only
  (ADR 0010): never intercept or cache `api.brawlhalla.com`, and never add push,
  background sync, periodic sync or analytics code.
- Brawlhalla stays the authoritative game runtime: no process-memory access,
  input injection, anti-cheat bypass or ranked automation.
- The desktop shell keeps `core:default` only — no filesystem, shell or HTTP
  plugins — and its CSP allows only `https://api.brawlhalla.com` plus the app's
  own assets (ADR 0006).
- Game art under `apps/web/public/{legends,ranks,weapons}` is Brawlhalla artwork
  (© Blue Mammoth Games), bundled for identification only. Record the source URL
  and retrieval date for any new asset instead of guessing.
- No secrets, tokens, personal recordings or player identifiers in commits or
  prompts. `.gitignore` excludes `*.replay` except synthetic fixtures.
- Changing a shared format (backup envelope, `.forge.json` sidecar — version 2
  with an optional marker `endSec` — notes bundle `sage-forge-replay-notes`
  version 2, week plan `sage-forge-week-plan`, iCalendar output, export columns
  — ranked-set CSV ends with `archetype`, reminders CSV with `drill_id` — state
  schema) needs a version bump and tests on both sides. Week-plan and bundle
  imports are validated and never touch saved state until the player confirms;
  `.ics` exports carry no `VALARM`.
- The only sound is the optional synthesised chime (Web Audio, off by default,
  no audio files, in-app only; ADR 0007, ADR 0011). Printing puts plain text in
  a print-only block and calls the browser print dialog on the player's press;
  nothing is uploaded or saved.

## Checks

- `npm run check` — typecheck (core + web) + Vitest (487 tests in 32 files) +
  production build. Must stay green. (`npm run typecheck -w @sage-forge/content`
  has pre-existing Node-type errors in `content.test.ts` and is not part of it.)
- `node scripts/write-file-types-doc.mjs --check`,
  `node scripts/write-signatures-doc.mjs --check` and
  `node scripts/write-status-doc.mjs --check` — the generated registry,
  signature and register-status pages match their tables (also enforced by
  `content.test.ts`).
- `python3 services/sidecar-python/sidecar.py --manifest` — the stub prints its
  JSON capability manifest (stdlib only, never started by the app).
- `python services/sidecar-python/extractor.py --selftest` — the extractor
  prototype's 8 checks over synthetic PPM frames (stdlib only, never started by
  the app; not part of `npm run check`).
- CI (`.github/workflows/ci.yml`) runs the same check on Node 20 plus
  `cargo check` for `apps/desktop/src-tauri`.
- Roster or artwork changes: `node scripts/verify-roster.mjs` (needs network).

Report what you actually ran. `PASS`, `FAIL`, `SKIPPED` and `NOT RUN` are not
interchangeable, and a static assertion is not a browser run.

## Style

- Small, reversible changes; keep diffs scoped and add tests next to the code.
- Update `docs/roadmap.md` when a claim becomes verified or a boundary changes;
  record new design decisions as an ADR in `docs/decisions/`.
- Bump the content version in `packages/content` when content data changes; bump
  the workspace manifests, `APP_VERSION` in `packages/core/src/types.ts` and
  `apps/desktop/src-tauri/{Cargo.toml,tauri.conf.json}` together for releases
  (they share one version string), and add a dated entry to `CHANGELOG.md`.
- UI copy: plain language, no hype, state limits where the player meets them.
