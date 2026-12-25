# Content authoring checklist

For anyone adding or changing bundled content in `packages/content`: a drill, a
practice guide, a Library article, a bot-ladder tier, a guide-directory link, a
file-type or signature entry, or a roster row. It turns
[the content policy](content-policy.md)
into steps you can tick off. The policy is the rule; this page is the routine.
Boundaries that change along the way are recorded in
[`docs/decisions/`](decisions/README.md).

## 1. Before you write a word

- [ ] Decide what kind of claim you are making. Training method and product
      policy are `authored`; widely used convention without an official source
      is `community`; data fetched from a named source on a stated date is
      `verified`. If no status fits honestly, do not ship it.
- [ ] Read the hard boundaries in the [content policy](content-policy.md#hard-boundaries):
      no weapon-use instructions, no legend-specific drill text, no frame data
      or true-combo claims, no invented observations, no personal data.
- [ ] Check the idea against the [recommendations register](recommendations.md)
      and the [research archive](research/README.md) so you reuse the evidence
      label instead of inventing a stronger one.
- [ ] If the change needs a new boundary (a new format, a new source, a new
      kind of observation), stop: that is an ADR first (see
      [`docs/plans/README.md`](plans/README.md), "A plan that needs an ADR change
      stays on paper until that ADR exists").

## 2. Provenance fields (every record)

| Field | Check |
| --- | --- |
| `origin` | Names who or what the record comes from — not "Forge" alone if it came from a specific page or API. |
| `status` | One of `authored`, `community`, `verified`, `deprecated`. |
| `patchScope` | Say whether the claim is patch-independent. Anything tied to a menu label or a patch says so. |
| `evidence` | The source, the test conditions or the design rationale. For fetched data: endpoint and date. |
| `confidence` | `low`, `medium` or `high` — how much weight a reader should put on it. |
| `limitations` | What the record does **not** establish. Required; write the sentence a sceptical reader needs. |
| `retrievedAt` | ISO timestamp for fetched data; `null` for authored content. |
| `iconSource` | Only on rows that ship official artwork: `{ url, page, retrievedAt }`. Never on authored rows. |

`packages/content/test/content.test.ts` fails when a field is missing or a
status is outside the vocabulary. Do not weaken those checks to make a row
pass.

## 3. By content type

### Drill (`packages/content/data/drills.json`)

- [ ] Stable kebab-case `id` following the existing prefixes (`mv-`, `rc-`,
      `nt-`, `cp-`, `rv-`, `cs-`); never reuse an id for different content.
- [ ] `dimension`, `tier` (1–3), `minutes`, `summary`, `steps`,
      `successCriteria`, `scoring` (0–3), `targetReps` — filled in plain
      language the player can act on.
- [ ] Written for any legend: no legend names, no weapon instructions, no "this
      is true on patch X" claims.
- [ ] `limitations` says what the drill does not measure.
- [ ] If it belongs to a plan area or a bot gate, check the weekly-plan and
      ladder references still resolve (`content.test.ts` covers the ladder).

### Practice guide (`packages/content/data/guides.json`)

- [ ] A new guide keeps the shape: `id`, `title`, `summary`, `minutes`,
      `source`, `provenance`, `sections` (each with `id`, `heading`, and blocks
      of kind `paragraph`, `callout`, `table`, `list` or `steps`).
- [ ] `status` is `authored` or `community` — a guide is never `verified`.
      Community guides say what they generalised out (examples, legends, frame
      numbers) and name the pages they rest on in `source`.
- [ ] Community guides tell the reader to check their current menu where menu
      labels are involved.
- [ ] No frame numbers, damage values, true-combo claims, weapon-use lessons or
      legend-specific advice.
- [ ] Every section `id` is unique inside the guide: Help anchors are
      `#<guideId>-<sectionId>` and the Help search index uses them.

### Library article (`packages/content/data/library.json`)

- [ ] `question`, `whatWeKnow`, `whatIsUnverified`, `relatedDrillIds`,
      `provenance` — the "what is unverified" part is never empty and never
      softened into a claim.
- [ ] `relatedDrillIds` all exist in `drills.json`.
- [ ] Status `authored` (method and "how to check" articles).

### Bot-ladder tier (`packages/content/data/bot-ladder.json`)

- [ ] Keep criteria general enough to survive a menu change; no exact menu
      labels, no difficulty promises tied to a patch.
- [ ] `drillIds` all exist; `order` stays contiguous.

### File-type registry (`packages/content/data/file-types.json`)

- [ ] Pick the level the build actually reaches (`import-export`, `export`,
      `viewer`, `filename-only`, `catalogued`, `blocked`); listing is not
      support. Adding a row never makes a code path open that format.
- [ ] Bump `CONTENT_VERSION`, update the counts in `docs/content-policy.md`,
      the tests in `content.test.ts` and, if a level or boundary changed, ADR
      0005.
- [ ] Run `node scripts/write-file-types-doc.mjs` and commit
      [`docs/file-types.md`](file-types.md) — never edit that page by hand.

### Signature table (`packages/content/data/file-signatures.json`)

- [ ] New row: unique `id`, known `family`, `container`, `ext` hints, `magic`,
      a `match` with at least one non-empty clause, a `reason` longer than a
      phrase, and `disposition` `inspect-header` or `refuse-run` (never a new
      disposition without an ADR).
- [ ] Executables, plugins, pickles, PEM material, WASM and shebang scripts stay
      `refuse-run`; a reason for a refused row says it is never opened, parsed,
      executed or stored.
- [ ] Formats without reliable magic bytes are not guessed (no ONNX row).
- [ ] `detectFileSignature` and `inspectLeadingBytes` only read the header
      bytes the player picked; a new signature never changes a file-type
      registry level.
- [ ] Run `node scripts/write-signatures-doc.mjs` and commit
      [`docs/file-signatures.md`](file-signatures.md).
- [ ] If the row gets a header probe, add it to `headerProbes.ts` with tests on
      synthetic bytes and a note saying what is not read; video frames, pixel
      data and audio samples are never decoded.

### Community guide directory (`packages/content/data/guide-directory.json`)

- [ ] Links only: `https:` URL, unique `id` (`dir-…`) and URL, `creator`,
      `source` (from the fixed list), `level`, at least one `topic`,
      `patchFragility` (`low` / `medium` / `high`), `lastChecked` equal to the
      shared policy's retrieval date, and a one-line `note` saying what it is.
- [ ] A `steamId` only on `steam-guide` entries, and it matches the URL.
- [ ] Status is `community`, never `verified`. Forge does not host, embed or
      verify the link; nothing is fetched until the player presses it.
- [ ] Leave out weapon-specific combo guides, tier lists, cheat/boost guides,
      paid coaching listings, short-form clips, stats aggregators and guides
      that mark themselves outdated. No weapon-use wording, frame numbers or
      combo claims in titles, notes or creator names.
- [ ] If the sweep date moves, update `retrievedAt` and every `lastChecked`
      together; the test fails otherwise.

### Roster (legends and weapons)

- [ ] Do not hand-edit fetched values. Update with `scripts/verify-roster.mjs`
      against the live API on a stated date, keep the retrieval timestamp in the
      data and in `docs/content-policy.md`.
- [ ] Artwork: record the source URL, page and retrieval date; check
      Brawlhalla's terms before adding game art. Authored icons never imitate
      game art.

## 4. Copy rules

- Plain language, no hype: say what the thing is and what it is not.
- State limits where the player meets them, not only in `limitations`.
- Time estimates are honest ranges, not promises.
- Never label authored method as measured or verified.
- No emoji, no invented statistics, no "proven" or "guaranteed".

## 5. Version, test, document

- [ ] Bump `CONTENT_VERSION` in `packages/content/src/index.ts`; update
      `CONTENT_PATCH_SCOPE` if the bundle-level statement changed.
- [ ] `npm run check` — content tests, core tests, typecheck and build must be
      green.
- [ ] `node scripts/write-file-types-doc.mjs --check`,
      `node scripts/write-signatures-doc.mjs --check` and
      `node scripts/write-status-doc.mjs --check` — when the registries or a
      register row were touched; `content.test.ts` also fails when
      [`docs/status.md`](status.md) or the backlog counts are out of step.
- [ ] Add a dated entry to [`CHANGELOG.md`](../CHANGELOG.md) if the change is
      part of a release.
- [ ] Update [`docs/content-policy.md`](content-policy.md) ("What is bundled")
      and [`docs/roadmap.md`](roadmap.md) when counts or claims changed.
- [ ] Mark the matching row in [`docs/recommendations.md`](recommendations.md)
      if the work closes a register item.
