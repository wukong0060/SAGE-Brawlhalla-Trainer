# Plans archive

Planning documents written for SAGE FORGE during research sessions on and before
24 Dec 2026. They are kept so the reasoning is not lost. **Nothing here is
adopted, shipped or promised** — the remake's binding rules are the
[ADRs](../decisions/README.md), the [content policy](../content-policy.md) and
[`AGENTS.md`](../../AGENTS.md), and they win over anything on these pages.

Most of these plans were written against the earlier v17 application (kept on
the `legacy/v17-app` branch). Module names like `movement-simulator.js`,
`coach-insights.js` or `file-hub.js` refer to that tree and do **not** exist in
the remake. Research material lives in [`docs/research/`](../research/README.md).

## Status vocabulary

| Status | Meaning |
| --- | --- |
| **Compatible in principle** | Nothing in the current ADRs forbids it, but it is not built. Building it needs a scope, tests and — for a new subsystem — an ADR first. |
| **Needs an ADR change** | It conflicts with an accepted decision (most often ADR 0004 or 0005). It cannot start until a new ADR, approved by the owner, replaces or narrows that rule. |
| **Legacy only** | Describes the v17 application; portable ideas are noted, but nothing works as written in the remake. |
| **Closed by rule** | Refused under the current rules; recorded so the decision is not re-argued from scratch. |

## Index

| Document | What it holds | Status in the remake |
| --- | --- | --- |
| [client-plan.md](client-plan.md) | The hybrid plan: real Brawlhalla for truth, a Forge-owned client for control, a local bridge between them. Options A/B, layers, phases H1–H3, "Safe Bifrost" feature map, the five-step vision pipeline. | Needs an ADR change (new simulator subsystem; frame extraction conflicts with ADR 0004). The pieces that were compatible in principle are built in `3.0.0-remake.12`: habit detection from the player's own logs, mistake-to-drill suggestions and research-as-content. `3.0.0-remake.13` adds [ADR 0008](../decisions/0008-forge-simulator-and-training-parity.md) (Forge-owned simulator with model placeholders, Lab view, Track B schemas, mechanics DB and change queue) and [ADR 0009](../decisions/0009-user-provided-file-contracts.md) (Bifrost importers, AVI header probe, signature inspector, offline extractor prototype over synthetic PPM frames); see [FORGE_SIMULATOR.md](../FORGE_SIMULATOR.md) and [MEASUREMENT_PIPELINE.md](../MEASUREMENT_PIPELINE.md). Still on paper: video frame decoding, damage OCR, any vision dependency. `3.0.0-remake.16` adds a draft amendment, [`docs/proposals/observation-pipeline.md`](../proposals/observation-pipeline.md), and maps every plan line in [`docs/inventory-triage.md`](../inventory-triage.md). |
| [unblock-roadmap.md](unblock-roadmap.md) | Phases P0–P5 from the v17 limitation triage, what was unlockable by legitimate work, what stays permanently closed. | Mostly legacy only. P2 (observation procedure) is built as the authored *Observation procedure* guide in `3.0.0-remake.12`; P3a (timeline annotation by the player) is compatible in principle as notes and shipped as ranged markers in `3.0.0-remake.15`; P3b and P1 conflict with ADR 0004. The Lab's trial runner and save states (`3.0.0-remake.13`, ADR 0008) cover the simulator-side part of P4; replay-derived timelines stay closed. P3b/P5 host features: see [`docs/proposals/observation-pipeline.md`](../proposals/observation-pipeline.md), [`desktop-capabilities.md`](../proposals/desktop-capabilities.md) and [`external-feeds.md`](../proposals/external-feeds.md). |
| [file-hub-and-parity.md](file-hub-and-parity.md) | Track A (three-status file-type registry phases 0–5) and Track B (Tekken/SF-style universal training model: `fg-*` schemas, numpad notation, dummy scripts, trials). | Legacy only as written. The remake's registry is policy-only (ADR 0005, 114 types) with a generated capability page. Track B is built in core and the Lab under ADR 0008 (`3.0.0-remake.13`): `fg-*` schemas, numpad parser, dummy scripts and slots, trials, frame meter, save states, ghosts and scripted partners — all on Forge's model placeholders, session-only. `3.0.0-remake.14` (ADR 0010) makes the signature table data (40 signatures, 10 families, 21 text kinds), adds header probes for 13 formats and a generated [`docs/file-signatures.md`](../file-signatures.md). The fuller file hub is not built; the parse tier, `.forgepack`, VOD notes and `.hitbox` are drafted in [`docs/proposals/shared-formats-and-file-hub.md`](../proposals/shared-formats-and-file-hub.md). |
| [bifrost-bridge.md](bifrost-bridge.md) | Reading files a user exported from the Bifrost modified client (stats JSON, notes, AVI, frame-data log) — files in, nothing executed. | Built under ADR 0009 (`3.0.0-remake.13`) in `packages/core/src/bifrost.ts` and Lab's file reader; see [BIFROST_INTEGRATION.md](../BIFROST_INTEGRATION.md). Frame logs stay low-confidence candidates; tests use synthetic JSON; the hard line (never ship, launch, hook or plugin) does not move. Real-export verification waits for an owner-provided file; the extractor/audit step is drafted in [`docs/proposals/observation-pipeline.md`](../proposals/observation-pipeline.md). |
| [ai-and-coaching.md](ai-and-coaching.md) | AI trainer honest "now / later / never" split, habits tiers, watching replays, and the audit of the 3,806-line "AI Mode" transcript. | Analysis. Compatible in principle: habits and coaching from the player's own logs — the habit patterns and review-note drill suggestions shipped in `3.0.0-remake.12`. Closed by rule: input injection, in-game bots, frame facts from replays, any LLM or model weights. The Lab's scripted sparring partners and ghosts (`3.0.0-remake.13`, ADR 0008) are the "later" side, not a coach. |
| [ranked-next-steps.md](ranked-next-steps.md) | The eleven candidate next steps ranked by value ÷ risk at the time, with what each depends on. | Legacy only as written; each row carries a remake note. Row-by-row status after `3.0.0-remake.16` (#1–#9 and #11 shipped or partly shipped; #10 drafted in [`docs/proposals/external-feeds.md`](../proposals/external-feeds.md)) is in [`docs/inventory-triage.md`](../inventory-triage.md). |

Draft ADR amendments that answer the open lines of these plans are in
[`docs/proposals/`](../proposals/README.md). They are drafts only: nothing
there is adopted, and none of it may be built until an ADR exists.

## How to use these documents

- They are **not content**. Nothing here may be copied into `packages/content`
  without passing the [content policy](../content-policy.md): status vocabulary,
  provenance fields, no weapon-use instructions, no legend-specific drill text,
  no frame data or true-combo claims, no numeric values from community or
  design-level sources.
- A plan that needs an ADR change stays on paper until that ADR exists. Do not
  start building from a plan page.
- Numeric values quoted in the original session reports (official patch numbers,
  the Wukong manual's design values, community frame claims) were deliberately
  **not** copied into this archive; follow the source links where a number is
  actually needed.

## Historical notes superseded by the remake

- **"File types" page audit.** A v17-era reference page was found to contradict
  the v17 code (rows saying `.replay` was never decoded, `.csv`/`.md`/`.json`
  were export-only, `.lua` had no interpreter, `.py` was a stub, and `.srt`/`.vtt`
  were missing). The audit led to the registry-first approach. The remake ships
  its own registry (`packages/content/data/file-types.json`, 113 types, ADR 0005)
  and, since `3.0.0-remake.12`, a capability page
  [`docs/file-types.md`](../file-types.md) generated from that registry by
  `scripts/write-file-types-doc.mjs` and checked by `content.test.ts`; the
  lesson from the audit — capability pages must be generated from the registry,
  not hand-written — is what that page follows.
- **The 120+ extension wish list.** A pasted list of 120+ file extensions was
  triaged and most of it became inspect-only or refused entries; the remake's
  registry already carries that policy. The list itself is not archived.
- **v17 Patch 11.02 implementation.** Twenty-four v17 files were edited for
  Patch 11.02 on that branch only. The remake's content is deliberately
  patch-independent and carries no patch baseline.
