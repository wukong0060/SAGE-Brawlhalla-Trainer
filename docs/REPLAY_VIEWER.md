# Replay Viewer — user guide (Forge 2.2.2)

## What this viewer plays

Forge's Replay Viewer is a **timestamped input-state viewer**, not a renderer for an animated Brawlhalla match. The native `.replay` format exposed by the documented reader contains match metadata, participant/entity metadata, result records, death timestamps and input bitmaps. It does not provide rendered frames or a continuous character-position stream. Forge therefore cannot draw the fighters moving around the stage from the `.replay` file by itself.

The data player works without a video file. Optional local companion footage is a separate recording selected by the user.

## Load a replay

1. Open **Match & Replay Lab → Replay Review**.
2. Choose a native `.replay` file or a compatible JSON export.
3. Wait for the local inspection result. Native binary files show their supported format and checksum status. JSON imports are always labelled as JSON data and are **not** treated as independently binary/checksum verified.
4. Forge now opens **Replay data viewer** automatically after a successful import. You can return to Replay Review at any time; the loaded replay remains in the current browser session. If no match is loaded, the empty-state button takes you back to Replay Review.

The importer reads files locally; it does not upload them. A failed import leaves a previously loaded valid replay available and displays the new file's error.

## Use the data player

- **Play data / Pause data:** advances the selected replay clock and updates participant snapshots.
- **Previous moment / Next moment:** jump to the nearest distinct recorded input timestamp or KO/death timestamp. A button is disabled when no earlier/later recorded moment exists.
- **Scrubber:** select any point in the available replay time range.
- **Playback speed:** choose 0.25×, 0.5×, 1×, 2× or 4×.
- **Participant cards:** show the latest recorded input sample at or before the selected time, its timestamp, sample age, 14-bit state and decoded control flags.

A missing input sample is shown as unavailable; it is never silently converted into an all-zero state. The time range extends to the latest valid input or KO timestamp even if that timestamp is later than the match-length metadata. Input flags are recorded bitmap states, not proof of a connected attack, combo, hit, character position or player intent.

## Add companion footage (optional)

1. Choose **Replay Viewer → Choose match video** and select a local video recording. MP4 (H.264/AAC) or WebM is recommended; actual codec support depends on the browser/WebView. Some `.mov`, `.m4v`, `.ogv` and `.ogg` files may not decode in every environment.
2. Wait for **VIDEO READY**. If the decoder reports an error, Forge shows it and leaves **Clear video** enabled so the failed source can be removed.
3. Set **Video starts at replay time (seconds)**. This is the replay-clock time corresponding to video time `0`. For example, `3.5` means the first video frame corresponds to replay time 3.5 seconds; `-3.5` means the video contains a 3.5-second lead-in before replay time zero.
4. Start **Play data**. If the video starts later than replay time zero, it waits while the data player advances and begins following when the offset is reached. Times beyond the end of the video stop automatic following.
5. You can pause the video manually to stop automatic following; manually playing it again re-enables following while data playback is active. Selecting a timeline moment seeks the separate video when that moment maps inside the loaded clip.

The timestamp mapping is `videoSeconds = replayTimestampMs / 1000 - offsetSeconds`. Positive offsets wait when video time would be negative; negative offsets support a video lead-in before replay time zero. Valid times are **ready**, and times past the clip are **after-video**. Forge does not alter the replay data clock to hide a mismatch.

## Common problems

| Symptom | What it means / what to do |
|---|---|
| Play data is disabled | No valid timestamped inputs were found, or the replay has no positive duration. Check the import result and sample count. A KO-only replay can still be scrubbed/jumped, but cannot advance input playback. |
| Participant card says “No prior sample” | That participant has no recorded sample at or before the selected time. Move the scrubber forward; Forge does not invent a zero state. |
| JSON shows “NOT BINARY VERIFIED” | Expected. JSON preserves normalized input data but cannot independently prove the original binary checksum. Re-import the original `.replay` to run binary verification. |
| Video says “VIDEO ERROR” | The browser/WebView could not decode the selected file. Try an MP4 with H.264/AAC or WebM, or clear the failed source. |
| Video begins late | Set the replay time that corresponds to the recording's first frame in the offset field. The companion video waits until the replay clock reaches that value. |
| Last sample is later than match length | Forge extends the timeline to include that timestamp and displays a warning. The source timestamps are retained rather than clipped. |
| No KO markers appear | The imported replay/export did not contain death events. Input-state transitions remain available and are not substituted for KO events. |

## Verified regression sample

One user-supplied format-271 file was checked end to end during Forge 2.2.2 validation:

- 4 participant records.
- 993 timestamped input samples (per participant: 222, 268, 316 and 187).
- Declared match length: 26,287 ms.
- Latest recorded input: 27,152 ms; the viewer includes the extra 865 ms.
- Stored and calculated checksum: 148; the binary parser reports a match.
- The final selected snapshot resolves all four participants' sample timestamps and decodes the final participant's recorded `moveLeft` flag.
- The same 993 inputs survive binary → Forge JSON export → file-based JSON re-import → Replay Viewer snapshot. The JSON import is labelled unverified, as it should be.

This proves compatibility with that specific real format-271 sample. It does not prove every Brawlhalla patch or every historical replay format is compatible. Versions 268–270 still need separate golden samples; versions above 271 are not claimed as supported.

## Data and privacy

The source replay and video are read locally for the current browser session. The Match Vault and other workspaces store summaries/notes only unless the user explicitly exports a report. Exported reports may contain participant display names; inspect them before sharing. Forge does not send replay files, video files or account IDs to a remote service.
