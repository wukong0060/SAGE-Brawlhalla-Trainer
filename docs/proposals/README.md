# Proposals — draft ADR amendments (not adopted)

Drafted on 25 Dec 2026 in answer to the five-layer inventory
([`docs/inventory-triage.md`](../inventory-triage.md)). Each page names a
boundary that the remake's ADRs or content policy currently refuse, describes
what an amendment would look like, and lists what it would **not** change.

**Nothing here is adopted, approved, promised or scoped work.** The binding
rules remain the [ADRs](../decisions/README.md), the
[content policy](../content-policy.md) and [`AGENTS.md`](../../AGENTS.md), and
they win over every page in this folder. A plan that needs an ADR change stays
on paper until that ADR exists — these are requests for that ADR, addressed to
the owner.

## The drafts

| Draft | Asks to amend | Would unlock | What the owner must decide |
| --- | --- | --- | --- |
| [`observation-pipeline.md`](observation-pipeline.md) | ADR 0004 (frame extraction), ADR 0009 item 5 (OCR and dependencies) | Unblock P1/P3b parts, vision pipeline steps 1–3, the H1 extractor and audit harness, real footage as evidence candidates | Capture recipe; which clip files may be used; whether frame decoding and OCR are authorised; dependency list; acceptance thresholds |
| [`desktop-capabilities.md`](desktop-capabilities.md) | ADR 0006 (`core:default` only; CSP allowlist) | R29, R61, R70, R82, R83, R84, R85, R86, R88, R89 (after the runtime check) | Each Tauri plugin by name; signing keys and update endpoint for R84; whether OS notifications stay refused |
| [`patch-versioned-knowledge.md`](patch-versioned-knowledge.md) | ADR 0003 (network allowlist) and the content policy (patch-tagged records) | R55 and the patch-timeline / priority-aware parts of the research archive | An official patch-notes source; manual digest or explicit-press fetch; how patch tags appear on records |
| [`shared-formats-and-file-hub.md`](shared-formats-and-file-hub.md) | ADR 0005 (parse tier), ADR 0010 (signature table scope), ADR 0009 (sidecar scope, if a helper is ever wanted) | Track A phase 4, `.forgepack`, VOD SRT/VTT study notes, `.hitbox` Forge container, TAS formats inspect-only | Which Forge-owned formats are worth versioning; whether a sidecar may ever run; whether sub-second VOD notes belong in replay notes |
| [`external-feeds.md`](external-feeds.md) | ADR 0003 (allowlist), ADR 0006 (desktop CSP) | Ranked list #10 (start.gg feeds), P5 live tournament information | An endpoint (if any) reachable without an account, its terms, and whether a stored token is acceptable |

## Rules every proposal keeps

- No account, no cloud sync, no telemetry, no analytics; no network request
  runs without an explicit user press (ADR 0003).
- No process-memory access, input injection, anti-cheat bypass, live capture of
  the game or ranked automation; Brawlhalla stays the authoritative runtime.
- No `.bhreplay` / `.replay` decoding is proposed by any draft.
- No weapon-use instructions, legend-specific drill text, frame data or
  true-combo claims; no invented values; authored, community and verified
  content stay distinct (content policy).
- No new dependency ships without its own approval line in the proposal.
- No state change is silent: additive under schema v3 with migration tests and
  backup compatibility (ADR 0001).
- A blocked file type stays blocked; a catalogued type stays unopened unless an
  ADR says otherwise.

## How a draft becomes work

1. The owner picks a draft and answers its "Decisions requested" list in
   writing.
2. A new ADR (numbered after 0011) is written that **names the clause it
   replaces or narrows** and the non-negotiables it keeps. The draft is marked
   `ADOPTED` or `REJECTED` with the date and the ADR number.
3. `AGENTS.md`, `docs/remaining-backlog.md` and `docs/roadmap.md` are updated
   in the same commit as the ADR.
4. Only then is code scoped, as its own release, with tests next to it and the
   verification record the roadmap requires.

Rejecting a draft changes nothing: the rule it asked about stays in force and
the page stays here as the record of the question.
