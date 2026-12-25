# Proposal — desktop capabilities beyond `core:default` (DRAFT, not adopted)

**Status:** Draft for owner review, 25 Dec 2026. Not adopted. Do not build from
this page. It asks the owner to write an ADR that amends ADR 0006 before any
plugin is added. ADR 0012 item 6 (25 Dec 2026) keeps `core:default` only and
allows narrow CSP directives per shipped phase; this draft still waits on the
owner.

**Answers the inventory items:** the owner-gated desktop rows R29, R61, R70,
R82, R83, R84, R85, R86, R88, R89, and the "Tauri build" line of Unblock P5.

## The boundary today

ADR 0006 keeps the Tauri shell on `core:default` only — **no** filesystem, shell
or HTTP plugins — and its CSP allows only `https://api.brawlhalla.com` plus the
app's own assets. `cargo check` passes in CI; building an installer and running
the window are the remaining owner-gated steps (R81 in part, R89).

## What the amendment would allow

A per-capability allowlist, each entry tied to a register row and a plugin
pinned to an exact version with the narrowest permission set:

| Register row | Capability | Plugin (proposal) | Permission scope |
| --- | --- | --- | --- |
| R83 | Native *Open video* dialog in the Replay viewer | Tauri dialog (open file only) | Read a video path chosen by the player; same four viewer formats |
| R29 | Remember the last folder for save/load dialogs | Tauri dialog default path | A stored path string in `sage-forge.state`; nothing read from disk |
| R82 | Single-instance focus | Tauri single-instance | Focus the existing window; no argv handling |
| R85 | Tray icon with an in-app reminder badge while open | Tauri tray | Badge drawn by Forge while the app is open; **no OS notification permission** (ADR 0007) |
| R86 | Open Forge at login, opt-in, off by default | Tauri autostart | A setting the player ticks; removable from Settings |
| R70 | Scheduled backup to an app-chosen folder | Tauri fs + a scheduler in the shell | Writes only `sage-forge-backup-*.json` into one folder the player picked; off by default |
| R61 | Rolling backup file (keep last 3) | Same fs capability as R70 | Deleting only files matching the Forge backup pattern in that folder |
| R84 | Auto-update channel with signed bundles | Tauri updater | Explicit *Check for updates* press only; signed manifest; no telemetry, no background check; **needs an ADR 0003 review** for the update endpoint |
| R88 | Platform builds in CI (Windows, macOS universal, Linux AppImage) | None (build workflow + signing credentials) | Release policy, runners and signing keys from the owner |

R89 (storage persistence under the Tauri origin) needs no plugin — only a run.

## What it would not change

- Still no shell, process, global-shortcut-injection or generic HTTP plugin.
- CSP stays `https://api.brawlhalla.com` plus own assets unless R84's endpoint
  is approved as its own named origin in the same ADR.
- No telemetry, no crash reporting, no OS notifications, no background daemon,
  no cloud sync (ADR 0003, ADR 0007).
- The web build keeps its browser-only behaviour; desktop extras are visible as
  desktop-only and off or at defaults until chosen.
- Nothing here touches the game runtime, input injection or anti-cheat (ADR 0008).

## Prerequisites, in order

1. Verify the shell at runtime on a machine with Rust (R81, R89) and record it in
   `apps/desktop/README.md`. No plugin lands before the shell has been seen
   running.
2. Owner approval of the capability table above as the new ADR 0006 amendment.
3. Signing and update infrastructure (R84, R88) only after the app itself is
   verified on each platform.

## Decisions requested

- Which rows of the table are approved, and which stay owner-gated?
- Is an update endpoint acceptable under ADR 0003, and which URL?
- Do OS notifications remain refused (the proposal assumes yes)?
- Who holds the signing credentials for R88?

## Acceptance criteria (if adopted)

- ADR amends ADR 0006 with the named plugins, pinned versions and capability
  files; the desktop CSP diff is shown in the ADR.
- Each capability has a test or a first-run checklist line proving the narrowed
  scope, plus a Settings toggle where the row says opt-in.
- `docs/remaining-backlog.md`, `docs/roadmap.md`, `AGENTS.md` and
  `apps/desktop/README.md` updated with it.
