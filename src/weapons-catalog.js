// SAGE FORGE — All-15-Weapons Combo, String, Dodge-Read & Timing Catalog (R4).
//
// Honesty contract (KNOWN_LIMITATIONS #3 + #8, COMBAT_MECHANICS_DATABASE_SPEC §2):
//   - Every route/string/read enters as `community-referenced` + `low`
//     confidence + `awaitingValidation`, with the Training-Mode verification
//     procedure printed on the entry. Nothing here is labelled game-verified.
//   - Zero invented frame numbers. The only numeric windows allowed are ones
//     already documented by a cited public source (currently: the community
//     wiki's nine-frame dash-jump input window, reused from the curriculum).
//     Everything else describes windows qualitatively ("tight", "wait for the
//     dodge to end") and points to Training Mode's frame step + hitbox display
//     for exact measurement.
//   - Damage notes use the visible HUD damage ramp (white → yellow → orange →
//     red) as BANDS, never numeric damage values — Forge replays carry no
//     damage data and the Codex records no damage truth.
//   - The validator (validateWeaponsCatalog) is fail-closed: the Weapon Lab
//     renders exclusively from a validated catalog.
//
// Notation (community standard): SL/SLight = side light, DL/DLight = down
// light, NL/NLight = neutral light, NAir/SAir/DAir = neutral/side/down air,
// Recovery = aerial recovery, Ground Pound = down-heavy in air, NSig/SSig/DSig
// = neutral/side/down signature, GC = gravity cancel, Dash-jump = dash into
// jump, CD = chase dodge, FF = fast fall, "read" = a chosen follow-up that
// punishes one expected dodge direction.

export const WEAPONS_CATALOG_SCHEMA = "forge.weapons-catalog.v1";
export const WEAPONS_CATALOG_VERSION = "1.0.0";
export const CATALOG_PATCH_SCOPE = "11.00";

export const WEAPON_IDS = Object.freeze([
  "sword", "hammer", "blasters", "rocket-lance", "spear", "katars", "axe",
  "bow", "gauntlets", "scythe", "cannon", "orb", "greatsword", "battle-boots",
  "chakram",
]);

export const NOTATION_GLOSSARY = Object.freeze([
  { key: "SL", meaning: "Side light — light attack while holding left/right." },
  { key: "DL", meaning: "Down light — light attack while holding down." },
  { key: "NL", meaning: "Neutral light — light attack with no direction held." },
  { key: "NAir / SAir / DAir", meaning: "Neutral / side / down aerial light attack." },
  { key: "Recovery", meaning: "Aerial recovery — heavy attack in the air with no direction." },
  { key: "Ground Pound", meaning: "Down-heavy attack performed in the air." },
  { key: "NSig / SSig / DSig", meaning: "Neutral / side / down signature (heavy grounded)." },
  { key: "GC", meaning: "Gravity cancel — dodge straight up, then attack immediately on landing." },
  { key: "Dash-jump", meaning: "Dash into a jump inside the documented nine-frame input window (Brawlhalla Wiki — Movement)." },
  { key: "CD", meaning: "Chase dodge — dodging toward the opponent shortly after a light attack to keep moving with them." },
  { key: "FF", meaning: "Fast fall — tapping down mid-air to drop early." },
  { key: "read", meaning: "A follow-up chosen to punish one expected dodge direction; waits out that dodge first." },
]);

export const DAMAGE_BANDS = Object.freeze(["white", "yellow", "orange", "red"]);
export const DODGE_DIRECTIONS = Object.freeze([
  "spot", "in", "out", "up", "down", "up-in", "up-out", "down-in", "down-out",
]);

const COMMUNITY = Object.freeze({
  sourceKind: "community-referenced",
  confidence: "low",
  verification: "awaitingValidation",
  patchScope: CATALOG_PATCH_SCOPE,
  sourceTitle: "Community guides and notation references (Brawlhalla Wiki, community combo lists)",
  httpsUrl: "https://brawlhalla.wiki.gg/wiki/Controls",
  checkedDate: "2026-11-13",
});

const WIKI_MOVEMENT_WINDOW = Object.freeze({
  sourceKind: "community-referenced",
  confidence: "medium",
  verification: "documented-window",
  patchScope: "cross-patch",
  sourceTitle: "Brawlhalla Wiki — Movement (documented dash-jump input window)",
  httpsUrl: "https://brawlhalla.wiki.gg/wiki/Movement",
  checkedDate: "2026-11-07",
});

function entry(id, route, opts = {}) {
  return Object.freeze({
    id,
    route,
    damageBand: opts.damageBand ?? ["white", "yellow"],
    positioning: opts.positioning ?? "",
    executionCue: opts.executionCue ?? "",
    windowNote: opts.windowNote ?? "Start the follow-up before the opponent's dodge becomes active; measure the exact window with Training Mode frame step and Show Hitboxes.",
    momentum: opts.momentum ?? "",
    provenance: { ...COMMUNITY, ...(opts.provenance ?? {}) },
    verify: opts.verify ?? "Enter Training Mode with a dodge dummy set to your chosen reaction; confirm the follow-up still connects when the dummy dodges in each direction, and record the patch you tested on.",
    simulator: opts.simulator ?? { kind: "training-checklist", ref: "combo-verification", view: "library" },
  });
}

function readEntry(id, direction, route, opts = {}) {
  return Object.freeze({
    id,
    direction,
    route,
    waitNote: opts.waitNote ?? "Wait out the expected dodge first, then begin the punish; the wait length is what you are training.",
    ...opts,
    provenance: { ...COMMUNITY, ...(opts.provenance ?? {}) },
    verify: opts.verify ?? "Set the Training Mode dodge reaction to this direction, reset damage between reps, and confirm the punish connects. Record the patch you tested on.",
    simulator: opts.simulator ?? { kind: "training-checklist", ref: `dodge-read-${direction}`, view: "library" },
  });
}

/* ------------------------------------------------------------------ */

const WEAPONS = [
  {
    id: "sword",
    name: "Sword",
    archetype: "Balanced slasher — fast lights, strong anti-air",
    signatureRoles: { neutral: "Rising anti-air", side: "Forward poke", down: "Grounded scoop" },
    quickNote: "Sword's lights are fast and chainable; its sigs cover approach and anti-air roles.",
    trueCombos: [
      entry("sword-tc-1", "DL → SAir", { damageBand: ["white", "yellow"], positioning: "Works mid-stage; needs the opponent slightly above you.", executionCue: "Cancel the down light recovery with a chase dodge into the jump.", simulator: { kind: "training-checklist", ref: "combo-verification-sword", view: "library" } }),
      entry("sword-tc-2", "DL → NAir", { damageBand: ["white", "yellow"], positioning: "Opponent close and grounded.", executionCue: "Jump immediately after the down light connects." }),
      entry("sword-tc-3", "SL → NAir", { damageBand: ["white"], positioning: "Opponent drifting into your side space." }),
    ],
    strings: [
      entry("sword-str-1", "SL → SL → NAir", { windowNote: "Tight — each side light must begin as the previous recovery ends; treat this as a rhythm drill.", momentum: "Walk forward between hits." }),
      entry("sword-str-2", "DL → CD → SAir", { momentum: "Chase dodge toward the opponent's expected drift." }),
    ],
    dodgeReads: [
      readEntry("sword-dr-spot", "spot", "Wait → DL → SAir", { waitNote: "Spot dodge ends where it began — hold position, punish on reappearance." }),
      readEntry("sword-dr-in", "in", "Wait → SL → NAir", { waitNote: "Dodge-in crosses through you; turn and punish as it ends." }),
      readEntry("sword-dr-out", "out", "Dash → SL", { waitNote: "Dodge-out creates space; close it with a dash before the punish." }),
      readEntry("sword-dr-up", "up", "Wait → NAir", { waitNote: "Up dodge rises; meet it with a rising neutral air after it ends." }),
    ],
    killConfirms: [
      entry("sword-kc-1", "DSig at ledge", { damageBand: ["orange", "red"], positioning: "Opponent near the edge, grounded.", executionCue: "Bait a mistake first — signatures are punishable on whiff." }),
      entry("sword-kc-2", "Recovery as edgeguard", { damageBand: ["orange", "red"], positioning: "Opponent off stage below ledge height." }),
    ],
    neutralTools: [
      entry("sword-nt-1", "SL as space-claiming poke", { damageBand: ["white"], positioning: "Just inside side-light reach." }),
      entry("sword-nt-2", "GC NSig as anti-air bait", { positioning: "Under an airborne opponent; expensive if whiffed." }),
    ],
  },
  {
    id: "hammer",
    name: "Hammer",
    archetype: "Heavy swinger — slow, huge reward, stage-control swings",
    signatureRoles: { neutral: "Rising hammer", side: "Charging swing", down: "Slam wave" },
    quickNote: "Hammer trades speed for range and knockback; spacing patience is the whole game.",
    trueCombos: [
      entry("hammer-tc-1", "DL → SAir", { damageBand: ["white", "yellow"], positioning: "Opponent directly beside you after the down light lift.", executionCue: "Delay the jump a beat so the side air catches the rise." }),
      entry("hammer-tc-2", "SL → DAir", { damageBand: ["white", "yellow"], positioning: "Opponent grounded and close." }),
    ],
    strings: [
      entry("hammer-str-1", "SL → SL → DAir", { windowNote: "Loose — hammer recoveries are long; time the next swing from the animation, not panic.", momentum: "Slight forward walk." }),
      entry("hammer-str-2", "DL → GC DSig", { momentum: "Gravity cancel straight up after the down light." }),
    ],
    dodgeReads: [
      readEntry("hammer-dr-spot", "spot", "Wait → SL → DAir", { waitNote: "Hammer waits are longer; punish the reappear, not the dodge." }),
      readEntry("hammer-dr-in", "in", "Wait → SL", {}),
      readEntry("hammer-dr-out", "out", "Wait → dash-catch DSig", { waitNote: "Let them land in your down-sig reach." }),
      readEntry("hammer-dr-down", "down", "Wait → DAir", { waitNote: "Down dodge stays low — swing over it as it ends." }),
    ],
    killConfirms: [
      entry("hammer-kc-1", "SSig at mid-range read", { damageBand: ["orange", "red"], positioning: "Opponent walking into your side-sig arc." }),
      entry("hammer-kc-2", "DAir spike off stage", { damageBand: ["orange", "red"], positioning: "Opponent off stage below you." }),
    ],
    neutralTools: [
      entry("hammer-nt-1", "DSig as ledge trap", { positioning: "Opponent hanging or recovering low." }),
      entry("hammer-nt-2", "NAir as anti-air", { positioning: "Under airborne pressure." }),
    ],
  },
  {
    id: "blasters",
    name: "Blasters",
    archetype: "Zoning spacer — projectiles, keep-away strings",
    signatureRoles: { neutral: "Upward blast", side: "Charged shot", down: "Ground burst" },
    quickNote: "Blasters control space with shots; their strings live on momentum and cancels.",
    trueCombos: [
      entry("blasters-tc-1", "DL → DAir", { damageBand: ["white", "yellow"], positioning: "Opponent grounded close after the down light pop." }),
      entry("blasters-tc-2", "SL → SL", { damageBand: ["white"], positioning: "Point-blank; the second side light must start immediately." }),
    ],
    strings: [
      entry("blasters-str-1", "SL → SL → Recovery", { windowNote: "Very tight — blasters side lights chain only while the first is still active-fast.", momentum: "Hold forward into the opponent." }),
      entry("blasters-str-2", "DL → dash-jump → DAir", { momentum: "Dash-jump through the documented nine-frame window (Brawlhalla Wiki — Movement).", provenance: { ...WIKI_MOVEMENT_WINDOW } }),
    ],
    dodgeReads: [
      readEntry("blasters-dr-spot", "spot", "Wait → SL → SL", {}),
      readEntry("blasters-dr-in", "in", "Wait → DL → DAir", {}),
      readEntry("blasters-dr-out", "out", "Charge shot catch", { waitNote: "Dodge-out lands in the charged shot line." }),
      readEntry("blasters-dr-up", "up", "Wait → Recovery", {}),
    ],
    killConfirms: [
      entry("blasters-kc-1", "NSig anti-air", { damageBand: ["orange", "red"], positioning: "Opponent above you." }),
      entry("blasters-kc-2", "Edgeguard Recovery", { damageBand: ["orange", "red"], positioning: "Off-stage opponent." }),
    ],
    neutralTools: [
      entry("blasters-nt-1", "Side light poke", { positioning: "Mid range." }),
      entry("blasters-nt-2", "Shot pressure to force jumps", { positioning: "Anywhere the opponent respects the line." }),
    ],
  },
  {
    id: "rocket-lance",
    name: "Rocket Lance",
    archetype: "Rushdown lancer — forward rockets, big commit",
    signatureRoles: { neutral: "Upward rocket", side: "Rocket dash", down: "Ground rocket" },
    quickNote: "Lance wins by controlling the ground ahead of it; whiffs are expensive.",
    trueCombos: [
      entry("lance-tc-1", "SL → NAir", { damageBand: ["white", "yellow"], positioning: "Opponent in front after the side light." }),
      entry("lance-tc-2", "DL → Recovery", { damageBand: ["white", "yellow"], positioning: "Opponent above the down light launch." }),
    ],
    strings: [
      entry("lance-str-1", "SL → dash-jump → NAir", { momentum: "Dash-jump inside the documented nine-frame window (Brawlhalla Wiki — Movement).", provenance: { ...WIKI_MOVEMENT_WINDOW } }),
      entry("lance-str-2", "DL → Recovery → DAir", { windowNote: "The aerial recovery must be input while rising; practise the cadence in the timing trainer." }),
    ],
    dodgeReads: [
      readEntry("lance-dr-spot", "spot", "Wait → SL → NAir", {}),
      readEntry("lance-dr-in", "in", "Turn → SL", { waitNote: "In-dodges pass through lance; reface before punishing." }),
      readEntry("lance-dr-out", "out", "Rocket dash chase", { waitNote: "The side sig closes distance if you commit early." }),
      readEntry("lance-dr-down", "down", "Wait → DAir", {}),
    ],
    killConfirms: [
      entry("lance-kc-1", "SSig read at range", { damageBand: ["orange", "red"], positioning: "Opponent approaching on the ground." }),
      entry("lance-kc-2", "DSig at ledge", { damageBand: ["orange", "red"], positioning: "Opponent at the edge." }),
    ],
    neutralTools: [
      entry("lance-nt-1", "SL as long poke", {}),
      entry("lance-nt-2", "DAir as space threat", {}),
    ],
  },
  {
    id: "spear",
    name: "Spear",
    archetype: "Reach fighter — long pokes, aerial control",
    signatureRoles: { neutral: "Upward vault", side: "Thrust dash", down: "Sweep" },
    quickNote: "Spear outranges most weapons; its strings ride the down light launch.",
    trueCombos: [
      entry("spear-tc-1", "DL → DAir", { damageBand: ["white", "yellow"], positioning: "Opponent lifted directly above." }),
      entry("spear-tc-2", "SL → NAir", { damageBand: ["white", "yellow"], positioning: "Tip-range side light." }),
    ],
    strings: [
      entry("spear-str-1", "DL → jump → DAir → Recovery", { windowNote: "The jump must be immediate; drill the cadence with the metronome.", momentum: "Rise with the opponent." }),
      entry("spear-str-2", "SL → CD → NAir", { momentum: "Chase dodge into their drift." }),
    ],
    dodgeReads: [
      readEntry("spear-dr-spot", "spot", "Wait → DL → DAir", {}),
      readEntry("spear-dr-in", "in", "Wait → SL", {}),
      readEntry("spear-dr-out", "out", "Dash → SL", {}),
      readEntry("spear-dr-up", "up", "Wait → NAir → Recovery", {}),
    ],
    killConfirms: [
      entry("spear-kc-1", "NSig anti-air read", { damageBand: ["orange", "red"], positioning: "Opponent falling toward you." }),
      entry("spear-kc-2", "DAir off-stage spike", { damageBand: ["orange", "red"], positioning: "Below ledge." }),
    ],
    neutralTools: [
      entry("spear-nt-1", "DL as anti-ground poke", {}),
      entry("spear-nt-2", "NAir as rising wall", {}),
    ],
  },
  {
    id: "katars",
    name: "Katars",
    archetype: "Agile rushdown — fastest lights, tight chains",
    signatureRoles: { neutral: "Upward claw", side: "Dash slash", down: "Spin" },
    quickNote: "Katars live on speed: their strings are the tightest in the game.",
    trueCombos: [
      entry("katars-tc-1", "DL → SAir", { damageBand: ["white", "yellow"], positioning: "Point-blank; katars chains need almost no movement.", executionCue: "Input the side air as fast as the game allows after the down light." }),
      entry("katars-tc-2", "SL → NAir", { damageBand: ["white"], positioning: "Opponent beside you." }),
    ],
    strings: [
      entry("katars-str-1", "DL → SAir → Recovery", { windowNote: "The tightest string window in this catalog — treat misses as timing information, not failure.", momentum: "Stay glued to the opponent." }),
      entry("katars-str-2", "SL → SL → NAir", { momentum: "Slight forward pressure." }),
    ],
    dodgeReads: [
      readEntry("katars-dr-spot", "spot", "Wait → DL → SAir", {}),
      readEntry("katars-dr-in", "in", "Wait → SL → NAir", {}),
      readEntry("katars-dr-out", "out", "Dash → SL", {}),
      readEntry("katars-dr-down", "down", "Wait → DAir", {}),
    ],
    killConfirms: [
      entry("katars-kc-1", "SSig after aerial pressure", { damageBand: ["orange", "red"], positioning: "Opponent shielding-style spacing away." }),
      entry("katars-kc-2", "DAir spike", { damageBand: ["orange", "red"], positioning: "Off stage." }),
    ],
    neutralTools: [
      entry("katars-nt-1", "NL as fastest poke", {}),
      entry("katars-nt-2", "Dash-jump SAir approach", { momentum: "Dash-jump inside the documented nine-frame window.", provenance: { ...WIKI_MOVEMENT_WINDOW } }),
    ],
  },
  {
    id: "axe",
    name: "Axe",
    archetype: "Heavy arc — big swings, edgeguard power",
    signatureRoles: { neutral: "Upward arc", side: "Wide chop", down: "Ground cleave" },
    quickNote: "Axe punishes crowds of options with wide arcs; its aerials end stocks.",
    trueCombos: [
      entry("axe-tc-1", "SL → DAir", { damageBand: ["white", "yellow"], positioning: "Opponent in the side-light arc." }),
      entry("axe-tc-2", "DL → Recovery", { damageBand: ["white", "yellow"], positioning: "Opponent above the down light." }),
    ],
    strings: [
      entry("axe-str-1", "SL → NAir", { windowNote: "Loose — axe recovery is long; the follow-up rides the animation end." }),
      entry("axe-str-2", "DL → GC NSig", { momentum: "Straight-up gravity cancel." }),
    ],
    dodgeReads: [
      readEntry("axe-dr-spot", "spot", "Wait → SL → DAir", {}),
      readEntry("axe-dr-in", "in", "Wait → SL", {}),
      readEntry("axe-dr-out", "out", "Dash → SSig catch", { waitNote: "Let them run into the wide side sig." }),
      readEntry("axe-dr-up", "up", "Wait → NAir", {}),
    ],
    killConfirms: [
      entry("axe-kc-1", "DAir spike at ledge", { damageBand: ["orange", "red"], positioning: "Opponent off stage." }),
      entry("axe-kc-2", "NSig anti-air", { damageBand: ["orange", "red"], positioning: "Above you." }),
    ],
    neutralTools: [
      entry("axe-nt-1", "SL as space claim", {}),
      entry("axe-nt-2", "DAir as ledge threat", {}),
    ],
  },
  {
    id: "bow",
    name: "Bow",
    archetype: "Mid-range archer — charged shots, snappy aerials",
    signatureRoles: { neutral: "Upward shot", side: "Charged arrow", down: "Ground shot" },
    quickNote: "Bow mixes instant lights with charged pressure; its down light is the combo starter.",
    trueCombos: [
      entry("bow-tc-1", "DL → NAir", { damageBand: ["white", "yellow"], positioning: "Opponent popped above the down light." }),
      entry("bow-tc-2", "DL → DAir", { damageBand: ["white", "yellow"], positioning: "Slight forward drift." }),
    ],
    strings: [
      entry("bow-str-1", "DL → NAir → Recovery", { momentum: "Rise with the pop." }),
      entry("bow-str-2", "SL → dash-jump → DAir", { momentum: "Dash-jump inside the documented nine-frame window.", provenance: { ...WIKI_MOVEMENT_WINDOW } }),
    ],
    dodgeReads: [
      readEntry("bow-dr-spot", "spot", "Wait → DL → NAir", {}),
      readEntry("bow-dr-in", "in", "Wait → SL → DAir", {}),
      readEntry("bow-dr-out", "out", "Dash → charged catch", { waitNote: "The side sig line catches dodge-out landings." }),
      readEntry("bow-dr-up", "up", "Wait → Recovery", {}),
    ],
    killConfirms: [
      entry("bow-kc-1", "NSig anti-air read", { damageBand: ["orange", "red"], positioning: "Above you." }),
      entry("bow-kc-2", "Recovery edgeguard", { damageBand: ["orange", "red"], positioning: "Off stage." }),
    ],
    neutralTools: [
      entry("bow-nt-1", "DL as stagger poke", {}),
      entry("bow-nt-2", "NAir as drift control", {}),
    ],
  },
  {
    id: "gauntlets",
    name: "Gauntlets",
    archetype: "Grappler-brawler — close-range chains, strong Down Light starter",
    signatureRoles: { neutral: "Uppercut", side: "Dash punch", down: "Ground slam" },
    quickNote: "Gauntlets' down light is the famous starter: fast, close, and chainable into every aerial.",
    trueCombos: [
      entry("gauntlets-tc-1", "DL → NAir", { damageBand: ["white", "yellow"], positioning: "Point-blank; the classic gauntlets starter.", executionCue: "Jump as the down light lifts them; no dash needed." }),
      entry("gauntlets-tc-2", "DL → SAir", { damageBand: ["white", "yellow"], positioning: "Slight forward hold." }),
      entry("gauntlets-tc-3", "SL → DAir", { damageBand: ["white"], positioning: "Opponent drifting away." }),
    ],
    strings: [
      entry("gauntlets-str-1", "DL → NAir → Recovery", { windowNote: "Tight — the recovery must begin while the neutral air launch is still rising.", momentum: "Straight up with them." }),
      entry("gauntlets-str-2", "DL → CD → SAir", { momentum: "Chase dodge into their escape drift." }),
    ],
    dodgeReads: [
      readEntry("gauntlets-dr-spot", "spot", "Wait → DL → NAir", { waitNote: "Spot dodge returns to where it started; punish in place." }),
      readEntry("gauntlets-dr-in", "in", "Wait → DL → SAir", {}),
      readEntry("gauntlets-dr-out", "out", "Dash → SL", {}),
      readEntry("gauntlets-dr-up", "up", "Wait → Recovery", {}),
      readEntry("gauntlets-dr-down", "down", "Wait → DAir", { waitNote: "Down dodge keeps them low — the down air catches low positions." }),
    ],
    killConfirms: [
      entry("gauntlets-kc-1", "SSig after knock-up", { damageBand: ["orange", "red"], positioning: "Opponent staggered in front." }),
      entry("gauntlets-kc-2", "DAir spike off stage", { damageBand: ["orange", "red"], positioning: "Below ledge." }),
    ],
    neutralTools: [
      entry("gauntlets-nt-1", "DL as fastest close starter", {}),
      entry("gauntlets-nt-2", "GC DSig as grounded bait", {}),
    ],
  },
  {
    id: "scythe",
    name: "Scythe",
    archetype: "Read weapon — active inputs turn every hit into a choice",
    signatureRoles: { neutral: "Upward pull", side: "Hook", down: "Scythe sweep" },
    quickNote: "Scythe's active inputs mean its strings are chosen at hit time: every launcher is a dodge read.",
    trueCombos: [
      entry("scythe-tc-1", "SL → (active-input read) NAir", { damageBand: ["white", "yellow"], positioning: "Opponent in the side light.", executionCue: "Hold the direction of the read DURING the side light, not before." }),
      entry("scythe-tc-2", "SL → (active-input read) DAir", { damageBand: ["white", "yellow"], positioning: "Same starter, downward read." }),
      entry("scythe-tc-3", "DL → (active-input read) SAir", { damageBand: ["white", "yellow"], positioning: "Down light starter with a side read." }),
    ],
    strings: [
      entry("scythe-str-1", "SL → (read) NAir → (read) DAir", { windowNote: "Each active input is chosen at hit time — this is a decision drill as much as a timing drill." }),
      entry("scythe-str-2", "DL → (read) SAir → Recovery", { momentum: "Follow the read's launch." }),
    ],
    dodgeReads: [
      readEntry("scythe-dr-spot", "spot", "SL → hold-neutral read", { waitNote: "Scythe punishes spot dodge with the neutral-direction active input." }),
      readEntry("scythe-dr-in", "in", "SL → hold-in read", {}),
      readEntry("scythe-dr-out", "out", "SL → hold-out read", {}),
      readEntry("scythe-dr-up", "up", "DL → hold-up read", {}),
      readEntry("scythe-dr-down", "down", "SL → hold-down read", {}),
    ],
    killConfirms: [
      entry("scythe-kc-1", "Read DAir spike", { damageBand: ["orange", "red"], positioning: "Off stage or near it." }),
      entry("scythe-kc-2", "DSig after active-input pressure", { damageBand: ["orange", "red"], positioning: "Grounded, staggered." }),
    ],
    neutralTools: [
      entry("scythe-nt-1", "SL as threat generator", {}),
      entry("scythe-nt-2", "NAir as anti-air read", {}),
    ],
  },
  {
    id: "cannon",
    name: "Cannon",
    archetype: "Anchored brawler — strong grounded control, side-sig movement",
    signatureRoles: { neutral: "Upward blast", side: "Cannon dash", down: "Ground burst" },
    quickNote: "Cannon's lights anchor space; its side sig doubles as movement.",
    trueCombos: [
      entry("cannon-tc-1", "SL → NAir", { damageBand: ["white", "yellow"], positioning: "Opponent in front." }),
      entry("cannon-tc-2", "DL → DAir", { damageBand: ["white", "yellow"], positioning: "Opponent lifted by the down light." }),
    ],
    strings: [
      entry("cannon-str-1", "DL → NAir → Recovery", { momentum: "Straight rise." }),
      entry("cannon-str-2", "SL → SSig catch", { windowNote: "Loose — the side sig catches the end of the side light push." }),
    ],
    dodgeReads: [
      readEntry("cannon-dr-spot", "spot", "Wait → SL → NAir", {}),
      readEntry("cannon-dr-in", "in", "Wait → DL → DAir", {}),
      readEntry("cannon-dr-out", "out", "Side-sig chase", {}),
      readEntry("cannon-dr-up", "up", "Wait → Recovery", {}),
    ],
    killConfirms: [
      entry("cannon-kc-1", "NSig anti-air", { damageBand: ["orange", "red"], positioning: "Above." }),
      entry("cannon-kc-2", "DAir ledge spike", { damageBand: ["orange", "red"], positioning: "Off stage." }),
    ],
    neutralTools: [
      entry("cannon-nt-1", "DL as anchor poke", {}),
      entry("cannon-nt-2", "Side-sig as approach mixup", {}),
    ],
  },
  {
    id: "orb",
    name: "Orb",
    archetype: "Disciplined mid-ranger — orb throws, hover aerials",
    signatureRoles: { neutral: "Orb toss up", side: "Orb strike", down: "Ground orb" },
    quickNote: "Orb's lights chain around the orb throw; its aerials hover for reads.",
    trueCombos: [
      entry("orb-tc-1", "DL → NAir", { damageBand: ["white", "yellow"], positioning: "Opponent popped above." }),
      entry("orb-tc-2", "SL → DAir", { damageBand: ["white", "yellow"], positioning: "Forward drift." }),
    ],
    strings: [
      entry("orb-str-1", "DL → NAir → Recovery", { momentum: "Rise with the pop." }),
      entry("orb-str-2", "SL → NAir", { windowNote: "The second hit rides the side light's launch — jump at its end." }),
    ],
    dodgeReads: [
      readEntry("orb-dr-spot", "spot", "Wait → DL → NAir", {}),
      readEntry("orb-dr-in", "in", "Wait → SL → DAir", {}),
      readEntry("orb-dr-out", "out", "Dash → SL", {}),
      readEntry("orb-dr-up", "up", "Wait → Recovery", {}),
    ],
    killConfirms: [
      entry("orb-kc-1", "NSig anti-air read", { damageBand: ["orange", "red"], positioning: "Above." }),
      entry("orb-kc-2", "Recovery edgeguard", { damageBand: ["orange", "red"], positioning: "Off stage." }),
    ],
    neutralTools: [
      entry("orb-nt-1", "DL as launcher poke", {}),
      entry("orb-nt-2", "NAir hover drift control", {}),
    ],
  },
  {
    id: "greatsword",
    name: "Greatsword",
    archetype: "Stance weapon — charged lights unlock multi-hit strings",
    signatureRoles: { neutral: "Overhead", side: "Wide cleave", down: "Ground splitter" },
    quickNote: "Greatsword strings depend on charge state: charged lights open routes uncharged ones cannot.",
    trueCombos: [
      entry("greatsword-tc-1", "Charged SL → follow-up light", { damageBand: ["white", "yellow"], positioning: "Opponent in the charged cleave.", executionCue: "Hold the light input to charge before release; the follow-up window opens at charge tiers." }),
      entry("greatsword-tc-2", "DL → follow-up light", { damageBand: ["white"], positioning: "Close." }),
    ],
    strings: [
      entry("greatsword-str-1", "Charged SL → light → heavy finisher", { windowNote: "Charge-tier dependent — practise each tier separately in the timing trainer." }),
      entry("greatsword-str-2", "DL → NAir", { momentum: "Jump at the down light end." }),
    ],
    dodgeReads: [
      readEntry("greatsword-dr-spot", "spot", "Wait → charged SL", { waitNote: "A charged side light covers spot-dodge reappearances." }),
      readEntry("greatsword-dr-in", "in", "Wait → DL", {}),
      readEntry("greatsword-dr-out", "out", "Dash → charged SL catch", {}),
      readEntry("greatsword-dr-up", "up", "Wait → NAir", {}),
    ],
    killConfirms: [
      entry("greatsword-kc-1", "Charged NSig", { damageBand: ["orange", "red"], positioning: "Above or landing." }),
      entry("greatsword-kc-2", "DAir ledge pressure", { damageBand: ["orange", "red"], positioning: "Off stage." }),
    ],
    neutralTools: [
      entry("greatsword-nt-1", "Charged SL as space weapon", {}),
      entry("greatsword-nt-2", "DL as anti-invasion poke", {}),
    ],
  },
  {
    id: "battle-boots",
    name: "Battle Boots",
    archetype: "Kicker — stance kicks, active-input routes",
    signatureRoles: { neutral: "Rising kick", side: "Dash kick", down: "Sweep kick" },
    quickNote: "Boots' active inputs alter routes mid-attack; their down light starts most chains.",
    trueCombos: [
      entry("boots-tc-1", "DL → DAir", { damageBand: ["white", "yellow"], positioning: "Opponent lifted by the down light; active-input variants exist." }),
      entry("boots-tc-2", "SL → NAir", { damageBand: ["white"], positioning: "Close." }),
    ],
    strings: [
      entry("boots-str-1", "DL → (active input) SAir", { windowNote: "The active-input kick changes the launch — drill both variants separately." }),
      entry("boots-str-2", "SL → dash-jump → NAir", { momentum: "Dash-jump inside the documented nine-frame window.", provenance: { ...WIKI_MOVEMENT_WINDOW } }),
    ],
    dodgeReads: [
      readEntry("boots-dr-spot", "spot", "Wait → DL → NAir", {}),
      readEntry("boots-dr-in", "in", "Wait → SL → SAir", {}),
      readEntry("boots-dr-out", "out", "Dash kick chase", {}),
      readEntry("boots-dr-down", "down", "Wait → DAir", {}),
    ],
    killConfirms: [
      entry("boots-kc-1", "SSig read", { damageBand: ["orange", "red"], positioning: "Grounded, mid-range." }),
      entry("boots-kc-2", "DAir spike", { damageBand: ["orange", "red"], positioning: "Off stage." }),
    ],
    neutralTools: [
      entry("boots-nt-1", "DL as kicker starter", {}),
      entry("boots-nt-2", "NAir as aerial poke", {}),
    ],
  },
  {
    id: "chakram",
    name: "Chakram",
    archetype: "Mode weapon — fused/split modes define its strings",
    signatureRoles: { neutral: "Upward throw", side: "Spin dash", down: "Ground spin" },
    quickNote: "Chakram strings depend on fused vs split mode; mode switching is part of every route.",
    trueCombos: [
      entry("chakram-tc-1", "Fused SL → split follow-up", { damageBand: ["white", "yellow"], positioning: "Opponent in the fused side light; the follow-up requires the mode switch.", executionCue: "Switch modes as the fused hit lands." }),
      entry("chakram-tc-2", "DL → DAir", { damageBand: ["white"], positioning: "Close." }),
    ],
    strings: [
      entry("chakram-str-1", "Fused SL → split SAir → Recovery", { windowNote: "Mode-switch timing is the drill — the window rides the switch animation." }),
      entry("chakram-str-2", "DL → NAir", {}),
    ],
    dodgeReads: [
      readEntry("chakram-dr-spot", "spot", "Wait → fused SL → split punish", {}),
      readEntry("chakram-dr-in", "in", "Wait → SL", {}),
      readEntry("chakram-dr-out", "out", "Spin dash chase", {}),
      readEntry("chakram-dr-up", "up", "Wait → NAir", {}),
    ],
    killConfirms: [
      entry("chakram-kc-1", "NSig anti-air read", { damageBand: ["orange", "red"], positioning: "Above." }),
      entry("chakram-kc-2", "DAir spike", { damageBand: ["orange", "red"], positioning: "Off stage." }),
    ],
    neutralTools: [
      entry("chakram-nt-1", "Fused SL as mode threat", {}),
      entry("chakram-nt-2", "Split NAir as spacing tool", {}),
    ],
  },
];

export const WEAPONS_CATALOG = Object.freeze(
  WEAPONS.map((weapon) => Object.freeze({
    ...weapon,
    trueCombos: Object.freeze(weapon.trueCombos),
    strings: Object.freeze(weapon.strings),
    dodgeReads: Object.freeze(weapon.dodgeReads),
    killConfirms: Object.freeze(weapon.killConfirms),
    neutralTools: Object.freeze(weapon.neutralTools),
  }))
);

/* ------------------------------------------------------------------
   Validator — fail-closed. The Weapon Lab renders only validated data.
   ------------------------------------------------------------------ */

const FRAME_CLAIM = /\b(\d{1,3}\s*(?:-|\s)?\s*frames?|\b\d{1,2}\s*fr\b|startup\s*\d|\d{1,3}\s*dmg\b|\d{1,3}\s*damage\b)/i;
// The one documented numeric window this catalog may state, with its source.
const ALLOWED_DOCUMENTED_WINDOW = /nine-frame input window/i;

export function validateWeaponsCatalog(catalog = WEAPONS_CATALOG) {
  const errors = [];
  const seen = new Set();
  if (!Array.isArray(catalog)) return { ok: false, errors: ["catalog must be an array"] };
  const ids = catalog.map((w) => w?.id).sort().join(",");
  if (ids !== [...WEAPON_IDS].sort().join(",")) {
    errors.push(`catalog must contain exactly the 15 weapons (${WEAPON_IDS.join(", ")})`);
  }
  for (const weapon of catalog) {
    const wid = String(weapon?.id ?? "?");
    if (!weapon?.name || !weapon?.archetype) errors.push(`${wid}: name and archetype are required`);
    if (!weapon?.signatureRoles?.neutral || !weapon?.signatureRoles?.side || !weapon?.signatureRoles?.down) {
      errors.push(`${wid}: signatureRoles (neutral/side/down) are required`);
    }
    for (const section of ["trueCombos", "strings", "dodgeReads", "killConfirms", "neutralTools"]) {
      const list = weapon?.[section];
      if (!Array.isArray(list) || list.length < 1) {
        errors.push(`${wid}: ${section} must be a non-empty array`);
        continue;
      }
      for (const item of list) {
        if (!item?.id || seen.has(item.id)) errors.push(`${wid}: ${section} entry ids must exist and be unique (${item?.id})`);
        if (item?.id) seen.add(item.id);
        if (!item?.route) errors.push(`${wid}/${item?.id}: route is required`);
        const texts = [item?.route, item?.windowNote, item?.waitNote, item?.executionCue, item?.positioning, item?.momentum];
        for (const text of texts) {
          if (typeof text !== "string") continue;
          if (FRAME_CLAIM.test(text) && !ALLOWED_DOCUMENTED_WINDOW.test(text)) {
            errors.push(`${wid}/${item.id}: "${text.slice(0, 80)}" states a frame/damage number — only the documented nine-frame dash-jump window with its citation is allowed`);
          }
        }
        const prov = item?.provenance;
        if (!prov || prov.sourceKind !== "community-referenced" || prov.confidence !== "low" || prov.verification !== "awaitingValidation") {
          if (prov?.verification !== "documented-window") {
            errors.push(`${wid}/${item?.id}: provenance must be community-referenced · low · awaitingValidation (or the documented-window exception)`);
          }
        }
        if (!prov?.sourceTitle || !prov?.httpsUrl || !/^\d{4}-\d{2}-\d{2}$/.test(String(prov?.checkedDate ?? ""))) {
          errors.push(`${wid}/${item?.id}: provenance needs sourceTitle, httpsUrl and checkedDate`);
        }
        if (!item?.verify || item.verify.length < 40) {
          errors.push(`${wid}/${item?.id}: a Training-Mode verification procedure is required`);
        }
        if (item?.damageBand && (!Array.isArray(item.damageBand) || item.damageBand.some((band) => !DAMAGE_BANDS.includes(band)))) {
          errors.push(`${wid}/${item?.id}: damageBand values must be white/yellow/orange/red`);
        }
        if (section === "dodgeReads" && !DODGE_DIRECTIONS.includes(item?.direction)) {
          errors.push(`${wid}/${item?.id}: dodgeReads direction must be one of ${DODGE_DIRECTIONS.join(", ")}`);
        }
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

export function getWeapon(id) {
  return WEAPONS_CATALOG.find((weapon) => weapon.id === id) ?? null;
}

export function searchWeaponsCatalog(query) {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return WEAPONS_CATALOG;
  return WEAPONS_CATALOG.filter(
    (weapon) =>
      weapon.name.toLowerCase().includes(q) ||
      weapon.archetype.toLowerCase().includes(q) ||
      weapon.quickNote.toLowerCase().includes(q) ||
      weapon.trueCombos.some((item) => item.route.toLowerCase().includes(q))
  );
}

export function catalogStats() {
  const count = (section) => WEAPONS_CATALOG.reduce((sum, weapon) => sum + weapon[section].length, 0);
  return {
    weapons: WEAPONS_CATALOG.length,
    trueCombos: count("trueCombos"),
    strings: count("strings"),
    dodgeReads: count("dodgeReads"),
    killConfirms: count("killConfirms"),
    neutralTools: count("neutralTools"),
    totalEntries: count("trueCombos") + count("strings") + count("dodgeReads") + count("killConfirms") + count("neutralTools"),
    patchScope: CATALOG_PATCH_SCOPE,
    provenanceLabel: "community-referenced · low confidence · awaitingValidation",
  };
}
