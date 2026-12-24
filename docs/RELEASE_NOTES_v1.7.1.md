# Forge 1.7.1 — Product Realignment release report

## Release purpose

v1.7.1 aligns the live website with the six-system Forge product architecture. It is a product-structure and presentation release, not a claim that every planned coaching system is complete.

## User-facing changes

- The sidebar now groups existing workspaces under the same six system names used by the Command Centre.
- The active-system breadcrumb identifies which of the six systems the current workspace serves.
- Account & Legend Data is explicitly labelled as a limited foundation inside Weapon & Legend Lab.
- Knowledge & Study Library is explicitly labelled as the current Pro Study foundation, not a curated pro-player, matchup or tournament-set archive.
- Timing & Review Lab keeps its synthetic-only label; its teaching timeline is not Brawlhalla frame data.
- Training Studio remains an adaptive practice workspace with general learning blueprints, not a professional video database.
- Sidebar and command-palette names, current page titles, product map, documentation and package metadata have been reconciled.

## Preserved functionality

Replay Intake, Replay Intelligence 3.0, Match Vault, Watch Lab, Competitive Academy, official API data integration, Adaptive Practice, Practice Cycles, Knowledge Intelligence, Settings and local Progress remain in the release.

## Validation results

| Check | Result |
|---|---|
| `npm run check` | 194 passed, 0 failed, 1 skipped (the optional fixture test is run separately) |
| Real format-271 replay fixture | 1 passed; checksum and expected sample values verified |
| `npm run build` | Passed; generated `dist/` |
| Local HTTP smoke | Root, app module, CSS and Replay Intelligence module returned HTTP 200 |
| API validation boundary | Invalid Brawlhalla endpoint request rejected with HTTP 400 |
| Native Tauri installer | Not built in this environment; requires a Windows/Rust/Tauri build and install test |
| Browser screenshot review | Not completed; the headless browser was blocked from opening the local/file URL, so no pixel-level visual inspection is claimed |

## Important remaining scope

- Broader Legend reference data and combat-mechanics coverage remain future work; no release date is committed in this release note.
- Weapon- and Legend-specific drill trees remain planned for v1.9.
- Curated professional-player profiles and sourced match/set studies remain planned for v2.0.
- Connected AI, automated gameplay and unsupported replay-derived position/hitbox/damage claims are not part of this release.

## Build and run

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:4173`.
