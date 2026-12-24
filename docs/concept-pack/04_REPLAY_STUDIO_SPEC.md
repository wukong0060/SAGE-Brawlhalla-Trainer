# Replay Studio specification

## Purpose
Provide a reliable local replay-file library and viewer for supported recorded match data. The viewer must show only fields actually present in the selected file or defensibly derived from documented records.

## Required workflows
- Import one or more local replay files.
- Validate file identity, size, checksum and recognized format/version.
- Show compatibility, parse warnings and unsupported fields.
- Display match metadata and participants only where recorded.
- Build a seekable timeline from normalized recorded events.
- Support play, pause, seek, step, playback speed and event filtering where the source supports it.
- Let users add bookmarks, notes and tags.
- Export a report with source file, parser version, supported fields and limitations.
- Recover gracefully from malformed, truncated or unknown files.

## Acceptance tests
Use real, legally usable replay fixtures from each supported version. Verify import, parsing, timeline ordering, seeking, annotation persistence, export and error handling. Keep raw files immutable. Do not fabricate missing coordinates, timestamps, events or match outcomes.
