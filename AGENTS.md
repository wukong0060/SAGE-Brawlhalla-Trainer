# FORGE / SAGE Engine — Project Rules

## Mission
FORGE is the flagship SAGE product: an evidence-first Brawlhalla development platform (local-first desktop, Tauri 2 + Node server + React R4 layer over the vanilla shell). The core loop is OBSERVE → ANALYZE → UNDERSTAND → TRAIN → MEASURE → ADAPT. Prefer a complete, tested player workflow over more disconnected pages. The SAGE Engine split and the sibling SAGE Workout product are *planned* ecosystem milestones — no second repository exists yet; do not invent one.

## Read before changing code
1. `FORGE_MASTER_PROJECT_DOSSIER.md` — the shared brief.
2. `PROJECT_STATE.md` — current release, what just shipped, what is gated (M-B/M-C).
3. `MASTER_SPEC.md` — authoritative document map (real files, real statuses).
4. `KNOWN_LIMITATIONS.md` — the honesty envelope you must not violate.
5. `docs/AI_PROVIDER_CONTRACT.md` — one model default, one key order, both engines.
6. `CAPABILITY_REGISTER.md` + `docs/concept-register/CONCEPT_REGISTER_431.csv` — what is VERIFIED vs SPECIFIED_ONLY.
7. Inspect `git status`, branch, HEAD, `package.json`, tests and the newest `docs/RELEASE_NOTES_v*.md` before editing.
8. Load the applicable installed skill before work (`.agents/skills/*/SKILL.md`, from the FORGE Master Dossier & Agent Kit, 2026-11-24): `forge-project-orientation` always; `forge-replay-pipeline` for parser/replay work; `forge-evidence-knowledge` for knowledge/provenance edits; `forge-coach-engine` for coaching flows; `forge-ui-runtime-debugging` for startup/runtime failures; `forge-test-release-certification` before packaging or claiming completion; `forge-source-recovery` for archive/lineage work; `forge-curriculum-tournament` for training/tournament workflows; `forge-game-research` for external game-fact research; `forge-multi-agent-handoff` when coordinating with other agents. Multi-agent ticketing lives in `docs/MULTI_AGENT_COORDINATION.md`; kit install notes in `docs/INSTALL_AND_MULTI_AGENT_GUIDE.md`.

## Baselines (real, current)
- Active line: `main`, release 13.x. The v1.3 / 3.1-alpha / 1.4-integration "recovered lineages" named in older briefs are historical archive context only — none of them is this tree. Do not "fix" this tree against those baselines.
- Gates that must stay green before any handoff: full `npm test` (1011+ tests, only the pinned Windows/Tauri desktop-config case may skip), 67 pytest backend tests, `npm run e2e` (72 journeys), `npm run build`, `node scripts/perf_budget.mjs`, and releases only through `scripts/package_release.mjs`.
- The one skipped Node test is the long-standing desktop-config case that needs a Windows/Tauri host; it is pinned and documented, not hidden.

## Engineering discipline
- Debug the first reproducible failure before feature work. Do not guess the root cause.
- Make the smallest reversible change that fixes the demonstrated issue.
- Do not replace a working parser, Match Notebook, training flow, schema, or persistence model without compatibility tests and owner approval.
- No framework, database, dependency, package-manager, runtime, or architecture migration without a written proposal and approval.
- Use modular code, strict input validation, bounded file parsing, useful error messages, graceful unsupported-data behavior, and safe failure paths.
- Preserve local-first privacy. Do not upload replay/video/account data unless the owner explicitly approves a specific provider/workflow.
- Never invent game facts, replay events, frame values, hitboxes, rank data, telemetry, model names, or test results. Keep `MEASURED`, `OFFICIAL_SOURCE`, `USER_RECORDED`, `INFERRED`, `AI_HYPOTHESIS`, `UNAVAILABLE`, and `PERMISSION_REQUIRED` meanings distinct. Evidence classes from the redesign pack (RECORDED_FACT / VIDEO_OBSERVATION / USER_REPORTED / DERIVED_STATISTIC / OFFICIAL_REFERENCE / INFERENCE / HYPOTHESIS / UNKNOWN) stay separate in every AI answer.
- A parsed replay is not a video. Text-only metadata review is not vision. Browser animation timing is not game FPS or physical input latency. A status badge may never name a route or a model the send path does not actually use (tests enforce this on `src/ui/bridge.js`).
- Brawlhalla remains the authoritative game runtime. Do not access/manipulate game process memory, inject inputs, bypass anti-cheat, or create unauthorized ranked automation.

## Change and validation protocol
For every task:
1. State one measurable objective and allowed/forbidden files.
2. Record baseline branch/commit and current dirty files.
3. Reproduce the current behavior before modifying it.
4. Implement the smallest scoped change and add a regression test.
5. Run focused tests, full checks, build, and relevant smoke/E2E tests.
6. Report exact commands, versions, counts, failures, skips, and checks not run.
7. Produce a diff/commit on the assigned branch. Do not push, merge, publish, delete, or overwrite without explicit owner approval.

Test truth vocabulary: `PASS`, `FAIL`, `SKIPPED`, `NOT RUN`, `BLOCKED`. Static assertions are not browser E2E. Node tests are not Windows tests. A ZIP integrity check is not application runtime verification.

## Multi-agent rules
- Shared brief: `FORGE_MASTER_PROJECT_DOSSIER.md`; shared rules: this file; current state: `PROJECT_STATE.md`.
- Each agent gets a separate branch/worktree and a unique ticket. Do not edit the same live working tree simultaneously.
- Submit a diff and handoff report. The designated integrator alone merges/cherry-picks after reviewing conflicts and rerunning tests.
- Never put API keys, access tokens, account identifiers, personal recordings, or private user data in commits/prompts/reports. Server-side keys only (`FORGE_AI_API_KEY`, `ZAI_API_KEY` accepted labelled alias) — never in browser JavaScript or the repo.
- Ask owner approval before destructive commands, broad filesystem changes, external publishing, remote Git push, installs with elevated permissions, or changes to user data.

## Current top priority
v15.0.0 "Dodge Intelligence & Live Training" shipped 2026-11-26: the Dodge Intelligence workspace (nine panels over ten new pure modules, all tested), the Live Companion coordinate/editor/capture repairs, the Chosen Path v15 layer (Medium foundation placement, difficulty triad, evidence provider, patch record) and the BrawlhallaRuntimeBridge (JS tested; Rust + C# compile/run on the owner's Windows host). The open roadmap: **owner Windows-host gates** (Tauri build with the new bridge commands, the C# probe build, real-footage frame validation using the Python labelling tooling), **M-E knowledge maintenance re-armed** (Patch 11.02 — 2026-12-08, the first balance-adjusting release after 11.00 — validated from the official notes and recorded on 2026-12-24: Atlas 615 records, Codex/Research Hub/Competitive Prep/companion library synced, baseline bound to patch-11-02; re-validate again on the next balance release 11.03+), **R5 residue (live tournament feeds)**, R6 desktop integrations (PresentMon, OBS capture handoff, installer bundling) and the remaining specified-only backlog tracked in `AUDIT/PROMPT_COMPLIANCE_REVIEW.md`. M-B (SAGE Workout) and M-C (consent bridge) stay **gated**: they start only when the owner explicitly creates the second product. Never claim a milestone is done without the exact test commands and results in `PROJECT_STATE.md`.
