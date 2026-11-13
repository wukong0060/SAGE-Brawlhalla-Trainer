# SAGE FORGE — Prompt Coverage Status v9.5.1

**Verdict: the prompt set is still not fully implemented or fully audited.** This release improves traceability and makes the review queue available inside the app. It does not assign completion status from text matching.

## Source baseline

| Source | Raw numbered/bullet candidates | Preserved reference |
|---|---:|---|
| `ultimate prompt.txt` | 1,295 | Source ID, line, section path |
| `Sage_Forge_v9.1.0_Developer_and_Coaching_Guide.pdf` | 25 | Source ID, extraction line, PDF page |
| **Total** | **1,320** | Original files retained under `docs/source-prompts/` |

The two original uploads were compared byte-for-byte with their packaged copies. SHA-256 of `ultimate prompt.txt`: `16d1cf9dda167c45838cb62d2bdecfb5fbd84dca649ddac7e6af34547d8562a9`. SHA-256 of the Developer & Coaching Guide PDF: `aadfa3e012725a921a9290ea97cd655aa0a0867b4c949fa6ecba8b6653e84fc3`. Both packaged copies matched their original uploads.

## Duplicate-aware triage

The new deterministic grouping script applies Unicode NFKC normalization, case folding, Markdown emphasis removal, whitespace normalization and punctuation normalization. It groups only text that is identical after those transformations.

- Raw candidates: **1,320**
- Normalized text groups: **1,154**
- Repeated text groups: **165**
- Repeated occurrences beyond the first copy: **166**
- Source sections: **94**
- Audit status: **all 1,154 groups remain `NOT_AUDITED`**

This is not semantic deduplication. Similar requirements with different wording remain separate; a shared text group may contain requirements repeated in different sections. Reviewers must preserve cross-references and resolve whether repeated mentions express the same acceptance criterion.

## Declared source-path audit

The raw candidates also name **74 unique relative source paths** across **1,412 mentions**. A deterministic path-existence audit currently finds **13 exact path matches** and **61 paths without an exact match**; **17** of the latter have possible filename matches (for example, a UI page that was renamed or moved). These are only filesystem observations. A missing exact path does not prove a capability is missing, and a present path does not prove the requested behavior works. Each result remains `NOT_AUDITED` and is available in `docs/PROMPT_PATH_REFERENCE_AUDIT.csv` and the in-app path-reference panel.

## In-app Prompt Audit workspace

The React Nexus workspace now has a Prompt Audit destination. It provides:

- Search across candidate text, source IDs, group IDs and section paths.
- Source document filtering and a repeated-wording-only filter.
- Original source line and PDF page references for each occurrence.
- A CSV export of the filtered review queue.
- A separate declared-file-path audit with exact matches, no-exact-match paths and heuristic filename suggestions.
- Explicit `NOT AUDITED` badges and an evidence warning.

The page is a read-only traceability interface. It does not mark features complete and does not infer that source code references equal working behavior.

## Release installer

The project ZIP has two root-level Windows launch files:

- `START-SAGE-FORGE.cmd` — double-click launcher.
- `Make-SAGE-FORGE-WebApp.ps1` — PowerShell setup/build/launch implementation.

`START-HERE-WINDOWS.txt` provides the first-run instructions. The PowerShell script uses `npm ci`, runs `npm run build`, verifies `dist/index.html` and `dist/ui/forge-ui.js`, then starts the localhost server. It stops after a failed dependency or build check. First-time installation requires internet access. Optional AI sidecar setup remains separate.

## Still not complete or certified

- None of the 1,320 candidates or 1,154 text groups is marked implementation-verified.
- The PDF contains prose and table requirements beyond the 25 numbered/bullet candidates; those still require a semantic pass.
- The concept register remains 446 rows: 156 VERIFIED, 128 PARTIAL, 157 SPECIFIED_ONLY and 5 BLOCKED. It is not a one-to-one map to the source candidates.
- The Vite production bundle has not been successfully built in this authoring environment because the Vite executable is unavailable. The Windows launcher is intended to install locked dependencies and retry on the target machine, but it has not been run on Windows here.
- Live AI provider, Brawlhalla API, actual replay-file sample, file watcher and Tauri compilation still require real platform/runtime checks.
- Requirements that rely on unavailable replay data, non-existent spatial telemetry or unsupported external integrations must remain unverified/blocked until a valid data path exists.

## Evidence rule

A normalized requirement can only move to `VERIFIED` after recording: source IDs and exact line/page; normalized acceptance criterion; implementation path; automated test; browser/runtime evidence; known limitations; reviewer and review date. Similar text is only a triage clue, not evidence.