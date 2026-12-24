# MASTER_SPEC — SAGE FORGE (authoritative index)

**Product:** SAGE FORGE — Brawlhalla Player Development Platform (local-first)
**Current release:** 12.2.0 · **Line:** 12.1.0 = One Voice, Deeper Library (gameplans + persona into the dock) · 12.0.0 = Hattori Companion + unified AI Coach shell · 11.1.0 = launchers + port scan + backup engine fix · 11.0.0 = Valhallan dashboard re-placement · 10.0.0 = ForgeCore/Combo Router/Weapon Matrix/Passport/Graph/File Hub · 9.x = curriculum C–L, Edgeguard/Weapon-Throw/Research, ratings, brackets, Frame Academy, device honesty · 8.0.0 = Valhallan Tactical (Atlas 610→613, Replay Cinema) · 7.x = Nine Destinations + packaging gate + R3 curriculum · 6.0.0 = AI Analyst · 5.0.0 = Complete Remake · 4.0.0 = Studio Remake · 3.0.x = real-replay validation & parity audit · Baseline: Forge v2.9.1 (certified, see `AUDIT/BASELINE.md`)

This document is the single entry point to the authoritative specification set. The full product definition lives in the documents below; where documents conflict, the register's evidence wins over prose, and newer dates win over older ones.

## Document map

| Document | Role |
|---|---|
| [`docs/EXPANDED_MASTER_PRODUCT_SPEC.md`](docs/EXPANDED_MASTER_PRODUCT_SPEC.md) | Full product definition v2.0 (reconciles Master Spec v1.0 + Expanded Concept Pack v2.0) |
| [`docs/CONCEPT_PARITY_AUDIT.md`](docs/CONCEPT_PARITY_AUDIT.md) | The 8-point parity report (present / partial / documented / missing / rebuild / architecture / order / evidence) |
| [`docs/concept-register/CONCEPT_REGISTER_431.csv`](docs/concept-register/CONCEPT_REGISTER_431.csv) (+ `.json`) | **Traceability truth**: all 431 concepts with status + evidence paths |
| [`docs/PRIORITIZED_RECONSTRUCTION_ROADMAP.md`](docs/PRIORITIZED_RECONSTRUCTION_ROADMAP.md) | R1–R6 dependency-first phases |
| [`docs/SYSTEM_INTEGRATION_MATRIX.md`](docs/SYSTEM_INTEGRATION_MATRIX.md) | 12 bounded contexts ↔ modules ↔ contracts ↔ tests |
| [`docs/GAME_KNOWLEDGE_ARCHITECTURE.md`](docs/GAME_KNOWLEDGE_ARCHITECTURE.md) + [`docs/COMBAT_MECHANICS_DATABASE_SPEC.md`](docs/COMBAT_MECHANICS_DATABASE_SPEC.md) | Game Codex architecture + the mechanics evidence bar |
| [`docs/TRAINING_ECOSYSTEM_SPEC.md`](docs/TRAINING_ECOSYSTEM_SPEC.md) | Three environments + suite contract + fidelity manifest |
| [`docs/COMPETITIVE_INTELLIGENCE_SPEC.md`](docs/COMPETITIVE_INTELLIGENCE_SPEC.md) | Pro study & tournament preparation stance |
| [`docs/COACHING_AND_PLAYER_DEVELOPMENT_SPEC.md`](docs/COACHING_AND_PLAYER_DEVELOPMENT_SPEC.md) | Recommendation contract + analysis boundaries |
| [`docs/IMPLEMENTATION_GAP_REPORT.md`](docs/IMPLEMENTATION_GAP_REPORT.md) | Gap clusters G1–G6 + blocked gaps + missing inputs |
| [`AUDIT/`](AUDIT/) | Baseline certification, parity audit, replay diagnosis, architecture assessment, roadmap |
| [`docs/concept-pack/`](docs/concept-pack/) | The user-supplied Expanded Concept Pack v2.0, preserved verbatim |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) + [`docs/ARCHITECTURE_V9.md`](docs/ARCHITECTURE_V9.md) | Concrete architecture (modules, stores, data flow) + the R4 layer map (FastAPI sidecar, React workspace) |
| [`DEVELOPMENT_ROADMAP.md`](DEVELOPMENT_ROADMAP.md) | Living phase tracker (what shipped, what's next) |
| [`TESTING_STRATEGY.md`](TESTING_STRATEGY.md) | Test layers + release gates |
| [`DATA_DICTIONARY.md`](DATA_DICTIONARY.md) | Stores, schemas, units, provenance fields |
| [`RESEARCH_SOURCES.md`](RESEARCH_SOURCES.md) | Source register + trust rules |
| [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md) | Boundaries and documented-unverified claims |
| [`RELEASE_NOTES.md`](RELEASE_NOTES.md) + `docs/RELEASE_NOTES_v*.md` | Release history index |
| [`CHANGELOG.md`](CHANGELOG.md) | Per-version change log |

## Product invariants (never violated)

1. Local-first; no gameplay automation, input injection or protection bypass.
2. Input-only replays never yield positions, hitboxes, damage, accuracy or intent claims.
3. Every fact carries source + date + verification label; unknown stays unknown ("No sample yet", never zero).
4. Simulator output is always labelled a Forge approximation with model signature.
5. All coaching advice flows through the `forge.recommendation.v1` contract; exactly one focus.
6. API stats stay separate from replay-derived facts; credentials stay server-side.
7. A feature is "done" only with source + test + (for UI) browser evidence recorded in the register.
