# RESEARCH_SOURCES — SAGE FORGE source register

**Updated:** 2026-11-07 · Source-handling policy: `docs/COMMUNITY_REFERENCE_HANDLING.md`, `docs/WIKI_RESEARCH_SNAPSHOT.md`, `docs/ADAPTIVE_COACH_RESEARCH_NOTES.md`

## Trust tiers (highest first)

1. **Official Brawlhalla** — patch notes (`https://www.brawlhalla.com/news/`), Developer API (`https://dev.brawlhalla.com/`, base `https://api.brawlhalla.com/v1`). Used for: ranked/leaderboard/static legend data; Patch 11.00 record.
2. **Official game client** — in-game Training Mode observation (documented procedures only). Currently unused for facts (no recorded procedure yet) — see `docs/COMBAT_MECHANICS_DATABASE_SPEC.md`.
3. **Community-maintained wiki** — `https://brawlhalla.wiki.gg/` (weapon classes, mechanics, modes, terminology). Labelled `Community-referenced`; qualitative claims only; re-checked `2026-11-07` with 90-day review horizons.
4. **Reputable community reference** — BrawlhallaReplayReader (MIT) format documentation for the replay binary layout (format ≥ 268). Engineering source, not game-truth source.
5. **User-submitted / model-generated** — knowledge packs, notebook observations, AI analyst output. Always labelled; AI output additionally discarded unless contract-validated and evidence-cited.

## In-code enforcement (v9.2.0)

The five tiers above are enforced in code, not just in prose: `src/research-hub.js` and `backend/research_engine.py` implement the hierarchy as a fail-closed index with per-tier review horizons, staleness flags, tier-tagged deterministic synthesis and (sidecar, provider-configured) a separately-labelled Tier 5 reading behind the anti-hallucination guardrail. R4 tab "Research Hub" renders the same rules. Nothing auto-writes to evidence stores.

## Rules

- Every fact record carries: source kind, source title, HTTPS URL, check date, review horizon, verification class, patch scope.
- Official facts and community commentary never merge into one label.
- Historical entries persist with closed patch scopes (`until` set) and a visible historical badge.
- Nothing is admitted from unsourced claims — including from this project's own older documents.
- External content is linked, not mirrored: codex/knowledge summaries are original text.

## Checked dates

| Source | Checked | Horizon |
|---|---|---|
| brawlhalla.wiki.gg (weapon classes, mechanics, modes, terminology) | 2026-11-07 | 90 days |
| Official patch feed (Patch 11.00, 2026-10-13) | 2026-11-07 | 30 days |
| Developer API docs (endpoints, rate limits) | 2026-11-07 | 90 days |
| BrawlhallaReplayReader format reference | 2026-11-04 | 180 days |

Refresh any record when its horizon lapses — stale badges surface this automatically in the Codex UI.
