# DATA_DICTIONARY — SAGE FORGE

**Updated:** 2026-11-07 · Schema docs: `docs/REPLAY_SCHEMA.md`, `docs/MATCH_NOTEBOOK_SCHEMA.json`, `docs/KNOWLEDGE_SCHEMA.json`, `docs/KNOWLEDGE_PACK_SCHEMA.json`, `docs/STUDY_WORKSPACE_SCHEMA.json`, `docs/PRACTICE_CYCLE_SCHEMA.md`, `docs/MATCH_INTELLIGENCE_SCHEMA.md`

## Storage model

Local-first, versioned keys (`forge.*.v1`), validate-before-write, bounded sizes, merge previews on import, full export/reset paths. No server persistence.

| Store (key) | Contents | Key fields |
|---|---|---|
| Replay (in-session + vault) | Normalized replay records | metadata, participants, events (KO/death/result, ms timestamps), input bitmaps, warnings, integrity/checksum flags, `binary-verified` boolean (JSON imports never marked verified) |
| Match notes (`forge.matchnotebook.v1`) | Pseudonymous opponent reports | opponent label, observations, hypothesis state, evidence links, counterexamples, sample counts |
| Match intelligence | Match reports + annotations | report id, annotations (`observation/question/hypothesis`, `timestampMs`), event extraction |
| Competitive (`forge.competitive.v1`) | API snapshots | profile, ranked 1v1/2v2/3v3 (tier, rating, peak, region, wins/games), legends; TTL-cached, retrieval-dated; 365-snapshot bound |
| Knowledge (`forge.knowledge.custom.v1`, `.review.v1`) | Custom knowledge entries + editorial review state | id, category, title, summary, facts, provenance (sourceKind/URL/checkedOn/version), status, confidence |
| Game Codex (in-code seed; store format `forge-codex` v1) | Game reference records | id (kebab), category, title, summary, facts[], provenance{sourceKind, sourceTitle, sourceUrl, checkedOn, reviewDays}, patch{since, until|null}, verification, confidence, relatedView, tags[] |
| Training (environment/planner) | Presets + checklists | native bot difficulty/behaviour options, frame-step/force-display flags, manual confirmations |
| Movement calibration | Per-legend/stance profiles | stage, sample series (60-frame run, jump apex, fast-fall, air-steer), median/mean/SD/CV, reference stance stats |
| Challenges | Attempt history | challenge id, settings lock snapshot, elapsed frames, checkpoint misses, grade, personal bests |
| Player development / practice cycles | Goals, journal, reflections, cycles | objectives, session logs (minutes, dates), reflections, cycle state |
| Focus ledger (`training-director`) | Focus lifecycle | focus record (contract-shaped), accepted/reviewed state, review gate |
| Study workspace | Collections, items, bookmarks, sessions | kind (reference/video/replay/player-profile/tournament-event/match-set), MM:SS bookmark validation, context, observation/interpretation/open question |

## Recommendation contract (`forge.recommendation.v1`)

Observation · Interpretation · Evidence[] (registry-referenced) · Confidence (`high/medium/low/insufficient`) · **exactly one** Focus · Success criterion · Review trigger. Validation is fail-closed; empty evidence only for explicit general lessons; `insufficient` confidence cannot cite evidence.

## Units & conventions

Replay clock: **milliseconds** (integer, never converted to invented frames). Rates: API limits 2000 req/5 min (provider), app guard 80 req/5 min. Dates: ISO `yyyy-mm-dd`. Sizes: knowledge packs ≤ 1 MB / ≤ 500 entries; codex store ≤ 1000 records. Missing data renders as "unavailable"/"No sample yet" — never zero.
