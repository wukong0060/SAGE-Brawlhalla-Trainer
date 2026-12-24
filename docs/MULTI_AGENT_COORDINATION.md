# Multi-Agent Coordination Protocol

## Governance
The project owner controls priorities and approvals. The master dossier and root `AGENTS.md` are the shared source of truth. Skills under `.agents/skills/` are canonical. No provider-specific copy may drift from the canonical version.

## Default lanes
- ChatGPT/SAGE: architecture, context reconciliation, project status, requirements, integration review, release documentation.
- Grok Build: source archaeology, parser/runtime diagnosis, targeted debugging, independent code review.
- Mistral Vibe Code: scoped multi-file implementation, UI and adapter work, tests, refactors after approval.
- Z.ai ZCode: long-context planning, cross-file review, acceptance criteria, skeptical verification and isolated implementation.

## Ticket template
```text
TICKET: FORGE-XXX
OWNER / AGENT: <name>
BASELINE: <commit/tag/archive>
WORKTREE: <path>
OBJECTIVE: <one measurable result>
ALLOWED PATHS: <files/modules>
PROTECTED PATHS: <files/data/archive/lockfile>
CURRENT EVIDENCE: <error/log/test/fixture>
PLAN: <ordered steps>
ACCEPTANCE: <exact behavior + tests>
OUT OF SCOPE: <explicitly excluded>
HANDOFF: <diff/commit/hash, commands/output, risks>
```

## Handoff standard
Every agent must provide: baseline commit; changed file list; concise rationale; diff/commit hash; exact commands executed; test results as PASS/FAIL/SKIPPED/NOT RUN/BLOCKED; browser/Windows/replay evidence status; data migration implications; known limitations; rollback instructions.

## Example branch/worktree names
- `agent/grok-launch-root-cause`
- `agent/vibe-launch-regression-fix`
- `agent/zcode-windows-smoke-review`
- `agent/grok-replay-fixture-matrix`
- `agent/vibe-evidence-ledger-port`

Do not concurrently edit the same files. The integrator cherry-picks one contribution at a time, resolves conflicts, reruns relevant tests, and records the result in the dossier. Never allow agents to auto-push, merge, publish or delete archives.
