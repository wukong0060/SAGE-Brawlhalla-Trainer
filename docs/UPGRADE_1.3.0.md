# Upgrading to Forge 1.3.0

## What changed

Version 1.3.0 remakes the application shell, navigation and home dashboard. It also adds drag-and-drop replay intake and applies a readability pass to legacy workspaces.

## Existing local data

The remaster intentionally keeps the existing local-storage keys and data schemas for training progress, practice cycles, Adaptive Coach state, Match Notebook reports and Knowledge Intelligence. The ZIP does not contain browser local-storage data.

Browser local storage is scoped to the browser origin. To keep the same local data, continue launching Forge at the same address and port previously used (normally `http://127.0.0.1:4173`). If the origin changes, the old data will not automatically appear in the new origin.

Before changing origins or clearing browser data, use the in-app exports:

- Progress / training backup
- Match Notebook export
- Knowledge Pack export

Keep those exported JSON files somewhere private. Match Notebook exports may contain participant display names and your annotations.

## Running the update

1. Extract the v1.3.0 archive into a new folder.
2. Open PowerShell in that folder.
3. Run `npm install` if you are preparing the Tauri desktop toolchain; the web build itself uses the included scripts.
4. Run `npm run dev`.
5. Open `http://127.0.0.1:4173`.

Do not run two different Forge versions on the same port simultaneously. Stop the previous local server before starting the remaster.
