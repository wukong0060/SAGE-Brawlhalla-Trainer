# Forge 1.9.0 — Connected Learning Workflows

## Overview

v1.9.0 connects the existing local learning systems so assignments, goals, practice, replay references and reflections can form one traceable development path. This is a workflow integration release; it does not claim new replay-decoding capabilities or add a complete professional-player study archive.

## Delivered

### Academy assignment connections

- An assignment can create or open its linked Player Development goal.
- An assignment can launch a practice cycle with its assignment ID, goal ID and source Match Vault report IDs.
- Assignment cards show linked goal, cycle, reflection and source-report counts.

### Training Dojo connections

- A foundation drill can create or reuse an Academy objective and personal goal.
- The drill record retains its Academy assignment ID through subsequent completions and local storage round trips.
- Completing a linked drill creates a corresponding Player Development journal entry and adds its entry ID to the assignment.

### Practice cycle connections

- Cycle records retain optional Academy assignment, personal goal, journal entry and source-report references.
- Cycle sessions create matching journal entries; the generated journal ID is attached to the cycle and assignment.
- The active-cycle priority remains intact in Adaptive Coach.

### Journal and unified history

- Journal entries can be linked to an Academy assignment and/or practice cycle; a linked assignment or cycle can preselect its related goal.
- Conflicting assignment/goal/cycle combinations are rejected instead of being attached to the wrong learning path.
- A read-only Learning Workflow panel summarizes active assignments, goals, cycles and reflections, displays recent connected activity and flags missing/orphaned references.

### Adaptive Coach

- When no practice cycle is active, the Coach can recommend continuing the latest active Academy assignment that has an active linked personal goal.
- The selected assignment, goal and source-report IDs are retained with the Adaptive Studio session.
- Completing that linked adaptive session creates a journal reflection and links it back to the assignment and goal.
- The underlying study blueprint remains a suggestion. Self-ratings and reflections are not treated as verified skill improvement.

## Data compatibility and privacy

- Existing v1.8.0 records remain readable. New relationship fields are optional and default to empty/unlinked values.
- The learning workflow is a read-only join over the existing local stores; source stores remain authoritative.
- A missing report ID is retained and shown as unresolved. No replacement report or event is inferred.
- Replay and video file bytes are not copied into journal, assignment or workflow records.
- Data remains local-first. Existing explicit export/import paths continue to apply.

## Validation

Release acceptance includes syntax checks, the complete Node test suite, production build, extracted ZIP rebuild/test, static HTML ID/anchor checks, local HTTP smoke tests and the supplied real format-271 replay regression when the fixture is available.

Native Tauri installer compilation and pixel-level browser screenshot review are separate environment-dependent checks and must not be inferred from the web build.
