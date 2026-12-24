export const MOVEMENT_SIMULATOR_STORAGE_KEY = "forge.movement-simulator.v1";
export const SIMULATION_HZ = 60;
export const WORLD = Object.freeze({ width: 1120, height: 520, groundY: 440, left: 76, right: 1044, bottom: 520 });
export const DEFAULT_STAGE_ID = "forge-training-grid";

// Published per-Legend standard, Super and Challenge Stance stats.
// Stat order: Strength, Dexterity, Defense, Speed. Stance values are reference data,
// not a conversion formula for the movement sandbox's physics constants.
export const MOVEMENT_LEGENDS = Object.freeze([
  {
    id: "hattori", name: "Hattori",
    stanceUnlocks: { base: 0, strength: 4, dexterity: 6, defense: 3, speed: 8, "super-strength": 13, "super-dexterity": 15, "super-defense": 11, "super-speed": 17, challenge: 40 },
    stances: {
      base: { strength: 4, dexterity: 6, defense: 4, speed: 8 },
      strength: { strength: 5, dexterity: 6, defense: 3, speed: 8 },
      dexterity: { strength: 3, dexterity: 7, defense: 4, speed: 8 },
      defense: { strength: 4, dexterity: 6, defense: 5, speed: 7 },
      speed: { strength: 4, dexterity: 5, defense: 4, speed: 9 },
      "super-strength": { strength: 6, dexterity: 6, defense: 3, speed: 7 },
      "super-dexterity": { strength: 4, dexterity: 8, defense: 4, speed: 6 },
      "super-defense": { strength: 4, dexterity: 5, defense: 6, speed: 7 },
      "super-speed": { strength: 3, dexterity: 5, defense: 4, speed: 10 },
      challenge: { strength: 2, dexterity: 4, defense: 2, speed: 6 }
    }
  },
  {
    id: "yumiko", name: "Yumiko",
    stanceUnlocks: { base: 0, strength: 3, dexterity: 8, defense: 4, speed: 6, "super-strength": 11, "super-dexterity": 17, "super-defense": 13, "super-speed": 15, challenge: 40 },
    stances: {
      base: { strength: 4, dexterity: 7, defense: 4, speed: 7 },
      strength: { strength: 5, dexterity: 6, defense: 4, speed: 7 },
      dexterity: { strength: 4, dexterity: 8, defense: 4, speed: 6 },
      defense: { strength: 3, dexterity: 7, defense: 5, speed: 7 },
      speed: { strength: 4, dexterity: 6, defense: 4, speed: 8 },
      "super-strength": { strength: 6, dexterity: 6, defense: 4, speed: 6 },
      "super-dexterity": { strength: 4, dexterity: 9, defense: 3, speed: 6 },
      "super-defense": { strength: 3, dexterity: 6, defense: 6, speed: 7 },
      "super-speed": { strength: 3, dexterity: 7, defense: 3, speed: 9 },
      challenge: { strength: 2, dexterity: 5, defense: 2, speed: 5 }
    }
  },
  {
    id: "petra", name: "Petra",
    stanceUnlocks: { base: 0, strength: 8, dexterity: 3, defense: 6, speed: 4, "super-strength": 17, "super-dexterity": 11, "super-defense": 15, "super-speed": 13, challenge: 40 },
    stances: {
      base: { strength: 8, dexterity: 4, defense: 4, speed: 6 },
      strength: { strength: 9, dexterity: 4, defense: 3, speed: 6 },
      dexterity: { strength: 7, dexterity: 5, defense: 4, speed: 6 },
      defense: { strength: 8, dexterity: 4, defense: 5, speed: 5 },
      speed: { strength: 8, dexterity: 3, defense: 4, speed: 7 },
      "super-strength": { strength: 10, dexterity: 4, defense: 3, speed: 5 },
      "super-dexterity": { strength: 6, dexterity: 6, defense: 4, speed: 6 },
      "super-defense": { strength: 8, dexterity: 3, defense: 6, speed: 5 },
      "super-speed": { strength: 7, dexterity: 3, defense: 4, speed: 8 },
      challenge: { strength: 6, dexterity: 2, defense: 2, speed: 4 }
    }
  }
]);

export const MOVEMENT_STANCES = Object.freeze([
  { id: "base", label: "Base stance", category: "Standard", description: "Use the Legend's listed base attributes." },
  { id: "strength", label: "Strength stance", category: "Standard", description: "The Legend-specific standard Strength trade-off." },
  { id: "dexterity", label: "Dexterity stance", category: "Standard", description: "The Legend-specific standard Dexterity trade-off." },
  { id: "defense", label: "Defense stance", category: "Standard", description: "The Legend-specific standard Defense trade-off." },
  { id: "speed", label: "Speed stance", category: "Standard", description: "The Legend-specific standard Speed trade-off." },
  { id: "super-strength", label: "Super Strength", category: "Super Stance", description: "Official Legend-specific Super Strength configuration (+2 Strength)." },
  { id: "super-dexterity", label: "Super Dexterity", category: "Super Stance", description: "Official Legend-specific Super Dexterity configuration (+2 Dexterity)." },
  { id: "super-defense", label: "Super Defense", category: "Super Stance", description: "Official Legend-specific Super Defense configuration (+2 Defense)." },
  { id: "super-speed", label: "Super Speed", category: "Super Stance", description: "Official Legend-specific Super Speed configuration (+2 Speed)." },
  { id: "challenge", label: "Challenge Stance", category: "Challenge", description: "Level-40 Challenge Stance: −2 from every stat; cosmetic challenge choice, not a competitive stat upgrade." }
]);

export function getLegendMovementReference(legendId = "hattori", stanceId = "base") {
  const legend = MOVEMENT_LEGENDS.find((item) => item.id === legendId) ?? MOVEMENT_LEGENDS[0];
  const stance = MOVEMENT_STANCES.find((item) => item.id === stanceId) ?? MOVEMENT_STANCES[0];
  const stats = legend.stances[stance.id] ?? legend.stances.base;
  return {
    id: legend.id,
    name: legend.name,
    stanceId: stance.id,
    stanceLabel: stance.label,
    stanceCategory: stance.category,
    stanceDescription: stance.description,
    unlockLevel: legend.stanceUnlocks[stance.id] ?? 0,
    ...stats,
    calibrationKey: `${legend.id}:${stance.id}`
  };
}

// Stance-derived study physics (v9.1.0) — closes the KNOWN_LIMITATIONS note
// "per-legend physics are not derived from stance stats". A documented,
// deterministic LINEAR mapping from the published stance stat table (see
// MOVEMENT_LEGENDS above) to the sandbox's own movement constants, so you can
// FEEL relative differences between stances.
//
// Honesty contracts (test-enforced):
//   - The mapping is a Forge study approximation. The real game does not
//     publish per-stat movement constants, so no game-accuracy claim is made.
//   - Baseline stat is 6 (midpoint of the published 2–10 range): a 6 stat
//     contributes exactly zero delta — the base sandbox values stand.
//   - Strength is deliberately NOT mapped: in the real game Strength affects
//     damage, not movement, and inventing a movement coupling would teach a
//     false mechanic. It is reported as unused instead.
//   - Output is normalized through normalizeMovementPhysics and stays inside
//     the sandbox's validated ranges.
export const STANCE_DERIVATION_BASELINE_STAT = 6;

export function deriveStancePhysics(reference = getLegendMovementReference(), basePhysics = DEFAULT_MOVEMENT_PHYSICS) {
  const base = normalizeMovementPhysics(basePhysics);
  const stats = {
    strength: Number(reference?.strength ?? STANCE_DERIVATION_BASELINE_STAT),
    dexterity: Number(reference?.dexterity ?? STANCE_DERIVATION_BASELINE_STAT),
    defense: Number(reference?.defense ?? STANCE_DERIVATION_BASELINE_STAT),
    speed: Number(reference?.speed ?? STANCE_DERIVATION_BASELINE_STAT),
  };
  const d = (stat) => stat - STANCE_DERIVATION_BASELINE_STAT;
  const next = {
    ...base,
    maxRunSpeed: base.maxRunSpeed + d(stats.speed) * 0.18,
    airAcceleration: base.airAcceleration + d(stats.speed) * 0.012,
    groundAcceleration: base.groundAcceleration + d(stats.speed) * 0.02,
    dashBoostMultiplier: base.dashBoostMultiplier + d(stats.dexterity) * 0.02,
    gravity: base.gravity + d(stats.defense) * -0.012,
    maxFallSpeed: base.maxFallSpeed + d(stats.defense) * -0.18,
  };
  const physics = normalizeMovementPhysics(next);
  const mapping = [
    `speed ${stats.speed} (Δ${d(stats.speed)}): maxRunSpeed ${fmt(base.maxRunSpeed)}→${fmt(physics.maxRunSpeed)}, airAcceleration ${fmt(base.airAcceleration)}→${fmt(physics.airAcceleration)}, groundAcceleration ${fmt(base.groundAcceleration)}→${fmt(physics.groundAcceleration)}`,
    `dexterity ${stats.dexterity} (Δ${d(stats.dexterity)}): dashBoostMultiplier ${fmt(base.dashBoostMultiplier)}→${fmt(physics.dashBoostMultiplier)}`,
    `defense ${stats.defense} (Δ${d(stats.defense)}): gravity ${fmt(base.gravity)}→${fmt(physics.gravity)}, maxFallSpeed ${fmt(base.maxFallSpeed)}→${fmt(physics.maxFallSpeed)}`,
    `strength ${stats.strength}: not mapped — in the real game Strength affects damage, not movement; no coupling is invented`,
  ];
  return {
    physics,
    mapping,
    note: "Stance-derived study mode: a documented linear Forge mapping from the published stance stat table to the sandbox's own constants. Feel the relative differences; the real game's per-stat movement constants are not published, so this is an approximation, not game telemetry.",
  };
}

function fmt(value) {
  return (Math.round(value * 1000) / 1000).toFixed(3);
}

// Values are initial sandbox estimates. Do not present them as Brawlhalla engine constants.
export const DEFAULT_MOVEMENT_PHYSICS = Object.freeze({
  groundAcceleration: 0.58,
  airAcceleration: 0.31,
  maxRunSpeed: 6.2,
  groundFriction: 0.76,
  airDrag: 0.992,
  gravity: 0.43,
  jumpImpulse: 9.4,
  maxFallSpeed: 10.8,
  fastFallGravity: 0.68,
  fastFallMaxSpeed: 13.2,
  fastFallDelayFrames: 8,
  dashBoostMultiplier: 1.35,
  dashJumpCarryMultiplier: 1.08,
  dashJumpCarryFrames: 9,
  aerialJumps: 2
});

export const MOVEMENT_PRESETS = [
  { id: "baseline", label: "Calibration baseline", description: "Initial movement-only profile. Tune against your own in-game observations.", physics: { ...DEFAULT_MOVEMENT_PHYSICS } },
  { id: "low-gravity", label: "Lower-gravity study", description: "An intentionally altered profile for comparing jump arcs.", physics: { ...DEFAULT_MOVEMENT_PHYSICS, gravity: 0.34, fastFallGravity: 0.57 } },
  { id: "high-air-control", label: "Higher air-control study", description: "An intentionally altered profile for comparing lateral control in the air.", physics: { ...DEFAULT_MOVEMENT_PHYSICS, airAcceleration: 0.43 } }
];

export const MOVEMENT_SCENARIOS = [
  { id: "free", label: "Free movement", description: "Explore the stage and review speed, airtime and landing consistency." },
  { id: "platform-tour", label: "Platform circuit", description: "Land on the available elevated checkpoints in sequence, then return to the main platform." },
  { id: "precision-landing", label: "Precision landing", description: "Land inside the centre target zone on the main platform." },
  { id: "recovery-route", label: "Stage return", description: "Start beyond the main platform edge and use movement and jumps to return safely." },
  { id: "wall-return", label: "Wall return", description: "Use the side wall to reset your aerial jumps, then jump away and return to the stage." }
];

const mainPlatform = Object.freeze({ id: "main", x: 76, y: 440, width: 968, height: 30, kind: "solid" });

// Stage geometry is an original, simplified collision-layout study based on public map descriptions.
// It is not extracted from Brawlhalla assets or collision files.
export const MOVEMENT_STAGES = Object.freeze([
  { id: "forge-training-grid", label: "Forge Training Grid", size: "Custom", description: "Original calibration grid with three raised platforms.", checkpointOrder: ["left", "upper", "right", "main"] },
  { id: "brawlhaven-small", label: "Brawlhaven · Small", size: "Small", description: "Abstracted as a single flat main platform.", checkpointOrder: ["main"] },
  { id: "brawlhaven-standard", label: "Brawlhaven · Standard", size: "Standard", description: "Abstract side platforms and a thin upper centre platform.", checkpointOrder: ["left", "right", "center", "main"] },
  { id: "great-hall-small", label: "The Great Hall · Small", size: "Small", description: "Main platform with two side soft platforms and a longer central soft platform.", checkpointOrder: ["left", "center", "right", "main"] },
  { id: "great-hall-standard", label: "The Great Hall · Standard", size: "Standard", description: "Longer main stage with a longer, higher central soft platform.", checkpointOrder: ["left", "center", "right", "main"] },
  { id: "mammoth-fortress-small", label: "Mammoth Fortress · Small", size: "Small", description: "Flat main stage and one abstract moving soft platform with four waypoints; 21-second holds and one-second transitions are Forge approximations.", checkpointOrder: ["moving", "main"] }
]);

const STATIC_STAGE_PLATFORMS = Object.freeze({
  "forge-training-grid": [
    mainPlatform,
    { id: "left", x: 208, y: 336, width: 214, height: 16, kind: "soft" },
    { id: "right", x: 698, y: 300, width: 210, height: 16, kind: "soft" },
    { id: "upper", x: 454, y: 205, width: 212, height: 16, kind: "soft" }
  ],
  "brawlhaven-small": [mainPlatform],
  "brawlhaven-standard": [
    mainPlatform,
    { id: "left", x: 150, y: 306, width: 190, height: 18, kind: "soft" },
    { id: "right", x: 780, y: 306, width: 190, height: 18, kind: "soft" },
    { id: "center", x: 432, y: 226, width: 256, height: 12, kind: "soft" }
  ],
  "great-hall-small": [
    mainPlatform,
    { id: "left", x: 164, y: 330, width: 190, height: 16, kind: "soft" },
    { id: "center", x: 405, y: 282, width: 310, height: 16, kind: "soft" },
    { id: "right", x: 766, y: 330, width: 190, height: 16, kind: "soft" }
  ],
  "great-hall-standard": [
    { ...mainPlatform, x: 44, width: 1032 },
    { id: "left", x: 154, y: 332, width: 218, height: 16, kind: "soft" },
    { id: "center", x: 360, y: 248, width: 400, height: 16, kind: "soft" },
    { id: "right", x: 748, y: 332, width: 218, height: 16, kind: "soft" }
  ]
});

const MAMMOTH_WAYPOINTS = Object.freeze([
  { x: -34, y: 272 },
  { x: 446, y: 256 },
  { x: 1000, y: 272 },
  { x: 690, y: 164 }
]);
const MAMMOTH_DWELL_FRAMES = 21 * SIMULATION_HZ;
const MAMMOTH_TRANSITION_FRAMES = SIMULATION_HZ; // A Forge interpolation assumption, not a verified game timing.

function mammothPlatformAt(frame = 0) {
  const phaseFrames = MAMMOTH_DWELL_FRAMES + MAMMOTH_TRANSITION_FRAMES;
  const cycle = phaseFrames * MAMMOTH_WAYPOINTS.length;
  const within = ((Math.max(0, Math.floor(frame)) % cycle) + cycle) % cycle;
  const phase = Math.floor(within / phaseFrames);
  const localFrame = within % phaseFrames;
  const from = MAMMOTH_WAYPOINTS[phase];
  const to = MAMMOTH_WAYPOINTS[(phase + 1) % MAMMOTH_WAYPOINTS.length];
  const progress = localFrame < MAMMOTH_DWELL_FRAMES ? 0 : (localFrame - MAMMOTH_DWELL_FRAMES) / MAMMOTH_TRANSITION_FRAMES;
  return {
    id: "moving", x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress, width: 190, height: 16, kind: "soft", moving: true
  };
}

export function getStagePlatforms(stageId = DEFAULT_STAGE_ID, frame = 0) {
  if (stageId === "mammoth-fortress-small") return [mainPlatform, mammothPlatformAt(frame)];
  return (STATIC_STAGE_PLATFORMS[stageId] ?? STATIC_STAGE_PLATFORMS[DEFAULT_STAGE_ID]).map((platform) => ({ ...platform }));
}

export function getStageCheckpointOrder(stageId = DEFAULT_STAGE_ID) {
  return [...(MOVEMENT_STAGES.find((stage) => stage.id === stageId)?.checkpointOrder ?? MOVEMENT_STAGES[0].checkpointOrder)];
}

export const PLATFORMS = Object.freeze(getStagePlatforms(DEFAULT_STAGE_ID, 0));

export function normalizeMovementPhysics(value = {}) {
  const source = value && typeof value === "object" ? value : {};
  const number = (key, fallback, min, max) => {
    const candidate = Number(source[key]);
    return Number.isFinite(candidate) ? Math.max(min, Math.min(max, candidate)) : fallback;
  };
  return {
    groundAcceleration: number("groundAcceleration", DEFAULT_MOVEMENT_PHYSICS.groundAcceleration, 0.05, 1.5),
    airAcceleration: number("airAcceleration", DEFAULT_MOVEMENT_PHYSICS.airAcceleration, 0.02, 1.2),
    maxRunSpeed: number("maxRunSpeed", DEFAULT_MOVEMENT_PHYSICS.maxRunSpeed, 1, 12),
    groundFriction: number("groundFriction", DEFAULT_MOVEMENT_PHYSICS.groundFriction, 0.4, 0.98),
    airDrag: number("airDrag", DEFAULT_MOVEMENT_PHYSICS.airDrag, 0.9, 1),
    gravity: number("gravity", DEFAULT_MOVEMENT_PHYSICS.gravity, 0.1, 1.2),
    jumpImpulse: number("jumpImpulse", DEFAULT_MOVEMENT_PHYSICS.jumpImpulse, 3, 16),
    maxFallSpeed: number("maxFallSpeed", DEFAULT_MOVEMENT_PHYSICS.maxFallSpeed, 3, 18),
    fastFallGravity: number("fastFallGravity", DEFAULT_MOVEMENT_PHYSICS.fastFallGravity, 0.1, 1.8),
    fastFallMaxSpeed: number("fastFallMaxSpeed", DEFAULT_MOVEMENT_PHYSICS.fastFallMaxSpeed, 3, 22),
    fastFallDelayFrames: Math.round(number("fastFallDelayFrames", DEFAULT_MOVEMENT_PHYSICS.fastFallDelayFrames, 0, 30)),
    dashBoostMultiplier: number("dashBoostMultiplier", DEFAULT_MOVEMENT_PHYSICS.dashBoostMultiplier, 1, 2),
    dashJumpCarryMultiplier: number("dashJumpCarryMultiplier", DEFAULT_MOVEMENT_PHYSICS.dashJumpCarryMultiplier, 1, 1.5),
    dashJumpCarryFrames: Math.round(number("dashJumpCarryFrames", DEFAULT_MOVEMENT_PHYSICS.dashJumpCarryFrames, 0, 18)),
    aerialJumps: 2
  };
}

function spawnPoint(scenario = "free") {
  if (scenario === "precision-landing") return { x: 330, y: WORLD.groundY - 44 };
  if (scenario === "recovery-route") return { x: 18, y: 300 };
  if (scenario === "wall-return") return { x: WORLD.left - 42, y: 292 };
  return { x: 540, y: WORLD.groundY - 44 };
}

function isAirborneScenario(scenario) {
  return scenario === "recovery-route" || scenario === "wall-return";
}

export function createMovementState(scenario = "free", options = {}) {
  const spawn = spawnPoint(scenario);
  const stageId = MOVEMENT_STAGES.some((stage) => stage.id === options.stageId) ? options.stageId : DEFAULT_STAGE_ID;
  const legend = getLegendMovementReference(options.legendId, options.stanceId);
  const checkpointOrder = getStageCheckpointOrder(stageId);
  return {
    frame: 0, scenario, stageId,
    legend: { id: legend.id, name: legend.name, stanceId: legend.stanceId, strength: legend.strength, dexterity: legend.dexterity, defense: legend.defense, speed: legend.speed },
    player: {
      x: spawn.x, y: spawn.y, width: 28, height: 44, vx: 0, vy: 0,
      grounded: !isAirborneScenario(scenario), airJumpsRemaining: DEFAULT_MOVEMENT_PHYSICS.aerialJumps,
      framesSinceJump: 0, facing: 1, previousJump: false, previousDown: false, previousDash: false,
      previousAttack: false, previousDodge: false,
      dashJumpWindowFrames: 0, dashCarryFrames: 0, dropThroughFrames: 0,
      swingFrames: 0, swingResolved: false, swingCooldown: 0,
      spotDodgeFrames: 0, dodgeWindowFrames: 0
    },
    metrics: { jumps: 0, airJumps: 0, wallJumps: 0, dashes: 0, dashJumps: 0, landings: 0, falls: 0, airFrames: 0, maxSpeed: 0, maxHeight: 0, distance: 0, precisionLandings: 0, lastPrecisionError: null, dodges: 0, gravityCancels: 0, chaseDodges: 0, ledgeCancels: 0, attacks: 0, attackHits: 0 },
    lastLandingPlatformId: null,
    circuit: { next: 0, completed: 0, missed: 0, order: checkpointOrder, total: checkpointOrder.length },
    trail: [], lastEvent: "Ready"
  };
}

export function resetMovementState(stateOrScenario = "free", options = {}) {
  if (typeof stateOrScenario === "string") return createMovementState(stateOrScenario, options);
  const state = stateOrScenario ?? {};
  return createMovementState(state.scenario ?? "free", {
    stageId: state.stageId, legendId: state.legend?.id, stanceId: state.legend?.stanceId
  });
}

function intersectsHorizontal(player, platform) {
  return player.x + player.width > platform.x && player.x < platform.x + platform.width;
}

function getSupportingPlatform(player, platforms) {
  const bottom = player.y + player.height;
  return platforms.find((platform) => Math.abs(bottom - platform.y) < 1.5 && intersectsHorizontal(player, platform)) ?? null;
}

export function stepMovementFrame(previousState, input = {}, rawPhysics = DEFAULT_MOVEMENT_PHYSICS, options = {}) {
  const state = structuredClone(previousState);
  const physics = normalizeMovementPhysics(rawPhysics);
  const stageId = MOVEMENT_STAGES.some((stage) => stage.id === (options.stageId ?? state.stageId)) ? (options.stageId ?? state.stageId) : DEFAULT_STAGE_ID;
  state.stageId = stageId;
  const currentPlatforms = getStagePlatforms(stageId, state.frame);
  const nextPlatforms = getStagePlatforms(stageId, state.frame + 1);
  const player = state.player;
  const left = Boolean(input.left);
  const right = Boolean(input.right);
  const down = Boolean(input.down);
  const jump = Boolean(input.jump);
  const dash = Boolean(input.dash);
  const attack = Boolean(input.attack);
  const dodge = Boolean(input.dodge);
  const jumpPressed = jump && !player.previousJump;
  const dashPressed = dash && !player.previousDash;
  const attackPressed = attack && !player.previousAttack;
  const dodgePressed = dodge && !player.previousDodge;
  let dashJumpTriggered = false;
  const downPressed = down && !player.previousDown;
  const direction = Number(right) - Number(left);
  const wasGrounded = player.grounded;
  const facingBeforeInput = player.facing;
  const oldX = player.x;
  const oldY = player.y;
  const oldBottom = player.y + player.height;
  const leftBoundary = WORLD.left - 42;
  const rightBoundary = WORLD.right - player.width + 42;
  const touchingWall = player.x <= leftBoundary + 0.5 ? "left" : player.x >= rightBoundary - 0.5 ? "right" : null;

  // Carry a grounded player along the abstract moving platform while it transitions.
  if (wasGrounded) {
    const supportBefore = getSupportingPlatform(player, currentPlatforms);
    if (supportBefore?.moving) {
      const supportAfter = nextPlatforms.find((platform) => platform.id === supportBefore.id);
      if (supportAfter) {
        player.x += supportAfter.x - supportBefore.x;
        player.y += supportAfter.y - supportBefore.y;
      }
    }
  }
  // Moving-platform carry is stage motion, not player-authored horizontal travel.
  const movementStartX = player.x;

  const standingOnSoftPlatform = wasGrounded && currentPlatforms.some((platform) => platform.kind === "soft" &&
    Math.abs(oldBottom - platform.y) < 1.5 && player.x + player.width > platform.x && player.x < platform.x + platform.width);
  // v13.0.0 Training Room player tools. Attack/dodge windows and the
  // gravity-cancel, chase-dodge and ledge-cancel counters are Forge simulator
  // calibrations for habit practice — not extracted game frame data.
  if (attackPressed && player.swingCooldown === 0) {
    player.swingFrames = 14;
    player.swingResolved = false;
    player.swingCooldown = 24;
    state.metrics.attacks++;
    state.lastEvent = "Attack swing";
  }
  if (player.swingCooldown > 0) player.swingCooldown--;
  if (player.swingFrames > 0) player.swingFrames--;
  const wasDodging = player.spotDodgeFrames > 0;
  if (dodgePressed && player.grounded && !wasDodging) {
    player.spotDodgeFrames = 14;
    player.dodgeWindowFrames = 20;
    state.metrics.dodges++;
    if (player.dashJumpWindowFrames > 0) {
      // Chase dodge: dodging within the dash window keeps forward momentum.
      state.metrics.chaseDodges++;
      state.lastEvent = "Chase dodge (speed kept)";
    } else {
      state.lastEvent = "Spot dodge";
    }
  }
  if (player.spotDodgeFrames > 0) {
    player.spotDodgeFrames--;
    player.vx *= player.spotDodgeFrames > 4 ? 0.7 : physics.groundFriction;
  }
  if (player.dodgeWindowFrames > 0) player.dodgeWindowFrames--;

  const dropThrough = jumpPressed && down && standingOnSoftPlatform;
  if (dropThrough) {
    player.y += 3;
    player.grounded = false;
    player.dropThroughFrames = 12;
    player.vy = 1.2;
    state.lastEvent = "Dropped through platform";
  } else if (jumpPressed && player.grounded && player.spotDodgeFrames > 0) {
    // Gravity cancel: jumping out of a grounded dodge. Forge timing study.
    player.vy = -physics.jumpImpulse;
    player.grounded = false;
    player.airJumpsRemaining = physics.aerialJumps;
    player.framesSinceJump = 0;
    player.spotDodgeFrames = 0;
    state.metrics.jumps++;
    state.metrics.gravityCancels++;
    state.lastEvent = "Gravity cancel";
  } else if (jumpPressed) {
    if (player.grounded) {
      const dashJump = player.dashJumpWindowFrames > 0;
      player.vy = -physics.jumpImpulse;
      if (dashJump) player.vx = Math.max(-physics.maxRunSpeed * physics.dashBoostMultiplier * physics.dashJumpCarryMultiplier, Math.min(physics.maxRunSpeed * physics.dashBoostMultiplier * physics.dashJumpCarryMultiplier, player.vx));
      player.grounded = false;
      player.airJumpsRemaining = physics.aerialJumps;
      player.framesSinceJump = 0;
      state.metrics.jumps++;
      if (dashJump) {
        state.metrics.dashJumps++;
        dashJumpTriggered = true;
      }
      state.lastEvent = dashJump ? "Dash jump" : "Ground jump";
      player.dashJumpWindowFrames = 0;
      if (dashJump) player.dashCarryFrames = physics.dashJumpCarryFrames;
    } else if (touchingWall) {
      player.vy = -physics.jumpImpulse;
      player.vx = (touchingWall === "left" ? 1 : -1) * physics.maxRunSpeed * 1.15;
      player.facing = touchingWall === "left" ? 1 : -1;
      player.airJumpsRemaining = physics.aerialJumps;
      player.framesSinceJump = 0;
      state.metrics.jumps++;
      state.metrics.wallJumps++;
      state.lastEvent = `Wall jump from ${touchingWall} side`;
    } else if (player.airJumpsRemaining > 0) {
      player.vy = -physics.jumpImpulse * 0.94;
      player.airJumpsRemaining--;
      player.framesSinceJump = 0;
      state.metrics.jumps++;
      state.metrics.airJumps++;
      state.lastEvent = "Aerial jump";
    }
  }

  if (downPressed && !player.grounded && !dropThrough) state.lastEvent = "Fast-fall input";
  if (direction !== 0) {
    const acceleration = player.grounded ? physics.groundAcceleration : physics.airAcceleration;
    player.vx += direction * acceleration;
    player.facing = direction;
  } else if (player.grounded) {
    player.vx *= physics.groundFriction;
    if (Math.abs(player.vx) < 0.06) player.vx = 0;
  } else {
    player.vx *= physics.airDrag;
  }
  let dashTriggered = false;
  if (dashPressed && player.grounded && direction !== 0) {
    const dashDirection = direction;
    const dashSpeed = physics.maxRunSpeed * physics.dashBoostMultiplier;
    player.vx = dashDirection * dashSpeed;
    player.facing = dashDirection;
    player.dashJumpWindowFrames = 9;
    state.metrics.dashes++;
    state.lastEvent = dashDirection === facingBeforeInput ? "Forward dash" : "Backdash";
    dashTriggered = true;
  }
  const maximumDashCarrySpeed = physics.maxRunSpeed * physics.dashBoostMultiplier * physics.dashJumpCarryMultiplier;
  const carryProgress = physics.dashJumpCarryFrames > 0 ? player.dashCarryFrames / physics.dashJumpCarryFrames : 0;
  const speedLimit = player.dashJumpWindowFrames > 0 || dashJumpTriggered
    ? maximumDashCarrySpeed
    : player.dashCarryFrames > 0
      ? physics.maxRunSpeed + ((maximumDashCarrySpeed - physics.maxRunSpeed) * carryProgress)
      : physics.maxRunSpeed;
  player.vx = Math.max(-speedLimit, Math.min(speedLimit, player.vx));

  if (!player.grounded) {
    player.framesSinceJump++;
    state.metrics.airFrames++;
    const fastFallActive = down && player.vy > 0 && player.framesSinceJump >= physics.fastFallDelayFrames;
    player.vy += fastFallActive ? physics.fastFallGravity : physics.gravity;
    player.vy = Math.min(player.vy, fastFallActive ? physics.fastFallMaxSpeed : physics.maxFallSpeed);
  } else {
    player.vy = 0;
  }

  const nextX = player.x + player.vx;
  player.x = Math.max(leftBoundary, Math.min(rightBoundary, nextX));
  if ((player.x <= leftBoundary && player.vx < 0) || (player.x >= rightBoundary && player.vx > 0)) player.vx = 0;
  player.y += player.vy;

  let landed = null;
  const newBottom = player.y + player.height;
  const frameDistance = Math.abs(player.x - movementStartX);
  if (player.dropThroughFrames > 0) player.dropThroughFrames--;
  if (!wasGrounded && player.vy >= 0 && player.dropThroughFrames === 0) {
    for (const platform of nextPlatforms) {
      const crossedTop = oldBottom <= platform.y + 1 && newBottom >= platform.y;
      if (crossedTop && intersectsHorizontal(player, platform)) {
        player.y = platform.y - player.height;
        player.vy = 0;
        player.grounded = true;
        player.airJumpsRemaining = physics.aerialJumps;
        landed = platform;
        break;
      }
    }
  }
  if (landed) {
    state.metrics.landings++;
    state.lastLandingPlatformId = landed.id;
    state.lastEvent = `Landed on ${landed.id} platform`;
    // Ledge-cancel practice: a fast landing within 46 px of the main stage
    // edge counts as an edge-slide drill. The sandbox keeps landing momentum
    // everywhere (no landing lag is modelled), so this is a habit counter.
    if (landed.id === "main" && Math.abs(player.vx) > 2) {
      const nearLeftEdge = player.x <= landed.x + 46;
      const nearRightEdge = player.x + player.width >= landed.x + landed.width - 46;
      if (nearLeftEdge || nearRightEdge) {
        state.metrics.ledgeCancels++;
        state.lastEvent = "Edge landing (ledge-cancel drill)";
      }
    }
    if (state.scenario === "platform-tour") {
      const expected = state.circuit.order[state.circuit.next];
      if (landed.id === expected) {
        state.circuit.next++;
        state.circuit.completed = Math.min(state.circuit.total, state.circuit.next);
        state.lastEvent = `Checkpoint ${state.circuit.completed}/${state.circuit.total} reached`;
      } else if (landed.id !== "main") {
        state.circuit.missed++;
      }
    }
    if (state.scenario === "precision-landing" && landed.id === "main") {
      const center = player.x + player.width / 2;
      const targetError = Math.abs(center - 560);
      state.metrics.lastPrecisionError = Math.round(targetError);
      if (targetError <= 60) {
        state.metrics.precisionLandings++;
        state.lastEvent = "Precision landing: target reached";
      } else {
        state.lastEvent = "Main platform landing";
      }
    }
  } else {
    const supported = getSupportingPlatform(player, nextPlatforms);
    if (wasGrounded && supported && !dropThrough && player.vy >= 0) {
      player.grounded = true;
      player.vy = 0;
    } else {
      player.grounded = false;
    }
  }

  if (wasGrounded && !player.grounded && state.lastEvent === "Ready") state.lastEvent = "Left platform";
  if (player.y > WORLD.height + 72) {
    state.metrics.falls++;
    const spawn = spawnPoint(state.scenario);
    player.x = spawn.x;
    player.y = spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.grounded = !isAirborneScenario(state.scenario);
    player.airJumpsRemaining = physics.aerialJumps;
    player.framesSinceJump = 0;
    player.dropThroughFrames = 0;
    state.lastEvent = "Stage reset after fall";
  }

  state.metrics.maxSpeed = Math.max(state.metrics.maxSpeed, Math.abs(player.vx));
  state.metrics.maxHeight = Math.max(state.metrics.maxHeight, WORLD.groundY - (player.y + player.height));
  state.metrics.distance += frameDistance;
  if (!dashTriggered && player.dashJumpWindowFrames > 0) player.dashJumpWindowFrames--;
  if (player.dashCarryFrames > 0) player.dashCarryFrames--;
  state.frame++;
  player.previousJump = jump;
  player.previousDown = down;
  player.previousDash = dash;
  player.previousAttack = attack;
  player.previousDodge = dodge;
  state.trail.push({ x: player.x + player.width / 2, y: player.y + player.height / 2 });
  if (state.trail.length > 90) state.trail.shift();
  return state;
}

export function getMovementSummary(state) {
  const minutes = state.frame / SIMULATION_HZ / 60;
  return {
    simulatedSeconds: Number((state.frame / SIMULATION_HZ).toFixed(1)),
    jumps: state.metrics.jumps,
    airJumps: state.metrics.airJumps,
    wallJumps: state.metrics.wallJumps,
    dashes: state.metrics.dashes,
    dashJumps: state.metrics.dashJumps,
    landings: state.metrics.landings,
    falls: state.metrics.falls,
    maxSpeed: Number(state.metrics.maxSpeed.toFixed(2)),
    maxHeight: Math.round(state.metrics.maxHeight),
    distance: Math.round(state.metrics.distance),
    circuitCheckpoints: state.circuit.completed,
    circuitTotal: state.circuit.total,
    precisionLandings: state.metrics.precisionLandings,
    lastPrecisionError: state.metrics.lastPrecisionError,
    dodges: state.metrics.dodges,
    gravityCancels: state.metrics.gravityCancels,
    chaseDodges: state.metrics.chaseDodges,
    ledgeCancels: state.metrics.ledgeCancels,
    attacks: state.metrics.attacks,
    attackHits: state.metrics.attackHits,
    lastLandingPlatformId: state.lastLandingPlatformId,
    scenario: state.scenario,
    stageId: state.stageId,
    legendId: state.legend.id,
    stanceId: state.legend.stanceId,
    legendStats: { strength: state.legend.strength, dexterity: state.legend.dexterity, defense: state.legend.defense, speed: state.legend.speed },
    minutes: Math.max(1, Math.round(minutes))
  };
}

export function loadMovementPhysics(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(MOVEMENT_SIMULATOR_STORAGE_KEY) ?? "null");
    return normalizeMovementPhysics(value);
  } catch {
    return normalizeMovementPhysics(DEFAULT_MOVEMENT_PHYSICS);
  }
}

export function saveMovementPhysics(physics, storage = globalThis.localStorage) {
  try {
    storage?.setItem(MOVEMENT_SIMULATOR_STORAGE_KEY, JSON.stringify(normalizeMovementPhysics(physics)));
    return Boolean(storage);
  } catch {
    return false;
  }
}
