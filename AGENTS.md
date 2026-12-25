# SAGE FORGE — agent and contributor rules

SAGE FORGE is a local-first Brawlhalla player-development workspace: plan drills,
log ranked sets, review replays by note, track progress, and — under ADRs
0012–0016 — analyse authorised gameplay recordings, study pro gameplay through
official YouTube methods and coach from evidence. Everything a player records
lives on their device; nothing is uploaded. Network calls are the explicit
player-started requests named in ADR 0012 only.

## Read first

- `README.md` — product, data sources, file-type policy, saved data.
- `docs/decisions/` — ADRs 0001–0016. They are binding constraints, not history.
  ADRs 0003, 0004 (item 8), 0005 and 0009 are superseded by 0012–0015 and kept as
  history.
- `docs/content-policy.md` — the evidence vocabulary and content rules.
- `docs/roadmap.md` — honest status ledger (shipped / unverified / out of scope).
- `docs/AI_PLATFORM.md` — architecture of the AI gameplay-intelligence platform
  (ADR 0012–0016): pipeline stages, evidence labels, phases 1–9, what stays
  closed.
- `docs/plans/` and `docs/research/` — background archive from earlier planning
  and research. Reference only: each plan carries a status; what is built is
  recorded there and in ADRs 0008–0016; any line that still conflicts with a
  current ADR needs a superseding ADR first, and nothing there is adopted
  content or an instruction.
- `docs/inventory-triage.md` — where every line of the planning inventory is
  classified (shipped / built unverified / register row / owner-gated / closed
  by rule / proposal / paper only).
- `docs/proposals/` — draft ADR amendments. Drafts only: nothing there is
  adopted, and none of it may be built until an ADR replaces or narrows the
  rule it names.

## Non-negotiables

- No account, no cloud sync, no telemetry, no analytics, no background network
  requests. Every outbound request needs an explicit player press; only the
  named providers in ADR 0012 are allowed (Brawlhalla public API, official
  YouTube embed loaded on press, YouTube Data API v3 with the player's own key,
  and later a per-request-consented cloud AI). Keys stay local, never in
  exports or logs; no key ships. No provider is added without editing the
  ADR 0012 table first.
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
- Never decode `.bhreplay` / `.replay` game replays: they stay
  `filename-only`, referenced by name only (ADR 0004 items 1–2, reaffirmed in
  ADR 0013 item 5). Authorised local recordings may be decoded and frame-sampled
  only through the ADR 0013/0015 pipeline, with validation before decode and
  `visual-estimate` labels (method + confidence) on everything derived from
  pixels; never present estimates as exact game state, hitboxes, frame data,
  damage or inputs. Audio analysis stays out of scope. No model weights or new
  dependency without a written proposal and owner approval. Cloud processing
  only through the per-request consent dialog (ADR 0012). The Replay viewer
  and My Gameplay play ordinary local video files through an object URL; My
  Gameplay runs the validation ladder first and keeps only a clip's base name
  and verified header facts in `mediaClips` — never the video, its path or its
  frames — and nothing is copied into Forge storage.
- Never execute, unpack, unpickle, load as code or store imported files (ADR
  0014). Every file opened goes through the validation ladder (extension hint →
  magic bytes → header probe → size cap → typed reader); the extension never
  decides. Executables, scripts, plugins, pickles, PEM material and shebang
  scripts stay refused by name and signature. A file-type level rises only in
  the phase that ships its code path, tests and docs; the Lab's signature
  inspector (table of 40 signatures, 21 text kinds, header probes for 13
  formats) does not change a level by itself. Change the table, never the rule:
  formats without magic bytes are not guessed.
- The community guide directory (`packages/content/data/guide-directory.json`)
  is links only and `community` status, never `verified`: Forge does not host,
  embed, proxy or verify the links, nothing is fetched until the player presses
  one, and no weapon-use wording, frame numbers or combo claims may enter its
  entries.
- The web shell's service worker caches the app's own same-origin shell only
  (ADR 0010, reaffirmed by ADR 0012 item 7): never intercept or cache
  `api.brawlhalla.com`, YouTube, Google APIs or any other cross-origin request,
  and never add push, background sync, periodic sync or analytics code.
- YouTube is used only through the official embed
  (`https://www.youtube-nocookie.com/embed/<id>` in an iframe inserted after
  the player presses *Load player*) and optionally the public Data API v3 with
  the player's own key on an explicit *Search*. Never download, proxy, record,
  decode or bypass YouTube access restrictions, ads or region/age gates.
- Analysis output carries one of four evidence labels — `verified-data`,
  `visual-estimate`, `ai-interpretation`, `unknown` (ADR 0015). Missing
  detector/model means `unavailable`; never fabricate an event, timestamp,
  player, number or source; every insight references its evidence. Coaching
  applies only with a button press; never write to the plan or logs silently.
  Pro database rows keep source + retrieval date; comparisons gate on mode,
  matchup and recording conditions and say `not-comparable` when they fail.
- Brawlhalla stays the authoritative game runtime: no process-memory access,
  input injection, anti-cheat bypass or ranked automation.
- The desktop shell keeps `core:default` only — no filesystem, shell or HTTP
  plugins. Its CSP starts as `api.brawlhalla.com` plus the app's own assets
  (ADR 0006) and gains only the narrow directives ADR 0012 names for a shipped
  phase (no wildcard hosts, no `unsafe-eval`, no remote script sources).
- Game art under `apps/web/public/{legends,ranks,weapons}` is Brawlhalla artwork
  (© Blue Mammoth Games), bundled for identification only. Record the source URL
  and retrieval date for any new asset instead of guessing. Every legend in the
  roster must ship a real PNG portrait and every weapon a legend uses a real PNG
  icon (`apps/web/test/assets.test.ts`); never fall back to placeholder tiles.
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
- The Forge calendar (`packages/core/src/seasonal.ts`) is Forge's own authored
  calendar theme set (seasons and widely observed holidays on the device's
  local date). It is not a Brawlhalla schedule: copy must keep the “not a game
  schedule” disclosure, nothing is fetched for it, and `data-event` on `<html>`
  only swaps CSS accent tokens for the dark themes — Paper and Contrast keep
  their palette. `settings.eventThemes` (default on) is the switch.
- Secondary cards fold with `FoldCard` / `FoldGroup` (`apps/web/src/shared/ui.tsx`)
  so each view leads with its main task; cards holding unsaved drafts or the
  main task stay visible. Sidebar groups (`NAV_GROUPS`) collapse to their
  labels and reopen for the active view.
- The bundled Replay viewer sample clip (`apps/web/public/samples/forge-sample-clip.webm`)
  is a synthetic clip generated from code (`scripts/gen-sample-clip.html`,
  WebCodecs VP9 + Opus, no ffmpeg and no new dependency). It is not gameplay,
  not Brawlhalla footage and not a recording of anyone's match, and it carries
  no game art, audio or inputs; copy, the samples README and ADR 0004 item 10
  must keep that disclosure and match the facts its header states
  (`apps/web/test/sampleClip.test.ts`).

## Checks

- `npm run check` — typecheck (core + web) + Vitest (520 tests in 36 files) +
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
