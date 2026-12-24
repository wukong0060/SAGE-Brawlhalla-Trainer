# Replay Intelligence 2.0

Version: Forge 1.4.0

## Match Vault

The Match Vault is backed by the existing Match Notebook store (`forge.match-notebook.v1`). It does not add a second copy of replay files or raw input timelines. Reports remain compact, local summaries with timestamp annotations, evidence notes and user-selected focus metadata.

The Match Vault adds:

- Search across report title, source filename, selected participant display name, focus, note and recorded playlist label.
- Sort by recency, age, match duration, recorded KO marker count or total input samples.
- Save playlist/map context where the replay parser exposes it.
- Compare two reports using descriptive rows for duration, match KO markers, selected-player input samples, sample rate, median/p90 sample interval, directional state changes and available active-input percentages.
- Explicit user confirmation that the selected participant is intended to be the same person in both reports.
- Context warnings for differing participant labels, replay format versions, playlist/mode labels, map identifiers and substantially different match durations.

## Comparison contract

The comparison function is exported as `compareMatchReports` from `src/match-notebook.js`.

It normalizes both reports and returns metric values for Match A and Match B, the arithmetic difference (B minus A), warnings and a fixed interpretation note. It does not output a grade, skill score, win probability, or causal explanation. Matching display names do not prove identity; the UI requires explicit confirmation and retains warnings when labels or context differ.

Old notebook reports remain loadable. New reports add an optional `matchContext` object containing playlist ID/name, map ID and online/offline flag when those fields exist in the source replay. Older reports normalize to null/empty context values.

## Timeline 2.0

Watch Lab adds:

- Participant filter.
- Event-kind filter (KO or input-state transition).
- Text search over event labels and evidence labels.
- Visual match strip with separate KO and input marker styles.
- Keyboard-focusable event markers that can seek the local companion video.
- A bounded event list to keep large replays responsive.

The timeline remains an index of recorded KO markers and decoded input-state transitions. It does not reconstruct world positions, collisions, damage, hit confirmation, action intent or a complete video recording. Event marker positions are relative to the match duration metadata when available; otherwise the maximum observed event timestamp is used as the strip extent.

## Privacy and storage

No raw replay or video bytes are persisted by the new features. Match context is limited to parser-provided match mode/playlist, map ID and online flag. Participant display labels already included in the Match Notebook remain user-reviewable and are present in portable notebook backups.
