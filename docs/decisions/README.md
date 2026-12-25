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
| [0008](0008-forge-simulator-and-training-parity.md) | Forge-owned simulator and Track B training-parity schemas (`fg-*`, model placeholders) | Accepted |
| [0009](0009-user-provided-file-contracts.md) | User-provided file contracts: Bifrost imports, header probe, signature inspector, offline extractor prototype | Accepted (amends 0004/0005/0006 narrowly; items 3–4 extended by 0010) |
| [0010](0010-signature-inspection-and-share-formats.md) | Signature inspection table, header probes, local share formats (ICS, week plan, notes bundle, CSV) and the offline shell | Accepted (amends 0009 items 3–4) |
| [0011](0011-accessibility-onboarding-and-additive-records.md) | Accessibility and onboarding settings, additive schema-v3 records, sidecar/bundle v2 with ranged markers, two trailing CSV columns, synthesised off-by-default chime | Accepted (amends 0007 and 0010 narrowly) |

**Amendments recorded in place:** ADR 0004 — item 8 (no frame extraction / hitboxes / audio from video) is narrowed only by ADR 0009 item 5 (colour-mask extraction over synthetic PPM frames in a by-hand prototype; video frame decoding stays closed); game replays stay `filename-only`. ADR 0005 — item 3's list of consumers is extended by the Lab-side signature inspector (ADR 0009 item 3; the table and probes of ADR 0010 items 1–3); registry levels and counts are unchanged. ADR 0006 — item 7 (sidecar as a not-started stub) is extended by ADR 0009 item 5 (one by-hand, stdlib-only prototype file `extractor.py` that the app never starts; `sidecar.py` stays a stub). ADR 0009 — item 3's "24 signatures" and item 4's single AVI probe are extended by ADR 0010 items 1–3 (a data-driven table of 40 signatures in 10 families, 21 text kinds with two refused, and `probeHeader` for 13 formats); the refusal list, the header-only rule and the closed boundaries are unchanged. ADR 0007 — the in-app-only reminder model is unchanged; ADR 0011 adds an optional synthesised chime (Web Audio, off by default, no audio files, no `VALARM`). ADR 0010 — the sidecar and notes-bundle formats move to version 2 with an optional marker end time, and the ranked-set and reminder CSVs gain one trailing column each (ADR 0011 items 2–3); everything else stands.

Related documents: [content policy](../content-policy.md) · [roadmap](../roadmap.md) · [recommendations](../recommendations.md) · [`README.md`](../../README.md)

## Changing a decision

Decisions are cheap to supersede. Add a new numbered record that says which one it
replaces, update the table above, and update the tests that pin the old behaviour
(most decisions here are covered by `packages/core/test` or
`packages/content/test`). Do not rewrite history inside an accepted record.
