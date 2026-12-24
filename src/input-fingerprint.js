// SAGE FORGE — Input-State Habit Fingerprinting, Node engine (R4).
//
// Node twin of backend/analytics/fingerprint.py — the metric definitions,
// windows and honesty boundaries must agree between the app engine and the
// Python sidecar auditor. Input-only truth: metrics come from timestamped
// input flags (dodge, jump, attack, movement, neutral) and recorded KO
// timestamps; nothing here infers positions, hitboxes, damage, confirmed
// hits, accuracy or reaction times. Every observation prints its method.

export const HABIT_FINGERPRINT_SCHEMA = "forge.habit-fingerprint.v1";
export const DODGE_BURST_WINDOW_MS = 2000;
export const POST_KO_WINDOW_MS = 4000;
export const FOLLOW_UP_WINDOW_MS = 1500;

const CONTROL_KEYS = ["aimUp", "drop", "moveLeft", "moveRight", "jump", "prioritizeNeutralOverSide", "heavyAttack", "lightAttack", "dodgeDash", "pickupThrow"];
const TAUNT_CODES = new Map([[0x0400, 1], [0x0c00, 2], [0x0800, 3], [0x1800, 4], [0x1000, 5], [0x3000, 6], [0x2000, 7], [0x2400, 8]]);

export function decodeInputState(state) {
  return {
    raw: state,
    aimUp: (state & 0x0001) !== 0,
    drop: (state & 0x0002) !== 0,
    moveLeft: (state & 0x0004) !== 0,
    moveRight: (state & 0x0008) !== 0,
    jump: (state & 0x0010) !== 0,
    prioritizeNeutralOverSide: (state & 0x0020) !== 0,
    heavyAttack: (state & 0x0040) !== 0,
    lightAttack: (state & 0x0080) !== 0,
    dodgeDash: (state & 0x0100) !== 0,
    pickupThrow: (state & 0x0200) !== 0,
    taunt: TAUNT_CODES.get(state & 0x3c00) || 0,
  };
}

function shannonEntropy(counter) {
  const total = [...counter.values()].reduce((sum, value) => sum + value, 0);
  if (total <= 0) return null;
  let entropy = 0;
  for (const value of counter.values()) {
    const p = value / total;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(4));
}

function dodgeBurstGroups(records, windowMs = DODGE_BURST_WINDOW_MS) {
  const groups = [];
  let current = [];
  for (const record of records) {
    if (!record.decoded.dodgeDash) continue;
    if (current.length && record.timestampMs - current[current.length - 1].timestampMs <= windowMs) {
      current.push(record);
    } else {
      if (current.length) groups.push(current);
      current = [record];
    }
  }
  if (current.length) groups.push(current);
  return groups;
}

export function computeHabitFingerprint(replay, entityId, nowIso = new Date().toISOString()) {
  const inputs = replay?.inputs ?? {};
  const key = String(entityId);
  const recordsRaw = inputs[key] ?? [];
  const records = recordsRaw.map((record) => ({
    timestampMs: record.timestampMs,
    inputState: record.inputState,
    decoded: decodeInputState(record.inputState),
  }));
  const total = records.length;
  const metrics = [];
  const add = (id, metric, value, method, interpretation) =>
    metrics.push({ id, metric, value, method, interpretation });

  if (total === 0) {
    return {
      schema: HABIT_FINGERPRINT_SCHEMA,
      entityId,
      generatedAt: nowIso,
      sampleCount: 0,
      observations: [],
      boundary: "No recorded input samples exist for this participant; nothing is inferred.",
    };
  }

  const dodges = records.filter((r) => r.decoded.dodgeDash);
  const jumps = records.filter((r) => r.decoded.jump);
  const lights = records.filter((r) => r.decoded.lightAttack);
  const heavies = records.filter((r) => r.decoded.heavyAttack);
  const neutrals = records.filter((r) => r.inputState === 0);

  const durationMs = replay?.metadata?.lengthMs ?? null;
  const minutes = durationMs
    ? durationMs / 60_000
    : Math.max((records[records.length - 1].timestampMs - records[0].timestampMs) / 60_000, 0.01);

  const bursts = dodgeBurstGroups(records);
  const burstSizes = new Map();
  for (const group of bursts) burstSizes.set(group.length, (burstSizes.get(group.length) ?? 0) + 1);
  add("fp-dodge-tempo", "Dodge activations per minute",
    Number((dodges.length / minutes).toFixed(3)),
    `count of dodgeDash flag activations / match minutes (${dodges.length} activations)`,
    "Dodge tempo describes how often the dodge input fires; it says nothing about whether dodges succeeded.");
  if (burstSizes.size) {
    const largest = Math.max(...burstSizes.keys());
    add("fp-dodge-bursts", "Largest dodge burst within a 2.0 s window", largest,
      "grouping consecutive dodge activations within 2000 ms and taking the maximum group size",
      "Successive dodges inside one short window read as panic-dodge habits in the recorded inputs.");
  }

  const left = records.filter((r) => r.decoded.moveLeft && !r.decoded.moveRight).length;
  const right = records.filter((r) => r.decoded.moveRight && !r.decoded.moveLeft).length;
  const moves = left + right;
  add("fp-move-balance", "Left-movement share of directional holds",
    moves ? Number((left / moves).toFixed(4)) : null,
    `moveLeft holds / (moveLeft + moveRight holds) = ${left}/${moves}`,
    "A strong left/right imbalance is a recorded directional habit; it is not a positional statement.");

  const attacks = lights.length + heavies.length;
  add("fp-attack-mix", "Heavy-attack share of attack inputs",
    attacks ? Number((heavies.length / attacks).toFixed(4)) : null,
    `heavyAttack presses / (lightAttack + heavyAttack presses) = ${heavies.length}/${attacks}`,
    "Attack mix is a recorded input habit; nothing here claims any attack connected.");

  add("fp-jump-tempo", "Jump activations per minute",
    Number((jumps.length / minutes).toFixed(3)),
    `count of jump flag activations / match minutes (${jumps.length} activations)`,
    "Jump tempo supports aerial-habit discussions; position (on/off stage) is not in the data.");

  add("fp-neutral-share", "Neutral (no-input) sample share",
    Number((neutrals.length / total).toFixed(4)),
    `samples with inputState == 0 / total samples = ${neutrals.length}/${total}`,
    "Neutral share is a pacing observation about the recorded input stream.");

  const pauses = [];
  for (let i = 1; i < records.length; i++) {
    if (records[i].decoded.dodgeDash && records[i - 1].decoded.dodgeDash) {
      pauses.push(records[i].timestampMs - records[i - 1].timestampMs);
    }
  }
  if (pauses.length) {
    const mean = pauses.reduce((sum, value) => sum + value, 0) / pauses.length;
    const variance = pauses.reduce((sum, value) => sum + (value - mean) ** 2, 0) / pauses.length;
    add("fp-dodge-pause-variance", "Variance of gaps between consecutive dodge activations (ms^2)",
      Number(variance.toFixed(1)),
      "population variance of inter-dodge gaps across consecutive dodge activations",
      "Low gap variance suggests metronomic dodge timing; high variance suggests varied timing. Timing only — never outcomes.");
  }

  const ownDeaths = (replay?.deaths ?? []).filter((death) => death.entityId === entityId).map((death) => death.timestampMs);
  const panicScores = [];
  for (const koMs of ownDeaths) {
    const window = records.filter((r) => koMs < r.timestampMs <= koMs + POST_KO_WINDOW_MS);
    if (!window.length) continue;
    const span = Math.max(window[window.length - 1].timestampMs - window[0].timestampMs, 250);
    panicScores.push({ koMs, inputsPerSecond: Number((window.length / (span / 1000)).toFixed(3)), samples: window.length });
  }
  if (panicScores.length) {
    const worst = panicScores.reduce((a, b) => (b.inputsPerSecond > a.inputsPerSecond ? b : a));
    add("fp-post-ko-panic", "Highest post-KO input rate within 4 s of a recorded KO",
      worst.inputsPerSecond,
      `inputs/second across the 4000 ms window after the KO at ${worst.koMs} ms (${worst.samples} samples)`,
      "Post-KO input bursts describe button behaviour after death, not anything that happened in-game.");
  }

  const followUps = new Map();
  for (let index = 0; index < records.length; index++) {
    if (!records[index].decoded.dodgeDash) continue;
    let counted = false;
    for (let follower = index + 1; follower < records.length; follower++) {
      if (records[follower].timestampMs - records[index].timestampMs > FOLLOW_UP_WINDOW_MS) break;
      for (const flag of ["lightAttack", "heavyAttack", "jump", "dodgeDash"]) {
        if (records[follower].decoded[flag]) {
          followUps.set(flag, (followUps.get(flag) ?? 0) + 1);
          counted = true;
          break;
        }
      }
      if (counted) break;
    }
    if (!counted) followUps.set("none", (followUps.get("none") ?? 0) + 1);
  }
  const entropy = shannonEntropy(followUps);
  if (entropy !== null) {
    add("fp-post-dodge-variety", "Shannon entropy of the first follow-up input after a dodge",
      entropy,
      "entropy over the next distinct input flag within 1500 ms after each dodge activation",
      "Variety of what follows a dodge is a recorded-input habit; it is not a dodge-direction claim (direction is not in the data).");
  }

  return {
    schema: HABIT_FINGERPRINT_SCHEMA,
    entityId,
    generatedAt: nowIso,
    sampleCount: total,
    observations: metrics,
    boundary: "Every metric above is computed from recorded input-state flags and KO timestamps only. The replay contains no positions, hitboxes, damage or confirmed hits; none is inferred here.",
  };
}

/** Fold a fingerprint into player-model observations for the adaptive coach. */
export function fingerprintToObservations(fingerprint, sourceRef) {
  const keyMap = {
    "fp-dodge-tempo": "dodge-tempo",
    "fp-dodge-bursts": "dodge-burst",
    "fp-post-dodge-variety": "post-dodge-variety",
    "fp-move-balance": "move-balance",
    "fp-attack-mix": "attack-mix",
    "fp-jump-tempo": "jump-tempo",
    "fp-neutral-share": "neutral-share",
    "fp-post-ko-panic": "post-ko-panic",
  };
  return (fingerprint?.observations ?? [])
    .filter((observation) => keyMap[observation.id] && Number.isFinite(Number(observation.value)))
    .map((observation) => ({
      key: keyMap[observation.id],
      value: Number(observation.value),
      sampleCount: 1,
      method: observation.method,
      sourceRef,
      recordedAt: fingerprint.generatedAt,
    }));
}
