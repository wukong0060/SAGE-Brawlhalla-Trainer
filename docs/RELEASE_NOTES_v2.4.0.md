# Forge v2.4.0 — Guided Training Dojo

## Summary

This release turns the Training Dojo's existing drills and session history into six reusable, checklisted practice programmes. Each programme defines a purpose, environment, three blocks and a reflection. Completing a programme creates a local Progress session record with programme identity and completion metadata.

## Programmes shipped

1. **Movement control** — deliberate movement and direction changes.
2. **Stage-space awareness** — centre/edge position and available space.
3. **Defensive awareness** — review defensive choices in their visible context.
4. **Recovery awareness** — off-stage position and route awareness.
5. **Replay evidence review** — separate recorded inputs, video observations and interpretations.
6. **Focused match transfer** — carry one controllable focus into a short match set and review it afterward.

Each programme contains exactly three blocks. The completion button is disabled until all three blocks are checked. The user may edit the suggested duration between 1 and 180 whole minutes and add a reflection.

## Progress and compatibility

- Training Progress schema advanced from v2 to v3.
- Migration reads schema v1 and v2 and preserves existing grades, drill completions and manual session records.
- Guided sessions record the programme ID, completed/total block counts, minutes and optional 1–5 focus check-ins.
- Programme IDs are allow-listed. A guided session cannot be logged with an unknown ID or incomplete checklist.
- Progress now reports guided programme session count and minutes. Programme cards show their logged session counts.
- The recommendation chooses the least-practised programme with deterministic tie ordering.
- Existing Academy schema and backup format remain unchanged.

Focus check-ins are subjective self-ratings, not execution scores or measurements of reaction time. All inputs are manually entered. Forge does not control the game or grade live execution.

## Research references

The Training Mode plans are grounded in the Brawlhalla Training page's description of Standard Training and configurable bot settings. Movement/spacing transfer is also reflected in community discussion, but community advice is treated as anecdotal rather than authoritative. No exact move timing or weapon-specific instruction is added in this release.

- Brawlhalla Wiki — Training: https://brawlhalla.wiki.gg/wiki/Training
- Brawlhalla Wiki — Movement: https://brawlhalla.wiki.gg/wiki/Movement
- r/Brawlhalla — community discussion on practising movement and spacing: https://www.reddit.com/r/Brawlhalla/comments/1riesnj/question_for_people_who_is_midhigh_diamond/

## Validation

- `npm run check`: **272 tests total, 271 passed, 0 failed, 1 skipped**. The skipped test is the optional replay sample fixture and is run separately.
- `FORGE_REPLAY_SAMPLE='/mnt/data/files/[11.00] SmallFortressof (4).replay' npm run test:sample`: **1 passed, 0 failed** using the supplied format-271 replay.
- `npm run build`: passed.
- Local server smoke test: app page, `src/app.js`, `src/training-lab.js` and `src/styles.css` returned HTTP 200; unsupported POST API method returned HTTP 405.
- HTML integrity audit: **379 IDs, all unique**, one in-page anchor with a valid target, and all seven local assets present.
- Source audit: no zero-byte files in `src`, `tests` or `docs`; no TODO/FIXME/WIP/Coming soon/Not implemented or dead-link markers in runtime app source and HTML.
- The packaged ZIP was integrity-tested, extracted into a fresh folder and rechecked: `npm run check` again passed 271 tests with 0 failures and 1 skipped; the real replay fixture passed separately; the production build passed.
- SHA-256 checksum verification is supplied alongside the release archive.

Browser-level visual/interaction certification is **not claimed**. The interface has automated data and UI contract tests, but those do not substitute for a full browser interaction run. Native Windows installer generation was not performed; it requires the supported Windows/Rust toolchain.
