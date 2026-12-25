# Proposal — shared formats and the file hub (DRAFT, not adopted)

**Status:** Draft for owner review, 25 Dec 2026. Not adopted. Do not build from
this page. It asks the owner to write an ADR that amends ADR 0005 (and ADR 0010
/ ADR 0009 if a sidecar is ever wanted). ADR 0014 (25 Dec 2026) already
supersedes ADR 0005 with capability levels and a validation ladder, but
`.forgepack`, the parse tier, VOD captions and a sidecar were not adopted; the
rest still waits on the owner.

**Answers the inventory items:** Track A phase 4 (parse tier, `.hitbox`),
`.forgepack`, VOD SRT/VTT study notes, TAS movie formats inspect-only, the
Python sidecar question (still a stub), and the "Universal File Hub" row.

## The boundary today

- ADR 0005: Forge reads and writes its own backup JSON; it plays four video
  formats in the viewer; every other catalogued type is recognised in name only
  and **never opened, parsed, run, stored or written**; blocked types are
  refused by design.
- ADR 0010: the signature table (40 signatures, 10 families), 21 text kinds
  and 13 header probes inspect leading bytes only; matching a signature never
  changes a registry level.
- ADR 0009: `sidecar.py` is a stub manifest and is never started by the app;
  `extractor.py` is a by-hand prototype on synthetic PPM frames.

## What the amendment would allow

A **Forge-owned formats** tier — formats Forge itself defines, versions, writes
and reads — with nothing catalogued or blocked changing level:

1. **`.forgepack` container.** One file that bundles Forge-owned records (trial,
   drill pack, dummy script, opponent profile, snapshot, week plan, notes
   bundle) with a version, a manifest and checksums. Import is validated and
   previewed before it touches state (the existing week-plan / notes-bundle
   pattern). Export is opt-in from the owning view.
2. **`.hitbox` as a Forge-owned move-record container.** A text format for the
   Forge simulator's own model moves and measured records (schema version,
   move fields, provenance, patch tag). It is not a Brawlhalla file and never
   claims to be; measured values enter it only through the change queue.
3. **VOD study notes from `.srt` / `.vtt`.** The player picks a subtitle file
   next to their own VOD; Forge parses only cue start/end text and stores
   *their chosen cues* as study notes in the replay notes record (a version
   bump of `sage-forge-replay-notes`, with v1/v2 still importing). The subtitle
   text is treated as the player's study aid, not as Forge content: it is
   stored on-device, never shown in Library, never bundled.
4. **TAS movie formats, inspect-only.** Add signatures for the common
   TAS-movie text headers so the Lab inspector can name them; no playback, no
   decoding, no level change. They stay `catalogued`.

Separate question, deliberately not bundled into the above: **an optional local
helper.** If the owner ever wants `sidecar.py` to do real work, the proposal is a
player-launched, off-by-default helper with a pinned stdlib-only manifest, a
declared input/output contract over bytes the player picked in a dialog, no
network and no game access — replacing ADR 0006 item 7 and ADR 0009 item 5.

## What it would not change

- `catalogued` types other than the new Forge-owned formats listed here stay
  unopened; `blocked` types stay refused by design, and executables, plugins,
  pickles, PEM material and shebang scripts are never parsed.
- No game formats are decoded: `.bhreplay`, `.replay`, `.rpl` stay name-only;
  AVI/MOV/MKV/MP4 payloads are still played or header-probed only, never
  frame-decoded.
- Subtitle import never introduces third-party text into bundled content and
  never fetches anything.
- The service worker does not cache user files; nothing is uploaded.
- No new dependency in the app; the helper (if ever approved) stays stdlib only.

## Decisions requested

- Which Forge-owned formats are worth specifying now (`.forgepack` only, or
  also `.hitbox`)?
- Is `.srt`/`.vtt` study-note import approved, and does it belong in replay
  notes (bump to bundle v3) or as its own record?
- Should TAS movie headers be added to the signature table inspect-only?
- Should the sidecar stay a stub for the foreseeable future (the proposal's
  default), or be scoped as a separate proposal?

## Acceptance criteria (if adopted)

- ADR names ADR 0005's parse clause as amended, lists each new Forge-owned
  format with its version and its both-sides tests, and restates that catalogued
  and blocked stay unchanged.
- Registry counts, `docs/file-types.md`, `docs/file-signatures.md` and
  `docs/content-policy.md` are regenerated and consistent in the same release.
- Every new import path is validated, previewed and confirm-first, with tests
  for malformed files and older versions.
