# Architecture decisions

Short records of the choices that shape SAGE FORGE. Each one says what was decided,
why, and what the decision does **not** promise. They describe this remake
(`3.0.0-remake.*`); the earlier PowerShell/FastAPI application is only referenced
where it explains a boundary.

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-local-first-storage.md) | Local-first storage, versioned state and backups | Accepted |
| [0002](0002-pure-core-and-content-provenance.md) | Pure TypeScript core; content ships with provenance | Accepted |
| [0003](0003-explicit-only-network.md) | Network only on explicit user action | **Superseded by ADR 0012** (kept as history) |
| [0004](0004-replay-boundary-and-viewer.md) | Replay notes by name; a video viewer, not a replay decoder | **Superseded by ADR 0013** for frame extraction; viewer items stand (kept as history) |
| [0005](0005-file-type-registry-and-exports.md) | File-type capability registry and read-only exports | **Superseded by ADR 0014** (kept as history) |
| [0006](0006-desktop-shell-artwork-and-sidecar.md) | Tauri 2 shell, bundled game art, Python sidecar as a not-started stub | Accepted (`cargo check` passes in CI; window not launched) |
| [0007](0007-help-guides-reminders-and-events.md) | Help guides as typed content, in-app-only reminders, event debriefs, additive state without a schema bump | Accepted |
| [0008](0008-forge-simulator-and-training-parity.md) | Forge-owned simulator and Track B training-parity schemas (`fg-*`, model placeholders) | Accepted |
| [0009](0009-user-provided-file-contracts.md) | User-provided file contracts: Bifrost imports, header probe, signature inspector, offline extractor prototype | **Superseded by ADR 0015** (kept as history) |
| [0010](0010-signature-inspection-and-share-formats.md) | Signature inspection table, header probes, local share formats (ICS, week plan, notes bundle, CSV) and the offline shell | Accepted (amends 0009 items 3–4) |
| [0011](0011-accessibility-onboarding-and-additive-records.md) | Accessibility and onboarding settings, additive schema-v3 records, sidecar/bundle v2 with ranged markers, two trailing CSV columns, synthesised off-by-default chime | Accepted (amends 0007 and 0010 narrowly) |
| [0012](0012-network-external-services-and-consent.md) | Network, external services and consented cloud processing (named providers, official YouTube, keys local, CSP per phase) | Accepted (supersedes 0003; amends 0006 item 2 and 0010 item 1 per phase) |
| [0013](0013-authorized-media-analysis.md) | Authorized gameplay media analysis: local decoding, frame sampling, visual estimates; replays stay filename-only | Accepted (supersedes 0004 item 8; viewer items stand) |
| [0014](0014-capability-based-file-handling.md) | Capability-based file handling: validation ladder, levels rise only with code and tests, never execute | Accepted (supersedes 0005; export rules stand) |
| [0015](0015-analysis-pipeline-and-evidence.md) | Gameplay analysis pipeline, four evidence labels, confidence, AI coach from evidence, no fabricated results | Accepted (supersedes 0009; builds on 0008 and 0013) |
| [0016](0016-pro-database-comparison-and-platform-state.md) | Pro player database, comparison validity gates, expansion sections and additive state | Accepted |

**Amendments recorded in place:** ADR 0004 — item 8 (no frame extraction / hitboxes / audio from video) is narrowed only by ADR 0009 item 5 (colour-mask extraction over synthetic PPM frames in a by-hand prototype; video frame decoding stays closed); game replays stay `filename-only`. ADR 0005 — item 3's list of consumers is extended by the Lab-side signature inspector (ADR 0009 item 3; the table and probes of ADR 0010 items 1–3); registry levels and counts are unchanged. ADR 0006 — item 7 (sidecar as a not-started stub) is extended by ADR 0009 item 5 (one by-hand, stdlib-only prototype file `extractor.py` that the app never starts; `sidecar.py` stays a stub). ADR 0009 — item 3's "24 signatures" and item 4's single AVI probe are extended by ADR 0010 items 1–3 (a data-driven table of 40 signatures in 10 families, 21 text kinds with two refused, and `probeHeader` for 13 formats); the refusal list, the header-only rule and the closed boundaries are unchanged. ADR 0007 — the in-app-only reminder model is unchanged; ADR 0011 adds an optional synthesised chime (Web Audio, off by default, no audio files, no `VALARM`). ADR 0010 — the sidecar and notes-bundle formats move to version 2 with an optional marker end time, and the ranked-set and reminder CSVs gain one trailing column each (ADR 0011 items 2–3); everything else stands.

**Supersession note (2026-12-25):** ADRs 0012–0015 supersede 0003, 0004 (item 8), 0005 and 0009; the old records stay in this folder as history and keep their original text apart from a status line. The AI platform architecture these records establish is in [`docs/AI_PLATFORM.md`](../AI_PLATFORM.md).

Related documents: [content policy](../content-policy.md) · [AI platform architecture](../AI_PLATFORM.md) · [roadmap](../roadmap.md) · [recommendations](../recommendations.md) · [`README.md`](../../README.md)

## Changing a decision

Decisions are cheap to supersede. Add a new numbered record that says which one it
replaces, update the table above, and update the tests that pin the old behaviour
(most decisions here are covered by `packages/core/test` or
`packages/content/test`). Do not rewrite history inside an accepted record.
