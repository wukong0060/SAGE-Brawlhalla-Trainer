# Status — generated from the recommendations register

> Generated from [`recommendations.md`](recommendations.md) by `scripts/write-status-doc.mjs`.
> Do not edit this page by hand: change the register row and run the script.
> `packages/content/test/content.test.ts` fails when this page, the register rows
> or the counts in [`remaining-backlog.md`](remaining-backlog.md) disagree.

The [register](recommendations.md) holds **100 candidate additions** in **10 areas**: **87 shipped**, **1 shipped in part** and **12 open**. The [remaining backlog](remaining-backlog.md) classifies the open items; the [roadmap](roadmap.md) is the narrative ledger.

## By area

| Area | Items | Shipped | Shipped in part | Open |
| --- | --- | --- | --- | --- |
| 1. Practice & training | 10 | 10 | 0 | 0 |
| 2. Ranked & competition | 10 | 10 | 0 | 0 |
| 3. Review & replay study | 10 | 9 | 0 | 1 |
| 4. Planning, calendar & habits | 10 | 10 | 0 | 0 |
| 5. Progress & insight | 10 | 10 | 0 | 0 |
| 6. Content & library | 10 | 9 | 0 | 1 |
| 7. Data, privacy & portability | 10 | 7 | 0 | 3 |
| 8. Accessibility, comfort & themes | 10 | 10 | 0 | 0 |
| 9. Desktop app & platform | 10 | 2 | 1 | 7 |
| 10. Onboarding, help & community | 10 | 10 | 0 | 0 |
| **Total** | **100** | **87** | **1** | **12** |

## Open items (12)

| ID | Area | Recommendation | Size | Boundary note |
| --- | --- | --- | --- | --- |
| R29 | 3. Review & replay study | Remember the last folder hint for sidecar save/load dialogs | S | Where the browser permits directory hints; falls back silently |
| R55 | 6. Content & library | Patch notes digest: one line per patch for roster changes that affect base stats | M | Manual, dated entries with a source link; no scraped pages |
| R61 | 7. Data, privacy & portability | Automatic rolling backup file on export (keeps last 3 in the chosen folder) | M | Only where the File System Access API is available; otherwise manual |
| R69 | 7. Data, privacy & portability | Optional passphrase-based encryption of backups | L | Pure-TS AES-GCM via WebCrypto; clearly labelled as backup-only, not account security |
| R70 | 7. Data, privacy & portability | Desktop-only: backup on a schedule to an app-chosen folder | M | Desktop shell only; off by default |
| R82 | 9. Desktop app & platform | Desktop single-instance focus | S | Tauri plugin; unverified until R81 |
| R83 | 9. Desktop app & platform | Native "open video" only in the Replay viewer via Tauri dialog | M | Still only the four supported video formats |
| R84 | 9. Desktop app & platform | Desktop auto-update channel with signed bundles | L | Explicit check only; no telemetry |
| R85 | 9. Desktop app & platform | Tray icon with an in-app reminder badge — while the app is open | M | No background daemon, no OS notification permission |
| R86 | 9. Desktop app & platform | Open Forge at login (opt-in, off by default) | S | Desktop setting only |
| R88 | 9. Desktop app & platform | Platform builds in CI (Windows, macOS universal, Linux AppImage) | L | CI workflow exists and is green (checks only: web check + cargo check); bundling installers per platform is still open — in part |
| R89 | 9. Desktop app & platform | Desktop storage adapter check: persistence under the Tauri origin | S | Depends on a first tauri dev / window run (R81; cargo check already passes in CI) |

## Shipped in part (1)

| ID | Area | What the register records | Size |
| --- | --- | --- | --- |
| R81 | 9. Desktop app & platform | Compile and verify the Tauri shell — Shipped (in part): cargo check passes in CI (.github/workflows/ci.yml, run 51596359394); building an installer and running the window remain open Needs a Rust toolchain machine for tauri dev / tauri build; see apps/desktop/README.md | L |

## How to update

Mark the row in [`recommendations.md`](recommendations.md) (for example `— **Shipped** (`.17`): what shipped`),
run `node scripts/write-status-doc.mjs`, then update the counts and the section C table in
[`remaining-backlog.md`](remaining-backlog.md) — `content.test.ts` lists what is out of step.
