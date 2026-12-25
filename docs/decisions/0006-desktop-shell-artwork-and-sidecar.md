# 0006 — Tauri 2 shell, bundled game art, Python sidecar as a not-started stub

- **Status:** Accepted (desktop shell sources compile — `cargo check` passes in CI; window not launched yet; sidecar not started)
- **Date:** 2026-12-24
- **Code:** `apps/desktop/`, `apps/web/public/{legends,ranks,weapons}`, `packages/content/data/{legends,weapons}.json`, `services/sidecar-python/`

## Context

The remake ships as a static web build that can run in a browser or be wrapped
as a desktop app. Two things needed a deliberate boundary rather than a default:
how the desktop shell is packaged, and how third-party game art and a possible
Python helper fit into a local-first, no-account product.

## Decision

### Desktop shell

1. **Tauri 2, thin and permission-light.** `apps/desktop/src-tauri` wraps the
   same static bundle as `apps/web/dist`. There are no custom Tauri commands and
   no plugins; the capability file grants only `core:default` (no filesystem,
   shell or HTTP plugin). Storage is the webview's `localStorage`, persisted by
   Tauri under the app identifier `forge.sage.desktop`.
2. **The CSP is the network policy.** `tauri.conf.json` allows connections to
   `https://api.brawlhalla.com` only, matching ADR 0003.
3. **Status is stated, not implied.** No Rust toolchain was available where this
   was authored, so the Rust side has not been compiled or run. `apps/desktop/README.md`
   says so and lists the expected first-build steps (`tauri icon`, platform icons
   in `bundle.icon`).

### Game artwork

4. **Real assets, bundled, never fetched live.** Legend portraits come from
   `cms.brawlhalla.com/legends`; rank banners and weapon icons are the official
   in-game artwork retrieved from the Brawlhalla Wiki (Fandom) as original PNGs.
   All were retrieved 2026-12-24 and stored under `apps/web/public/`. The
   Brawlhalla API has no image fields, so no artwork refreshes at runtime.
5. **Provenance is recorded per asset.** Legend and weapon rows carry
   `provenance.iconSource` (`url`, `page`, `retrievedAt`); the content patch
   scope, the Library header and the README name the source, the retrieval date
   and the rights holder.
6. **Licence is respected in the wording.** Brawlhalla art is © Blue Mammoth
   Games, is not open-licensed and is bundled for identification only. The UI
   says so wherever the roster is shown; the README tells anyone redistributing
   the app to check Brawlhalla's terms first. Two authored weapon tags (Battle
   Boots, Chakram) that the API roster does not confirm deliberately ship no
   icon and fall back to a letter tile.

### Python sidecar

7. **Optional, stdlib-only, not started by the app.** `services/sidecar-python/`
   contains a design stub: `sidecar.py` prints a JSON capability manifest with
   `"status": "stub"` and exits. It has no dependencies and is not launched by
   the web or desktop app. It exists to fix the contract (what a future local
   helper would be allowed to do) without adding an install requirement.
8. **The sidecar is not allowed to own product logic.** Anything it would ever
   compute must remain reproducible from core TypeScript or be declared
   unavailable. It must not open game replays unless a future ADR reverses ADR
   0004.

## Consequences

- The web build has no build-time dependency on Rust or Python.
- Artwork is tied to the bundle; a rights concern can be answered by removing
  files under `apps/web/public/` and their `iconSource` entries.
- The first desktop build on a machine with Rust should be treated as a fix-up
  pass, not a formality.

## What this does not claim

- The desktop shell is **not verified** to compile, bundle or run.

## Update (2026-12-24)

`cargo check` for `apps/desktop/src-tauri` now passes in CI
(`.github/workflows/ci.yml`, job `desktop`; first green run 51596359394), so the
"not verified to compile" statement above is superseded: the Rust side compiles
on a GitHub-hosted Ubuntu runner. Bundling an installer and running the window
(window launch, `localStorage` persistence under `forge.sage.desktop`, CSP
behaviour, Replay viewer playback in the webview) are still unverified and
tracked in `apps/desktop/README.md` and `docs/roadmap.md`. Decision item 3 is
kept as written to record the authoring state; the rest of the ADR is unchanged.
- The bundled art is not licensed for redistribution by this project.
- The Python sidecar does no analysis; its manifest is a placeholder contract.

## Update (2026-12-25)

[ADR 0009](0009-user-provided-file-contracts.md) item 5 adds one runnable file
next to the stub: `services/sidecar-python/extractor.py`, a standard-library-only
measurement-extractor prototype run by hand on PPM frames (`--selftest`,
`--manifest`, `--frame FILE.ppm`). `sidecar.py` stays a stub; its manifest lists
the prototype and keeps `"startedByApp": false`. Neither file is launched by the
web app or the desktop shell, neither makes a network request, and no Python
dependency is added. The desktop shell, its capability file and its CSP are
unchanged.

## Update (2026-12-25)

[ADR 0012](0012-network-external-services-and-consent.md) item 6 amends item 2
for the phases it names: the desktop CSP gains only the narrow directives a
shipped phase needs (for example `frame-src https://www.youtube-nocookie.com`
for the official YouTube embed, `connect-src` plus
`https://www.googleapis.com` only when YouTube search ships). Nothing changes
in this release (`3.0.0-remake.17`): the CSP, the `core:default` capability
file and the not-started sidecar stub are as written above. The sidecar rule
stays until a later ADR replaces item 7.
