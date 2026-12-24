# PROJECT_LINEAGE — SAGE FORGE

**Audited:** 2026-11-24 · **Active repository:** `/home/z/my-project/forge-extract` (git branch `main`, working tree carries only the intentional v12.1.0 changes described in `PROJECT_STATE.md`)

## Single source of truth

The active FORGE source of truth is **this repository at version 12.1.0**. The commit history on `main` uses opaque per-commit message ids; release lineage is instead reconstructed from the shipped archives and release notes, which agree:

| Line | Versions | Evidence in this repo |
|---|---|---|
| Complete-remake era | 5.0.0 → 6.0.0 (AI Analyst) → 7.0.0 (Nine Destinations) → 7.0.1 (packaging-integrity patch) → 7.1.0 (curriculum engine) → 8.0.0 (Valhallan Tactical) | `docs/RELEASE_NOTES_v8.0.0.md`, `docs/RELEASE_NOTES_v2.x.md` era notes, `download/SAGE-FORGE-v8.0.0.zip` |
| R4 era | 9.0.0 (R4 Valhallan Ascension) → 9.1.0 (limitation-closure) → 9.2.0 → 9.3.0 | `docs/RELEASE_NOTES_v9.0.0.md` and siblings, `download/SAGE-FORGE-v9.*.zip` |
| ForgeCore era | 10.0.0 (ForgeCore & Builder Suite) | `docs/RELEASE_NOTES_v11.0.0.md` summary, `download/SAGE-FORGE-v10.0.0.zip` |
| Bifrost era | 11.0.0 (Bifrost Rebuild) → 11.1.0 (Launch Gate) → 12.0.0 (Hattori Companion) → **12.1.0 (One Voice, Deeper Library — current)** | `CHANGELOG.md`, `docs/RELEASE_NOTES_v*.md`, `download/SAGE-FORGE-v12.0.0.zip` |

## Historical versions that are NOT this lineage

References to "v0.x / v1.x / v2.x / v2.7 / v2.3–v2.4" and "SAGE FORGE v9.x companion screenshots / v12 companion PNG" in old prompts belong to **other lineages or external design references**, not to this tree's continuous history. The `sage-forge-v12-companion.png` supplied with the current prompt pack is a visual reference of a separate companion UI; this repo's 12.x is its own implementation. Per the master pack's rule, no continuity across those lineages is assumed.

## SAGE ecosystem siblings (audit result)

- **SAGE Engine:** no separate repository exists in this workspace. The reusable foundation exists **embedded** in FORGE as engine modules (`src/forge-core.js`, `src/contracts.js`, `src/preferences.js`, `src/workspace-backup.js`, `src/feature-flags.js`, `src/notifications.js`, `src/server-port.js`, `src/forge-hash.js`, `src/perf-instrumentation.js`). See `PROJECT_ARCHITECTURE.md` §Engine.
- **SAGE Workout / "Leveling to the West":** no separate repository exists. A fitness-adjacent workspace (`src/workout-builder.js`, `src/ui/pages/WorkoutBuilderPage.jsx`) ships inside FORGE as one R4 workspace page. The full separate product described in the SAGE pack (plan builder, quests/XP, Six-Eared Path) is **SPECIFIED_ONLY** — no implementation may be claimed.
- **Arise integration:** no API exists and none is assumed; nothing in this repo connects to Arise. Any future workout product follows the pack's manual-logging + generic-importer rule with direct sync marked `NOT_VERIFIED`.

## Uncommitted work

The v12.1.0 session's changes (knowledge-library expansion, persona wiring, version bump, docs) were all intentional and are listed in `PROJECT_STATE.md`; no foreign uncommitted changes were found or overwritten.
