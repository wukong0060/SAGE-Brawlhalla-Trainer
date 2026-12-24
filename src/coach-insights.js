import { decodeInputSample } from "./replay-binary.js";

const FLAG_DEFINITIONS = [
  ["lightAttack", "Light attack", 0x0080],
  ["heavyAttack", "Heavy attack", 0x0040],
  ["dodgeDash", "Dodge / dash", 0x0100],
  ["jump", "Jump", 0x0010],
  ["moveLeft", "Move left", 0x0004],
  ["moveRight", "Move right", 0x0008],
  ["drop", "Drop", 0x0002],
  ["pickupThrow", "Pickup / throw", 0x0200]
];

function finiteTimestamp(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function recordsFor(replay, entityId) {
  const records = replay?.inputs?.[String(entityId)] ?? replay?.inputs?.[entityId] ?? [];
  if (!Array.isArray(records)) return [];
  let alreadyOrdered = true;
  let previousTimestamp = -1;
  for (const record of records) {
    if (!record || !finiteTimestamp(record.timestampMs) || !Number.isInteger(record.inputState)) {
      return records.filter((item) => item && finiteTimestamp(item.timestampMs) && Number.isInteger(item.inputState))
        .slice().sort((a, b) => a.timestampMs - b.timestampMs);
    }
    if (record.timestampMs < previousTimestamp) alreadyOrdered = false;
    previousTimestamp = record.timestampMs;
  }
  return alreadyOrdered ? records : records.slice().sort((a, b) => a.timestampMs - b.timestampMs);
}

/**
 * Describes the flags stored in a player's replay input records.
 * Rising edges are reported as observed state changes, not guaranteed physical
 * button presses or successful attacks.
 */
export function summarizePlayerInputs(replay, entityId, { eventLimit = 0 } = {}) {
  const records = recordsFor(replay, entityId);
  const safeEventLimit = Number.isInteger(eventLimit) && eventLimit > 0 ? Math.min(eventLimit, 2000) : 0;
  const eventStride = safeEventLimit ? Math.max(1, Math.ceil(records.length / safeEventLimit)) : Number.POSITIVE_INFINITY;
  let observedEdgeCount = 0;
  const activeSamples = Object.fromEntries(FLAG_DEFINITIONS.map(([key]) => [key, 0]));
  const risingEdges = Object.fromEntries(FLAG_DEFINITIONS.map(([key]) => [key, 0]));
  const events = [];
  let previous = null;

  for (const record of records) {
    const flags = decodeInputSample(record.inputState);
    for (const [key, label] of FLAG_DEFINITIONS) {
      if (flags[key]) activeSamples[key]++;
      if (flags[key] && (!previous || !previous[key])) {
        risingEdges[key]++;
        if (safeEventLimit && observedEdgeCount % eventStride === 0 && events.length < safeEventLimit) {
          events.push({
            timestampMs: record.timestampMs,
            type: key,
            label: `${label} input-state rise`,
            evidence: "Observed input-state transition"
          });
        }
        observedEdgeCount++;
      }
    }
    previous = flags;
  }

  const rates = Object.fromEntries(FLAG_DEFINITIONS.map(([key]) => [
    key,
    records.length ? activeSamples[key] / records.length : 0
  ]));
  return {
    entityId,
    sampleCount: records.length,
    activeSamples,
    risingEdges,
    rates,
    events,
    firstTimestampMs: records[0]?.timestampMs ?? null,
    lastTimestampMs: records.at(-1)?.timestampMs ?? null
  };
}

export function summarizeMovementPatterns(replay, entityId) {
  const records = recordsFor(replay, entityId);
  const directionalSamples = { left: 0, right: 0, neutral: 0, both: 0 };
  let directionStateChanges = 0;
  let previousDirection = null;
  const intervals = [];

  for (let index = 0; index < records.length; index++) {
    const record = records[index];
    const flags = decodeInputSample(record.inputState);
    const direction = flags.moveLeft && flags.moveRight
      ? "both"
      : flags.moveLeft ? "left" : flags.moveRight ? "right" : "neutral";
    directionalSamples[direction]++;
    if (previousDirection !== null && direction !== previousDirection) directionStateChanges++;
    previousDirection = direction;
    if (index > 0) {
      const interval = record.timestampMs - records[index - 1].timestampMs;
      if (Number.isFinite(interval) && interval >= 0) intervals.push(interval);
    }
  }

  intervals.sort((a, b) => a - b);
  const middle = Math.floor(intervals.length / 2);
  const medianSampleIntervalMs = intervals.length
    ? intervals.length % 2 ? intervals[middle] : (intervals[middle - 1] + intervals[middle]) / 2
    : null;
  return {
    sampleCount: records.length,
    directionalSamples,
    directionStateChanges,
    medianSampleIntervalMs
  };
}

export function summarizeInputRhythm(replay, entityId) {
  const records = recordsFor(replay, entityId);
  const intervals = [];
  let fullStateChanges = 0;
  let directionalChanges = 0;
  let previousState = null;
  let previousDirection = null;

  for (let index = 0; index < records.length; index++) {
    const record = records[index];
    const flags = decodeInputSample(record.inputState);
    const direction = flags.moveLeft && flags.moveRight
      ? "both"
      : flags.moveLeft ? "left" : flags.moveRight ? "right" : "neutral";
    if (previousState !== null && record.inputState !== previousState) fullStateChanges++;
    if (previousDirection !== null && direction !== previousDirection) directionalChanges++;
    previousState = record.inputState;
    previousDirection = direction;
    if (index > 0) {
      const gap = record.timestampMs - records[index - 1].timestampMs;
      if (Number.isFinite(gap) && gap >= 0) intervals.push(gap);
    }
  }

  intervals.sort((a, b) => a - b);
  const median = intervals.length
    ? intervals.length % 2
      ? intervals[Math.floor(intervals.length / 2)]
      : (intervals[intervals.length / 2 - 1] + intervals[intervals.length / 2]) / 2
    : null;
  const p90 = intervals.length
    ? intervals[Math.min(intervals.length - 1, Math.ceil(intervals.length * 0.9) - 1)]
    : null;
  return {
    sampleCount: records.length,
    medianIntervalMs: median,
    p90IntervalMs: p90,
    intervalsOver250ms: intervals.filter((value) => value > 250).length,
    intervalsOver1000ms: intervals.filter((value) => value > 1000).length,
    fullStateChanges,
    directionalChanges,
    firstTimestampMs: records[0]?.timestampMs ?? null,
    lastTimestampMs: records.at(-1)?.timestampMs ?? null
  };
}

export function summarizePlayerWindow(replay, entityId, startMs, endMs) {
  const records = recordsFor(replay, entityId).filter((record) => record.timestampMs >= startMs && record.timestampMs <= endMs);
  const counts = Object.fromEntries(FLAG_DEFINITIONS.map(([key]) => [key, 0]));
  for (const record of records) {
    const flags = decodeInputSample(record.inputState);
    for (const [key] of FLAG_DEFINITIONS) if (flags[key]) counts[key]++;
  }
  return {
    sampleCount: records.length,
    counts,
    startMs,
    endMs
  };
}

export function buildReplayTimelineEvents(replay, perPlayerLimit = 80) {
  const events = [];
  for (const death of replay?.deaths ?? []) {
    if (!finiteTimestamp(death.timestampMs)) continue;
    const player = replay.players?.find((item) => item.entityId === death.entityId);
    events.push({
      kind: "ko",
      timestampMs: death.timestampMs,
      entityId: death.entityId,
      playerName: player?.name ?? `Entity ${death.entityId}`,
      label: `KO · ${player?.name ?? `Entity ${death.entityId}`}`,
      evidence: "Recorded KO event"
    });
  }

  for (const player of replay?.players ?? []) {
    const summary = summarizePlayerInputs(replay, player.entityId, { eventLimit: perPlayerLimit });
    for (const item of summary.events.slice(0, perPlayerLimit)) {
      events.push({
        kind: "input",
        timestampMs: item.timestampMs,
        entityId: player.entityId,
        playerName: player.name,
        label: `${player.name} · ${item.label}`,
        evidence: item.evidence
      });
    }
  }
  return events.sort((a, b) => a.timestampMs - b.timestampMs);
}

function percent(value, total) {
  return total ? Math.round((value / total) * 100) : 0;
}

export function buildPlayerCoachBrief(replay, entityId) {
  const player = replay?.players?.find((item) => item.entityId === entityId) ?? replay?.players?.[0] ?? null;
  if (!player) return {
    title: "Waiting for a replay",
    summary: "Import a native Brawlhalla replay to generate evidence-led coaching notes.",
    focus: "Replay review",
    speech: "Import a Brawlhalla replay to begin your coaching review.",
    insights: [],
    koReviews: []
  };

  const metrics = summarizePlayerInputs(replay, player.entityId);
  const movement = summarizeMovementPatterns(replay, player.entityId);
  const rhythm = summarizeInputRhythm(replay, player.entityId);
  metrics.movement = movement;
  metrics.rhythm = rhythm;
  const focusCandidates = FLAG_DEFINITIONS
    .filter(([key]) => ["dodgeDash", "jump", "moveLeft", "moveRight"].includes(key))
    .map(([key, label]) => ({ key, label, count: metrics.activeSamples[key], rate: metrics.rates[key] }))
    .sort((a, b) => b.rate - a.rate);
  const leading = metrics.sampleCount ? focusCandidates[0] : null;
  const playerKoEvents = (replay.deaths ?? [])
    .filter((death) => death.entityId === player.entityId && finiteTimestamp(death.timestampMs));
  const koReviews = playerKoEvents.slice(-10)
    .map((death) => {
      const windowStart = Math.max(0, death.timestampMs - 5000);
      const window = summarizePlayerWindow(replay, player.entityId, windowStart, death.timestampMs);
      return { death, window, windowStart };
    });

  const insights = [];
  insights.push({
    heading: "Input activity profile",
    tag: "OBSERVED",
    body: `${player.name} has ${metrics.sampleCount.toLocaleString()} timestamped input-state records. ${leading ? `${leading.label} is active in ${leading.count.toLocaleString()} records (${percent(leading.count, metrics.sampleCount)}%).` : "No decodable input records were found."} This describes recorded input states, not successful actions or match quality.`
  });

  if (movement.sampleCount) {
    const directions = movement.directionalSamples;
    insights.push({
      heading: "Directional input variation",
      tag: "OBSERVED",
      body: `The stored input stream contains ${directions.left} left-active, ${directions.right} right-active, ${directions.neutral} direction-neutral and ${directions.both} simultaneous left/right samples, with ${movement.directionStateChanges} changes between these input states. This is controller-input evidence only: it does not reveal actual position, distance travelled or whether a movement choice was useful.`
    });
  }

  if (rhythm.sampleCount > 1) {
    insights.push({
      heading: "Input timeline rhythm",
      tag: "OBSERVED",
      body: `The stored timestamps have a median interval of ${rhythm.medianIntervalMs} ms and a 90th-percentile interval of ${rhythm.p90IntervalMs} ms. Forge counted ${rhythm.intervalsOver250ms} gaps over 250 ms and ${rhythm.fullStateChanges} changes between stored input states. This describes the spacing of replay samples; it is not a measurement of reaction time, input latency or player intent.`
    });
  }

  const dodgeRate = metrics.rates.dodgeDash;
  if (metrics.sampleCount && dodgeRate >= 0.2) {
    insights.push({
      heading: "Review defensive movement",
      tag: "REVIEW PROMPT",
      body: `Dodge / dash is active in ${percent(metrics.activeSamples.dodgeDash, metrics.sampleCount)}% of this player's stored input states. Watch several examples and ask whether each movement answered a visible threat, repositioned safely, or was simply part of movement. The input file cannot tell which explanation is correct.`
    });
  } else if (metrics.sampleCount) {
    insights.push({
      heading: "Review movement choices",
      tag: "REVIEW PROMPT",
      body: `Dodge / dash is active in ${percent(metrics.activeSamples.dodgeDash, metrics.sampleCount)}% of stored input states. This number alone is not a target to raise or lower. Check the video to see whether defensive movement was timed to a real threat.`
    });
  }

  if (koReviews.length) {
    const latest = koReviews.at(-1);
    insights.push({
      heading: "Latest KO window",
      tag: "MATCH EVENT",
      body: `A KO against ${player.name} was recorded at ${latest.death.timestampMs.toLocaleString()} ms. In the preceding five-second window, Forge found ${latest.window.sampleCount} stored input states, including ${latest.window.counts.dodgeDash} dodge / dash-active and ${latest.window.counts.jump} jump-active states. These are context clues, not a causal explanation for the KO.`
    });
  } else {
    insights.push({
      heading: "No KO window for this player",
      tag: "DATA LIMIT",
      body: "The replay has no recorded KO event for this participant. Forge will not invent a losing moment. Review the video timeline or inspect another match."
    });
  }

  const drill = leading?.key === "dodgeDash"
    ? "Review three defensive-movement moments. Pause the video just before each one and describe the visible situation. The replay flag alone does not establish why the input occurred."
    : leading?.key === "jump"
      ? "Review three jump-input moments. Compare the stored timestamp with the matching video and describe only what is visibly supported."
      : leading?.key === "moveLeft" || leading?.key === "moveRight"
        ? "Review three directional-input changes. Check the video to see how stage position and available space changed; the replay does not reconstruct world coordinates."
        : "Review one KO window and one neutral exchange. Describe the stage position and visible movement before adding an interpretation.";

  const summary = `${player.name}: ${metrics.sampleCount.toLocaleString()} input-state records, ${playerKoEvents.length} recorded KOs against this participant, and ${leading ? `${leading.label.toLowerCase()} as the most active tracked input category` : "no measurable input profile"}.`;
  return {
    title: `Coach review · ${player.name}`,
    summary,
    focus: leading?.label ?? "Review match context",
    drill,
    metrics,
    koReviews,
    insights,
    speech: `${summary} My recommendation: ${drill} Remember, button-state records do not reveal world positions, damage or intent. Use your match video to confirm what happened.`
  };
}

export function answerCoachQuestion(question, replay, entityId) {
  const brief = buildPlayerCoachBrief(replay, entityId);
  const query = String(question ?? "").toLowerCase();
  const player = replay?.players?.find((item) => item.entityId === entityId) ?? replay?.players?.[0];
  if (!player) return "Load a replay first. I can then answer questions using the stored input states and recorded KO events.";
  const latestKo = brief.koReviews?.at(-1);

  if (/video|watch|play|recording/.test(query)) {
    return "The .replay file stores match metadata and input-state timelines, not video frames. Choose a local MP4 or WebM recording in Watch Lab, then set the replay-time offset if the recording begins after the match starts. Forge keeps the video in this browser session and does not upload it.";
  }
  if (/winner|won|result|score/.test(query)) {
    const resultEntries = replay?.summary?.resultEntryCount ?? 0;
    return resultEntries ? `The replay contains ${resultEntries} result entries. Forge can show the recorded values, but it will not infer a winner unless those entries are mapped and validated for this format.` : "This replay has no result entries, so Forge cannot determine the winner from the available replay evidence.";
  }
  if (brief.metrics.sampleCount === 0 && /dodge|dash|defen|jump|air|aerial|attack|light|heavy|practice|train|improve|work on|focus/.test(query)) {
    return `This import does not contain a decoded input timeline for ${player.name}. It may be a metadata-only JSON export. Import the native .replay file or a compatible export that includes input records before asking about input activity.`;
  }
  if (/rhythm|interval|gap|timestamp|sample spacing|timing data/.test(query)) {
    const rhythm = brief.metrics.rhythm;
    if (!rhythm || rhythm.sampleCount < 2) return `There are not enough timestamped input samples for ${player.name} to estimate input-sample spacing.`;
    return `For ${player.name}, the median interval between stored samples is ${rhythm.medianIntervalMs} ms and the 90th-percentile interval is ${rhythm.p90IntervalMs} ms. Forge counted ${rhythm.intervalsOver250ms} intervals over 250 ms. These are replay sampling intervals, not measured reaction time or controller latency. Check Watch Lab video at those timestamps before interpreting a gap.`;
  }
  if (/movement pattern|direction|left|right/.test(query)) {
    const movement = brief.metrics.movement;
    if (!movement?.sampleCount) return `This replay does not include directional input records for ${player.name}.`;
    const d = movement.directionalSamples;
    return `The stored input states for ${player.name} include ${d.left} left-active, ${d.right} right-active, ${d.neutral} neutral and ${d.both} simultaneous-direction samples, with ${movement.directionStateChanges} changes between input states. These values do not reconstruct the character's position, movement distance or intent. Use the companion video to check what was visible at selected timestamps.`;
  }
  if (/dodge|dash|defen/.test(query)) {
    const m = brief.metrics;
    return `For ${player.name}, dodge / dash was active in ${m.activeSamples.dodgeDash} of ${m.sampleCount} stored input states (${percent(m.activeSamples.dodgeDash, m.sampleCount)}%). That is an activity measure, not a grade. Review the video around each defensive movement and ask what visible threat or repositioning goal it answered.`;
  }
  if (/jump|air|aerial/.test(query)) {
    const m = brief.metrics;
    return `Jump was active in ${m.activeSamples.jump} of ${m.sampleCount} stored input states (${percent(m.activeSamples.jump, m.sampleCount)}%) for ${player.name}. The replay does not show the purpose or positional result of a jump. Use the video to review a few examples.`;
  }
  if (/attack|light|heavy|weapon|move list|combo/.test(query)) {
    return "This Coach Desk build focuses on replay evidence, movement awareness, timing literacy and review habits. It does not provide weapon move lists, weapon-specific timing or attack instructions.";
  }
  if (/practice|train|improve|work on|focus/.test(query)) {
    return `Your suggested review focus is ${brief.focus.toLowerCase()}. ${brief.drill} This is a review drill derived from recorded input frequency, not proof that this input category is a weakness.`;
  }
  if (/\b(why|cause|caused|ko|lose|lost|death)\b/.test(query)) {
    if (!latestKo) return `I can't identify a cause because there is no recorded KO event against ${player.name} in this replay. Use a match video to review the moments where control changed.`;
    const w = latestKo.window;
    if (!w.sampleCount) return `The replay records a KO against ${player.name} at ${latestKo.death.timestampMs.toLocaleString()} ms, but it has no input-state records in the preceding five seconds. I can't explain the cause from this data. Watch the video around the event and inspect the visible threat, spacing and response.`;
    return `The replay records a KO against ${player.name} at ${latestKo.death.timestampMs.toLocaleString()} ms. In the five seconds before it, Forge found ${w.sampleCount} input-state records: ${w.counts.dodgeDash} with dodge / dash active and ${w.counts.jump} with jump active. This does not prove what caused the KO. Watch the five seconds before the event and check the opponent's visible action, spacing and your response.`;
  }
  return `${brief.summary} I can explain KO timestamps, movement input patterns, input-sample spacing, suggested review focus, video alignment or what the replay format can and cannot show.`;
}

export const COACH_EVIDENCE_NOTE = "Local evidence coach: advice is generated from decoded replay fields and transparent rules. Spoken output uses the browser's text-to-speech service. No cloud AI model is connected in this build.";
