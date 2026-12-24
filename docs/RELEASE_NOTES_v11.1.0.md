# Release notes — SAGE FORGE 11.1.0 "Launch Gate"

**Date:** 2026-11-24 · **Base:** 11.0.0 Bifrost Rebuild (782 tests, 62 E2E) · **Release gate:** `scripts/package_release.mjs`

## What this release is

A reliability release in the spirit of the master dossier's launch culture: prove the launch path, prove the backup path, and make the replay parser's failure behaviour a tested contract instead of an implementation detail. No new game-data claims, no new destinations, no store schema changes — everything shipped here is additive engineering hardening over the audited v11.0.0 shell.

## 1. Whole-workspace backup engine — extracted, machine-verified, defect fixed (REC-049)

- **`src/workspace-backup.js`** — the backup/restore logic leaves `SystemHubPage.jsx` and becomes a plain, Node-testable engine with an injectable storage argument: `buildBackup`, `describeBackup`, `applyRestore`, plus `STORE_FAMILIES` / `ALL_BACKUP_KEYS` / `BACKUP_LIMITS`. The React page is now a thin UI over it.
- **The registry defect, found and fixed.** The v9.0.0 hand-written page registry listed 35 keys and was wrong in both directions: **20 real stores were missing** (movement simulator + profiles + comparisons, match notebook, match intelligence, player development, training-progress v2, skill passport, weapon matrix, combo routes, knowledge custom/review, codex change queue, notifications dismissed, atlas art mode, study workspace, file-hub imports, competitive academy, brawlhalla-training-environment, dashboard placements) and **9–11 keys were phantoms** — kebab-case guesses like `forge.replay-library.v1` beside the real camelCase `forge.replayLibrary.v1` that no release ever wrote (verified against the v9.3.0 tree too). A backup/restore before this release silently lost the 20 stores.
- **The registry is now derived, not guessed**: `scripts/scan_storage_keys.mjs` runs a two-pass scan over `src/` (global `const NAME = "forge.*"` constants, then every `setItem` call site with `?.` forms), and `tests/workspace-backup.test.js` runs the same algorithm twice — no written key may be missing from the registry, and no registry key may be a phantom. A new engine cannot ship outside backup coverage again.
- **Fail-closed hardening**: exact schema string, Forge key pattern (now camelCase-aware), 256-store / 4 MiB-per-store / 16 MiB-total bounds, non-string value rejection, stale embedded manifests skipped on restore, and restore deliberately broader than export (any archive key matching the pattern applies, so data from older releases still restores).
- **Browser proof**: a new E2E journey drives the real UI — seed a store, click Export, capture the download, verify the archive body and SHA-256, preview restore through the real file input, apply over the conflict, and confirm the store round-trips byte-for-byte.
- 13 new engine tests. Register: REC-049 evidence extended (170 VERIFIED / 128 PARTIAL / 155 SPECIFIED_ONLY / 5 BLOCKED, 458 rows).

## 2. Launcher suite + server port resilience (LAUNCH-001)

- **`START-FORGE.cmd` (Windows) and `start-forge.sh` (macOS/Linux)** — the main line finally has the launch path the recovered v1.3 fallback had: check Node exists, require Node 20+ with an actionable message, install dependencies on first run, build the production bundle on first run (or with `--rebuild`), then start the local server and keep the window open so errors are readable. No destructive commands, no registry writes, no downloads beyond the first-run `npm install` — pinned by `tests/launcher.test.js`.
- **`src/server-port.js` + `server.mjs` wiring** — the dossier precedent ("second server selected 4174 after 4173 was occupied") now holds for the main line: an explicit `PORT` stays strict (deterministic for the E2E harness and the Tauri shell; a busy explicit port fails loudly instead of silently moving), and without one Forge probes 4173 and scans to 4189 through a real bind probe, printing the reason for the move. A listen race on a busy port prints the clear guidance instead of an unhandled EADDRINUSE stack. Live smoke in the sandbox: first server on 4173, second server selected **4174** with the printed reason. 5 port tests.
- **Honest boundary**: the Windows launcher is statically reviewed in this environment (no Windows host in the sandbox); the target-machine launch run remains the owner-run gate described in `FORGE_MASTER_PROJECT_DOSSIER.md` (P0) and `KNOWN_LIMITATIONS.md`.

## 3. Replay failure-mode matrix (dossier gate 7)

- **`tests/replay-failure-modes.test.js`** — 25 tests that turn the native decoder's failure paths into a tested contract, using an in-file `BitWriter` fixture factory (a mirror of the parser's `BitReader` plus a local checksum mirror asserted against the parser itself):
  - header/container: versions 267 and 272 rejected inside the documented 268–271 gate; empty, trivially small and non-byte payloads rejected; truncation mid-player-data and inside the header bounded;
  - integrity: corrupted embedded checksum, missing checksum field;
  - structure: duplicate player-data sections, packet state 8 (the game's own invalid-replay marker), unknown packet states, missing player-data section, empty rosters, unsupported legend counts (0 and 6);
  - bounds: per-entity input counts beyond 2,000,000, negative counts, strings beyond the 4096-byte limit;
  - file layer: >20 MB compressed rejected, <8 bytes rejected, non-file argument, damaged zlib container, a 65 MB zlib bomb stopped by the 64 MB decompression guard, and a valid container with an unsupported inner version failing closed — plus the happy path decoding end-to-end through the real file API.
  Every corrupt/truncated/oversized fixture is synthetic by necessity (real corrupt replays cannot be invented); the point is that the parser refuses them safely with bounded messages, never that their contents mean anything.

## 4. Version, docs, register

- Version 11.1.0 across `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, the shell branding (`index.html` title, patch pill, deck chip, build footer) and `src/app.js` `APP_VERSION`; every live test pin updated (historical v11.0.0 annotations deliberately kept). `package-lock.json` root version stays untouched, matching the practice of every release since 9.3.0 (the next `npm install` syncs it).
- Governance kit installed at the repo root (checksums verified against the kit manifest): `AGENTS.md`, `FORGE_MASTER_PROJECT_DOSSIER.md`, `.agents/skills/` (10 canonical skills), `docs/MULTI_AGENT_COORDINATION.md`, `docs/INSTALL_AND_MULTI_AGENT_GUIDE.md`. These are instructions only — no application code.
- Register: 458 rows — **170 VERIFIED / 128 PARTIAL / 155 SPECIFIED_ONLY / 5 BLOCKED** (REC-049 evidence extended; LAUNCH-001 added VERIFIED).
- `KNOWN_LIMITATIONS.md` boundary 26 documents the launcher/OS boundary; the backup engine adds no new data boundary (it only closes an implementation defect).

## Validation (2026-11-24)

- **Node suite: 830 tests — 829 passed, 0 failed, 1 skipped** (the optional real-replay fixture test remains separate and skipped without `FORGE_REPLAY_SAMPLE`); 48 new since v11.0.0.
- **Browser automation: 63/63 E2E journeys** (the v11 backup round-trip added), zero uncaught page errors.
- **Real-replay conformance**: `FORGE_REPLAY_SAMPLE="upload/[11.00] SmallWasteland (7).replay" npm run test:sample` — passed.
- **Production build + performance budgets**: respected (`npm run check:budget`).
- **Port collision smoke (live)**: second server selected 4174 after 4173 was occupied, with the printed reason.
- **Release gate**: `node scripts/package_release.mjs` — stage → zip → sha256 → clean-extract install/test/build/budget → packaged.

## Known limitations (unchanged in spirit)

- All v11.0.0 boundaries 1–25 hold verbatim: input-only replay data, no frame/damage data, no automation, honest AI fail-closed states, simulator fidelity, SFS 1.0 scope, presentation-only placements.
- The Windows launcher has not been executed on the owner's machine — the dossier's P0 acceptance (clean extraction, repeated launch, core workflow, backup restore, real replay import) is exactly what the new E2E backup journey and launcher suite prepare, but the final Windows run is the owner's.
