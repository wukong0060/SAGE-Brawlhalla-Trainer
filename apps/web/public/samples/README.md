# Built-in sample clip

`forge-sample-clip.webm` is a **synthetic test pattern**, bundled with Forge so
the Replay viewer can be tried and checked without a match recording. It is
not Brawlhalla footage, not a game replay and not a recording of anyone's match.

* 8 seconds, 640×360, 30 fps (240 frames), VP9 video + Opus audio (a quiet
  330 Hz tone).
* A block slides across the frame, and the **frame number** and **timecode**
  are burned into the picture so ±1 frame stepping can be checked by eye.
* "Try the sample clip" in the Replay viewer loads this file through the same
  path as a local video you pick (support check → media element → object URL).
  It ships inside the app, so loading it makes no network request.

Regenerate it with `scripts/gen-sample-clip.sh` (needs `ffmpeg`; set
`FORGE_FONT` if no bold system font is found).
