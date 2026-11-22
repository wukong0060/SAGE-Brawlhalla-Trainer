# SAGE FORGE v10.3 — Player Development Integration Plan

**Status:** design baseline  
**Branch:** `feat/forge-v10.3-player-development`  
**Baseline:** SAGE FORGE v9.5.2 staged repository  
**Game snapshot:** Brawlhalla Patch 11.01, released 2026-11-18

## 1. Objective

Evolve SAGE FORGE from a replay/stat viewer into a practical player-development workspace. The application should turn match evidence into a small number of measurable training priorities, then check whether those priorities improve over time.

This document is a source-audited implementation plan. It is not a claim that these features already exist.

## 2. What the supplied playbooks contribute

The v10.0 and v10.2 PDFs and the two accompanying text documents identify several useful product requirements:

- Ranked-session discipline and a deliberate stop rule after consecutive losses.
- A structured match-review log rather than relying on memory after a frustrating match.
- Opponent-habit observation and adaptation across a set.
- Movement, positioning, defensive-resource and off-stage recovery practice.
- Player-stat snapshots, progress milestones and a training plan that changes as performance changes.
- Tournament preparation, opponent scouting, replay review and post-event analysis.
- Keyboard comfort, stable settings and network-condition notes.

These should become interactive workflows with saved history, not paragraphs buried in a PDF.

## 3. Source and version audit

### Current game snapshot

Patch 11.01 was released on 2026-11-18. The official notes identify Morgwyn as the 71st Legend and announce Phase 1 of the in-game tournament feature. The notes describe regional and Elo-based bracket grouping, registration opening one hour before a tournament, double elimination and best-of-three sets.

Source: https://www.brawlhalla.com/news/patch-1101-morgwyn

### Corrections required before importing playbook data

1. **Morgwyn profile:** the v10.2 roster row records 5/7/4/6. The Patch 11.01 notes list 5 Strength, 8 Dexterity, 3 Defense and 6 Speed. The in-app profile must use the official patch record, with the source and patch attached.
2. **Dodge cooldown:** the playbook's 72-frame grounded value does not match the current Movement reference, which lists 60 frames for ground and 163 frames for air. Keep cooldowns in a patch-versioned mechanics table rather than hardcoding them in coaching text.
3. **Wall-slip:** do not describe this as simply “nine wall touches.” The mechanic reference describes a limit involving air jumps, wall jumps and recoveries without a qualifying reset. The implementation must model the actual resource events and reset conditions.
4. **Launch options:** `-unlockfps` and `-nonetworknext` are documented options, but `-nonetworknext` disables Network Next. It must not be presented as a universal latency fix. The supplied `-framefixunbounded` claim is unverified and should not be recommended without a reproducible test.
5. **Pro claims:** statements such as fixed tempo intervals, exact “pixel” spacing rules, universal pro benchmarks and guaranteed Elo timelines are hypotheses until backed by timestamped match evidence or repeatable tests.
6. **Player telemetry:** the supplied Corehalla numbers are a historical snapshot, not live state. Store the capture date, season, sample size, region and source alongside every imported metric.
7. **Document versioning:** the file named v10.2 still labels itself v10.0 in its header/footer. The two PDFs also differ in page count and organization. Keep the source filename, visible document version, page count and content hash in the import record.

## 4. v10.3 product modules

### A. Ranked Session Director

- Start a session with a single focus objective.
- Track ranked games, wins/losses, session length and the reason for stopping.
- Offer a configurable consecutive-loss break rule. The supplied two-loss rule is the default suggestion, not a universal law.
- Block “tilt queue” recommendations: after the stop threshold, switch the session to review or low-pressure practice.
- End each session with one demonstrated strength, one recurring leak and one next-session objective.

### B. Match Review and Replay Timeline

Create a timeline that separates **observed events** from **coach interpretation**.

Initial event tags:
- stock lost / stock taken;
- self-destruct or failed recovery;
- overextension beyond safe stage position;
- defensive resource spent early or held too long;
- repeated approach or escape pattern;
- missed punish opportunity;
- avoidable damage after a neutral reset;
- opponent habit observed, with confidence and evidence timestamp.

Every coaching note should link to a replay timestamp or a manually entered observation. Never invent an input sequence or claim an event was visible when it was not.

### C. Opponent Pattern Notebook

Track tendencies across games and sets:
- approach direction and frequency;
- jump / fast-fall habits;
- defensive escape preference;
- landing and recovery habits;
- passive, reactive or high-commitment pacing;
- adaptation after the player changes timing or positioning.

Use confidence labels:
- **Observed once**
- **Repeated**
- **Consistent across sets**

The system should not turn one event into a permanent opponent label.

### D. Movement and Recovery Lab

Build drills around movement and resource management:
- grounded movement and dash control;
- jump timing and fast-fall consistency;
- platform movement and landing control;
- air-jump and recovery-resource budgeting;
- wall contact and safe return-to-stage routes;
- defensive-resource timing;
- positioning and center-stage recovery.

Each drill needs an objective, attempt count, success rate, failure reason and trend over time. Avoid false precision: use game telemetry where available and manual completion where it is not.

### E. Ranked Survival and Mental Discipline

- Use a short pre-queue checklist: connection stable, controls comfortable, focus objective selected.
- Add a between-game reset: breathe, identify the last avoidable error, select one adjustment.
- Track whether a loss came from execution, positioning, adaptation, recovery or external conditions.
- Let the player mute or ignore post-game interactions; do not treat taunts or chat as actionable match data.
- Do not frame opponents as “braindead.” Classify observable patterns without insulting players.

### F. Player Development Dashboard

Keep a dated timeline for:
- current and peak rating;
- ranked sample size and win rate;
- self-destruct / failed-recovery frequency;
- damage dealt and received, where sourced;
- session adherence;
- movement / recovery drill completion;
- replay-review completion;
- recurring error categories.

Do not use a single “pro target” as a universal standard. Compare the player with their own prior snapshots first. External benchmarks must include source, sample size, patch, mode and region.

### G. Tournament Readiness

Track:
- upcoming event name, date, region and registration window;
- ruleset, bracket format and set length;
- check-in status;
- equipment and network checklist;
- pre-event warm-up completion;
- post-set review notes.

For Patch 11.01 Phase 1, surface only what the official notes confirm: region/Elo grouping, one-hour registration window, double elimination and best-of-three sets. Mark beta features as subject to change.

### H. Settings and Ergonomics

- Save a per-device settings profile with date and patch.
- Track input layout changes and whether they improve consistency.
- Separate visual preference from measured performance.
- Record ping and packet-loss observations per server/connection; do not assume a routing flag will improve every connection.
- Include brief hand, wrist and eye rest reminders during long practice sessions.

## 5. Evidence model

Every knowledge item must have:

```ts
type EvidenceStatus =
  | "official"
  | "verified_in_training"
  | "replay_observed"
  | "community_report"
  | "inference"
  | "unverified";

interface KnowledgeRecord {
  id: string;
  title: string;
  patch: string;
  status: EvidenceStatus;
  sourceUrl?: string;
  sourceDate?: string;
  lastCheckedAt: string;
  confidence: number; // 0..1
  notes: string;
}
```

Rules:
- Official patch facts and player observations must never share the same evidence label.
- Training-room measurements should record settings, legend, stat configuration, damage, bot behavior and repeat count.
- If a claim changes between patches, preserve the old record and mark it superseded.
- If a statement cannot be verified, show “unverified” rather than silently presenting it as fact.

## 6. Suggested implementation order

1. Import and normalize dated player profile snapshots.
2. Implement the ranked session director and match-review log.
3. Add the opponent pattern notebook and confidence tracking.
4. Add movement/recovery drills and progress history.
5. Add the tournament readiness calendar and checklist.
6. Add evidence provenance to every coaching recommendation.
7. Integrate replay parsing only after the complete v9.5.2 application source is restored and its parser/tests are inspected.

## 7. Acceptance criteria

- A user can create a ranked session, record games and finish with a concise review.
- Two sessions can be compared without overwriting older player data.
- Each coaching recommendation links to evidence or is explicitly labelled as an inference.
- A single observed opponent habit is not treated as a confirmed pattern.
- Mechanics and roster values are patch-versioned.
- Tournament details show their source date and beta status.
- No claim is marketed as a “pro secret” without replay evidence or a reproducible test.
- Existing privacy rules remain intact: no API keys, personal recordings, caches or populated environment files are committed.

## 8. Source references

- Official Patch 11.01: https://www.brawlhalla.com/news/patch-1101-morgwyn
- Official Legends roster: https://www.brawlhalla.com/legends
- Movement mechanics reference: https://brawlhalla.wiki.gg/wiki/Movement
- Stats reference: https://brawlhalla.wiki.gg/wiki/Stats
- Launch options reference: https://brawlhalla.wiki.gg/wiki/Launch_options

---

**Important repository limitation:** the current GitHub `main` branch is still a staged import containing bootstrap scripts and audit documents, not the complete application source. This spec is intentionally isolated on a feature branch. It must be wired into the real UI only after the complete v9.5.2 source tree is restored and reviewed.
