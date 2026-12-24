# Unblock roadmap — v17 limitation triage (phases P0–P5)

> **Status in the remake: mostly legacy only. Not adopted.** Written for the v17
> application (`legacy/v17-app`); file names such as `COMBAT_MECHANICS_DATABASE_SPEC.md`,
> `Task_Registry/`, `replay-viewer.js` or `backend/` refer to that tree.

## What this was

An answer to "which of the project's limitations are a not-yet-built list, and
which are permanent walls?" Every row was split into a legitimate unlock and a
closed route.

### Unlockable with legitimate work (as recorded)

| Limitation | What blocked it | Concrete unlock |
| --- | --- | --- |
| Frame data / damage / true combos (database at zero records) | No verified source and no documented observation method | Write the **Training-Mode observation procedure** (setup, steps, sample count, patch) and record the first moves as `training-mode-observed`; the validator then accepts them. |
| Replay ingest partial (T-202 / T-203 not started) | No real corpus registered; adapter and timeline alignment never built | Register one consented real `.replay`, build the content-sniff/hash/header adapter and input→timeline alignment with uncertainty bounds. |
| Five BLOCKED intel rows: positions, approach, risk, neutral/advantage phases (RPLY-012, INTEL-004/007/008/009) | Input-only `.replay` has no positions | (a) local computer vision on the player's **own** screen recordings → approximate positions, damage, stocks, scored with measured precision/recall on a labelled sample; or (b) in-app timeline annotation where the player marks phases — self-reported evidence, no telemetry. |
| Frame-tier dodge recognition untested on real footage | Needs labelled real recordings | Label dodge scenarios in Training Mode with the v17 tooling, run the validator. |
| Ghost / sparring / "RL partner" | Cannot drive the real game's bot | Valid **inside Forge's own simulator**: an AI opponent or policy trained on recorded input timelines, plus a side-by-side ghost replaying recorded inputs. No ToS exposure. |
| No desktop build / installer / probes / gates not run | Host had no Node, Rust, dotnet, OBS, PresentMon | Host items, not code gaps. |
| Live tournament feeds (R5), Workout M-B/M-C | Next phase, gated on a decision | Not blocked technically; needs research for a public, permitted data source. |

### Permanently closed (by design)

- **Anything that controls the real game**: input injection, memory reading,
  screen-reading auto-play, selecting the in-game difficulty via a hidden
  endpoint, packet inspection of online matches. ToS/anti-cheat territory and
  forbidden by the project's own rules.
- **Positions decoded out of `.replay` itself** if the format carries none —
  confirmable only by decoding real samples, never by inventing data. (Two
  independent MIT readers later confirmed it carries none; see
  [external-repos-triage.md](../research/external-repos-triage.md).)

## Phases P0–P5

- **Phase 0 — make the gates real (host only).** Install Node LTS, run the test,
  build, perf-budget and e2e gates; Python venv for backend tests; Rust only if
  the Tauri build is wanted. Reconcile stale counts in `AGENTS.md`. Output: a
  real PASS/FAIL baseline.
- **Phase 1 — replay layer-2 evidence (T-202 / T-203).** M1a ingest adapter
  (content sniff, sha256, bounded decode, corpus index); M1b alignment (decoded
  input bitmaps onto a timeline with explicit uncertainty bounds). Decision
  point: does the payload contain any positional telemetry? Needs one or two
  real `.replay` files supplied locally, never committed.
- **Phase 2 — frame data via documented Training-Mode observation.** Write
  `docs/TRAINING_MODE_OBSERVATION_PROCEDURE.md` to the bar already defined in
  the v17 spec (setup, measurement method, sample count, patch scope, tester
  notes); convert a first small batch of moves into records with
  `testProcedure` and evidence class `training-mode-observed`; add a minimal
  validation test so the class is usable. Needs one Training-Mode session.
- **Phase 3 — honest route to positions/stocks/damage.** 3a (cheap,
  player-driven): timeline annotation in-app so the player marks neutral /
  advantage / disadvantage / approach stretches → intel features light up as
  `USER_REPORTED`, never as measured telemetry. 3b (measured): local CV on the
  player's own screen recordings, scored with precision/recall against a
  labelled clip set; status becomes PARTIAL only when those are actually
  measured.
- **Phase 4 — simulator-native ghost / sparring.** Ghost that replays a
  recorded input timeline inside the Forge simulator; adaptive/scripted opponent
  AI in the simulator only. Depends on Phase 1 for real input timelines.
- **Phase 5 — host features and remaining backlog.** OBS capture handoff,
  PresentMon-style device reports, Tauri desktop build, probes, live tournament
  feed research — each its own small milestone.

Recommended sequencing at the time: **0 → 2 → 1 → 3 → 4 → 5** (0 and 2 need only
an install approval and one Training-Mode session).

## Where it stands in the remake

- **P0** is done on this workspace host: Node 20+ and Python are installed and
  the remake's `npm run check` runs locally.
- **P1** and **P3b** conflict with
  [ADR 0004](../decisions/0004-replay-boundary-and-viewer.md): the remake does
  not decode `.replay` and does not extract video frames. They cannot start
  without an ADR change.
- **P2** is compatible in principle, but only the method (an observation
  procedure and how to check a claim) can become content; no frame facts are
  bundled today and the content policy forbids true-combo claims.
- **P3a** is compatible in principle as the player's own notes (the remake's
  replay notes already store the player's markers and next actions); any
  per-phase tagging would be self-reported.
- **P4** needs a simulator, which the remake does not have; new subsystem, ADR
  first.
- **P5** is v17/desktop-runtime work; the remake's desktop shell is a thin Tauri
  wrapper (ADR 0006).
