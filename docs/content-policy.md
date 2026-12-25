# Content policy

Every claim in SAGE FORGE says where it comes from and how sure it is. This page
defines the vocabulary, the provenance fields, and the rules the bundled content
must follow. Decisions that shaped it: [ADR 0002](decisions/0002-pure-core-and-content-provenance.md),
ADR 0004 and 0005 (superseded by [ADR 0013](decisions/0013-authorized-media-analysis.md)
and [ADR 0014](decisions/0014-capability-based-file-handling.md)), and the AI
platform rules in [ADR 0015](decisions/0015-analysis-pipeline-and-evidence.md)
and [ADR 0016](decisions/0016-pro-database-comparison-and-platform-state.md).

## Status vocabulary

`Provenance.status` is one of four values. The UI shows them as badges via
`statusLabel()`.

| Status | UI label | Use it for | Never use it for |
| --- | --- | --- | --- |
| `authored` | Forge-authored | Training design, coaching questions, drill structure, product policy (including the file-type registry, the file-type policy and the file-signature inspection table). Written for Forge; true by construction, not by measurement. | Anything presented as a game fact or a measured value. |
| `community` | Community knowledge | Roster or convention details that are widely used but not confirmed by an official source — e.g. the two authored weapon tags Battle Boots and Chakram, and community-maintained rank cutoffs. | Data that an official API returned. |
| `verified` | Verified | Values taken from a named source on a stated date and reproducible: legend names, weapon pairs and base stats from the Brawlhalla Developer API static legend list (2026-12-24); weapon rows the API confirms. | Anything inferred, averaged or remembered. "Verified" means verified against that source on that date, not verified by play-testing. |
| `deprecated` | Deprecated | Content kept only for migration or history; must not be shown as current advice. No bundled entry currently uses it. | Hiding an error — fix or remove the entry instead. |

If a claim does not fit a status honestly, it does not ship.

## Provenance fields

Each content record carries a `provenance` object (`Provenance` in
`packages/core/src/types.ts`):

| Field | Meaning |
| --- | --- |
| `origin` | Who or what the record comes from (e.g. "Forge-authored training design (v3 remake)", "Brawlhalla Developer API"). |
| `status` | One of the four values above. |
| `patchScope` | Whether the claim is patch-independent or tied to a patch/menu state. Authored drills are patch-independent; the bot ladder notes that Training Mode menu labels may change between patches. |
| `evidence` | Why the record is credible: its source, the test conditions, or the design rationale. |
| `confidence` | `low` \| `medium` \| `high` — how much weight the reader should put on it. |
| `limitations` | What the record explicitly does **not** establish. Required, not optional. |
| `retrievedAt` | ISO timestamp for data fetched from a live source; `null` for authored content. |
| `iconSource` | Present only on rows that ship official artwork: `{ url, page, retrievedAt }`. |

Tests in `packages/content/test/content.test.ts` fail if a record is missing a
provenance field or uses a status outside the vocabulary.

## What is bundled, and what it rests on

| Bundle | Entries | Status | Source / basis | Retrieved |
| --- | --- | --- | --- | --- |
| Drills | 26 (20 standard plus three `warm-up` and three `short` variants) | `authored` | Training design, patch-independent. Variants are shorter or gentler entries of an existing drill (`Drill.variant`); they carry the same rules. No legend-specific drill text, no weapon-use instructions. | — |
| Bot gates | 5 tiers | `authored` | Practice tasks; descriptions avoid exact menu labels. | — |
| Library articles | 8 | `authored` | Questions and method ("how to check"), no frame numbers or true-combo claims. | — |
| Practice guides | 7 (4 `community`, 3 `authored`) | `community` / `authored` | *Training mode* and *Replay review* are generalised from Brawl Academy community guides; *Screen and controls* documents in-game menus from the Brawlhalla Wiki Settings/Controls pages (read 2026-12-24) plus community preferences and says to check the current menu; *Session structure*, *Observation procedure*, *Building a warm-up* and *Reviewing a loss* are Forge-authored training method. The observation procedure explains how to measure a move in Training Mode and bundles no frame numbers or damage values. A section may carry `drillIds` for a *Try it in Train* button; the ids must exist in the drill list and the button only opens that drill. No weapon-use, legend-specific or frame-data claims. | 2026-12-24 |
| Legends | 49 | `verified` | Brawlhalla Developer API static legend list: names, weapon pairs, base stats (strength / dexterity / defense / speed, 0–10). `RANDOM` is excluded. | 2026-12-24 |
| Weapons | 14 (12 API-confirmed, 2 `community` tags) | `verified` / `community` | Icon glyphs for the 12 API-confirmed weapons are the official in-game artwork from the Brawlhalla Wiki (Fandom). | 2026-12-24 |
| File-type registry | 114 extensions in 12 categories | `authored` | Product policy, patch-independent. | — |
| File-signature table | 40 signatures in 10 families (34 `inspect-header`, 6 `refuse-run`) | `authored` | Forge-authored inspection table (ADR 0010): magic bytes, container framing and text heuristics from the public format specifications. Never changes a file-type registry level. | — |
| Guide directory | 62 public links | `community` | Links only, curated from the research sweeps recorded in [`docs/research/guides-catalogue.md`](research/guides-catalogue.md): title, creator, source type, level, topics, an estimated patch-fragility and the date the link was last checked. Forge does not host, embed, endorse or verify them, and the app fetches nothing until a link is pressed. | 2026-12-24 |

`CONTENT_VERSION` (currently `3.0.0-remake.19`) is exported from
`packages/content` and shown in Library together with the patch scope above.
Bump it whenever content or the meaning of a record changes.

### Rank cutoffs

The Elo cutoffs shown on Home (Bronze 910, Silver 1130, Gold 1390, Platinum
1680, Diamond 2000) are community-maintained values, labelled as such in the UI.
Valhallan is a regional leaderboard position and deliberately has **no** Elo
floor. A stats sync always shows the tier the API reported for the player; the
cutoffs are only used to describe what comes next.

### Artwork and provenance in the UI

Legend portraits, rank banners and weapon icons are Brawlhalla game art, © Blue
Mammoth Games, bundled for identification only and not open-licensed. Their
sources and retrieval date (2026-12-24) are recorded in the content data and
shown in Library; the README tells anyone redistributing the app to check
Brawlhalla's terms first.

## File-type registry policy

- A format is only called **supported** at the level it actually gets:
  `import-export` (Forge backup JSON only), `export` (`.md`, `.csv`, `.jsonl`),
  `viewer` (`.mp4`, `.webm`, `.mkv`, `.mov`, played by the built-in media
  player when it supports the codec), `filename-only` (`.bhreplay`, `.replay`,
  `.rpl` — name in a note, never opened).
- Everything else is `catalogued` (reference only — never opened, parsed, run,
  stored or written) or `blocked` (refused by design: executables, scripts,
  model pickles, key material, encrypted blobs and packet captures).
- The registry is policy, not a loader: no code path opens a file because it is
  listed. Current counts: 1 import-export, 4 export, 4 viewer, 3 filename-only,
  81 catalogued, 21 blocked (114 total). `.ics` is export-only: Forge writes a
  one-way calendar file with no alarms and never imports it.
- **ADR 0014 (2026-12-25) supersedes ADR 0005's blanket rule.** Capability
  levels are now capability-specific and rise only in the phase that ships the
  code path, tests and docs (`media-analyze` and `import-data` are defined in
  ADR 0014; none is used yet, so the counts above are unchanged in
  `3.0.0-remake.18`). The four `viewer` video rows play in the Replay viewer
  and, after the validation ladder, in My Gameplay (phase 2), which keeps only
  a clip's base name and verified header facts; `media-analyze` stays unused
  until frame sampling ships in phase 4. Files are never executed, unpacked,
  unpickled or loaded as code; every opened file passes the validation ladder
  (extension hint → magic bytes → header probe → size cap → typed reader). See
  [`docs/AI_PLATFORM.md`](AI_PLATFORM.md) for the phases.
- The human-readable list is [`docs/file-types.md`](file-types.md), generated
  from the registry by `scripts/write-file-types-doc.mjs`; `content.test.ts`
  fails if the page and the registry disagree. Do not edit it by hand.
- Full list and reasoning: [ADR 0005](decisions/0005-file-type-registry-and-exports.md).

## Signature inspection policy (ADR 0010)

- The Lab's file-signature inspector uses its own table,
  `packages/content/data/file-signatures.json`: **40 signatures in 10 families**
  — 34 `inspect-header` and 6 `refuse-run` (ELF, Mach-O, PE, PEM, pickle, WASM).
  A signature says what a file claims to be from its leading bytes and nothing
  more; the extension is a hint and never decides a match.
- Text heads are classified into **21 kinds** in
  `packages/core/src/fileSignatures.ts`; PEM blocks and shebang scripts are
  refused (`refuse-run`). Nothing classified as text is imported or evaluated by
  the inspector.
- Header probes (`packages/core/src/headerProbes.ts`) read dimensions, frame
  rate, duration or sample rate for **13 formats** from the bytes already in
  memory. In the Lab a probe result is an on-screen observation and is never
  stored; My Gameplay (phase 2) runs the same probes during validation and
  keeps a clip's base name plus its verified header facts in the local clip
  list — never the video, its path or its frames. No payload is decoded by the
  probe; video frame decoding for authorised local recordings is permitted only
  by the ADR 0013/0015 pipeline as its phases ship (no frame decoding or
  sampling ships in `3.0.0-remake.18`; phase 2 validates and plays local video
  through the built-in media player).
- Matching a signature never changes a level in the file-type registry above,
  and a `refuse-run` row is never opened, parsed, executed, loaded or stored.
- The human-readable list is [`docs/file-signatures.md`](file-signatures.md),
  generated from the table by `scripts/write-signatures-doc.mjs`; `content.test.ts`
  fails if the page and the table disagree. Do not edit it by hand.

## Guide directory policy (links only)

- The community guide directory (`packages/content/data/guide-directory.json`)
  is **research as links, not lessons**. An entry records a public resource —
  title, creator, source type, level, topics, an estimated `patchFragility`
  (`low` / `medium` / `high`) and `lastChecked` — plus one line saying what it
  is. Its status is `community`, never `verified`.
- Every URL is `https:`. A `steamId` is recorded only on Steam guides and must
  match the URL. Nothing is fetched, embedded, proxied or cached by Forge; a
  link opens in a new tab only when the player presses it, and Search everything
  matches directory entries from the bundled text alone.
- Kept out by curation: weapon-specific combo guides, tier lists, cheat or
  boost guides, paid coaching listings, short-form clips, stats aggregators
  (terms/privacy) and guides that mark themselves outdated. The list stays free
  of weapon-use wording, frame numbers and combo claims (`content.test.ts`).
- `lastChecked` must equal the shared provenance `retrievedAt` date; a new
  sweep adds new entries or updates the date and re-checks the links.
- The directory joins Library search as kind `directory` and shows its
  fragility, topics and check date beside each link.

## Hard boundaries

- **No weapon-use instructions.** Weapons appear only as roster tags (icon,
  name, API-confirmed pair) on legends and in the weapon list.
- **No legend-specific drill text.** Drills are written for any legend; the
  player's chosen legends only tag their notes and sessions.
- **No frame data or true-combo claims.** The Library explains how to test a
  sequence in Training Mode; it does not say which sequences are true on any
  patch. The Lab's simulator runs on `forgeModelMoveset()` model placeholders
  for Forge's own `forge-trainee` actor (`evidence: "model"`); they are labelled
  *Model placeholder* in the UI and are not Brawlhalla data. A mechanics record
  becomes `training-mode-observed` only through the change queue with a written
  procedure (ADR 0008). Bifrost frame logs are low-confidence candidates and
  never admitted; imported stats and notes keep their provenance labels
  ([BIFROST_INTEGRATION.md](BIFROST_INTEGRATION.md)). Analysis output (ADR 0015)
  uses four separate labels — `verified-data`, `visual-estimate`,
  `ai-interpretation`, `unknown` — and a visual estimate is never a game fact,
  frame-data value, hitbox, damage number or input.
- **No game replay decoding.** `.bhreplay` and `.replay` files are referenced by
  name only. The Replay viewer and My Gameplay play ordinary video files and
  say so; My Gameplay validates the bytes first and saves only base name and
  header facts. Authorised local recordings may be decoded and frame-sampled by
  the ADR 0013/0015 pipeline as its phases ship; no frame decoding or sampling
  ships today.
- **No invented observations.** Forge never presents inferred coaching as
  observed events. Markers, summaries and next actions are the player's own
  words; coach insights are labelled as suggestions drawn from the player's logs
  or from evidence-linked analysis, with confidence and `unknown` where data is
  missing. A pro database row keeps its source and retrieval date; comparisons
  that fail the mode/matchup/recording-condition gates say `not-comparable`.
- **No personal data in shipped files.** Bundled content, tests and fixtures use
  synthetic values only. A stats sync stores the player's own Brawlhalla ID on
  their device only; it is not sent anywhere else.
- **No live artwork fetching.** Artwork is bundled with a recorded source; the
  API answers contain no image fields.

## Adding or changing content

The step-by-step routine, with tick boxes per content type, is
[`docs/content-authoring-checklist.md`](content-authoring-checklist.md). In short:

1. Pick the status honestly and write every provenance field, including
   `limitations`.
2. If the claim depends on a patch, say so in `patchScope` and do not bundle it
   as patch-independent.
3. Keep authored content free of personal data and of the hard boundaries above.
4. Bump `CONTENT_VERSION`, update `CONTENT_PATCH_SCOPE` if the bundle-level
   statement changed, and run `npm run check`.
5. If the change touches the registry or the signature table, update the
   counts and assertions in `packages/content/test/content.test.ts`, the ADR
   (0005 or 0010) and regenerate the page with the matching `scripts/write-*-doc.mjs`
   script.
6. If the change moves a register row or a backlog count, run
   `node scripts/write-status-doc.mjs` and keep `docs/remaining-backlog.md` in
   step — `content.test.ts` fails when the generated [`status.md`](status.md),
   the register and the backlog disagree.
