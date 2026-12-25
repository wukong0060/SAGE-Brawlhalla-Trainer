# Synthetic test fixtures

Everything here is **synthetic**. No real player, match, account, legend
preference or game file was used to produce these files; names and values were
invented to match the shapes the code reads. They contain no personal data.

They are loaded by `packages/core/test/fixtures.test.ts`, which runs as part of
`npm test`. Nothing else in the app reads this folder.

| File | What it is | Expected behaviour |
| --- | --- | --- |
| `synthetic-return-to-ledge.forge.json` | A valid Forge replay sidecar: `format: "sage-forge-replay-sidecar"`, `version: 2`, one note with four markers (0:12–0:15 recovery, 0:47.5 mistake, 1:23 win, one untimed). | `parseSidecar()` accepts it and returns the note unchanged. The note's `replayFileName` (`synthetic-match-0001.bhreplay`) classifies as `brawlhalla-replay` / `metadata-only`. |
| `sample-invalid-version.forge.json` | Same shape, `version: 99`. | Refused: *"Sidecar version 99 was written by a newer Forge. Update the app before importing it."* Never downgraded. |
| `sample-invalid-format.forge.json` | Same shape, wrong `format`. | Refused: *"Not a SAGE FORGE replay sidecar (format mismatch)."* |
| `synthetic-static-legends.json` | Reply shape of `GET https://api.brawlhalla.com/v1/static/legends` with three valid legends, `RANDOM`, and three rows the parser must skip (out-of-range stats, one weapon, duplicate id). | `parseStaticLegends()` returns Bodvar, Diana and Fait, maps `Pistol` to blasters, and skips the rest. |
| `synthetic-match-0001.bhreplay` | Plain-text placeholder whose name ends in `.bhreplay`. It is **not** a Brawlhalla replay and contains no game data. | Used only as a file name. Registry level `filename-only`; the Replay viewer refuses `.bhreplay` with the `replay` verdict; Forge never opens or decodes it. |

## Sidecar contract in one paragraph

A `.forge.json` sidecar is `{ format, version, exportedAt, note }`. `note` is a
`ReplayNote` (`id`, `title`, `createdAt`, `updatedAt`, `legendId`, `mode`,
`outcome`, `replayFileName`, `tags`, `summary`, `markers[]`, `nextAction`,
`linkedSetId`). Each marker is `{ id, atSec, tag, text }` where `atSec` is a
non-negative number of seconds or `null`, `endSec` is an optional range end
(version 2 sidecars only; it needs an `atSec` start and must not be before it),
and `tag` is one of `decision`,
`recovery`, `neutral`, `mistake`, `win`, `other`. `mode` is one of `ranked-1v1`,
`ranked-2v2`, `casual`, `custom`, `tournament`; `outcome` is `win`, `loss` or
`unknown`; `tags` is a list of dimensions (`movement`, `recovery`, `neutral`,
`composure`, `review`, `consistency`). The authoritative code is
`packages/core/src/replays.ts` (`buildSidecar`, `parseSidecar`).

The sidecar carries a *note about* a replay; it never contains replay data.
Review can export a note as a dated `<date>-<slug>.forge.json` sidecar and
import one back (the note is added; existing notes are kept). The valid and
invalid fixtures above mirror what those two buttons accept and refuse.

## Adding a fixture

- Keep it small, invented and clearly labelled (`synthetic-` or `sample-`).
- Never copy a real stats reply, a real replay file or a real player tag.
- Add a row to the table above and an assertion in `fixtures.test.ts`.
