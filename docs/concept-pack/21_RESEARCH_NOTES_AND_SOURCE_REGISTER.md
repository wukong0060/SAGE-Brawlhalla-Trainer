# Research notes and source register (checked 7 November 2026)

This file records external reference points used while expanding the proposal. It is not a substitute for checking each source again during implementation.

## Official Brawlhalla developer data

- Developer portal: https://dev.brawlhalla.com/
- API overview/FAQ: documents the current v1.0 API, including unauthenticated access for that version and a published request limit. Re-check the live limit and terms before implementation.
- Player/legend statistics schema: https://dev.brawlhalla.com/v1/schema/legend/ and https://dev.brawlhalla.com/v0/schema/legendranked/. Use only fields actually returned by the applicable endpoint. Do not label account statistics as match-level measurements.
- Third-party esports data: https://www.docs.brawltools.com/ describes historical esports datasets and states commercial-use terms need separate permission. Review the current licence/contact terms before any commercial use.

## Training and player-development research

Use community material only to identify broad learning themes such as deliberate movement practice, position awareness, focused review and translating observations into specific goals. Do not treat a single post or creator guide as authoritative game data.

## Community-derived training themes

Reddit is useful for surfacing recurring player experiences, not for establishing authoritative mechanics:

- Community discussions repeatedly mention deliberate movement, spacing awareness, patience, and reviewing losses to identify one focused learning objective. Treat these as player-reported themes, not verified rules or universally applicable coaching advice.

Use these discussions to generate hypotheses and training ideas. Validate game facts against official sources or reproducible in-game evidence. Community advice may be subjective, outdated or context-dependent.

## Replay parser reference

- Community replay reader: https://github.com/itselectroz/brawlhalla-replay-reader
- Treat it as a reference implementation only. Inspect its licence, dependencies, supported replay versions, current maintenance and test fixtures before adopting code. Never assume it supports every current replay version.

## Evidence classes required in Forge

- OFFICIAL_STATIC_DATA
- OFFICIAL_PLAYER_STATISTICS
- OFFICIAL_COMPETITIVE_DATA (where available and licensed)
- REPLAY_RECORDED_EVENT
- USER_PROVIDED_MEDIA
- REPRODUCIBLE_IN_GAME_OBSERVATION
- COMMUNITY_GUIDANCE
- MODEL_HYPOTHESIS
- UNKNOWN_OR_UNSUPPORTED

Keep evidence classes distinct in storage and in every report.
