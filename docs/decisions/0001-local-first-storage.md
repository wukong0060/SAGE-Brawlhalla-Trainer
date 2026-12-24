# 0001 — Local-first storage, versioned state and backups

- **Status:** Accepted
- **Date:** 2026-12-24
- **Code:** `packages/core/src/storage.ts`, `packages/core/src/backup.ts`, `apps/web/src/state/store.tsx`

## Context

The original trainer depended on a local Node server and an optional Python
FastAPI sidecar. The remake should be usable by one player on one machine with no
account, no server and no database. At the same time, its saved data has to
survive app updates and must never be silently discarded or downgraded.

## Decision

1. **One storage location.** All user data lives under a single `localStorage`
   key, `sage-forge.state`, as one JSON document. The document carries
   `schemaVersion` (**3**) and `updatedAt`. There is no second store, no index,
   no cache file.
2. **Reads migrate, writes stay current.** `migrateState()` validates raw data,
   runs ordered migrations (v1 → v2 adds Brawlhalla stats sync, v2 → v3 adds the
   legend roster cache), fills missing fields with defaults and drops damaged
   rows. It reports whether anything was repaired so the UI can say so.
3. **Never open newer data.** Data with a higher `schemaVersion` is refused, not
   downgraded. The app shows a blocking screen that changes nothing, and offers
   to download the raw stored value before any destructive action (which needs a
   second confirmation).
4. **Backups are self-describing.** A backup (`sage-forge-backup-*.json`) is an
   envelope with `format: "sage-forge-backup"`, `backupVersion`, `appVersion`,
   `exportedAt`, the full state and an FNV-1a checksum of the state. Restore
   verifies the format, refuses newer backup versions, checks the checksum, then
   runs the same migrations as a normal load.
5. **Explicit export, explicit restore.** Nothing is uploaded. Exports are
   produced on-device by the browser/Tauri webview; restore replaces the current
   state only after a confirmation step.

## Consequences

- Starting fresh or moving machines means copying one JSON file.
- Because the whole state is rewritten on each change, the code must keep the
  state small; replay videos are never stored in it.
- `localStorage` is origin- and webview-bound. The browser build and the desktop
  build keep separate data unless a backup is restored between them.

## What this does not claim

- No encryption at rest: the data sits in the webview's storage in plain text.
  Anyone with access to the device profile can read it.
- No multi-device sync and no multi-user support.
- The checksum detects accidental edits and truncation; it is not a signature.
