# Architecture guidance for 72 capability modules

The catalogue deliberately contains 72 capability modules, grouped into 12 bounded contexts. **Do not create 72 microservices.** A modular monolith or a small number of well-separated deployable components is the default recommendation until measured scale, security isolation or independent deployment needs justify service extraction.

## Recommended bounded contexts

1. Product and identity
2. Game knowledge and data
3. Replay intake and parsing
4. Replay viewing and analysis
5. Training orchestration
6. Simulation and scenarios
7. Player intelligence and analytics
8. Coaching and learning
9. Professional and competitive
10. Integrations and media
11. Data, security and operations
12. Quality and developer productivity

## Suggested application layering

- **Presentation:** pages, components, accessible interactions and local state.
- **Application:** user workflows and orchestration.
- **Domain:** typed rules, entities, scoring definitions and validation.
- **Infrastructure:** storage, external API adapters, file handling and telemetry.
- **Evidence/provenance:** shared metadata describing where every data point came from, when it was checked, its game version and confidence.

## Integration rules

- Modules communicate through typed contracts, not hidden imports or duplicated business rules.
- Keep raw replay data immutable; derive normalized views separately.
- Keep simulator state separate from actual game/replay state.
- Keep official API statistics separate from replay-level telemetry.
- Do not infer missing events, coordinates, hitboxes, frame data or player intent.
- Every calculation has a versioned definition, denominator, exclusions and tests.
- External API usage must follow the provider's current rate limits and licence terms.
- Local-first functionality should remain useful when optional services are unavailable.

## Prioritization

- **P0:** data correctness, replay integrity, security, data loss prevention and release blockers.
- **P1:** core player workflow, reliable coaching evidence, useful training and codex foundations.
- **P2:** advanced analytics, comparative study, team workflows and expanded content.
- **P3:** optional community, experimental, AI-heavy or high-maintenance extensions.

A capability's catalogue priority is provisional. ZCode must reassess it against the actual implementation, dependencies and user value.
