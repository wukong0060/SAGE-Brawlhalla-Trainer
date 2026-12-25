# Python sidecar — stub plus one offline prototype

> **Status: stub + prototype.** `sidecar.py` prints a JSON capability manifest and
> does nothing else. `extractor.py` is a measurement-extractor prototype
> (ADR 0009) that runs only when a person runs it by hand on synthetic PPM frames.
> Both use only the Python 3 standard library; neither starts a server, makes a
> network call or is launched by the web app or the desktop shell.

## The extractor prototype

`extractor.py` is the first — and only — runnable file here. It exists to fix the
shape of the measurement half of the Forge pipeline before any dependency is
requested (see [ADR 0009](../../docs/decisions/0009-user-provided-file-contracts.md)):

```sh
python services/sidecar-python/extractor.py --selftest     # 8 synthetic checks, 64x48 PPM frames
python services/sidecar-python/extractor.py --manifest     # capability manifest
python services/sidecar-python/extractor.py --frame FILE.ppm
```

- Reads **only** a binary PPM (P6) frame passed on the command line (≤ 8 MB,
  dimensions 1–4096, max value 255). It opens no video container and no game
  file, and never extracts frames from video — frame decoding from video stays
  closed under ADR 0004/0009.
- Implements colour-mask segmentation, connected-component rectangle fitting,
  largest-box centroid tracking and the frame-N-box / frame-N+1-damage-change
  self-check.
- **Damage OCR is a stub** (`read_damage_stub` returns nothing) on purpose:
  reading digits needs a labelled clip set or a vision dependency, and both need
  the owner's approval first. `opencv-python` is **not** added.
- Not part of `npm run check`; the app does not depend on Python.

## Why it exists

The original trainer had an optional Python FastAPI sidecar. The remake keeps
the place for an optional local helper, but not a second code path that could
drift from the TypeScript core. This stub fixes the contract before any code is
written (see [ADR 0006](../../docs/decisions/0006-desktop-shell-artwork-and-sidecar.md)
and [ADR 0004](../../docs/decisions/0004-replay-boundary-and-viewer.md)).

## Try it

```sh
python3 services/sidecar-python/sidecar.py --manifest
python3 services/sidecar-python/sidecar.py --version
```

`--manifest` prints fields such as `"status": "stub"`, `"startedByApp": false`,
`"opensFiles": false`, `"network": "none"` and empty `capabilities`. Any other
argument exits with code 2.

## Rules for ever making it real

1. **New ADR first.** Name which decision is amended and what the helper may
   read. Game replays (`.bhreplay`, `.replay`) stay undecoded unless ADR 0004 is
   explicitly replaced.
2. **No product logic moves here.** Scores, plans, insights and exports stay in
   `packages/core` so they remain testable without Python.
3. **No network.** The sidecar makes no requests; stats sync and legend refresh
   are user-triggered calls from the webview.
4. **Explicit launch only.** If the app ever offers to start it, the user starts
   it; it never runs on launch or in the background.
5. **No file types outside the registry.** A helper that would open a
   `catalogued` or `blocked` format contradicts ADR 0005.
6. **Fixtures are synthetic.** See [`tests/fixtures/README.md`](../../tests/fixtures/README.md)
   for the sidecar JSON (`.forge.json`) contract that `packages/core` already
   parses and tests.

Nothing in this folder is part of `npm run check`.
