# Architecture decisions

Short records of the choices that shape SAGE FORGE. Each one says what was decided,
why, and what the decision does **not** promise. They describe this remake
(`3.0.0-remake.*`); the earlier PowerShell/FastAPI application is only referenced
where it explains a boundary.

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-local-first-storage.md) | Local-first storage, versioned state and backups | Accepted |
| [0002](0002-pure-core-and-content-provenance.md) | Pure TypeScript core; content ships with provenance | Accepted |
| [0003](0003-explicit-only-network.md) | Network only on explicit user action | Accepted |
| [0004](0004-replay-boundary-and-viewer.md) | Replay notes by name; a video viewer, not a replay decoder | Accepted |
| [0005](0005-file-type-registry-and-exports.md) | File-type capability registry and read-only exports | Accepted |
| [0006](0006-desktop-shell-artwork-and-sidecar.md) | Tauri 2 shell, bundled game art, Python sidecar as a not-started stub | Accepted (`cargo check` passes in CI; window not launched) |
| [0007](0007-help-guides-reminders-and-events.md) | Help guides as typed content, in-app-only reminders, event debriefs, additive state without a schema bump | Accepted |

Related documents: [content policy](../content-policy.md) · [roadmap](../roadmap.md) · [recommendations](../recommendations.md) · [`README.md`](../../README.md)

## Changing a decision

Decisions are cheap to supersede. Add a new numbered record that says which one it
replaces, update the table above, and update the tests that pin the old behaviour
(most decisions here are covered by `packages/core/test` or
`packages/content/test`). Do not rewrite history inside an accepted record.
