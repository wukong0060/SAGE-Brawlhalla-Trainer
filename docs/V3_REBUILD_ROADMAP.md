# SAGE FORGE 3.0 — Rebuild Roadmap

## Phase 0: Source of truth
- [x] Preserve main and create a dedicated rebuild branch.
- [x] Record the user-supplied V10.0 requirements as source material.
- [x] Define source provenance and a technical-claim quality gate.
- [ ] Import the complete current application source into an integration branch.
- [ ] Map each source requirement to code, tests and runtime evidence.

## Phase 1: First-use experience
- [x] Profile confirmation on first launch.
- [x] Today dashboard with a clear Start action.
- [x] Daily task checklist and completion state.
- [x] Local session history.
- [ ] Guided assessment and adaptive plan generation.
- [ ] Weekly calendar and user-controlled reminders.

## Phase 2: Competitive workflow
- [x] Ranked result log.
- [x] Opponent observation fields.
- [x] Replay-review note capture.
- [x] Progress summaries and export/restore.
- [ ] Import and parse supported replay files.
- [ ] Link replay evidence to opponent notes and next-session plans.
- [ ] Tournament/event and set-debrief tracker.

## Phase 3: Coach and knowledge
- [x] Content status vocabulary and provenance requirements.
- [ ] Patch-versioned knowledge library.
- [ ] Deterministic recommendations with evidence links.
- [ ] Optional AI explanations behind explicit user controls.
- [ ] Recommendation quality tests and review workflow.

## Phase 4: Production integration
- [ ] Port UX into current React/Vite application.
- [ ] Connect versioned persistence and migrations.
- [ ] Keyboard, accessibility and small-screen tests.
- [ ] Offline and backup/restore tests.
- [ ] Windows launch/build/runtime validation on the target machine.
- [ ] Release candidate, rollback plan and release notes.

## Product acceptance rule

A feature is not complete because it has a button or a catalog entry. It must have a working user journey, persistent state where needed, an error/empty state, tests, and documentation of what it actually does.
