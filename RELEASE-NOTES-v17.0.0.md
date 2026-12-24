# SAGE FORGE v17.0.0 — Release Notes (2026-11-27)

Continuity release: the app payload is identical to v16.0.0; this release adds the
Task Registry v3.0 pack and research grounding. No restart, no new app, stable IDs preserved.

## Added
- `Task_Registry/SAGE_FORGE_Master_Task_Registry.xlsx` — v3.0, 8 sheets, 1,030 tasks (T-001..T-1030), 27 workstreams, 22 red lines, traceability Blocks A-E, validation 61/61 PASS.
- `Task_Registry/SAGE_FORGE_Task_Registry.csv` — flat 1,030-row export (UTF-8 BOM, Jira/Linear/Asana-friendly).
- `Task_Registry/SAGE_FORGE_Replay_Corpus_Manifest.json` — corpus manifest + v3.0 probe outcomes.
- `Task_Registry/Replay_Intake_v3.0/` — read-only intake evidence: probe report (JSON), intake report (MD), decoded-string evidence (capped).
- `Task_Registry/RESEARCH_GROUNDING.md` + `REGISTRY_CHANGELOG_v3.0.md`.
- Root `RELEASE-NOTES-v17.0.0.md` (this file) and a v17.0.0 section in `DEVELOPMENT_ROADMAP.md`.

## Research grounding highlights
- Patch 11.01 (2026-11-18, content patch: Morgwyn + In-Game Tournaments Phase 1) and Patch 11.00 (2026-10-13, latest balance baseline) bound to WS19 with the M-E trigger firing on balance patches only.
- Official wiki movement mechanics (75-frame ground-touch air-dodge cooldown reset; hitstun dodge lockout; spot-dodge i-frames) bound to WS18 dodge modeling.
- Peer-reviewed training science (Shea & Morgan contextual interference; Ericsson deliberate practice; PMC/PubMed spacing effect) bound to WS17 scheduling, feedback and difficulty systems.
- Official anti-cheat update (2026-10-16) contextualizes the WS22 fair-play charter.

## Honest limits
- Replay layer-2 schema mapping is NOT claimed: payloads are high-entropy binary; T-202/T-203 own the next steps.
- M-D Windows-host lane and M-E revalidation remain explicitly pending on their external conditions.
- SAGE Workout M-B/M-C remains parked (RL-18).
