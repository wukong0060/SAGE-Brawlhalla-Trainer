// SAGE FORGE — Game Codex (R1 of the reconstruction roadmap).
// A patch-aware, provenance-gated game reference store. Every record carries its
// source, check date, patch applicability and verification class; validation is
// fail-closed. The Codex never invents frame data, damage values or combo validity:
// records of that class are admitted only when a reliable source exists (see
// docs/COMBAT_MECHANICS_DATABASE_SPEC.md). Facts below are original short summaries,
// not mirrored wiki prose.

export const CODEX_STORE_FORMAT = "forge-codex";
export const CODEX_STORE_VERSION = 1;
export const MAX_CODEX_RECORDS = 1000;
export const CODEX_REVIEWED_ON = "2026-12-24";

export const CODEX_CATEGORIES = Object.freeze([
  "Patch", "Universal mechanics", "Weapon class", "Game mode",
  "Terminology", "Rules & formats", "Legend knowledge"
]);

export const CODEX_SOURCE_KINDS = Object.freeze([
  "Official API", "Official patch notes", "Official Brawlhalla source",
  "In-game Training observation", "Community-maintained wiki",
  "Reputable community reference", "User-submitted"
]);

export const CODEX_VERIFICATION = Object.freeze([
  "Officially documented", "Training-mode observed", "Community-referenced",
  "User-submitted", "Unverified"
]);

export const CODEX_CONFIDENCE = Object.freeze(["High", "Medium", "Low"]);

// Views a codex record may deep-link to; prevents dead in-app links.
export const CODEX_VIEWS = Object.freeze([
  "overview", "pro", "scenario", "library", "simulator", "academy", "competitive",
  "replays", "intelligence", "watch", "notebook", "knowledge", "progress",
  "settings", "codex"
]);

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function boundedString(value, min, max, field) {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) {
    throw new Error(`Codex record ${field} must be a string of ${min}-${max} characters.`);
  }
  return value.trim();
}

function validDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateCodexRecord(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("A codex record must be an object.");
  }
  const record = {};
  record.id = boundedString(input.id, 2, 64, "id");
  if (!ID_PATTERN.test(record.id)) throw new Error(`Codex id "${record.id}" must be kebab-case letters/digits.`);
  if (!CODEX_CATEGORIES.includes(input.category)) throw new Error(`Codex record ${record.id}: unknown category "${input.category}".`);
  record.category = input.category;
  record.title = boundedString(input.title, 4, 120, "title");
  record.summary = boundedString(input.summary, 10, 600, "summary");

  if (!Array.isArray(input.facts) || input.facts.length < 1 || input.facts.length > 12) {
    throw new Error(`Codex record ${record.id}: facts must be an array of 1-12 strings.`);
  }
  record.facts = input.facts.map((fact, index) => boundedString(fact, 8, 240, `fact ${index + 1}`));

  const p = input.provenance;
  if (!p || typeof p !== "object" || Array.isArray(p)) throw new Error(`Codex record ${record.id}: provenance object is required.`);
  if (!CODEX_SOURCE_KINDS.includes(p.sourceKind)) throw new Error(`Codex record ${record.id}: unknown sourceKind "${p.sourceKind}".`);
  const provenance = { sourceKind: p.sourceKind };
  provenance.sourceTitle = boundedString(p.sourceTitle, 4, 140, "provenance.sourceTitle");
  const url = boundedString(p.sourceUrl, 8, 300, "provenance.sourceUrl");
  if (!/^https:\/\//.test(url)) throw new Error(`Codex record ${record.id}: sourceUrl must be an https URL.`);
  provenance.sourceUrl = url;
  if (!validDate(p.checkedOn)) throw new Error(`Codex record ${record.id}: checkedOn must be a valid YYYY-MM-DD date.`);
  provenance.checkedOn = p.checkedOn;
  if (!Number.isInteger(p.reviewDays) || p.reviewDays < 7 || p.reviewDays > 365) {
    throw new Error(`Codex record ${record.id}: reviewDays must be an integer between 7 and 365.`);
  }
  provenance.reviewDays = p.reviewDays;
  record.provenance = provenance;

  if (!input.patch || typeof input.patch !== "object" || Array.isArray(input.patch)) {
    throw new Error(`Codex record ${record.id}: patch scope object is required.`);
  }
  const since = boundedString(input.patch.since, 1, 24, "patch.since");
  const until = input.patch.until === null || input.patch.until === undefined ? null : boundedString(input.patch.until, 1, 24, "patch.until");
  record.patch = { since, until };

  if (!CODEX_VERIFICATION.includes(input.verification)) throw new Error(`Codex record ${record.id}: unknown verification "${input.verification}".`);
  record.verification = input.verification;
  if (!CODEX_CONFIDENCE.includes(input.confidence)) throw new Error(`Codex record ${record.id}: unknown confidence "${input.confidence}".`);
  record.confidence = input.confidence;

  record.relatedView = boundedString(input.relatedView, 3, 40, "relatedView");
  if (!CODEX_VIEWS.includes(record.relatedView)) throw new Error(`Codex record ${record.id}: relatedView "${record.relatedView}" is not a known view.`);
  record.relatedLabel = boundedString(input.relatedLabel, 3, 80, "relatedLabel");

  if (input.tags !== undefined) {
    if (!Array.isArray(input.tags) || input.tags.length > 8) throw new Error(`Codex record ${record.id}: tags must be an array of at most 8 strings.`);
    record.tags = input.tags.map((tag, index) => boundedString(tag, 2, 24, `tag ${index + 1}`));
  } else {
    record.tags = [];
  }
  return record;
}

export function validateCodexStore(records) {
  if (!Array.isArray(records)) throw new Error("A codex store must be an array.");
  if (records.length > MAX_CODEX_RECORDS) throw new Error(`Codex store exceeds the ${MAX_CODEX_RECORDS}-record limit.`);
  const seen = new Set();
  return records.map((input, index) => {
    const record = validateCodexRecord(input);
    if (seen.has(record.id)) throw new Error(`Codex store has a duplicate id at index ${index}: ${record.id}`);
    seen.add(record.id);
    return record;
  });
}

export function isRecordStale(record, today) {
  const checked = new Date(`${record.provenance.checkedOn}T00:00:00Z`).getTime();
  const horizon = checked + record.provenance.reviewDays * 86400000;
  const reference = validDate(today) ? new Date(`${today}T00:00:00Z`).getTime() : Date.now();
  return reference >= horizon;
}

function codexHaystack(record) {
  return [record.id, record.category, record.title, record.summary, ...record.facts, ...record.tags]
    .join(" ").toLowerCase();
}

export function searchCodex(records, query) {
  const tokens = String(query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [...records];
  return records.filter((record) => {
    const haystack = codexHaystack(record);
    return tokens.every((token) => haystack.includes(token));
  });
}

export function filterCodex(records, options = {}) {
  const { category, verification, sourceKind, includeStale = true, today } = options;
  return records.filter((record) => {
    if (category && category !== "all" && record.category !== category) return false;
    if (verification && verification !== "all" && record.verification !== verification) return false;
    if (sourceKind && sourceKind !== "all" && record.provenance.sourceKind !== sourceKind) return false;
    if (!includeStale && isRecordStale(record, today)) return false;
    return true;
  });
}

export function codexPatchTimeline(records) {
  return records
    .filter((record) => record.category === "Patch")
    .sort((a, b) => {
      if (a.provenance.checkedOn !== b.provenance.checkedOn) {
        return a.provenance.checkedOn < b.provenance.checkedOn ? 1 : -1;
      }
      // One shared review date across seeds: order by patch number instead.
      return String(b.patch.since).localeCompare(String(a.patch.since), undefined, { numeric: true });
    });
}

export function getCodexCategories(records) {
  return [...new Set(records.map((record) => record.category))];
}

export function countStaleRecords(records, today) {
  return records.filter((record) => isRecordStale(record, today)).length;
}

const wiki = (slug) => `https://brawlhalla.wiki.gg/wiki/${slug}`;
const checked = () => ({ checkedOn: CODEX_REVIEWED_ON, reviewDays: 90 });
const shortReview = () => ({ checkedOn: CODEX_REVIEWED_ON, reviewDays: 30 });

function record(id, category, title, summary, facts, sourceKind, sourceTitle, sourceUrl, options = {}) {
  return {
    id, category, title, summary, facts,
    provenance: { sourceKind, sourceTitle, sourceUrl, ...(options.reviewDays ? shortReview() : checked()) },
    patch: { since: options.since ?? "10.00", until: null },
    verification: options.verification ?? "Community-referenced",
    confidence: options.confidence ?? "Medium",
    relatedView: options.relatedView ?? "codex",
    relatedLabel: options.relatedLabel ?? "Back to Game Codex",
    tags: options.tags ?? []
  };
}

// Seed content — only facts the audit could source. Weapon-class and mechanic records are
// deliberately qualitative; damage/frame/combo specifics require the evidence bar in
// docs/COMBAT_MECHANICS_DATABASE_SPEC.md and are absent here on purpose.
export const CODEX_SEED = Object.freeze(validateCodexStore([
  record("patch-11-02", "Patch", "Patch 11.02 — official patch notes",
    "Current official patch entry (checked 2026-12-24).",
    [
      "Released 8 December 2026 per the official patch notes.",
      "Brawlhalla x My Hero Academia crossover event starts 9 December: three Mythic Crossovers (Midoriya / Tezca, Bakugo / Petra, Todoroki / Caspian) and the U.S.J. Facility event map, which has a ceiling over the main platform.",
      "Balance adjustments are listed for Axe, Battle Boots, Blasters, Bow, Cannon, Gauntlets, Hammer, Katars, Rocket Lance, Scythe, Spear and Unarmed; no Sword, Orb, Chakram or Greatsword lines appear.",
      "Weapon Spawn experimental update graduates into all queues: holding a weapon deactivates the closest weapon spawn until none remain; Training Mode and replays gain a weapon-spawn viewer.",
      "In-Game Tournaments move to Open Beta: seeding now uses peak Elo, the loser of a match strikes maps first for the following match, and tournament history shows the Valhallan rank icon.",
      "No map-pool rotation is listed in the 11.02 notes; the 11.01 official rotation stands. Numeric balance values stay in the official notes and await Training-Mode validation here."
    ],
    "Official patch notes", "Brawlhalla official patch notes — Patch 11.02", "https://www.brawlhalla.com/news/patch-1102-my-hero-academia/",
    { since: "11.02", verification: "Officially documented", confidence: "High", reviewDays: 30, tags: ["patch", "balance", "crossover", "tournaments"] }),

  record("patch-11-01", "Patch", "Patch 11.01 — official patch notes",
    "Prior official patch entry (11.02 is current; checked 2026-11-25).",
    [
      "Released 18 November 2026 per the official patch notes.",
      "Adds the 71st legend, Morgwyn the Dreadknight.",
      "Starts the In-Game Tournaments closed beta (phase 1): ~16-player brackets split by region & Elo, double elimination, best-of-3 sets, sign-up in the Ranked tab.",
      "Rotates the official Tournament pools: 1v1 drops Small World's End and Demon Island for Shrek's Swamp and Eternity's End; 2v2 drops Jikoku and Shiganshina District for the same two.",
      "Standard pools lose stages as well (removals only listed): Starlight Falls, Temple Climb, Siege of Lions, Spirit Realm Showdown, plus Thundergard Stadium and Temple Ruins in 2v2.",
      "No legend/weapon balance changes in Patch 11.01; balance-sensitive codex facts stay patch-scoped until re-validated."
    ],
    "Official patch notes", "Brawlhalla official patch notes — Patch 11.01", "https://www.brawlhalla.com/news/patch-1101-morgwyn",
    { since: "11.01", verification: "Officially documented", confidence: "High", reviewDays: 30, tags: ["patch", "tournaments", "maps"] }),

  record("patch-11-00", "Patch", "Patch 11.00 — official patch notes",
    "Earlier official patch entry (11.02 is current).",
    [
      "Released 13 October 2026 according to the official patch-notes feed.",
      "Adds a Training Mode weapon-spawn viewer.",
      "Includes weapon balance changes; specific values are pending in-game validation in this workspace.",
      "Balance-sensitive codex facts stay patch-scoped until re-validated against this patch."
    ],
    "Official patch notes", "Brawlhalla official news & patch notes index", "https://www.brawlhalla.com/news/",
    { since: "11.00", verification: "Officially documented", confidence: "Medium", reviewDays: 30, tags: ["patch", "training-mode", "balance"] }),

  record("mechanic-dodge-evasion", "Universal mechanics", "Dodge & evasion",
    "Universal defensive movement shared by every legend.",
    [
      "Ground and air dodges provide brief evasion and repositioning options.",
      "Dodge availability is limited by cooldowns and recent actions; treat exact windows as unverified here.",
      "Dodge direction is readable by opponents, which is why dodge habits matter in review."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Dodge", wiki("Dodge"),
    { relatedView: "library", relatedLabel: "Open timing & review lab", tags: ["defense", "dodge", "universal"] }),

  record("mechanic-dash-jump", "Universal mechanics", "Dash, dash-jump & ground movement",
    "Ground mobility vocabulary used across the movement simulator and challenges.",
    [
      "Dash gives a quick grounded burst; dash-jump extends mobility into the air.",
      "Fast-fall increases aerial descent speed after an aerial input.",
      "The movement sandbox approximates these motions; its values are calibration, not game constants."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Movement", wiki("Movement"),
    { relatedView: "simulator", relatedLabel: "Open movement simulator", tags: ["movement", "dash", "universal"] }),

  record("mechanic-fast-fall", "Universal mechanics", "Fast-fall & air steering",
    "Aerial control fundamentals practised in the sandbox.",
    [
      "Holding down during a fall fast-falls, shortening aerial recovery time.",
      "Air steering adjusts horizontal drift during jumps and aerials.",
      "Calibration samples for these motions exist per legend and stance in the movement simulator."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Aerial movement", wiki("Aerial"),
    { relatedView: "simulator", relatedLabel: "Open movement simulator", tags: ["movement", "aerial", "universal"] }),

  record("legend-stance-stats", "Legend knowledge", "Legend stats & stances",
    "How legend statistics are handled honestly in this workspace.",
    [
      "Each legend publishes Strength, Dexterity, Defense, Speed plus stance variants.",
      "In-app verified calibration data currently covers Hattori, Yumiko and Petra only.",
      "The full roster is available through the official API when an API key is configured.",
      "No unsupported stat-to-physics conversion is claimed anywhere in the platform."
    ],
    "Official API", "Brawlhalla Developer API — static legend data", "https://dev.brawlhalla.com/",
    { verification: "Officially documented", confidence: "High", relatedView: "competitive", relatedLabel: "Open Account & Legend data", tags: ["legends", "stats", "stances"] }),

  record("legend-weapon-pairings", "Legend knowledge", "Legend weapon pairings",
    "Every legend pairs exactly two weapon classes.",
    [
      "A legend's identity combines its stat line and its two weapon classes.",
      "The complete roster directory is not yet sourced in this workspace; coverage grows only with verified sources.",
      "Weapon-class reference pages below describe class roles, not legend-specific data."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Legends", wiki("Legends"),
    { relatedView: "competitive", relatedLabel: "Open legend data", tags: ["legends", "weapons"] }),

  ...[
    ["Sword", "Fast, slash-focused melee kit with reliable neutral pokes and straightforward follow-ups."],
    ["Hammer", "Heavy melee class built around big swing commitment and strong knockback at the cost of speed."],
    ["Rocket Lance", "Thrusting lance class with strong horizontal reach and signature commitment."],
    ["Blasters", "Ranged pistol class that controls space with quick shots and sustained pressure."],
    ["Bow", "Versatile ranged class mixing charged shots, movement options and arcing control."],
    ["Scythe", "Trickster melee class famous for grab-based strings and offstage threat."],
    ["Spear", "Long-reach poking class with strong aerial control and spacing tools."],
    ["Katars", "Fast, flurry-oriented melee class focused on rapid light strings."],
    ["Axe", "Slow, heavy swing class with wide arcs and punishing knockback."],
    ["Gauntlets", "Compact brawler class with quick strings and strong close-range control."],
    ["Cannon", "Mid-range explosive class blending shots with heavy melee swings."],
    ["Orb", "Versatile class pairing energy projectiles with close-range orb strikes."],
    ["Greatsword", "Stance-shifting heavy class with charged swings and long-reaching cleaves."],
    ["Battle Boots", "Kick-focused melee class emphasizing quick footwork and target-locked pressure."]
  ].map(([name, blurb]) => record(
    `weapon-${name.toLowerCase().replace(/\s+/g, "-")}`,
    "Weapon class", `${name} — weapon class`,
    blurb,
    [
      `${name} is one of the fourteen weapon classes legends can pair.`,
      "Move-specific damage, force and frame values are intentionally not recorded without a verified source.",
      "Check the official patch notes for balance changes before relying on any class impression."
    ],
    "Community-maintained wiki", `Brawlhalla Wiki — ${name}`, wiki(name.replace(/\s+/g, "_")),
    { tags: ["weapons", name.toLowerCase()] })
  ),

  record("mode-ranked-1v1", "Game mode", "Ranked 1v1",
    "Competitive ladder queue for solo play.",
    [
      "Supported by the official API endpoints this workspace integrates.",
      "Tier, peak rating, region and global rank snapshots are cached with source dates."
    ],
    "Official API", "Brawlhalla Developer API — ranked endpoints", "https://dev.brawlhalla.com/",
    { since: "10.00", verification: "Officially documented", confidence: "High", relatedView: "competitive", relatedLabel: "Open Account & Legend data", tags: ["ranked", "1v1", "modes"] }),
  record("mode-ranked-team", "Game mode", "Ranked 2v2 & 3v3",
    "Team ladder queues for partnered play.",
    [
      "Team snapshots expose partner, rating, peak and win/game records via the API.",
      "Team-play curricula in this workspace remain learning resources, not live team integration."
    ],
    "Official API", "Brawlhalla Developer API — team endpoints", "https://dev.brawlhalla.com/",
    { verification: "Officially documented", confidence: "High", relatedView: "competitive", relatedLabel: "Open Account & Legend data", tags: ["ranked", "2v2", "3v3", "modes"] }),
  record("mode-custom-offline", "Game mode", "Custom, free-for-all & offline play",
    "Lobby-based and offline modes used for controlled practice.",
    [
      "Custom online lobbies support controlled practice setups with friends or bots.",
      "Offline Training Mode is the native environment the Training Environment planner configures.",
      "Brawl of the Week rotates limited-time modes with varying rules."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Game modes", wiki("Game_Modes"),
    { relatedView: "library", relatedLabel: "Open Training Environment planner", tags: ["modes", "custom", "training"] }),

  record("term-true-combo", "Terminology", "True combo",
    "A sequence the opponent cannot escape between hits.",
    [
      "Truth is damage-, stance- and patch-dependent; unverified combo claims are not recorded here.",
      "Verify sequences in native Training Mode before treating them as true."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Combo", wiki("Combo"),
    { relatedView: "scenario", relatedLabel: "Open scenario lab", tags: ["terminology", "combos"] }),
  record("term-dodge-window", "Terminology", "Dodge window",
    "The time window in which an opponent can act defensively.",
    [
      "Reading whether a window existed is the basis of punish analysis.",
      "Input-only replays cannot prove a dodge window; they only show recorded inputs."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Dodge", wiki("Dodge"),
    { relatedView: "watch", relatedLabel: "Open replay data viewer", tags: ["terminology", "defense"] }),
  record("term-neutral-game", "Terminology", "Neutral game",
    "The phase where neither player has a clear advantage.",
    [
      "Neutral decisions cover approach, spacing, disengagement and whiff awareness.",
      "The scenario lab trains neutral decisions without claiming positional replay data."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Neutral game", wiki("Neutral_game"),
    { relatedView: "scenario", relatedLabel: "Open scenario lab", tags: ["terminology", "neutral"] }),
  record("term-whiff-punish", "Terminology", "Whiff punish",
    "Punishing an attack that missed.",
    [
      "Whiff recognition depends on range awareness and patience.",
      "Replay input logs can suggest committed inputs, not whether contact occurred."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Whiff", wiki("Whiff"),
    { relatedView: "watch", relatedLabel: "Open replay data viewer", tags: ["terminology", "punish"] }),
  record("term-stage-control", "Terminology", "Stage control",
    "Owning the useful space on a stage.",
    [
      "Centre, edge and platform relationships drive routing decisions.",
      "Abstracted stage layouts exist in the movement sandbox for spatial practice."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Stage", wiki("Stage"),
    { relatedView: "simulator", relatedLabel: "Open movement simulator", tags: ["terminology", "stages"] }),
  record("term-edgeguard", "Terminology", "Edgeguard",
    "Challenging an opponent who is off the stage.",
    [
      "Edgeguarding trades recovery risk for KO potential.",
      "No dedicated edgeguard curriculum exists yet; stage-space blueprints cover adjacent literacy."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Edgeguard", wiki("Edgeguard"),
    { relatedView: "scenario", relatedLabel: "Open scenario lab", tags: ["terminology", "edgeguard"] }),

  record("rules-stage-striking", "Rules & formats", "Tournament stages & striking",
    "How competitive formats select stages.",
    [
      "Tournament rulesets commonly define a legal-stage list and a striking order.",
      "Always source the specific event's ruleset; this workspace stores rulesets only from named official sources."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Tournament rules", wiki("Tournament"),
    { relatedView: "knowledge", relatedLabel: "Open Pro Study workspace", tags: ["rules", "tournaments", "stages"] }),

  // v5.0.0 coverage expansion — records mirrored from the workspace's wiki research
  // snapshot (docs/WIKI_RESEARCH_SNAPSHOT.md) and the curated knowledge base; every
  // fact below is qualitative and dated, never a balance or frame claim.
  record("mode-strikeout", "Game mode", "Strikeout & variant queues",
    "Casual queue family where each player cycles through multiple legends.",
    [
      "The wiki's modes index describes Strikeout as a match in which each participant plays a sequence of different randomly drawn legends.",
      "Variant queues appear and rotate; treat the current rotation as in-game information, not a stored fact.",
      "Because legends rotate within one match, loadout-specific conclusions do not transfer from other queues."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Modes", wiki("Modes"),
    { relatedView: "codex", relatedLabel: "Back to Game Codex", tags: ["casual", "rotation", "modes"] }),
  record("mode-brawl-of-the-week", "Game mode", "Brawl of the Week",
    "Rotating featured playlist on the main menu.",
    [
      "The wiki documents Brawl of the Week as the rotating featured playlist slot in the main menu.",
      "Rules, mutators and rewards change with each rotation; this record deliberately stores no per-rotation specifics.",
      "Check the in-game description each week before drawing conclusions from matches played in it."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Modes", wiki("Modes"),
    { relatedView: "codex", relatedLabel: "Back to Game Codex", tags: ["rotation", "playlist"] }),
  record("mode-custom-rooms", "Game mode", "Custom Online rooms & lobbies",
    "Player-hosted lobbies with configurable settings.",
    [
      "The wiki's Custom Online reference documents configurable lobbies and a browser for public rooms.",
      "Lobby settings are chosen by the host, so results from custom rooms are not comparable with ranked data.",
      "Room codes and spectating support practice reviews without third-party tools."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Custom Online", wiki("Custom_Online"),
    { relatedView: "competitive", relatedLabel: "Open Account & Legend data", tags: ["lobby", "custom", "practice"] }),
  record("platform-crossplay", "Terminology", "Cross-play & account linking",
    "One account family across platform ecosystems.",
    [
      "The wiki's account-linking reference describes linking platform accounts for cross-progression.",
      "Linked platforms share purchased items and progression according to the official rules of each platform store.",
      "Forge never requests credentials; API synchronisation uses the official Developer API key only."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Account linking", wiki("Account_Linking"),
    { relatedView: "competitive", relatedLabel: "Open Account & Legend data", tags: ["crossplay", "accounts"] }),
  record("lore-valhalla-frame", "Legend knowledge", "Lore frame: Valhalla gathering",
    "Narrative background that motivates the roster.",
    [
      "The wiki's lore index describes Valhalla as the gathering point for the game's characters and connects their biographies.",
      "Lore is fictional background: it carries no gameplay or balance information.",
      "Character biographies remain separate from their published stat lines."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Lore", wiki("Lore"),
    { relatedView: "codex", relatedLabel: "Back to Game Codex", tags: ["lore", "setting"] }),
  record("events-titles-history", "Game mode", "Event titles & competitive milestones",
    "Titles earned through events and historical competitive results.",
    [
      "The wiki's titles reference documents titles and historical milestones associated with competitive events.",
      "Titles are cosmetic identifiers; they are not treated here as skill measurements.",
      "Historical event titles are user-recorded in this workspace only with a source and date."
    ],
    "Community-maintained wiki", "Brawlhalla Wiki — Titles", wiki("Titles"),
    { relatedView: "knowledge", relatedLabel: "Open Pro Study workspace", tags: ["titles", "events", "history"] })
]));

export const CODEX_STATS = Object.freeze({
  recordCount: CODEX_SEED.length,
  categoryCount: getCodexCategories(CODEX_SEED).length,
  reviewedOn: CODEX_REVIEWED_ON,
  storeFormat: CODEX_STORE_FORMAT,
  storeVersion: CODEX_STORE_VERSION
});
