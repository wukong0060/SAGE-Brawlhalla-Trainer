# Pro Study workspace data format — v1

The v2.0.0 Pro Study workspace is stored locally using the key `forge.study.workspace.v1`. The exported file uses the format identifier `forge-study-workspace` and format version `1`.

## Record model

A workspace has three collections:

- `collections`: user-named folders with a description, archive state and timestamps.
- `items`: saved source/material records. Supported kinds are `reference`, `video`, `replay`, `player-profile`, `tournament-event` and `match-set`.
- `sessions`: dated study blocks with duration, optional item/collection links and structured notes.

## Source metadata

A saved item may include an HTTPS URL, source name, user-labelled source class (`official`, `community`, `personal`, `user-provided` or `not-specified`), source status (`unreviewed`, `opened` or `needs-review`), source checked date, event date, context, tags and an optional ID link to a Forge Knowledge Base entry.

The source class/status are user-entered classifications. They do not indicate that Forge independently checked the source. A checked date records the date entered or marked by the user. It does not prove that the source supports every note.

## Evidence separation

Saved items and study sessions provide distinct fields for:

- `observation` / `evidence`: what the user directly sees or reads in the selected source;
- `interpretation`: the user's own explanation or reading;
- `openQuestion`: what remains unknown or needs another source;
- `nextStep`: the user's planned follow-up.

This separation is intended to keep a personal interpretation from being mistaken for a source-backed fact.

## Timestamp semantics

`bookmarkSeconds` is a manually entered offset from the beginning of the linked video/replay. It is stored as an integer from 0 to 86,400 and displayed as `MM:SS` or `HH:MM:SS`. It is a bookmark only; Forge does not parse the linked media or infer events at that timestamp.

## Limits and import behaviour

- 80 collections, 400 saved items and 600 study sessions per workspace.
- Individual JSON backup/import limit: 1,000,000 bytes.
- Text fields and tags are bounded; IDs must match the documented safe identifier pattern.
- Source URLs must be credential-free HTTPS URLs.
- Collection and item links are validated before data is saved or imported.
- Identical IDs with identical records are skipped during import.
- Conflicting IDs stop the merge; existing records are never overwritten automatically.
- Deleting a collection removes its membership links but leaves saved items and session notes intact.
- Deleting a saved item removes the item and clears the linked item ID from sessions while retaining all session text.

## Privacy and network behaviour

The workspace stores metadata and URLs only. It does not store local file paths, replay bytes, video bytes, browser object URLs, login credentials or copied remote media. Forge does not automatically scrape, fetch, download or synchronize the URLs in this workspace.

The JSON Schema is in `STUDY_WORKSPACE_SCHEMA.json`. Runtime validation in `src/study-organization.js` is authoritative for application behaviour.
