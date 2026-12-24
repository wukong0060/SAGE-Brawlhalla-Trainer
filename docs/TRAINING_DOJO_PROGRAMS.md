# Training Dojo programmes — Forge 2.4.0

## Purpose

The Training Dojo adds six repeatable, self-directed practice programmes to the twelve existing foundation drills. Every programme has one stated objective, a suggested environment, three observable blocks and one reflection prompt. Users check the blocks after practising and then log the completed session locally.

These programmes are guides for deliberate practice and review. Forge does not launch or control Brawlhalla, observe live play, inspect controller hardware, measure execution, or grade a player's skill automatically.

## The six programmes

| Programme | Academy connection | Suggested time | Main purpose |
|---|---|---:|---|
| Movement control | Movement & Recovery | 12 min | Deliberate movement and clean directional changes |
| Stage-space awareness | Neutral & Spacing | 12 min | Centre/edge position and available space |
| Defensive awareness | Game Sense & Match Reading | 14 min | Review defensive choices in their visible context |
| Recovery awareness | Movement & Recovery | 12 min | Awareness of off-stage position and route back to the platform |
| Replay evidence review | Fundamentals | 15 min | Separate recorded inputs, visible outcomes and interpretation |
| Focused match transfer | Tournament IQ | 20 min | Carry one practice intention into a short match set |

Each programme contains exactly three blocks. The completion control stays disabled until all three are checked. The duration can be edited from 1 to 180 whole minutes before saving.

## Session data

Progress storage has advanced from schema version 2 to version 3. The migration accepts v1 and v2 data and retains grades, drill records and historical session fields.

New guided-session records may include:

- `programId`: one of the six known programme IDs, or an empty string for an ordinary manually logged session.
- `completedBlocks` and `totalBlocks`: the checklist count at logging time.
- `focusBefore` and `focusAfter`: optional 1–5 user-entered focus check-ins.
- Existing session fields: identifier, creation timestamp, focus category, minutes and note.

A guided programme session is rejected unless the programme ID is valid and all of that programme's three blocks are marked complete. Imported historical sessions are not retroactively assigned a programme. Focus check-ins are subjective self-ratings and are not an execution score, reaction-time measurement, mental-health assessment or proof of improvement.

The Dojo summary reports guided session count and minutes. Per-programme cards display how often the programme has been logged. The recommendation chooses the least-practised programme, with deterministic ordering when counts are tied. This is a navigation suggestion, not a diagnosis of a weakness.

## Research basis and limitations

Brawlhalla Training Mode documentation describes Standard Training and configurable Player and Bot settings. The programme plans use that environment only as a place to practise and observe; exact move properties and frame values are not embedded in this release.

A March 2026 community discussion about improving movement and spacing includes advice to practise movement in Training Mode and then consciously transfer the habit into actual matches. This is anecdotal community guidance, not an official coaching standard or controlled study.

References checked 6 November 2026:

- Brawlhalla Wiki, Training: https://brawlhalla.wiki.gg/wiki/Training
- Brawlhalla Wiki, Movement: https://brawlhalla.wiki.gg/wiki/Movement
- r/Brawlhalla discussion, “Question for people who is mid-high diamond / Valhallan”: https://www.reddit.com/r/Brawlhalla/comments/1riesnj/question_for_people_who_is_midhigh_diamond/

## Verification expectations

- Data tests cover programme uniqueness, three-block shape, invalid IDs, incomplete logging, self-rating persistence, progress summaries and deterministic recommendations.
- UI contract tests cover the selectable programme grid, checklist gating, session logging, progress metrics and explicit non-automation copy.
- Browser visual interaction still requires separate browser-level certification; unit and static checks do not replace that test.
