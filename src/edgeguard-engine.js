// SAGE FORGE — Edgeguard & Ledge-Control Lab engine (Blueprint D, Module 1).
// Deterministic study models for the four core ledge states, the wall-slip
// countdown, weapon edgeguard gameplans (all 15 weapons) and the two-role
// offstage gauntlet scenario generator for the 60 Hz simulator.
//
// Honesty contract (KNOWN_LIMITATIONS hard boundaries 1–3):
// - Every number here is a qualitative or community-referenced study value
//   (Tier 3 wiki per RESEARCH_SOURCES.md). No attack frame data, no damage
//   values, no positions. Constants that community sources describe only
//   directionally are recorded directionally, never invented numerically.
// - The gauntlet is a simulator scenario: its state lives in the Forge
//   sandbox and is never claimed to equal real-game telemetry.
// - Fail-closed: invalid inputs throw typed errors instead of guessing.

export const EDGEGUARD_SCHEMA = "forge.edgeguard.v1";
export const EDGEGUARD_VERSION = "1.0.0";
export const EDGEGUARD_PATCH_SCOPE = "11.00";

export const EDGEGUARD_PROVENANCE = Object.freeze({
  sourceKind: "community-referenced",
  sourceTitle: "Brawlhalla Wiki — Movement & Recovery (community-maintained)",
  sourceUrl: "https://brawlhalla.wiki.gg/wiki/Movement",
  checkedDate: "2026-11-07",
  reviewHorizonDays: 90,
  confidence: "low",
  awaitingValidation: true,
  note: "Qualitative ledge behaviour from the community wiki. Verify every read in Training Mode before trusting it in a set.",
});

// The four core ledge-escape states the community documents and trainers
// drill. Each state carries the cover families that qualitative guides
// recommend — deliberately phrased as families, not framed data.
export const LEDGE_STATES = Object.freeze([
  {
    id: "wall-stall",
    label: "Wall stall / wall-slip countdown",
    summary: "The recoverer hugs the wall and lets the wall-slip countdown burn before their jump and dodge privileges are revoked.",
    coverFamilies: ["Anti-air zoning (nLight-family coverage)", "Lingering aerial below the ledge", "Patience — make the countdown do your work"],
    riskNote: "Covering too early lets them jump behind you; covering too late loses the wall.",
  },
  {
    id: "high-double-jump",
    label: "High jump / double-jump over the ledge",
    summary: "The recoverer burns both jumps to rise over the lip and land behind or above you.",
    coverFamilies: ["Anti-air coverage (nAir family)", "Upward weapon throw", "Delayed repositioning to catch the landing"],
    riskNote: "Chasing upward past the lip is the classic reverse-edgeguard over-commit.",
  },
  {
    id: "ledge-hop-aerial",
    label: "Ledge-hop / attack from above",
    summary: "A short hop from the ledge throws an aerial at your spacing before landing back toward stage.",
    coverFamilies: ["Spacing outside burst range", "Punish the landing lag window", "Shield the lip with a grounded poke"],
    riskNote: "Button-mashing under a ledge-hop feeds them a free punish.",
  },
  {
    id: "open-side-low",
    label: "Open-side / low recovery & wall-hug",
    summary: "The recoverer swings wide and low, hugging the wall under the lip to reach the ledge from below.",
    coverFamilies: ["Weapon throw downward/forward", "dLight-family ledge poke", "Fast-fall aerial coverage"],
    riskNote: "Deep chasing below the lip trades your stock for theirs — weigh it every time.",
  },
]);

// Wall-slip countdown study model. The community wiki describes an
// exclamation-mark warning sequence before jump and dodge privileges are
// revoked on repeated wall touches; it does not publish a frame-accurate
// table, so this model is staged qualitatively and says so on-panel.
export const WALL_SLIP_MODEL = Object.freeze({
  schemaNote: "Qualitative stage model — community sources describe warning stages, not exact counters.",
  stages: Object.freeze([
    { touches: 0, stage: "clean", jump: true, dodge: true, message: "First wall contact — privileges intact." },
    { touches: 1, stage: "warned", jump: true, dodge: true, message: "Warning state — the exclamation mark appears; privileges still intact." },
    { touches: 2, stage: "critical", jump: true, dodge: true, message: "Critical warning — one more slip costs privileges. Reset toward the ledge now." },
    { touches: 3, stage: "jump-revoked", jump: false, dodge: true, message: "Jump privilege revoked — only the dodge remains. Move immediately." },
    { touches: 4, stage: "dodge-revoked", jump: false, dodge: false, message: "Dodge privilege revoked — the wall can no longer save you." },
  ]),
  evaluate(touches) {
    const count = Number(touches);
    if (!Number.isInteger(count) || count < 0) {
      throw new TypeError("wall-slip: touches must be a non-negative integer");
    }
    const index = Math.min(count, WALL_SLIP_MODEL.stages.length - 1);
    return { touches: count, ...WALL_SLIP_MODEL.stages[index] };
  },
});

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RECOVERY_HABITS = Object.freeze([
  { id: "high-burn", label: "High burn — double-jump consumed early", stateId: "high-double-jump" },
  { id: "wall-hug", label: "Wall-hug — rides the wall and stalls", stateId: "wall-stall" },
  { id: "throw-up", label: "Weapon-throw upward cover on approach", stateId: "high-double-jump" },
  { id: "delayed-dodge", label: "Delayed air-dodge at the lip", stateId: "open-side-low" },
]);

const GAUNTLET_ROLES = Object.freeze({
  edgeguarder: {
    id: "edgeguarder",
    label: "Role A — The Edgeguarder",
    spawn: "You hold stage; the bot respawns offstage at a seeded damage band (110%–160%, qualitative HUD bands).",
    objective: "Deny centre stage and cover the bot's seeded recovery habit without over-committing past the lip.",
    failCondition: "Over-commit into a reverse edgeguard: if your chosen cover would put you below the lip, the rep is scored as a fail.",
    resources: { jumps: 2, recovery: 1, dodge: 1 },
  },
  recoverer: {
    id: "recoverer",
    label: "Role B — The Recoverer",
    spawn: "You spawn deep in the bottom corner with 1 jump + recovery + dodge against a seeded ledge-trapping bot.",
    objective: "Reach the ledge using resource protection: jump + aerial coverage, upward weapon-throw cover, or the documented gravity-cancel reversal window.",
    failCondition: "Any burned resource without progress toward the ledge counts against the resource budget for the rep.",
    resources: { jumps: 1, recovery: 1, dodge: 1 },
  },
});

const DAMAGE_BANDS_GAUNTLET = Object.freeze(["110%", "120%", "135%", "150%", "160%"]);

// Weapon-specific edgeguard gameplans. Qualitative stance + family notes
// only — this is a decision aid, not framed data.
const WEAPON_EDGEGUARD_PLANS = Object.freeze({
  sword: { stance: "zone", risk: 2, note: "Balanced Disposer aerials make safe lip coverage; hold stage and punish the landing." },
  hammer: { stance: "zone", risk: 2, note: "Vertical aerial coverage over the lip; let the opponent come to your hitbox." },
  blasters: { stance: "zone", risk: 3, note: "Ranged ledge pressure; keep distance — deep chasing is not your job." },
  "rocket-lance": { stance: "carry", risk: 4, note: "Forward carry pressure offstage, but the recovery is committal — bank your resource budget first." },
  spear: { stance: "zone", risk: 2, note: "Wide linear zoning at the lip; anti-air the high double-jump state." },
  katars: { stance: "carry", risk: 4, note: "Fast chase strings offstage; always keep one dodge banked for the return." },
  axe: { stance: "hold", risk: 2, note: "Dominant stage-hold tool: cover the lip and punish wall-stall exits." },
  bow: { stance: "zone", risk: 2, note: "Wide hitbox zoning from stage; the string game covers the open-side state." },
  gauntlets: { stance: "carry", risk: 4, note: "Deep offstage carry is real but expensive — commit only with full resources." },
  scythe: { stance: "carry", risk: 5, note: "The classic offstage carry kit; reads win sets, over-commits lose stocks." },
  cannon: { stance: "hold", risk: 3, note: "Heavy lip control; punish the wall-stall state with grounded pressure." },
  orb: { stance: "zone", risk: 3, note: "Mid-range zoning with active-input coverage of the ledge-hop state." },
  greatsword: { stance: "hold", risk: 3, note: "Stance-switch lip control; hold stage and let the countdown pressure them." },
  "battle-boots": { stance: "carry", risk: 4, note: "Active-input extension chasing; bank a dodge before you cross the lip." },
  chakram: { stance: "zone", risk: 3, note: "Fused/split stance coverage of both high and low states from stage." },
});

export function listEdgeguardWeapons() {
  return Object.keys(WEAPON_EDGEGUARD_PLANS).sort();
}

export function getEdgeguardPlan(weaponId) {
  const plan = WEAPON_EDGEGUARD_PLANS[String(weaponId ?? "").toLowerCase()];
  if (!plan) {
    throw new RangeError(`edgeguard: unknown weapon "${weaponId}" — use listEdgeguardWeapons()`);
  }
  return Object.freeze({
    weapon: String(weaponId).toLowerCase(),
    stance: plan.stance,
    riskTier: plan.risk,
    note: plan.note,
    states: Object.fromEntries(LEDGE_STATES.map((state) => [state.id, state.coverFamilies])),
    provenance: EDGEGUARD_PROVENANCE,
  });
}

/**
 * Deterministic 4-option ledge-trap training matrix: the seeded dummy cycles
 * through the four escape states on a schedule, and the matrix returns the
 * coverage plan per state for the chosen weapon.
 */
export function createLedgeTrapMatrix({ weapon = "sword", seed = 20261113 } = {}) {
  const plan = getEdgeguardPlan(weapon);
  const rng = mulberry32(Number.isFinite(seed) ? Math.floor(seed) : 20261113);
  const reps = 8;
  const cycle = Array.from({ length: reps }, () => LEDGE_STATES[Math.floor(rng() * LEDGE_STATES.length)].id);
  const schedule = [];
  for (let rep = 0; rep < reps; rep += 1) {
    const stateId = cycle[rep];
    const state = LEDGE_STATES.find((entry) => entry.id === stateId);
    schedule.push({
      rep: rep + 1,
      stateId,
      stateLabel: state.label,
      coverFamilies: state.coverFamilies,
      weaponStance: plan.stance,
    });
  }
  return Object.freeze({
    weapon: plan.weapon,
    riskTier: plan.riskTier,
    plan: plan.note,
    seed,
    schedule,
    provenance: EDGEGUARD_PROVENANCE,
    note: "Seeded training schedule — the same seed always produces the same cycle. Real opponents mix options for their own reasons.",
  });
}

/**
 * Deterministic gauntlet scenario for the 60 Hz simulator: Role A denies a
 * recovering bot; Role B escapes a trapping bot. Everything the scenario
 * claims lives in the Forge sandbox.
 */
export function createGauntletScenario({ role = "edgeguarder", weapon = "sword", seed = 20261113 } = {}) {
  const roleKey = String(role ?? "").toLowerCase();
  const roleSpec = GAUNTLET_ROLES[roleKey];
  if (!roleSpec) {
    throw new RangeError(`edgeguard: unknown role "${role}" — expected edgeguarder or recoverer`);
  }
  const plan = getEdgeguardPlan(weapon);
  const rng = mulberry32((Number.isFinite(seed) ? Math.floor(seed) : 20261113) + (roleKey === "edgeguarder" ? 17 : 53));
  const habit = RECOVERY_HABITS[Math.floor(rng() * RECOVERY_HABITS.length)];
  const damageBand = DAMAGE_BANDS_GAUNTLET[Math.floor(rng() * DAMAGE_BANDS_GAUNTLET.length)];
  const trapStates = LEDGE_STATES
    .filter(() => rng() < 0.5)
    .map((state) => state.id);
  const trapCoverage = trapStates.length ? trapStates : ["wall-stall", "open-side-low"];
  return Object.freeze({
    schema: EDGEGUARD_SCHEMA,
    role: roleSpec.id,
    roleLabel: roleSpec.label,
    weapon: plan.weapon,
    weaponStance: plan.stance,
    seed,
    spawn: roleSpec.spawn,
    objective: roleSpec.objective,
    failCondition: roleSpec.failCondition,
    resources: { ...roleSpec.resources },
    bot: {
      damageBand: roleKey === "edgeguarder" ? damageBand : null,
      recoveryHabit: roleKey === "edgeguarder" ? habit : null,
      trapCoverage,
      difficultyLabel: "Chosen-style training dummy (Forge approximation — no bot-label equivalence with native Training AI is claimed)",
    },
    simulatorNote: "Runs in the Forge 60 Hz sandbox. Fidelity manifest: docs/BRAWLHALLA_MOVEMENT_SIMULATOR.md. Not game telemetry.",
    provenance: EDGEGUARD_PROVENANCE,
  });
}

export function summarizeEdgeguardToolkit() {
  return Object.freeze({
    schema: EDGEGUARD_SCHEMA,
    version: EDGEGUARD_VERSION,
    patchScope: EDGEGUARD_PATCH_SCOPE,
    ledgeStates: LEDGE_STATES.length,
    weapons: Object.keys(WEAPON_EDGEGUARD_PLANS).length,
    roles: Object.keys(GAUNTLET_ROLES).length,
    wallSlipStages: WALL_SLIP_MODEL.stages.length,
    provenance: EDGEGUARD_PROVENANCE,
  });
}

export function validateEdgeguardEngine() {
  const errors = [];
  if (LEDGE_STATES.length !== 4) errors.push("ledge states must be exactly the four documented options");
  const ids = new Set(LEDGE_STATES.map((state) => state.id));
  if (ids.size !== 4) errors.push("ledge state ids must be unique");
  for (const [weapon, plan] of Object.entries(WEAPON_EDGEGUARD_PLANS)) {
    if (!plan.stance || !["hold", "zone", "carry"].includes(plan.stance)) errors.push(`${weapon}: stance must be hold/zone/carry`);
    if (!Number.isInteger(plan.risk) || plan.risk < 1 || plan.risk > 5) errors.push(`${weapon}: risk tier must be 1..5`);
    if (typeof plan.note !== "string" || plan.note.length < 10) errors.push(`${weapon}: gameplan note too short`);
  }
  const scenario = createGauntletScenario({ role: "recoverer", seed: 7 });
  if (scenario.resources.jumps !== 1 || scenario.resources.recovery !== 1 || scenario.resources.dodge !== 1) {
    errors.push("recoverer scenario must start with 1 jump + 1 recovery + 1 dodge");
  }
  const again = createGauntletScenario({ role: "edgeguarder", seed: 7 });
  const twice = createGauntletScenario({ role: "edgeguarder", seed: 7 });
  if (JSON.stringify(again) !== JSON.stringify(twice)) errors.push("scenarios must be deterministic for a fixed seed");
  if (errors.length) {
    throw new Error(`edgeguard-engine validation failed: ${errors.join("; ")}`);
  }
  return summarizeEdgeguardToolkit();
}
