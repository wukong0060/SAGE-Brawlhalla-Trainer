# 0014 — Capability-based file handling

- **Status:** Accepted (supersedes ADR 0005; keeps its export rules)
- **Date:** 2026-12-25
- **Code (when each phase ships):** `packages/content/data/file-types.json`, `packages/content/src/index.ts`, `packages/core/src/media.ts`, `packages/content/test/content.test.ts`

## Context

ADR 0005 made "recognised" mean "not supported yet" for almost every
extension: 81 `catalogued` formats were never opened, 21 `blocked` formats were
refused by name and the registry levels were fixed. That protected the app from
opening files it had no code for, but it also turned a snapshot of capability
into a permanent prohibition — a video file that the player is allowed to
analyse (ADR 0013) could not get a real level without rewriting the policy.
This record keeps the safety rule (never execute, validate before use) and
replaces the blanket ban with capability-specific levels that rise only when
code and tests exist.

## Decision

1. **Files are untrusted data, never code.** No imported file is executed,
   loaded as a script or plugin, unpacked from an archive, unpickled or
   decrypted. Executables, scripts, model pickles, private keys, certificates
   and packet captures stay refused by name and by signature; a match on a
   signature is never permission.

2. **Capability levels, most-capable first:**

   | Level | Meaning |
   | --- | --- |
   | `import-export` | Forge's own backup envelope is read back (format + checksum verified). |
   | `export` | Written on-device, never imported (`.md`, `.csv`, `.jsonl`, `.ics`). |
   | `viewer` | Played on-device in the Replay viewer if the runtime supports the codec. |
   | `media-analyze` | Decoded locally and frame-sampled for visual estimation (ADR 0013) after validation; never uploaded by default. |
   | `import-data` | Parsed as data by a typed, tested reader (Bifrost exports, Forge sidecar/bundle, week plan). |
   | `filename-only` | Kept as a name in a note; never opened (`.bhreplay`, `.replay`, `.rpl`). |
   | `catalogued` | Listed for reference; no code path opens it yet. Not a lifetime ban — a later phase may raise a row. |
   | `blocked` | Refused by design. |

   The registry file `packages/content/data/file-types.json` remains the single
   source; the generated page `docs/file-types.md` is regenerated from it and
   pinned by `content.test.ts`.

3. **Validation ladder for anything opened.** (a) extension is a hint; (b)
   magic bytes decide the type through the data-driven signature table;
   (c) container or format header probe where one exists; (d) size cap per
   reader (`MAX_IMPORT_BYTES` for text imports, a declared media limit for
   video); (e) a typed parser or probe in `packages/core`. Extension and
   content disagreeing is reported, and the decision follows the content.
   A failed step ends in a readable refusal and changes nothing on the device.

4. **A level rises only with its code, tests and docs.** Moving a row to a
   higher level is part of the phase that implements the code path, adds tests
   on synthetic fixtures, updates the counts in `content.test.ts`, the
   capability page, `docs/content-policy.md` and the CHANGELOG. A row never
   rises because it was listed in a brief or a plan. `.bhreplay` / `.replay`
   stay `filename-only` (ADR 0013 item 5).

5. **Exports are unchanged.** Markdown report, CSV drill log / ranked sets /
   event debriefs / reminders / goals, JSON Lines event log and `.ics` remain
   read-only, local, plain text; CSV cells stay quoted and formula-prefixed;
   `.ics` carries no `VALARM`.

## Consequences

- The Library continues to show the full list without implying support, and
  the counts now move as real capabilities ship.
- Any new consumer must go through the validation ladder; "the player picked
  it" is not validation.
- The policy stays patch-independent: game patches do not change file rules.

## What this does not claim

- `catalogued` is still not a promise; many listed formats will never get a
  consumer.
- A signature match is not a safety verdict beyond "do not run this".
- Validation proves what the header and magic bytes say, not that the media
  decodes cleanly on every device.
