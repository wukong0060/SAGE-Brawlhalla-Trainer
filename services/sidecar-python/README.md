# Python sidecar — design stub (not started)

> **Status: stub.** `sidecar.py` prints a JSON capability manifest and does
> nothing else. It has no dependencies beyond the Python 3 standard library, no
> server, no file access and no network calls. Neither the web app nor the
> desktop shell launches it.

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
