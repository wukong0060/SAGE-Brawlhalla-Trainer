# Forge practice and study workflow roadmap

This document describes software organization patterns used for Forge's general player-development workflow. It is not a source of gameplay or combat instructions.

## Current foundations

| System pattern | Forge implementation | Current boundary |
|---|---|---|
| Practice home | Command Centre | Summaries are based on saved local records |
| Guided learning | Training Dojo | Twelve general foundation modules and Academy learning tracks |
| Personal development | Player Development Journal | Self-authored session reflections and personal goals |
| Review workflow | Match & Replay Lab | Descriptive replay records and manual companion-video review |
| Study library | Knowledge & Study Library | Attributed summaries and general study blueprints |
| Adaptive follow-up | Adaptive Coach & Performance | Rules-based suggestions from available local evidence and feedback |

## Learning loop

`Choose a personal focus -> prepare a manageable session -> review available evidence -> record a reflection -> choose a next step -> revisit progress`

## Development sequence

1. **v1.8.0 — Player Development Journal:** shipped structured session reflections, personal goals, summaries and local backups.
2. **v1.9.0 — Connected learning workflows:** shipped links between general learning drills, Academy goals, practice cycles, replay references, Adaptive Studio sessions and journal entries.
3. **v2.0 — Study organization:** improve source metadata, checked dates, bookmarks and personal reference collections.
4. **v2.1 — Advanced match intelligence:** extend replay/video interpretation only when the parser or another validated evidence source supports it.

## Acceptance principles

- Never claim that a feature exists before the UI, data path and tests are implemented.
- Keep personal reflection separate from observed replay data.
- Keep sources and checked dates attached to external reference claims.
- Treat missing information as unavailable, never as zero or a guessed value.
- Keep data local unless the user initiates an explicit export or sync.
