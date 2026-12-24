// SAGE FORGE — Replay Mentor engine (v9.0.0).
// Turns the recorded input-state evidence of a replay into a structured,
// evidence-cited mentoring report: what your inputs show, where to look
// closer, and which live Forge workspace drills to run. Deterministic rules
// over decoded replay fields — no positions, no hitboxes, no damage, no
// invented causes. Every claim carries its evidence (sample counts, windows,
// recorded events) and the report prints the input-state boundary.
import { summarizePlayerInputs, summarizeMovementPatterns, summarizeInputRhythm } from "./coach-insights.js";

export const MENTOR_REPORT_FORMAT = "forge.mentor-report.v1";
export const MENTOR_BOUNDARY = "Mentor reports describe recorded input states only. Replay files do not contain positions, hitboxes, damage, reaction time or confirmed hits — every interpretation below stays within that boundary and cites its recorded evidence.";

function percent(part, total) {
  return total ? Math.round((part / total) * 100) : 0;
}

function windowEvidence(replay, entityId, startMs, endMs) {
  const records = (replay?.inputs?.[String(entityId)] ?? replay?.inputs?.[entityId] ?? [])
    .filter((record) => record && Number.isFinite(record.timestampMs)
      && record.timestampMs >= startMs && record.timestampMs <= endMs);
  return { startMs, endMs, sampleCount: records.length };
}

function flagEvidence(metrics, key) {
  return {
    flag: key,
    activeSamples: metrics.activeSamples[key] ?? 0,
    risingEdges: metrics.risingEdges[key] ?? 0,
    rate: metrics.rates[key] ?? 0
  };
}

/**
 * Build a mentor report for one participant. Deterministic: the same replay
 * and entity always produce the same report.
 */
export function buildMentorReport(replay, entityId, options = {}) {
  const players = Array.isArray(replay?.players) ? replay.players : [];
  const player = players.find((item) => item.entityId === entityId) ?? players[0] ?? null;
  const generatedAt = options.generatedAt instanceof Date ? options.generatedAt.toISOString() : new Date().toISOString();
  if (!player) {
    return {
      format: MENTOR_REPORT_FORMAT, generatedAt, boundary: MENTOR_BOUNDARY,
      participant: null, overview: "No normalized replay loaded. Import a native .replay file in Replay Review, then return here for an evidence-cited mentor debrief.",
      strengths: [], focusAreas: [], drills: [], citations: []
    };
  }

  const metrics = summarizePlayerInputs(replay, player.entityId);
  const movement = summarizeMovementPatterns(replay, player.entityId);
  const rhythm = summarizeInputRhythm(replay, player.entityId);
  const citations = [];
  const strengths = [];
  const focusAreas = [];

  if (metrics.sampleCount > 0) {
    citations.push({ kind: "input-stream", label: `${metrics.sampleCount.toLocaleString()} recorded input-state samples`, firstTimestampMs: metrics.firstTimestampMs, lastTimestampMs: metrics.lastTimestampMs });
  }

  const movementSamples = movement.directionalSamples.left + movement.directionalSamples.right + movement.directionalSamples.neutral + movement.directionalSamples.both;
  if (movementSamples > 0 && movement.directionStateChanges > 0) {
    const variety = [movement.directionalSamples.left > 0, movement.directionalSamples.right > 0, movement.directionalSamples.neutral > 0, movement.directionalSamples.both > 0].filter(Boolean).length;
    strengths.push({
      id: "movement-variety",
      title: variety >= 3 ? "Active directional variety" : "Directional activity recorded",
      body: `The stored stream shows ${movement.directionalSamples.left.toLocaleString()} left-active, ${movement.directionalSamples.right.toLocaleString()} right-active, ${movement.directionalSamples.neutral.toLocaleString()} neutral and ${movement.directionalSamples.both.toLocaleString()} both-direction samples, with ${movement.directionStateChanges.toLocaleString()} direction-state changes. Variety of movement states is a strength signal for neutral-game mobility.`,
      evidence: [flagEvidence(metrics, "moveLeft"), flagEvidence(metrics, "moveRight")],
      citations: [citations[0]?.label ?? "input stream"]
    });
  }

  const dodge = flagEvidence(metrics, "dodgeDash");
  if (metrics.sampleCount > 0 && dodge.rate < 0.12) {
    focusAreas.push({
      id: "dodge-usage",
      title: "Low dodge / dash activity",
      body: `Dodge / dash is active in only ${percent(dodge.activeSamples, metrics.sampleCount)}% of this participant's recorded states (${dodge.activeSamples.toLocaleString()} of ${metrics.sampleCount.toLocaleString()}). If matches feel stuck, review whether defensive movement was available but unused — the replay cannot say which, so watch the video around a few gaps.`,
      drill: { view: "simulator", label: "Run the Movement simulator dash & spacing drills" }
    });
  } else if (metrics.sampleCount > 0 && dodge.rate > 0.25) {
    focusAreas.push({
      id: "dodge-discipline",
      title: "High dodge / dash activity",
      body: `Dodge / dash is active in ${percent(dodge.activeSamples, metrics.sampleCount)}% of recorded states (${dodge.activeSamples.toLocaleString()} of ${metrics.sampleCount.toLocaleString()}). High defensive movement can be healthy or evasive — review three examples against the video and label each as threat answer, repositioning, or filler.`,
      drill: { view: "scenario", label: "Record a Scenario engine attempt on defensive-movement choices" }
    });
  }

  const attackDiversity = [metrics.activeSamples.lightAttack > 0, metrics.activeSamples.heavyAttack > 0, metrics.activeSamples.pickupThrow > 0].filter(Boolean).length;
  if (metrics.sampleCount > 0 && attackDiversity <= 1) {
    focusAreas.push({
      id: "attack-mix",
      title: "Narrow attack-input mix",
      body: `Only ${attackDiversity} of the tracked attack-family flags (light, heavy, pickup/throw) ever activate in this recording. Review whether the same attack category opens every exchange, then broaden with deliberate variety.`,
      drill: { view: "pro", label: "Open Session studio and add an attack-variety focus" }
    });
  } else if (metrics.sampleCount > 0) {
    strengths.push({
      id: "attack-mix",
      title: "Mixed attack-input families recorded",
      body: `Light attacks appear in ${percent(metrics.activeSamples.lightAttack, metrics.sampleCount)}% and heavy attacks in ${percent(metrics.activeSamples.heavyAttack, metrics.sampleCount)}% of recorded states, with ${metrics.risingEdges.lightAttack.toLocaleString()} light and ${metrics.risingEdges.heavyAttack.toLocaleString()} heavy input-state rises. A mix of committed attack families is a pressure-building signal.`,
      evidence: [flagEvidence(metrics, "lightAttack"), flagEvidence(metrics, "heavyAttack")],
      citations: [citations[0]?.label ?? "input stream"]
    });
  }

  if (rhythm.sampleCount > 1 && rhythm.intervalsOver1000ms > 0) {
    focusAreas.push({
      id: "pacing-gaps",
      title: "Long recorded input gaps",
      body: `${rhythm.intervalsOver1000ms.toLocaleString()} of ${rhythm.sampleCount.toLocaleString()} sample intervals exceed 1000 ms (median interval ${rhythm.medianIntervalMs} ms, 90th percentile ${rhythm.p90IntervalMs} ms). Long gaps can be intentional pacing or lost neutral — check the video at the largest gaps before judging.`,
      drill: { view: "simulator", label: "Run the initiative programme to practise re-engaging after pauses" }
    });
  }

  const deaths = (Array.isArray(replay?.deaths) ? replay.deaths : [])
    .filter((death) => death.entityId === player.entityId && Number.isFinite(death.timestampMs))
    .sort((a, b) => a.timestampMs - b.timestampMs);
  for (const death of deaths.slice(-3)) {
    const evidence = windowEvidence(replay, player.entityId, Math.max(0, death.timestampMs - 5000), death.timestampMs);
    citations.push({ kind: "ko-window", label: `KO recorded at ${death.timestampMs.toLocaleString()} ms`, startMs: evidence.startMs, endMs: evidence.endMs, sampleCount: evidence.sampleCount, timestampMs: death.timestampMs });
    if (evidence.sampleCount === 0) {
      focusAreas.push({
        id: `ko-${death.timestampMs}`,
        title: "KO window without recorded inputs",
        body: `A KO is recorded at ${death.timestampMs.toLocaleString()} ms, but the preceding five-second window holds ${evidence.sampleCount} input samples. Forge will not invent what happened — review the companion video there instead.`,
        drill: { view: "watch", label: "Open the Replay data player at this KO" }
      });
    } else {
      focusAreas.push({
        id: `ko-${death.timestampMs}`,
        title: "Review the KO window",
        body: `A KO is recorded at ${death.timestampMs.toLocaleString()} ms. The preceding five seconds hold ${evidence.sampleCount} input samples — watch that window against the video and name the visible threat before drawing any conclusion.`,
        drill: { view: "watch", label: "Open the Replay data player at this KO" }
      });
    }
  }
  if (!deaths.length) {
    focusAreas.push({
      id: "no-ko-data",
      title: "No recorded KO for this participant",
      body: "The replay records no KO event against this participant, so no losing-window review is possible. Forge does not invent one; pick another replay or another participant.",
      drill: { view: "replays", label: "Open Replay review to choose a replay" }
    });
  }

  const drills = [];
  const drillTargets = new Map();
  for (const area of focusAreas) if (area.drill) drillTargets.set(area.drill.view, area.drill.label);
  if (drillTargets.size === 0) drillTargets.set("pro", "Open Session studio and pick today's focus");
  for (const [view, label] of drillTargets) drills.push({ view, label });
  drills.push({ view: "curriculum", label: "Check the Curriculum for the matching foundation lesson" });

  return {
    format: MENTOR_REPORT_FORMAT,
    generatedAt,
    boundary: MENTOR_BOUNDARY,
    participant: { entityId: player.entityId, name: player.name, heroIds: Array.isArray(player.heroIds) ? player.heroIds : [] },
    overview: `${player.name}: ${metrics.sampleCount.toLocaleString()} recorded input samples, ${(deaths.length ? `${deaths.length} recorded KO event(s)` : "no recorded KO events")}, median input interval ${rhythm.medianIntervalMs ?? "n/a"} ms.`,
    strengths,
    focusAreas,
    drills,
    citations
  };
}
