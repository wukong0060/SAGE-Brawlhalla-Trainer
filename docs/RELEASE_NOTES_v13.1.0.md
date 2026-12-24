# RELEASE NOTES — v13.1.0 "Patchwatch" (SAGE FORGE)

**Date:** 2026-11-25 · **Over:** 13.0.0 Training Room · **Chosen work:** the customer's standing orders — *"KNOWN_LIMITATIONS i want no more limitations … fix them"*, *"take good note and careful and accurate analysis of all files in this chat"*, and *"go through every prompts and carry all and each and every one of each tasks"* — executed as the M-E knowledge-maintenance milestone plus the next specified-only closure (the File Hub's binary validator set), plus the FORGE Master Dossier & Agent Kit install the kit's own INSTALL guide mandates.

## 1. M-E knowledge maintenance — the Atlas re-validated against the official Patch 11.01 notes

The KNOWN_LIMITATIONS "Missing inputs" row demanded re-validation of the Atlas snapshot body after the next balance patch. That re-validation is now done, from the official source, checked 2026-11-25:

- **Official facts (brawlhalla.com/news/patch-1101-morgwyn, 2026-11-18):** Patch 11.01 adds the 71st legend Morgwyn the Dreadknight (already synced 2026-11-24), starts the In-Game Tournaments closed beta phase 1 (~16-player region+Elo brackets, double elimination, best-of-3 sets, registration one hour before start, sign-up in the Ranked tab, exclusive titles), rotates the Tournament pools (1v1: Small World's End + Demon Island out; Shrek's Swamp + Eternity's End in. 2v2: Jikoku + Shiganshina District out; the same two in), removes stages from the Standard pools (removals only listed: Starlight Falls, Temple Climb, Siege of Lions, Spirit Realm Showdown; 2v2 also Thundergard Stadium and Temple Ruins), and contains **no legend/weapon balance changes and no core-mechanics changes**.
- **Name reconciliation against the official Maps catalogue (brawlhalla.wiki.gg/wiki/Maps, checked 2026-11-25):** the four Standard-removal stages exist under those exact canonical names, and none of them appears in the community-documented 31-stage Ranked 1v1 set — so **the ranked/Strikeout pool stands unchanged** (test-pinned) and the 31-stage pins stay valid. The wiki catalogue does not publish pool memberships; pools rotate.
- **`patch-11-01` in the Atlas patch timeline** (`src/atlas-reference-data.js`): officially-documented record with the full facts, patch scope 11.01, and the official notes URL as its source; the stale "current known patch" framing on the 11.00 row is corrected (11.00 = Ascended Teros & the 11th Anniversary event, per the official news listing). Atlas record count 613 → **614** (e2e pin moved).
- **`patch-11-01` Codex record** (`src/game-codex.js`): "Current official patch entry (checked 2026-11-25)" with the same sourced facts; the 11.00 record becomes the prior entry. The codex fail-closed fact validator (240-char cap) caught an oversized fact during development — split, not bypassed.
- **`inGameTournaments` registry entry** (`src/competitive-prep.js`, rulesets v1.1.0, checked 2026-11-25): the official tournament beta structure and all four pool rotations, patch-tagged 11.01 with the official source, plus the honest note that the ranked/Strikeout community set is NOT listed as changed by 11.01. **Rendered on the Competitive Prep page** as a fourth registry card — data the user can actually read, not a dead constant.
- **Companion knowledge refreshed** (`BH-016`, `FP-005`, `FP-006`): the rotation, the no-balance-change finding and the 2026-11-25 re-check date are now in the coach's citable library (614-record description updated).
- **Engines quoting the 11.00 notes keep their scopes truthfully** (Weapon Throw zones, Edgeguard doctrine, Weapons Catalog) — 11.01 changed no balance, so their patch scopes remain correct as authored.
- KNOWN_LIMITATIONS "Missing inputs" rewritten: the patch row is now *validated from the official notes (re-checked 2026-11-25)*; what honestly remains awaiting in-game validation is the exact numeric balance detail behind the 11.00 lines.

## 2. Universal File Hub — the binary validator set ships (was SPECIFIED_ONLY)

The compliance review's named gap "audio/video/image validator sets remain specified-only" closes at the honest scope a signature validator can claim:

- **`inspectBinaryFile()`** (`src/file-hub.js`): container-signature detection for PNG, JPEG, GIF87a/89a, WebP (RIFF), WAV (RIFF), OggS, FLAC, EBML (WebM/MKV — with the shared-container note), MP3 (ID3 and bare frame-sync), MP4 brands (`ftyp`; M4A brands map to audio/mp4), PDF and ZIP (with the OOXML/Forge-pack honesty note). Extension-vs-signature mismatches are **warnings, never rejections**; missing extensions are stated. Reads at most the first 64 bytes; the payload is never parsed or executed; every result carries the boundary sentence. Fail-closed throws on malformed arguments (non-finite size, sub-8-byte head, non-Uint8Array); an unknown signature is an honest `ok: false` result, not a throw.
- **Media & document inspector panel** (`src/media-inspector-ui.js`, new) mounted in the Settings hub beside the File Hub: pick any file, the browser reads 64 bytes + the reported size, and the panel prints detected type, container, family, extension match, signature hex, warnings and the boundary — nothing is stored or uploaded. Browser-verified end to end: a synthetic PNG-head file detects `image/png · container png · match true` live at 1366×768 (`download/v131-media-inspector.png`).
- 7 new engine tests (`tests/file-hub-media.test.js`): every signature family, mismatch/no-extension warnings, unknown-signature honesty, fail-closed validation, bounded sniff window.
- What stays out of scope by design: codec/container internals beyond the signature — deep decode remains a per-workflow job (the video player, replay decoder and Forge packs have their own validated paths).

## 3. FORGE Master Dossier & Agent Kit installed (the kit's own INSTALL guide, executed)

- `.agents/skills/` — the ten canonical skills (project-orientation, source-recovery, replay-pipeline, evidence-knowledge, coach-engine, ui-runtime-debugging, test-release-certification, game-research, curriculum-tournament, multi-agent-handoff) now exist in the repository.
- `FORGE_MASTER_PROJECT_DOSSIER.md` at the repo root (the shared brief the kit and prompts reference); `docs/MULTI_AGENT_COORDINATION.md` (ticket template, handoff standard, lane assignments) and `docs/INSTALL_AND_MULTI_AGENT_GUIDE.md` (provider-specific install notes).
- **Root `AGENTS.md` reconciled** — the kit's durable rules merged, its stale v1.3-era assumptions replaced: the "skills tree does not exist" note is gone (it exists now, with a per-skill loading map), baselines read `main`/13.x with the real gate counts (1020+/67/72), and the "Current top priority" section now states the actual roadmap instead of the long-shipped v12.2.0 fix list. The v12.2.0 governance contract (one document map, no phantom references) is preserved — this is an update of the same discipline, not a regression to the kit's outdated priorities.

## 4. Governance & documentation currency (the audit trail the project demands)

- `AUDIT/PROMPT_COMPLIANCE_REVIEW.md` gains **§3c — the v12.2.0 → v13.1.0 delta**: cluster rows that v12.4.0–v13.1.0 moved (ForgeScript shipped; Official Rank Mirror keyless endpoints live-verified; replay formats 268–272; artwork-exact shell; Training Room; File Hub binary inspectors) are recorded against the stale v10.0.0-era text.
- `DECISIONS.md` records this session's decisions (kit reconciliation, M-E scope discipline, inspector honesty scope).
- **CHANGELOG restored**: the v13.0.0 entry (missing — the changelog's newest entry was 12.6.0 despite v13.0.0 shipping) plus the new 13.1.0 entry; `RELEASE_NOTES.md` index extended with the missing 12.3.0 → 13.1.0 rows; `PROJECT_STATUS.md` gains the 13.1.0 section and the current-release line.
- Version bumped only through `scripts/bump_13_1_0.py` (28 files: manifests, the five index.html pins, APP_VERSION, the release-lane banner rewritten to Patchwatch, and the current-release test pins), with the standing `127.0.0.1` guard untouched.

## 5. Honest boundaries (unchanged, test-enforced)

- The five BLOCKED replay concepts stay blocked — input-only replay data cannot yield positions/hitboxes, and nothing was fabricated to pretend otherwise.
- The Training Room's calibration numbers, the simulator fidelity boundary, the artwork licensing envelope, the sample-data honesty (Seiten Taisei/Gold IV remain unimplemented picture data) — all unchanged.
- M-B (SAGE Workout) and M-C (consent bridge) stay gated until the owner explicitly creates the second product. The Windows/Tauri desktop build remains the owner-host gate (no Rust toolchain here); the launcher's Windows run is unchanged from v12.4.0's binary-verified state.

## 6. Validation (exact, run this session)

- `npm test` → **1021 tests: 1020 pass / 0 fail / 1 skipped** (7 new media-inspector tests + 2 M-E regression tests: the `patch-11-01` atlas pin and the `inGameTournaments` registry pin; the skip is the standing Windows/Tauri desktop-config case). The codex fail-closed validator and the sub-8-byte sniff floor each caught real development errors during the build — fixed, not bypassed.
- `python3 -m pytest backend/tests -q` → **67/67**.
- `npm run e2e` → **72/72 journeys, zero uncaught page errors** (includes the updated 614-record atlas journey).
- `npm run build` → succeeded (vite 6; the new `media-inspector-ui.js` is in the bundle).
- `node scripts/perf_budget.mjs` → all eight budget lines `[ok]` (dist-total 5920.9 / 6054.7 KiB).
- Visual evidence (1366×768, live browser): `download/v131-home-artwork.png` and `download/v131-media-inspector.png` (inspector detecting a synthetic PNG head on screen).
- Released through `scripts/package_release.mjs` — the only release channel — with the SHA-256 sidecar.
- **Launcher state in this archive (precise):** the zip ships `launcher/forge-launcher.c`, `FORGE-LAUNCHER-README.txt`, the tested `START-FORGE.cmd` / `start-forge.sh` launchers and the SHA-256-verified official portable `runtime/node.exe`. The prebuilt `FORGE-Launcher.exe` was **not rebuilt in this session** — `zig cc` is unavailable at packaging time here — so the packaging gate recorded `launcher ✗ (zig unavailable)` honestly; the v12.4.0 binary remains in the workspace under `build/launcher/`, and the exe rebuild is a packaging-time step wherever zig exists. Nothing about the launcher's tested contract changed.
