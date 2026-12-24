// SAGE FORGE — Weapon-Throw Mechanics & Unarmed Conversion Lab engine
// (Blueprint D, Module 2). Study models for the documented weapon-throw
// properties: speed modifiers (standard/hammer/spear), the 2-bounce active
// hitbox limit with the self-pickup window and fadeout, a qualitative
// charge-throw ramp, the throw→unarmed follow-up rhythm plan, the setup
// catalog, and the Patch 11.00 three-zone spawn positioning rules.
//
// Honesty contract:
// - The three speed multipliers, the 2-bounce rule, the pickup/fadeout
//   windows and the ~15-frame follow-up window are community-referenced
//   wiki values (Tier 3 per RESEARCH_SOURCES.md), patch-scoped, and printed
//   with their provenance wherever rendered.
// - The trajectory plotter is a pure-math study model in arbitrary units.
//   It is explicitly NOT game telemetry and claims no hitbox truth.
// - Zero attack frame data, zero damage values, zero combo-truth claims:
//   every setup entry is a qualitative drill description with the standard
//   "verify in Training Mode" procedure attached.
// - Fail-closed: unknown weapons/classes throw typed errors.

export const WEAPON_THROW_SCHEMA = "forge.weapon-throw.v1";
export const WEAPON_THROW_VERSION = "1.0.0";
export const WEAPON_THROW_PATCH_SCOPE = "11.00";

export const WEAPON_THROW_PROVENANCE = Object.freeze({
  sourceKind: "community-referenced",
  sourceTitle: "Brawlhalla Wiki — Thrown items & weapon mechanics (community-maintained)",
  sourceUrl: "https://brawlhalla.wiki.gg/wiki/Weapons",
  checkedDate: "2026-11-07",
  reviewHorizonDays: 90,
  confidence: "low",
  awaitingValidation: true,
  note: "Wiki-documented throw properties rendered as study models. Verify every timing in Training Mode (Show Stun / Neutral Dodge) before use in a set.",
});

// Documented speed modifiers: standard throws are the 1.0× baseline,
// hammer throws are slower/heavier, spear throws are faster/linear.
export const THROW_SPEED_MODIFIERS = Object.freeze({
  standard: { multiplier: 1.0, label: "Standard throw (1.0× baseline)", arc: "default" },
  hammer: { multiplier: 0.85, label: "Hammer throw (0.85× — slower, heavier arc)", arc: "heavy" },
  spear: { multiplier: 1.1, label: "Spear throw (1.10× — faster, linear trajectory)", arc: "linear" },
});

// Documented throw windows: the thrown weapon stays an active hitbox for at
// most two bounces, the thrower can self-pick up inside an 11-frame window
// on stage contact, and a 10-frame fadeout follows.
export const THROW_WINDOWS = Object.freeze({
  bounceLimit: 2,
  selfPickupFrames: 11,
  fadeoutFrames: 10,
  totalModelFrames: 21, // 11 pickup window + 10 fadeout, study model
});

// Community sources describe the follow-up window after a throw connect as
// roughly fifteen frames of hitstun — recorded directionally ("~15f"),
// never as an exact game-truth number.
export const FOLLOWUP_HITSTUN_MODEL = Object.freeze({
  frames: "~15",
  qualitative: true,
  note: "Community-documented approximate hitstun after a throw connect. The rhythm drill treats it as a target window, not a guarantee.",
});

const HEAVY_WEAPONS = new Set(["hammer"]);
const LINEAR_WEAPONS = new Set(["spear"]);

/** Documented modifier lookup for a weapon id; every other weapon is the 1.0× standard. */
export function classifyWeaponThrowProfile(weaponId) {
  const id = String(weaponId ?? "").toLowerCase();
  const known = new Set([
    "sword", "hammer", "blasters", "rocket-lance", "spear", "katars", "axe",
    "bow", "gauntlets", "scythe", "cannon", "orb", "greatsword", "battle-boots", "chakram",
  ]);
  if (!known.has(id)) {
    throw new RangeError(`weapon-throw: unknown weapon "${weaponId}"`);
  }
  const key = HEAVY_WEAPONS.has(id) ? "hammer" : LINEAR_WEAPONS.has(id) ? "spear" : "standard";
  return Object.freeze({
    weapon: id,
    classKey: key,
    ...THROW_SPEED_MODIFIERS[key],
    provenance: WEAPON_THROW_PROVENANCE,
  });
}

/**
 * Qualitative charge ramp: community guides describe more charge → faster
 * travel and a heavier stun/knockback feel. No magnitudes are published, so
 * the model uses a bounded, labelled approximation for study purposes only.
 */
export function chargeCurve(charge) {
  const c = Number(charge);
  if (!Number.isFinite(c) || c < 0 || c > 1) {
    throw new RangeError("weapon-throw: charge must be between 0 and 1");
  }
  return Object.freeze({
    charge: c,
    speedFactor: 1 + 0.6 * c, // labelled approximation, direction-only per wiki
    weightFactor: 1 + 0.4 * c,
    note: "Direction (more charge → faster/heavier) is wiki-documented; the magnitudes are a Forge study approximation, not game values.",
    provenance: WEAPON_THROW_PROVENANCE,
  });
}

/**
 * Pure-math trajectory study model at 60 Hz in arbitrary canvas units.
 * Returns sampled points for plotting the documented modifier comparison.
 * This is NOT a physics engine and claims no hitbox or position truth.
 */
export function throwArc({ classKey = "standard", charge = 0, frames = 45 } = {}) {
  const profile = THROW_SPEED_MODIFIERS[String(classKey ?? "").toLowerCase()];
  if (!profile) throw new RangeError(`weapon-throw: unknown classKey "${classKey}"`);
  const f = Number(frames);
  if (!Number.isInteger(f) || f < 5 || f > 120) throw new RangeError("weapon-throw: frames must be 5..120");
  const { speedFactor } = chargeCurve(charge);
  // Study units: horizontal launch speed and gravity chosen so the three
  // documented modifiers produce visibly distinct arcs on one canvas.
  const baseSpeed = 4.2 * profile.multiplier * speedFactor;
  const launchVy = -5.4; // upward toss study value
  const gravity = 0.22;
  let x = 0;
  let y = 0;
  let vy = launchVy;
  const points = [];
  for (let t = 0; t < f; t += 1) {
    points.push({ t, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, frame: t });
    x += baseSpeed;
    vy += gravity;
    y += vy;
  }
  return Object.freeze({
    classKey: String(classKey),
    multiplier: profile.multiplier,
    charge,
    frames: f,
    points,
    units: "study units at 60 Hz — plot-only, not game telemetry",
    provenance: WEAPON_THROW_PROVENANCE,
  });
}

/**
 * The documented throw lifecycle as a frame strip: release → bounce contact
 * (hitbox active up to the 2-bounce limit) → 11-frame self-pickup window →
 * 10-frame fadeout → despawn at 21.
 */
export function pickupTimeline() {
  const { selfPickupFrames, fadeoutFrames, totalModelFrames } = THROW_WINDOWS;
  const strip = Array.from({ length: totalModelFrames }, (_, index) => {
    const frame = index + 1;
    let phase = "active";
    if (frame > selfPickupFrames + fadeoutFrames) phase = "despawned";
    else if (frame > selfPickupFrames) phase = "fadeout";
    else if (frame > selfPickupFrames - 3) phase = "pickup-closing";
    return { frame, phase };
  });
  return Object.freeze({
    phases: Object.freeze([
      { phase: "active", window: `1–${selfPickupFrames}`, meaning: "Weapon is live; the thrower can self-pick up inside this window." },
      { phase: "pickup-closing", window: `${selfPickupFrames - 2}–${selfPickupFrames}`, meaning: "Self-pickup window closing — last frames to catch your own weapon." },
      { phase: "fadeout", window: `${selfPickupFrames + 1}–${selfPickupFrames + fadeoutFrames}`, meaning: "Hitbox fading out after the pickup window closes." },
      { phase: "despawned", window: `${totalModelFrames + 1}+`, meaning: "Despawned once the fadeout ends; only a fresh throw re-arms it." },
    ]),
    strip,
    bounceLimit: THROW_WINDOWS.bounceLimit,
    selfPickupFrames: THROW_WINDOWS.selfPickupFrames,
    fadeoutFrames: THROW_WINDOWS.fadeoutFrames,
    provenance: WEAPON_THROW_PROVENANCE,
  });
}

/**
 * Throw → unarmed follow-up rhythm plan at 60 Hz. The drill treats the
 * community-documented ~15-frame window as a target and prints the bands.
 */
export function rhythmDrillPlan({ followupWindowFrames = 15 } = {}) {
  const n = Number(followupWindowFrames);
  if (!Number.isInteger(n) || n < 5 || n > 40) throw new RangeError("weapon-throw: followupWindowFrames must be 5..40");
  const plan = [
    { step: 1, label: "Throw release", frames: "t0", feedback: "Release with intent — the hitbox is only live for the documented window." },
    { step: 2, label: "Connect", frames: `t0–t${Math.max(2, n - 10)}`, feedback: "The connect registers the hitstun window the drill trains." },
    { step: 3, label: "Unarmed follow-up (dLight family)", frames: `inside ~${n}f window`, feedback: "Early (<40% window) = rushed; late (>85%) = dropped." },
    { step: 4, label: "Jump aerial finisher (sAir/nAir family)", frames: "after the grounded follow-up", feedback: "The chain completes only if step 3 landed inside the window." },
  ];
  return Object.freeze({
    windowFrames: FOLLOWUP_HITSTUN_MODEL.frames,
    qualitative: true,
    steps: plan,
    bands: Object.freeze([
      { band: "early", meaning: "Follow-up fired inside the first 40% of the window — rushed, may whiff." },
      { band: "on-time", meaning: "Inside 40–85% — the trained rhythm." },
      { band: "late", meaning: "Beyond 85% — the hitstun window has closed; the chain drops." },
    ]),
    note: FOLLOWUP_HITSTUN_MODEL.note,
    provenance: WEAPON_THROW_PROVENANCE,
  });
}

// Qualitative setup catalog: documented throw→unarmed conversion families
// across the weapon classes. Descriptions only — no framed combo truth.
export const THROW_SETUP_CATALOG = Object.freeze([
  {
    id: "up-throw-recovery-cover",
    title: "Up-throw recovery cover",
    intent: "Throw upward while recovering offstage to stuff incoming ground pounds, then follow with the unarmed Recovery attack family.",
    classes: ["all"],
    verify: "Verify in Training Mode: Show Stun + Neutral Dodge against a grounded dummy, then against a jumping dummy.",
    provenance: WEAPON_THROW_PROVENANCE,
  },
  {
    id: "down-throw-confirms",
    title: "Down-throw ground & offstage confirms",
    intent: "Down-throw into unarmed dLight-family pressure at low damage, aerial landing cover, or the pickup → dAir-family offstage setup.",
    classes: ["all"],
    verify: "Verify in Training Mode: Show Stun at white/yellow/orange bands before trusting the chain.",
    provenance: WEAPON_THROW_PROVENANCE,
  },
  {
    id: "slow-throw-ledge-wall",
    title: "Slow-throw ledge wall",
    intent: "Forward momentum plus an upward toss drops a lingering hitbox over the ledge while you follow with an aerial or ground pound.",
    classes: ["hammer", "standard-heavy"],
    verify: "Verify in Training Mode: check the linger reads the same against wall-stall and open-side recoveries.",
    provenance: WEAPON_THROW_PROVENANCE,
  },
  {
    id: "platform-bounce",
    title: "Platform bounce & weapon-starve control",
    intent: "Diagonal upward tosses off soft platforms plus the Patch 11.00 three-zone spawn positioning rules to keep the opponent weapon-starved.",
    classes: ["all"],
    verify: "Verify in Training Mode on a soft-platform stage; spawn rules are patch-scoped.",
    provenance: WEAPON_THROW_PROVENANCE,
  },
]);

// Patch 11.00 three-zone spawn positioning rules — sourced to the official
// patch notes (Tier 1 for the rule's existence, qualitative description).
export const THREE_ZONE_SPAWN_RULES = Object.freeze({
  sourceKind: "official-notes",
  sourceTitle: "Official Brawlhalla patch notes — Patch 11.00",
  sourceUrl: "https://www.brawlhalla.com/news/",
  checkedDate: "2026-11-07",
  reviewHorizonDays: 30,
  zones: [
    { id: "zone-1", label: "Zone 1 — stage core", meaning: "Highest-priority spawn control: holding this zone biases spawns toward your side." },
    { id: "zone-2", label: "Zone 2 — mid-range ring", meaning: "Contested control zone; enter only with a reset plan." },
    { id: "zone-3", label: "Zone 3 — outer ring", meaning: "Low control value; camping here risks the passive-play warnings the rules were built around." },
  ],
  note: "The three-zone structure and its anti-passive intent are quoted from the official 11.00 notes; the zone geometry here is a qualitative study rendering, not a game coordinate table.",
});

export function summarizeWeaponThrowToolkit() {
  return Object.freeze({
    schema: WEAPON_THROW_SCHEMA,
    version: WEAPON_THROW_VERSION,
    patchScope: WEAPON_THROW_PATCH_SCOPE,
    modifiers: Object.keys(THROW_SPEED_MODIFIERS).length,
    windows: THROW_WINDOWS,
    setups: THROW_SETUP_CATALOG.length,
    zones: THREE_ZONE_SPAWN_RULES.zones.length,
    provenance: WEAPON_THROW_PROVENANCE,
  });
}

export function validateWeaponThrowEngine() {
  const errors = [];
  const multiplierKeys = Object.keys(THROW_SPEED_MODIFIERS);
  if (multiplierKeys.length !== 3) errors.push("exactly three documented modifiers expected (standard/hammer/spear)");
  for (const [key, entry] of Object.entries(THROW_SPEED_MODIFIERS)) {
    if (typeof entry.multiplier !== "number" || entry.multiplier <= 0) errors.push(`${key}: multiplier must be positive`);
  }
  if (THROW_SPEED_MODIFIERS.hammer.multiplier >= 1) errors.push("hammer must be slower than standard per wiki");
  if (THROW_SPEED_MODIFIERS.spear.multiplier <= 1) errors.push("spear must be faster than standard per wiki");
  if (THROW_WINDOWS.bounceLimit !== 2) errors.push("bounce limit must stay the documented 2-bounce rule");
  if (THROW_WINDOWS.selfPickupFrames + THROW_WINDOWS.fadeoutFrames !== THROW_WINDOWS.totalModelFrames) errors.push("pickup + fadeout must equal the model total");
  const hammer = classifyWeaponThrowProfile("hammer");
  const spear = classifyWeaponThrowProfile("spear");
  const sword = classifyWeaponThrowProfile("sword");
  if (hammer.classKey !== "hammer" || spear.classKey !== "spear" || sword.classKey !== "standard") errors.push("weapon profile classification drifted");
  const arc = throwArc({ classKey: "hammer", frames: 30 });
  const arcTwice = throwArc({ classKey: "hammer", frames: 30 });
  if (JSON.stringify(arc.points) !== JSON.stringify(arcTwice.points)) errors.push("throwArc must be deterministic");
  const standard = throwArc({ classKey: "standard" });
  const heavy = throwArc({ classKey: "hammer" });
  const linear = throwArc({ classKey: "spear" });
  if (!(heavy.points[10].x < standard.points[10].x)) errors.push("hammer arc must travel slower than standard");
  if (!(linear.points[10].x > standard.points[10].x)) errors.push("spear arc must travel faster than standard");
  try { chargeCurve(1.5); errors.push("chargeCurve must reject charge > 1"); } catch { /* expected */ }
  try { throwArc({ classKey: "orb" }); errors.push("throwArc must reject unknown classKey"); } catch { /* expected */ }
  if (THROW_SETUP_CATALOG.length !== 4) errors.push("setup catalog drifted from the documented four families");
  if (THREE_ZONE_SPAWN_RULES.zones.length !== 3) errors.push("three-zone rules must describe exactly three zones");
  if (errors.length) {
    throw new Error(`weapon-throw validation failed: ${errors.join("; ")}`);
  }
  return summarizeWeaponThrowToolkit();
}
