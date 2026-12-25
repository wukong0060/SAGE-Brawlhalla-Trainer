# Built-in sample clip

`forge-sample-clip.webm` is a **synthetic demo clip**, bundled with Forge so the
Replay viewer and My Gameplay can be tried and checked without a match
recording. It is not gameplay, not Brawlhalla footage, not a game replay and not
a recording of anyone's match: every pixel and audio sample is generated from
code, with no game art, audio or inputs.

* 24 seconds, 1280×720, 30 fps (720 frames), VP9 video + Opus audio (a quiet
  330 Hz tone with a short, soft blip at each clash).
* An abstract arena with two plain markers (A and B) that drift in, meet at
  three scripted clash points — 10.5 s, 12.0 s and 13.5 s — with rings and
  sparks, then drift back to their starting spots.
* Chapters on the picture and on the progress bar: START (0–3 s),
  1 · APPROACH (3–9 s), 2 · EXCHANGES (9–16 s), 3 · RESET (16–22 s) and END
  (22–24 s). The clash points are marked with diamonds on the bar.
* The **frame number** (`frame 123`, 0–719) and **timecode** (`00:04.100`) are
  burned into the top-right corner, and the “SYNTHETIC SAMPLE · Not gameplay ·
  not Brawlhalla footage · abstract shapes only” watermark stays top-left, so
  ±1 frame stepping can be checked by eye at any moment.
* "Try the sample clip" in the Replay viewer and My Gameplay loads this file
  from the app's own files (same-origin, no network request) through the same
  path as a local video you pick.

Regenerate it by opening `scripts/gen-sample-clip.html` in a recent
Chromium-based browser (Chrome, Edge, Brave — it uses WebCodecs for VP9 and
Opus) and pressing *Generate and download forge-sample-clip.webm*, then copying
the file over this one. No ffmpeg or other tool is needed. The scene and the
audio are deterministic; the encoded bytes can differ between browser versions
and machines.
