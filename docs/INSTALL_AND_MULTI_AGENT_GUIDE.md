# Multi-Agent Skills Installation Guide

## What is included
- `AGENTS.md`: shared project rules for all supported coding agents.
- `.agents/skills/*/SKILL.md`: portable canonical skills.
- `prompts/`: ready-to-paste first-session prompts.
- `FORGE_MASTER_PROJECT_DOSSIER.md`: complete project brief and history.

## Recommended layout
Copy `AGENTS.md`, `FORGE_MASTER_PROJECT_DOSSIER.md`, and the entire `.agents/` directory into the root of the FORGE Git repository. Commit these project instructions/skills only after reviewing them. They do not modify application runtime code.

## Grok Build
Grok Build documents support project rules in root `AGENTS.md` and skills under `.agents/skills/` or `.grok/skills/`. Use the common `.agents/skills/` location, trust the repository when prompted, then run `grok inspect` to verify discovery. You can invoke a skill by name or let it auto-match. Grok also supports `/create-skill` for drafting additions.

## Mistral Vibe Code CLI
Mistral Vibe Code documents support root `AGENTS.md` and project skills under `.agents/skills/` or `.vibe/skills/`. Trust the folder before loading local config. Use `/reload` if newly added skills do not show. To use a global skill store, copy to `~/.vibe/skills/` or `~/.agents/skills/`.

## Z.ai ZCode
ZCode documents support root `AGENTS.md` and project skills under `.agents/skills/` or `.zcode/skills/`. Open Settings → Skills to inspect/enable them. Invoke one with `$forge-project-orientation` or an appropriate skill name. Keep core project instructions in root `AGENTS.md`; its documented behavior does not load nested AGENTS files.

## Important naming note
This kit assumes “Vibe AI” means **Mistral Vibe Code CLI**. Mistral Vibe Work is a separate web/work product with a Skills UI. If another product named Vibe AI was intended, use the generic prompt and Agent Skills files and verify that product's supported import path before copying config.

## Safe multi-agent method
1. Keep one canonical repository and baseline.
2. Assign one ticket to one agent.
3. Give each agent a separate branch/worktree.
4. Ask for a plan/findings report first on high-risk tasks.
5. Accept a diff, not an unreviewed overwrite of the main tree.
6. Integrate one diff at a time, run the full tests and inspect the final diff.
7. Do not allow automatic remote publishing, destructive cleanup, or user-data migration without explicit approval.

## Skills inventory
- `forge-project-orientation` — Establish exact source line and baseline.
- `forge-source-recovery` — Preserve and compare source archives and Git history.
- `forge-replay-pipeline` — Safely modify replay parsing/timeline/video semantics.
- `forge-evidence-knowledge` — Maintain evidence, provenance, knowledge and migrations.
- `forge-coach-engine` — Build transparent recommendations and training cycles.
- `forge-ui-runtime-debugging` — Reproduce and debug startup/runtime failures.
- `forge-test-release-certification` — Apply strict release and validation gates.
- `forge-game-research` — Research current Brawlhalla facts and pro study.
- `forge-curriculum-tournament` — Design training and tournament workflows.
- `forge-multi-agent-handoff` — Coordinate independent coding agents safely.
