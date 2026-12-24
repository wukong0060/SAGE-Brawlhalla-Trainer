# CONCEPT_PARITY_AUDIT — SAGE FORGE reconstruction report

**Audit cycle:** 2026-11-07 · **Baseline:** Forge v2.9.1 (certified) · **Pack:** Expanded Concept Pack v2.0 (431 concepts)
**Companion documents:** `AUDIT/*.md` (technical evidence) · `docs/concept-register/CONCEPT_REGISTER_431.csv|json` (per-ID truth) · `docs/IMPLEMENTATION_GAP_REPORT.md` · `docs/PRIORITIZED_RECONSTRUCTION_ROADMAP.md`

## 1. Everything already present (73 VERIFIED + strong PARTIALs)

The verified core, all with source + test evidence (details per ID in the register):

- **Replay Studio pipeline (19/19 legacy concepts non-broken):** binary intake (format ≥268, bounded 268–271, checksum-validated), fail-closed adapter, normalized model, viewer (timeline, playback, scrubbing, prev/next, speeds), KO/death markers with the v2.9.1 marker-offset fix, companion-video sync with signed offsets, structural quality panel, comparison logic, JSON export.
- **Coaching intelligence:** `forge.recommendation.v1` contract (Observation → Interpretation → Evidence → Confidence → exactly one focus → Success criterion → Review trigger), fail-closed validation, Training Director (priority ladder, focus ledger, review gate, user override), optional AI analyst bridge (evidence-registry-grounded, invalid output never displayed, 501/422/502 failure semantics), adaptive recommender, evidence-literacy scenario engine, descriptive insights.
- **Training systems:** native Training Mode planner (Frame Step, Power/Force display, bot catalogue incl. Pushover caveat, presets), movement simulator (60 Hz fixed-step, deterministic, settings-locked attempts), 5 guided movement challenges with grades/PBs, per-legend stance calibration (3 legends, 7 comparison samples).
- **Player & opponent intelligence:** progress store, practice cycles with reflections/journal, pseudonymous opponent notebook with sample-size rules, match vault with timestamped annotations.
- **Platform:** local-first storage (versioned keys), export/import with merge preview, Brawlhalla API client (endpoint allowlist, TTLs, rate guards), analyst proxy (key server-side), release pipeline with checksums, 368-test suite (367 pass / 0 fail / 1 skipped, re-verified 2026-11-07), browser E2E evidence (2026-11-06).

## 2. Everything partially present (153 PARTIAL)

Recurring themes (full list in the register): knowledge breadth (3-legend stance data, no roster/podcast of modes/stages/terminology); annotation capture limited to reports; export formats limited to JSON; comparison surfaces summary-level; scheduling without weekly-availability planning; persistence via per-store conventions rather than an abstraction; profile data spread across stores; accessibility without toggles/automation; study workspace without side-by-side or tournament depth.

## 3. Everything documented but not implemented (191 SPECIFIED_ONLY)

- **Foundations (47) & suites (54):** the expanded curricula (inputs/controls, positioning, match-flow literacy, fair play, observation, stage control, competitive/team, psychology, learning science) exist as specifications, not authored content.
- **Capabilities (13):** patch impact mapper, notification prefs, progression scheduler, bot-archetype config, scenario sharing, skill graph, tournament ruleset registry, set-preparation planner, team review workspace, git/release adapter, browser harness, feature acceptance registry (now partially closed by this register), migration manager.
- **Recommendations (63):** proposals accepted into the backlog (mechanics graph, drill generator, scenario exchange, dashboards, integrations, strategy options).

## 4. Everything missing from the project (9 MISSING legacy IDs)

PROD-008 notifications · KNOW-012 patch history (→ closed this cycle by the Game Codex patch records) · MOVE-011 anti-passive curriculum · MOVE-013 edgeguard programme · TRN-019 scenario replay recording · PRO-005 technique library · SIM-006 debug overlay · QA-005 performance budgets · QA-009 feature flags.

## 5. Everything that needs rebuilding (answer: nothing)

No rebuild is justified. The audit found: one consistent normalized replay pipeline (no duplicate parsers), contract-validated coaching output, fail-closed validation everywhere, honest labelling, no dead controls, no fabricated statistics. Weaknesses W1–W5 (`AUDIT/ARCHITECTURE_ASSESSMENT.md`) are incremental concerns (shell splitting, browser harness, patch data), all scheduled without architecture change.

## 6. Proposed final architecture

Unchanged modular monolith, 12 bounded contexts (pack §20) mapped 1:1 onto existing modules; presentation/application/domain layers with a shared evidence-provenance layer; typed contracts (`contracts.js`) as the only coaching channel; versioned local stores; additive module growth. New this cycle: **Game Codex bounded-context store** (`src/game-codex.js`) with patch-awareness and provenance gating.

## 7. Implementation order

R1 Game Codex v1 *(this cycle)* → R2 evidence surface completion → R3 curriculum engine → R4 study/competitive workspaces → R5 product infrastructure → R6 desktop/release readiness. Full phase table with register IDs and exit criteria: `AUDIT/IMPLEMENTATION_ROADMAP.md`.

## 8. Evidence required to mark each feature complete

Per the pack's status model (§03): a feature moves to **VERIFIED** only with (1) source path, (2) working user flow, (3) automated test coverage including failure paths, (4) manual/browser evidence where UI is involved, (5) reproducible test instructions, and (6) known limitations recorded. The register enforces this by requiring an evidence path per status change. Blocked features additionally require a newly available data source before re-opening.
