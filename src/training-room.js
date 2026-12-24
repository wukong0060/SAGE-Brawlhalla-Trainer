/**
 * SAGE FORGE — Training Room (v13.0.0).
 *
 * A spawnable, configurable training dummy for the movement sandbox, modelled
 * on the bot options documented for Brawlhalla's Training Mode:
 *   - six bot difficulties (Pushover … Chosen);
 *   - four bot behaviours (Stand / Jump / Evasive / difficulty AI);
 *   - the eleven documented Dodge Reaction options
 *     (None, Random, Neutral/Spot, In, Out, Up, Down, Up-In, Up-Out,
 *      Down-In, Down-Out);
 *   - Attack Reaction (None / Attack / Random).
 *
 * HONESTY BOUNDARY (test-pinned): every constant in this module — reaction
 * delays, damage numbers, stun length, knockback, hit arcs — is a Forge
 * calibration estimate for practice inside this simulator only. None of it is
 * extracted from the game, none of it describes real Brawlhalla bot internals,
 * and none of it may be presented as game telemetry. The room trains habits
 * (spacing, reaction observation, punishment timing); it does not prove
 * anything about the real game's numbers.
 */

import { WORLD } from "./movement-simulator.js";

export const TRAINING_ROOM_STORAGE_KEY = "forge.training-room.v1";
export const TRAINING_ROOM_SCHEMA_VERSION = 1;

/** One honest sentence, rendered wherever training-room numbers appear. */
export const TRAINING_ROOM_BOUNDARY_LINE =
  "Training Room damage, stun, reaction delays and hit shapes are Forge simulator calibrations — not extracted game data.";

const SIMULATION_HZ = 60;
const MAIN_PLATFORM_Y = 440;

/** The eleven documented Dodge Reaction options, in menu order. */
export const DODGE_REACTIONS = Object.freeze([
  { id: "none", label: "None", detail: "The dummy never dodges on its own." },
  { id: "random", label: "Random", detail: "Each reaction rolls one of the directional dodge options." },
  { id: "neutral-spot", label: "Neutral/Spot", detail: "The dummy stays in place for a short invulnerable spot dodge." },
  { id: "in", label: "In", detail: "The dummy dodges toward the player." },
  { id: "out", label: "Out", detail: "The dummy dodges away from the player." },
  { id: "up", label: "Up", detail: "The dummy dodges upward with a jump." },
  { id: "down", label: "Down", detail: "The dummy dodges downward (fast drop when airborne)." },
  { id: "up-in", label: "Up-In", detail: "The dummy jumps toward the player." },
  { id: "up-out", label: "Up-Out", detail: "The dummy jumps away from the player." },
  { id: "down-in", label: "Down-In", detail: "The dummy drops in toward the player." },
  { id: "down-out", label: "Down-Out", detail: "The dummy drops away from the player." }
]);

/** Attack Reaction options (documented group; exact in-game labels vary by patch). */
export const ATTACK_REACTIONS = Object.freeze([
  { id: "none", label: "None", detail: "The dummy never attacks back." },
  { id: "attack", label: "Attack", detail: "The dummy swings when the player is in range, after its difficulty's reaction delay." },
  { id: "random", label: "Random", detail: "Each opportunity rolls against the difficulty's aggression: sometimes it swings, sometimes it holds." }
]);

/**
 * Difficulty profiles. `reactionDelay` is a [min,max] frame window rolled per
 * reaction; `aggression` (0..1) gates Random attack reactions and the
 * difficulty AI's forward pressure; `moveSpeed` scales Evasive/AI movement.
 * All six ids mirror the documented bot-difficulty ladder. The numbers are
 * Forge calibrations, not game values.
 */
export const DIFFICULTY_PROFILES = Object.freeze([
  { id: "pushover", label: "Pushover", reactionDelay: [26, 40], aggression: 0.1, moveSpeed: 0.55, note: "Slowest reactions, lowest pressure." },
  { id: "easy", label: "Easy", reactionDelay: [20, 32], aggression: 0.25, moveSpeed: 0.7, note: "Slow reactions, rarely pressures." },
  { id: "medium", label: "Medium", reactionDelay: [15, 26], aggression: 0.45, moveSpeed: 0.85, note: "Average reactions." },
  { id: "hard", label: "Hard", reactionDelay: [11, 20], aggression: 0.65, moveSpeed: 1, note: "Quick reactions, active spacing." },
  { id: "extreme", label: "Extreme", reactionDelay: [8, 15], aggression: 0.82, moveSpeed: 1.12, note: "Very quick reactions." },
  { id: "chosen", label: "Chosen", reactionDelay: [6, 12], aggression: 0.95, moveSpeed: 1.2, note: "Fastest named setting." }
]);

export const DUMMY_BEHAVIOURS = Object.freeze([
  { id: "stand", label: "Stand", detail: "Keep the dummy still as a reference target." },
  { id: "jump", label: "Jump", detail: "The dummy jumps on a steady interval." },
  { id: "evasive", label: "Evasive", detail: "The dummy keeps distance and moves away when threatened." },
  { id: "bot-ai", label: "Difficulty AI", detail: "Full behaviour mix driven by the selected difficulty profile." }
]);

/** Forge calibration constants for the dummy's body and reactions. */
export const TRAINING_ROOM_TUNING = Object.freeze({
  dummyWidth: 30,
  dummyHeight: 46,
  jumpImpulse: 9.2,
  gravity: 0.43,
  maxFallSpeed: 10.8,
  jumpIntervalFrames: [70, 150],
  threatRange: 150,
  strikeRange: 118,
  attackRange: 132,
  playerReach: 66,
  spotDodgeFrames: 13,
  spotDodgeInvulnerableFrom: 2,
  spotDodgeInvulnerableTo: 11,
  dodgeBurstSpeed: 3.1,
  dodgeDurationFrames: 12,
  dodgeCooldownFrames: 40,
  attackSwingFrames: 18,
  attackHitFrom: 6,
  attackHitTo: 11,
  attackLungeSpeed: 3.3,
  attackCooldownFrames: 55,
  playerStunFrames: 14,
  playerHitStunPerDamage: 0.12,
  baseDamage: 11,
  knockbackBase: 2.1,
  knockbackPerDamage: 0.045
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function allowedId(value, list, fallback) {
  return list.some((item) => item.id === value) ? value : fallback;
}

/** Deterministic PRNG (mulberry32) so every run is reproducible from its seed. */
export function createRoomRng(seed = 1) {
  let state = Math.floor(Number(seed) || 1) >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rollRange(rng, [min, max]) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function normalizeTrainingRoomConfig(value = {}) {
  const input = isRecord(value) ? value : {};
  const overlays = isRecord(input.overlays) ? input.overlays : {};
  const damage = Number(input.startDamage);
  return {
    schemaVersion: TRAINING_ROOM_SCHEMA_VERSION,
    dummyEnabled: input.dummyEnabled !== false,
    difficulty: allowedId(input.difficulty, DIFFICULTY_PROFILES, "medium"),
    behaviour: allowedId(input.behaviour, DUMMY_BEHAVIOURS, "bot-ai"),
    dodgeReaction: allowedId(input.dodgeReaction, DODGE_REACTIONS, "none"),
    attackReaction: allowedId(input.attackReaction, ATTACK_REACTIONS, "none"),
    startDamage: Number.isFinite(damage) ? Math.max(0, Math.min(300, Math.round(damage))) : 0,
    overlays: {
      hitbox: overlays.hitbox === true,
      hurtbox: overlays.hurtbox === true,
      stun: overlays.stun === true
    }
  };
}

export function getDifficultyProfile(difficultyId = "medium") {
  return DIFFICULTY_PROFILES.find((item) => item.id === difficultyId) ?? DIFFICULTY_PROFILES[2];
}

export function getDodgeReactionLabel(reactionId = "none") {
  return DODGE_REACTIONS.find((item) => item.id === reactionId)?.label ?? "None";
}

/** Spawn: right-of-centre on the main platform, facing the player's side. */
export function createTrainingDummy(config = {}, options = {}) {
  const normalized = normalizeTrainingRoomConfig(config);
  const profile = getDifficultyProfile(normalized.difficulty);
  const seed = Number.isFinite(options.seed) ? Math.floor(options.seed) : 1;
  const spawnX = Number.isFinite(options.spawnX) ? options.spawnX : 810;
  return {
    schemaVersion: TRAINING_ROOM_SCHEMA_VERSION,
    difficulty: normalized.difficulty,
    behaviour: normalized.behaviour,
    dodgeReaction: normalized.dodgeReaction,
    attackReaction: normalized.attackReaction,
    profile: { id: profile.id, label: profile.label, reactionDelay: [...profile.reactionDelay], aggression: profile.aggression, moveSpeed: profile.moveSpeed },
    x: spawnX, y: MAIN_PLATFORM_Y - TRAINING_ROOM_TUNING.dummyHeight,
    width: TRAINING_ROOM_TUNING.dummyWidth, height: TRAINING_ROOM_TUNING.dummyHeight,
    vx: 0, vy: 0, facing: -1, grounded: true,
    damage: normalized.startDamage,
    stunFrames: 0, invulnerableFrames: 0,
    dodgeState: null, dodgeCooldown: 0, dodgeJumpLock: 0,
    attackState: null, attackCooldown: 0, attackConsumedThisWindow: false,
    pendingReaction: null,
    jumpTimer: rollRange(createRoomRng(seed + 17), TRAINING_ROOM_TUNING.jumpIntervalFrames),
    spawn: { x: spawnX, y: MAIN_PLATFORM_Y - TRAINING_ROOM_TUNING.dummyHeight },
    seed,
    rngState: seed >>> 0,
    habits: { dodges: {}, dodgesTotal: 0, attacks: 0, jumps: 0, hitsTaken: 0, hitsLanded: 0 },
    lastEvent: "Dummy spawned"
  };
}

/** In-place deterministic rng advance: state lives on the dummy itself. */
function nextRandom(dummy) {
  dummy.rngState = (dummy.rngState + 0x6d2b79f5) >>> 0;
  let t = dummy.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function rollDelay(dummy) {
  return rollRange(() => nextRandom(dummy), dummy.profile.reactionDelay);
}

function directionToward(dummy, player) {
  return player.x + player.width / 2 >= dummy.x + dummy.width / 2 ? 1 : -1;
}

function distanceToPlayer(dummy, player) {
  const dummyCenter = dummy.x + dummy.width / 2;
  const playerCenter = player.x + player.width / 2;
  return Math.abs(dummyCenter - playerCenter);
}

function recordDodge(dummy, directionId) {
  dummy.habits.dodges[directionId] = (dummy.habits.dodges[directionId] ?? 0) + 1;
  dummy.habits.dodgesTotal++;
}

function beginDodge(dummy, reactionId, player, events) {
  const toward = directionToward(dummy, player);
  const away = -toward;
  const tuning = TRAINING_ROOM_TUNING;
  dummy.dodgeCooldown = tuning.dodgeCooldownFrames;
  dummy.dodgeState = { id: reactionId, framesLeft: tuning.dodgeDurationFrames };
  recordDodge(dummy, reactionId);
  switch (reactionId) {
    case "neutral-spot":
      dummy.invulnerableFrames = tuning.spotDodgeFrames;
      dummy.vx = 0;
      events.push("Dummy spot dodged");
      break;
    case "in":
    case "out":
      dummy.vx = (reactionId === "in" ? toward : away) * tuning.dodgeBurstSpeed * dummy.profile.moveSpeed;
      events.push(`Dummy dodged ${reactionId}`);
      break;
    case "up":
    case "up-in":
    case "up-out":
      if (dummy.grounded) {
        dummy.vy = -tuning.jumpImpulse;
        dummy.grounded = false;
        dummy.habits.jumps++;
      }
      dummy.vx = (reactionId === "up" ? 0 : reactionId === "up-in" ? toward : away) * tuning.dodgeBurstSpeed * dummy.profile.moveSpeed;
      events.push(`Dummy dodged ${reactionId}`);
      break;
    case "down":
    case "down-in":
    case "down-out":
      if (!dummy.grounded) dummy.vy = Math.max(dummy.vy, tuning.maxFallSpeed * 0.6);
      dummy.vx = (reactionId === "down" ? 0 : reactionId === "down-in" ? toward : away) * tuning.dodgeBurstSpeed * dummy.profile.moveSpeed;
      events.push(`Dummy dodged ${reactionId}`);
      break;
    default:
      break;
  }
}

function beginAttack(dummy, player, events) {
  const tuning = TRAINING_ROOM_TUNING;
  dummy.attackCooldown = tuning.attackCooldownFrames;
  dummy.attackState = { id: "swing", framesLeft: tuning.attackSwingFrames, hitDone: false };
  dummy.attackConsumedThisWindow = false;
  dummy.habits.attacks++;
  dummy.vx = directionToward(dummy, player) * tuning.attackLungeSpeed * dummy.profile.moveSpeed;
  events.push("Dummy attacked");
}

function resolvePendingReactions(dummy, player, events) {
  if (!dummy.pendingReaction) return;
  dummy.pendingReaction.framesLeft--;
  if (dummy.pendingReaction.framesLeft > 0) return;
  const kind = dummy.pendingReaction.kind;
  const reactionId = dummy.pendingReaction.reactionId;
  dummy.pendingReaction = null;
  if (kind === "dodge") beginDodge(dummy, reactionId, player, events);
  else if (kind === "attack") beginAttack(dummy, player, events);
}

function queueDodge(dummy, player) {
  let reactionId = dummy.dodgeReaction;
  if (reactionId === "random") {
    const pool = ["neutral-spot", "in", "out", "up", "down", "up-in", "up-out", "down-in", "down-out"];
    reactionId = pool[Math.floor(nextRandom(dummy) * pool.length)];
  }
  dummy.pendingReaction = { kind: "dodge", reactionId, framesLeft: rollDelay(dummy) };
  void player;
}

function queueAttack(dummy, player) {
  if (dummy.attackReaction === "random" && nextRandom(dummy) > dummy.profile.aggression) {
    dummy.attackCooldown = Math.round(TRAINING_ROOM_TUNING.attackCooldownFrames / 2);
    return;
  }
  dummy.pendingReaction = { kind: "attack", reactionId: "attack", framesLeft: rollDelay(dummy) };
  void player;
}

function stepBehaviourMovement(dummy, player, events) {
  const tuning = TRAINING_ROOM_TUNING;
  const speed = tuning.dodgeBurstSpeed * 0.62 * dummy.profile.moveSpeed;
  const distance = distanceToPlayer(dummy, player);
  const behaviour = dummy.behaviour === "bot-ai"
    ? (dummy.profile.aggression >= 0.6 ? "evasive" : (dummy.jumpTimer < 8 ? "jump" : "evasive"))
    : dummy.behaviour;
  if (behaviour === "jump") {
    dummy.jumpTimer--;
    if (dummy.jumpTimer <= 0 && dummy.grounded) {
      dummy.vy = -tuning.jumpImpulse;
      dummy.grounded = false;
      dummy.habits.jumps++;
      events.push("Dummy jumped");
      dummy.jumpTimer = rollRange(() => nextRandom(dummy), tuning.jumpIntervalFrames);
    }
    return;
  }
  if (behaviour === "evasive" || behaviour === "bot-ai") {
    const threatened = distance < tuning.threatRange;
    const highPressure = behaviour === "evasive" || nextRandom(dummy) < dummy.profile.aggression;
    if (threatened && highPressure) {
      const away = -directionToward(dummy, player);
      dummy.vx = away * speed;
      const boundaryMargin = 60;
      const nearLeft = dummy.x <= WORLD.left - 42 + boundaryMargin;
      const nearRight = dummy.x + dummy.width >= WORLD.right + 42 - boundaryMargin;
      if ((nearLeft && away < 0) || (nearRight && away > 0)) {
        // Cornered: hop back over the player instead of hugging the wall.
        if (dummy.grounded) {
          dummy.vy = -tuning.jumpImpulse;
          dummy.grounded = false;
          dummy.habits.jumps++;
        }
        dummy.vx = -away * speed;
        events.push("Dummy corner-hopped");
      }
    } else {
      dummy.vx *= 0.8;
    }
  }
}

/**
 * Player attack resolution: called by the host loop while the player's swing
 * is inside its active hit frames. Returns an event string when the swing
 * connects, otherwise null. Damage, stun and knockback are Forge calibrations.
 */
export function resolvePlayerSwing(dummy, player) {
  if (!dummy || dummy.invulnerableFrames > 0) return null;
  if (player.swingFrames <= 0 || player.swingResolved) return null;
  const tuning = TRAINING_ROOM_TUNING;
  const reachCenter = player.x + player.width / 2 + player.facing * tuning.playerReach * 0.6;
  const dummyCenter = dummy.x + dummy.width / 2;
  const facingOk = player.facing === 1 ? dummyCenter >= reachCenter - tuning.playerReach : dummyCenter <= reachCenter + tuning.playerReach;
  const verticalOk = Math.abs((player.y + player.height / 2) - (dummy.y + dummy.height / 2)) < 64;
  if (!facingOk || !verticalOk) return null;
  player.swingResolved = true;
  dummy.damage = Math.min(300, dummy.damage + tuning.baseDamage);
  dummy.stunFrames = Math.round(tuning.playerStunFrames + dummy.damage * tuning.playerHitStunPerDamage);
  dummy.dodgeState = null;
  dummy.pendingReaction = null;
  dummy.attackState = null;
  const knockback = (tuning.knockbackBase + dummy.damage * tuning.knockbackPerDamage) * player.facing;
  dummy.vx = knockback;
  if (!dummy.grounded) dummy.vy = -2.4;
  dummy.facing = -player.facing;
  dummy.habits.hitsTaken++;
  dummy.lastEvent = `Dummy hit at ${Math.round(dummy.damage)} damage`;
  return `Hit confirmed (simulator): dummy at ${Math.round(dummy.damage)} damage`;
}

/** Position Reset: back to spawn, velocities and states cleared, damage kept. */
export function applyPositionReset(dummy) {
  const reset = { ...structuredClone(dummy), x: dummy.spawn.x, y: dummy.spawn.y, vx: 0, vy: 0 };
  reset.grounded = true;
  reset.stunFrames = 0;
  reset.invulnerableFrames = 0;
  reset.dodgeState = null;
  reset.attackState = null;
  reset.pendingReaction = null;
  reset.dodgeCooldown = 0;
  reset.attackCooldown = 0;
  reset.lastEvent = "Position reset";
  return reset;
}

/** Damage Reset: damage back to zero, everything else untouched. */
export function applyDamageReset(dummy) {
  const reset = structuredClone(dummy);
  reset.damage = 0;
  reset.lastEvent = "Damage reset";
  return reset;
}

function stepDummyPhysics(dummy, player, events) {
  if (dummy.stunFrames > 0) {
    dummy.stunFrames--;
    dummy.vx *= 0.86;
  } else {
    resolvePendingReactions(dummy, player, events);
    if (dummy.dodgeCooldown > 0) dummy.dodgeCooldown--;
    if (dummy.attackCooldown > 0) dummy.attackCooldown--;
    if (dummy.invulnerableFrames > 0) dummy.invulnerableFrames--;
    if (dummy.dodgeState) {
      dummy.dodgeState.framesLeft--;
      if (dummy.dodgeState.framesLeft <= 0) dummy.dodgeState = null;
    }
    if (dummy.attackState) {
      dummy.attackState.framesLeft--;
      if (dummy.attackState.framesLeft <= 0) dummy.attackState = null;
    }
  }
  if (!dummy.grounded) dummy.vy = Math.min(dummy.vy + TRAINING_ROOM_TUNING.gravity, TRAINING_ROOM_TUNING.maxFallSpeed);
  else dummy.vy = 0;
  dummy.x += dummy.vx;
  const leftBoundary = WORLD.left - 42;
  const rightBoundary = WORLD.right + 42 - dummy.width;
  dummy.x = Math.max(leftBoundary, Math.min(rightBoundary, dummy.x));
  if ((dummy.x <= leftBoundary && dummy.vx < 0) || (dummy.x >= rightBoundary && dummy.vx > 0)) dummy.vx = 0;
  dummy.y += dummy.vy;
  const bottom = dummy.y + dummy.height;
  if (dummy.vy >= 0 && bottom >= MAIN_PLATFORM_Y && bottom - dummy.vy <= MAIN_PLATFORM_Y + 1) {
    dummy.y = MAIN_PLATFORM_Y - dummy.height;
    dummy.vy = 0;
    if (!dummy.grounded) {
      dummy.grounded = true;
      dummy.vx *= 0.5;
    }
  } else if (bottom < MAIN_PLATFORM_Y - 2) {
    dummy.grounded = false;
  }
  if (dummy.grounded) dummy.vx *= 0.82;
}

/**
 * Advance the dummy one 60 Hz frame. `player` is the movement-sandbox player
 * state (needs x/y/width/vx/swingFrames/swingResolved/facing). Returns the new
 * dummy state plus string events for the host UI.
 */
export function stepTrainingDummy(previousDummy, player, config = {}, frame = 0) {
  void config;
  const dummy = structuredClone(previousDummy);
  const events = [];
  const tuning = TRAINING_ROOM_TUNING;
  const playerSwingActive = player.swingFrames > 0 && !player.swingResolved;
  const playerClosingFast = Math.abs(player.vx) > 3.4 &&
    Math.sign(player.vx) === Math.sign(dummy.x + dummy.width / 2 - (player.x + player.width / 2));
  const distance = distanceToPlayer(dummy, player);

  if (dummy.stunFrames === 0) {
    const shouldConsiderDodge = dummy.dodgeReaction !== "none" && dummy.dodgeCooldown === 0 &&
      !dummy.pendingReaction && dummy.dodgeState === null &&
      (playerSwingActive || (playerClosingFast && distance < tuning.strikeRange));
    if (shouldConsiderDodge) queueDodge(dummy, player);
    const shouldConsiderAttack = dummy.attackReaction !== "none" && dummy.attackCooldown === 0 &&
      !dummy.pendingReaction && dummy.attackState === null &&
      distance < tuning.attackRange;
    if (shouldConsiderAttack) queueAttack(dummy, player);
    stepBehaviourMovement(dummy, player, events);
  }
  stepDummyPhysics(dummy, player, events);
  if (events.length) dummy.lastEvent = events[events.length - 1];
  void frame;
  return { dummy, events };
}

const SPACING_BANDS = Object.freeze([
  { id: "close", label: "Close (strike range)", max: 118 },
  { id: "mid", label: "Mid range", max: 260 },
  { id: "far", label: "Far / neutral", max: Infinity }
]);

export function spacingBandFor(distance) {
  return SPACING_BANDS.find((band) => distance <= band.max)?.id ?? "far";
}

/** Summarize a session: spacing distribution, player habits, dummy habits. */
export function summarizeTrainingRoom(samples, playerMetrics = {}, dummyHabits = null) {
  const list = Array.isArray(samples) ? samples.filter((sample) => Number.isFinite(sample.distance)) : [];
  const total = list.length;
  const bands = { close: 0, mid: 0, far: 0 };
  let sum = 0;
  let min = Infinity;
  for (const sample of list) {
    bands[spacingBandFor(sample.distance)]++;
    sum += sample.distance;
    min = Math.min(min, sample.distance);
  }
  const percent = (count) => total ? Math.round((count / total) * 100) : 0;
  return {
    sampledFrames: total,
    spacing: {
      bands,
      closePercent: percent(bands.close),
      midPercent: percent(bands.mid),
      farPercent: percent(bands.far),
      averageDistance: total ? Math.round(sum / total) : null,
      closestDistance: total ? Math.round(min) : null,
      bandLabels: Object.fromEntries(SPACING_BANDS.map((band) => [band.id, band.label]))
    },
    playerHabits: {
      jumpsPerMinute: playerMetrics.jumps != null ? Math.round((playerMetrics.jumps / Math.max(1, playerMetrics.minutes)) ) : null,
      dashesPerMinute: playerMetrics.dashes != null ? Math.round((playerMetrics.dashes / Math.max(1, playerMetrics.minutes))) : null,
      attacks: playerMetrics.attacks ?? null,
      attackHits: playerMetrics.attackHits ?? null,
      dodges: playerMetrics.dodges ?? null,
      gravityCancels: playerMetrics.gravityCancels ?? null,
      chaseDodges: playerMetrics.chaseDodges ?? null,
      ledgeCancels: playerMetrics.ledgeCancels ?? null
    },
    dummyHabits: dummyHabits ? { ...dummyHabits, dodges: { ...dummyHabits.dodges } } : null,
    boundary: TRAINING_ROOM_BOUNDARY_LINE
  };
}

export function describeTrainingRoom(config = {}) {
  const value = normalizeTrainingRoomConfig(config);
  const difficulty = getDifficultyProfile(value.difficulty);
  return {
    ...value,
    difficultyLabel: difficulty.label,
    difficultyNote: difficulty.note,
    dodgeLabel: getDodgeReactionLabel(value.dodgeReaction),
    behaviourLabel: DUMMY_BEHAVIOURS.find((item) => item.id === value.behaviour)?.label ?? "Difficulty AI",
    attackLabel: ATTACK_REACTIONS.find((item) => item.id === value.attackReaction)?.label ?? "None",
    boundaryLine: TRAINING_ROOM_BOUNDARY_LINE
  };
}

export function loadTrainingRoomConfig(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(TRAINING_ROOM_STORAGE_KEY);
    return raw ? normalizeTrainingRoomConfig(JSON.parse(raw)) : normalizeTrainingRoomConfig({});
  } catch {
    return normalizeTrainingRoomConfig({});
  }
}

export function saveTrainingRoomConfig(config, storage = globalThis.localStorage) {
  try {
    storage?.setItem(TRAINING_ROOM_STORAGE_KEY, JSON.stringify(normalizeTrainingRoomConfig(config)));
    return Boolean(storage);
  } catch {
    return false;
  }
}

/** Storage for the last logged session summary (Training Director feed). */
export const TRAINING_ROOM_SUMMARY_STORAGE_KEY = "forge.training-room.summary.v1";

function normalizeSummaryShorthand(record) {
  return {
    sampledFrames: Number.isFinite(record.sampledFrames) ? Math.max(0, Math.min(3600, Math.round(record.sampledFrames))) : 0,
    spacing: {
      closePercent: Number.isFinite(record.spacing?.closePercent) ? Math.max(0, Math.min(100, Math.round(record.spacing.closePercent))) : 0,
      midPercent: Number.isFinite(record.spacing?.midPercent) ? Math.max(0, Math.min(100, Math.round(record.spacing.midPercent))) : 0,
      farPercent: Number.isFinite(record.spacing?.farPercent) ? Math.max(0, Math.min(100, Math.round(record.spacing.farPercent))) : 0,
      averageDistance: Number.isFinite(record.spacing?.averageDistance) ? record.spacing.averageDistance : null,
      closestDistance: Number.isFinite(record.spacing?.closestDistance) ? record.spacing.closestDistance : null
    },
    playerHabits: {
      attacks: Number.isFinite(record.playerHabits?.attacks) ? record.playerHabits.attacks : 0,
      attackHits: Number.isFinite(record.playerHabits?.attackHits) ? record.playerHabits.attackHits : 0,
      dodges: Number.isFinite(record.playerHabits?.dodges) ? record.playerHabits.dodges : 0,
      gravityCancels: Number.isFinite(record.playerHabits?.gravityCancels) ? record.playerHabits.gravityCancels : 0,
      chaseDodges: Number.isFinite(record.playerHabits?.chaseDodges) ? record.playerHabits.chaseDodges : 0,
      ledgeCancels: Number.isFinite(record.playerHabits?.ledgeCancels) ? record.playerHabits.ledgeCancels : 0
    },
    dummyConfig: isRecord(record.dummyConfig) ? record.dummyConfig : null
  };
}

export function normalizeTrainingRoomSummary(value = {}) {
  const record = isRecord(value) ? value : {};
  const normalized = normalizeSummaryShorthand(record);
  const loggedAt = typeof record.loggedAt === "string" && !Number.isNaN(Date.parse(record.loggedAt)) ? record.loggedAt : null;
  return { ...normalized, loggedAt, boundary: TRAINING_ROOM_BOUNDARY_LINE };
}

export function saveTrainingRoomSummary(summary, storage = globalThis.localStorage) {
  try {
    storage?.setItem(TRAINING_ROOM_SUMMARY_STORAGE_KEY, JSON.stringify(normalizeTrainingRoomSummary(summary)));
    return Boolean(storage);
  } catch {
    return false;
  }
}

export function loadTrainingRoomSummary(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(TRAINING_ROOM_SUMMARY_STORAGE_KEY);
    return raw ? normalizeTrainingRoomSummary(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
