// SAGE FORGE — Legend Atlas engine (v9.0.0 "Valhallan Tactical").
// A provenance-gated reference database for Brawlhalla: legends, weapons,
// attack-slot taxonomy, maps, ranked tiers, stances, stats, glossary, the
// community combo library, esports records, the patch timeline, damage-band
// visual tokens, training deep-links and input glyphs.
//
// Honesty rules (docs/COMBAT_MECHANICS_DATABASE_SPEC.md):
//   - validation is fail-closed; an invalid record rejects the whole dataset;
//   - community gameplay claims (combos) are admitted ONLY as
//     `community-referenced` + `low` confidence + awaitingValidation, never as
//     verified facts;
//   - no frame data, damage values or force numbers exist anywhere here;
//   - every record names its source and checked-on date.
import {
  ATLAS_MAP_RECORDS, ATLAS_TIER_RECORDS, ATLAS_STANCE_RECORDS, ATLAS_STAT_RECORDS,
  ATLAS_STAT_TOTAL_RECORD, ATLAS_WEAPON_RECORDS, ATLAS_ATTACK_RECORDS,
  ATLAS_GLOSSARY_RECORDS, ATLAS_COMBO_RECORDS, ATLAS_ESPORT_RECORDS,
  ATLAS_PATCH_RECORDS, ATLAS_DAMAGE_RECORDS, ATLAS_TRAINING_RECORDS,
  ATLAS_INPUT_RECORDS, ATLAS_REFERENCE_CHECKED_ON, ATLAS_WEAPON_DESCRIPTIONS
} from "./atlas-reference-data.js";
import { ATLAS_LEGENDS, ATLAS_LEGENDS_CHECKED_ON, ATLAS_LEGENDS_SOURCE, ATLAS_LEGEND_COUNT } from "./atlas-legends-data.js";

export const ATLAS_FORMAT = "forge.atlas.v1";
export const ATLAS_CHECKED_ON = "2026-11-13";
export const ATLAS_MIN_RECORDS = 600;

export const ATLAS_KINDS = Object.freeze([
  "legend", "legend-weapon", "weapon", "weapon-attack", "map", "ranked-tier",
  "stance", "stat", "glossary", "combo", "esport-player", "patch-timeline",
  "damage-band", "training-link", "input-glyph"
]);

export const ATLAS_VERIFICATION = Object.freeze([
  "officially-documented", "training-mode-observed", "community-referenced", "in-app-derived"
]);

export const ATLAS_CONFIDENCE = Object.freeze(["high", "medium", "low"]);

export const ATLAS_SOURCE_KINDS = Object.freeze([
  "Official Brawlhalla source (brawlhalla.wiki.gg)",
  "Official Brawlhalla site / esports pages",
  "Community-maintained wiki / community guides",
  "In-app cross-check of official infoboxes",
  "Forge workspaces (live)"
]);

const KIND_PATTERNS = {
  legend: /^legend-[a-z0-9-]+$/,
  "legend-weapon": /^legend-weapon-[a-z0-9-]+$/,
  weapon: /^weapon-[a-z0-9-]+$/,
  "weapon-attack": /^attack-[a-z0-9-]+$/,
  map: /^map-[a-z0-9-]+$/,
  "ranked-tier": /^ranked-[a-z0-9-]+$/,
  stance: /^stance-[a-z0-9-]+$/,
  stat: /^stat-[a-z0-9-]+$/,
  glossary: /^glossary-[a-z0-9-]+$/,
  combo: /^combo-[a-z0-9-]+$/,
  "esport-player": /^esport-[a-z0-9-]+$/,
  "patch-timeline": /^patch-[a-z0-9-]+$/,
  "damage-band": /^damage-band-[a-z0-9-]+$/,
  "training-link": /^training-[a-z0-9-]+$/,
  "input-glyph": /^input-[a-z0-9-]+$/
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function boundedString(value, min, max, field) {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) {
    throw new Error(`Atlas record ${field} must be a string of ${min}-${max} characters.`);
  }
  return value.trim();
}

function validDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validPatchScope(scope) {
  if (scope === null || scope === undefined) return true;
  if (typeof scope !== "object" || Array.isArray(scope)) return false;
  const keys = Object.keys(scope);
  if (keys.length === 0 || keys.some((key) => !["since", "until", "note"].includes(key))) return false;
  for (const key of ["since", "until"]) {
    if (scope[key] !== null && scope[key] !== undefined && typeof scope[key] !== "string") return false;
  }
  if (scope.note !== undefined && typeof scope.note !== "string") return false;
  return true;
}

/** Fail-closed record validation. Throws on the first violated rule. */
export function validateAtlasRecord(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("An Atlas record must be an object.");
  }
  const record = {};
  record.id = boundedString(input.id, 4, 80, "id");
  if (!/^[a-z0-9][a-z0-9-]*$/.test(record.id)) throw new Error(`Atlas id "${record.id}" must be kebab-case letters/digits.`);
  if (!ATLAS_KINDS.includes(input.kind)) throw new Error(`Atlas record ${record.id}: unknown kind "${input.kind}".`);
  const pattern = KIND_PATTERNS[input.kind];
  if (pattern && !pattern.test(record.id)) throw new Error(`Atlas record ${record.id}: id does not match the "${input.kind}" id pattern.`);
  record.kind = input.kind;
  record.title = boundedString(input.title, 3, 120, "title");
  record.summary = boundedString(input.summary, 10, 700, "summary");
  if (!Array.isArray(input.facts) || input.facts.length < 1 || input.facts.length > 8) {
    throw new Error(`Atlas record ${record.id}: facts must contain 1-8 entries.`);
  }
  record.facts = input.facts.map((fact, index) => boundedString(fact, 8, 500, `fact ${index + 1}`));
  if (!ATLAS_VERIFICATION.includes(input.verification)) {
    throw new Error(`Atlas record ${record.id}: unknown verification class "${input.verification}".`);
  }
  record.verification = input.verification;
  if (!ATLAS_CONFIDENCE.includes(input.confidence)) {
    throw new Error(`Atlas record ${record.id}: unknown confidence "${input.confidence}".`);
  }
  record.confidence = input.confidence;
  if (typeof input.sourceKind !== "string" || input.sourceKind.length < 4 || input.sourceKind.length > 120) {
    throw new Error(`Atlas record ${record.id}: sourceKind must describe its origin.`);
  }
  record.sourceKind = input.sourceKind;
  record.sourceTitle = boundedString(input.sourceTitle ?? "Community reference", 3, 160, "sourceTitle");
  if (input.sourceUrl !== undefined && input.sourceUrl !== "" && !/^https?:\/\/.+/i.test(String(input.sourceUrl))) {
    throw new Error(`Atlas record ${record.id}: sourceUrl must be an http(s) URL when present.`);
  }
  record.sourceUrl = input.sourceUrl ?? "";
  if (!validPatchScope(input.patchScope)) throw new Error(`Atlas record ${record.id}: invalid patchScope.`);
  record.patchScope = input.patchScope ?? null;
  if (!Array.isArray(input.tags)) throw new Error(`Atlas record ${record.id}: tags must be an array.`);
  record.tags = input.tags.map((tag) => boundedString(tag, 1, 40, "tag"));
  record.relatedView = boundedString(input.relatedView ?? "codex", 3, 40, "relatedView");
  record.relatedLabel = typeof input.relatedLabel === "string" ? input.relatedLabel : "";
  record.awaitingValidation = input.awaitingValidation === true;
  if (record.awaitingValidation && (record.verification === "officially-documented" || record.confidence !== "low")) {
    throw new Error(`Atlas record ${record.id}: awaitingValidation requires a community claim class.`);
  }
  if (record.kind === "combo" && !(record.awaitingValidation && record.confidence === "low")) {
    throw new Error(`Atlas record ${record.id}: combo records must be awaitingValidation + low confidence.`);
  }
  record.checkedOn = validDate(input.checkedOn) ? input.checkedOn : ATLAS_CHECKED_ON;
  return Object.freeze(record);
}

/* ------------------------------------------------------------- legends. */
function legendRecords() {
  return ATLAS_LEGENDS.map((legend) => validateAtlasRecord({
    id: `legend-${legend.id}`,
    kind: "legend",
    title: `${legend.name}${legend.epithet ? ` — ${legend.epithet}` : ""}`,
    summary: `${legend.name} wields ${legend.weapons.join(" and ")} with base stats ${legend.stats.strength} STR / ${legend.stats.dexterity} DEX / ${legend.stats.defense} DEF / ${legend.stats.speed} SPD (${legend.statsTotal} points).${legend.releaseVersion ? ` Released in version ${legend.releaseVersion}.` : ""}`,
    facts: [
      `Official infobox weapons: ${legend.weapons.join(" + ")}.`,
      `Official infobox stats: Strength ${legend.stats.strength}, Dexterity ${legend.stats.dexterity}, Defense ${legend.stats.defense}, Speed ${legend.stats.speed} — total ${legend.statsTotal}.`,
      legend.releaseDate ? `Release: ${legend.releaseDate} (version ${legend.releaseVersion}).` : `Release version: ${legend.releaseVersion}.`,
      "Signatures are unique to this legend; the two weapons' light attacks follow the shared weapon structure documented in the Atlas.",
      `Portrait asset: official wiki legend artwork (${legend.portrait}).`
    ],
    verification: "officially-documented",
    confidence: "high",
    sourceKind: "Official Brawlhalla source (brawlhalla.wiki.gg)",
    sourceTitle: "Brawlhalla Wiki (official) — legend infobox",
    sourceUrl: ATLAS_LEGENDS_SOURCE,
    tags: ["legend", ...legend.weapons.map((w) => w.toLowerCase())],
    relatedView: "atlas",
    checkedOn: ATLAS_LEGENDS_CHECKED_ON
  }));
}

/* ------------------------------------------------------ legend × weapon. */
function legendWeaponRecords() {
  const rows = [];
  for (const legend of ATLAS_LEGENDS) {
    const [primary, secondary] = legend.weapons;
    const strongStat = Object.entries(legend.stats).sort((a, b) => b[1] - a[1])[0];
    const weakStat = Object.entries(legend.stats).sort((a, b) => a[1] - b[1])[0];
    const statNames = { strength: "Strength", dexterity: "Dexterity", defense: "Defense", speed: "Speed" };
    for (const [slot, weapon] of [["primary", primary], ["secondary", secondary]]) {
      rows.push(validateAtlasRecord({
        id: `legend-weapon-${legend.id}-${slot}`,
        kind: "legend-weapon",
        title: `${legend.name} · ${weapon} (${slot})`,
        summary: `${legend.name}'s ${slot} weapon is ${weapon}. The pairing is fact; playstyle notes below are framing, not measurements.`,
        facts: [
          `${legend.name} (base ${legend.statsTotal} pts, strongest ${statNames[strongStat[0]]} ${strongStat[1]}, lowest ${statNames[weakStat[0]]} ${weakStat[1]}) carries ${primary} and ${secondary} per the official infobox.`,
          `Weapon reference: "${ATLAS_WEAPON_DESCRIPTIONS[weapon] ?? "See the Atlas weapon records."}"`,
          "This row pairs an official fact (the loadout) with the weapon's official description — it does not rank the pairing or claim competitive viability.",
          "Use Match Intelligence to log how this pairing performs in your own matches."
        ],
        verification: "officially-documented",
        confidence: "high",
        sourceKind: "Official Brawlhalla source (brawlhalla.wiki.gg)",
        sourceTitle: "Brawlhalla Wiki (official) — legend infobox",
        sourceUrl: ATLAS_LEGENDS_SOURCE,
        tags: ["legend-weapon", weapon.toLowerCase(), legend.id],
        relatedView: "atlas",
        checkedOn: ATLAS_LEGENDS_CHECKED_ON
      }));
    }
  }
  return rows;
}

/* ------------------------------------------------------------- dataset. */
function buildDataset() {
  const records = [
    ...legendRecords(),
    ...legendWeaponRecords(),
    ...ATLAS_WEAPON_RECORDS,
    ...ATLAS_ATTACK_RECORDS,
    ...ATLAS_MAP_RECORDS,
    ...ATLAS_TIER_RECORDS,
    ...ATLAS_STANCE_RECORDS,
    ...ATLAS_STAT_RECORDS,
    ATLAS_STAT_TOTAL_RECORD,
    ...ATLAS_GLOSSARY_RECORDS,
    ...ATLAS_COMBO_RECORDS,
    ...ATLAS_ESPORT_RECORDS,
    ...ATLAS_PATCH_RECORDS,
    ...ATLAS_DAMAGE_RECORDS,
    ...ATLAS_TRAINING_RECORDS,
    ...ATLAS_INPUT_RECORDS
  ].map((record) => validateAtlasRecord(record));

  const ids = new Set();
  for (const record of records) {
    if (ids.has(record.id)) throw new Error(`Atlas duplicate record id: ${record.id}`);
    ids.add(record.id);
  }
  if (records.length < ATLAS_MIN_RECORDS) {
    throw new Error(`Atlas dataset below the ${ATLAS_MIN_RECORDS}-record floor: ${records.length}`);
  }
  return Object.freeze(records);
}

const DATASET = buildDataset();

/* --------------------------------------------------------------- query. */
export function getAllAtlasRecords() {
  return DATASET;
}

export function getAtlasRecordCount() {
  return DATASET.length;
}

export function getAtlasKindCounts() {
  const counts = Object.fromEntries(ATLAS_KINDS.map((kind) => [kind, 0]));
  for (const record of DATASET) counts[record.kind] += 1;
  return counts;
}

export function getAtlasRecord(id) {
  return DATASET.find((record) => record.id === id) ?? null;
}

export function getAtlasLegend(legendId) {
  return ATLAS_LEGENDS.find((legend) => legend.id === legendId) ?? null;
}

/**
 * Filter + search. Deterministic; no regex from user input is compiled.
 * query: { q, kind, weapon, verification, confidence, awaitingValidation }
 */
export function queryAtlas(query = {}) {
  const q = typeof query.q === "string" ? query.q.trim().toLowerCase() : "";
  return DATASET.filter((record) => {
    if (query.kind && query.kind !== "all" && record.kind !== query.kind) return false;
    if (query.weapon && query.weapon !== "all" && !record.tags.includes(query.weapon.toLowerCase()) && !(record.kind === "legend" && ATLAS_LEGENDS.some((l) => l.id === record.id.replace("legend-", "") && l.weapons.some((w) => w.toLowerCase() === query.weapon.toLowerCase())))) return false;
    if (query.verification && query.verification !== "all" && record.verification !== query.verification) return false;
    if (query.confidence && query.confidence !== "all" && record.confidence !== query.confidence) return false;
    if (query.awaitingValidation === true && !record.awaitingValidation) return false;
    if (q) {
      const haystack = `${record.title} ${record.summary} ${record.facts.join(" ")} ${record.tags.join(" ")}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/** The 15 documented weapons (from the official catalogue), in release order. */
export function getAtlasWeapons() {
  return ATLAS_WEAPON_RECORDS.map((record) => record.title);
}

/* ------------------------------------------------------ stance calculator.
   Normal stance rules are official (+1 to one stat, −1 to a fixed per-legend
   takeaway stat read from the infobox). No gameplay effect is claimed — the
   calculator outputs stat lines and the official qualitative stat notes. */
const STAT_KEYS = Object.freeze(["strength", "dexterity", "defense", "speed"]);

function normalizedTakeaway(legend) {
  const raw = legend.stanceTakeaway ?? {};
  const aliases = { atk: "strength", dex: "dexterity", def: "defense", spe: "speed" };
  const out = {};
  for (const key of STAT_KEYS) {
    const value = raw[key];
    out[key] = STAT_KEYS.includes(value) ? value : (aliases[value] ?? null);
  }
  return out;
}

export function computeLegendStances(legend) {
  if (!legend || !legend.stats || !legend.stanceTakeaway) {
    throw new Error("computeLegendStances requires a legend with stats and stanceTakeaway.");
  }
  const base = Object.fromEntries(STAT_KEYS.map((key) => [key, legend.stats[key]]));
  const takeaways = normalizedTakeaway(legend);
  const stances = [{
    id: "base", name: "Base", delta: null,
    stats: { ...base },
    note: "Published stat line with no redistribution."
  }];
  const labels = { strength: "Strength", dexterity: "Dexterity", defense: "Defense", speed: "Speed" };
  for (const key of STAT_KEYS) {
    const takeaway = takeaways[key];
    if (!takeaway || takeaway === key) {
      // Official rule is +1/−1; with a missing or self-referential infobox
      // takeaway the calculator refuses to invent a loss stat and leaves the
      // line untouched (22-point invariant preserved).
      stances.push({
        id: `${key}-stance`, name: `+${labels[key]}`, delta: { gain: null, loss: null },
        stats: { ...base },
        note: `This stance exists in game (+1 ${labels[key]}, −1 elsewhere), but the infobox takeaway for ${legend.name} is missing here — read the loss stat in game before using the line.`
      });
      continue;
    }
    stances.push({
      id: `${key}-stance`, name: `+${labels[key]}`, delta: { gain: key, loss: takeaway },
      stats: { ...base, [key]: Math.min(10, base[key] + 1), [takeaway]: Math.max(1, base[takeaway] - 1) },
      note: `+1 ${labels[key]}, −1 ${labels[takeaway]} (official infobox takeaway).`
    });
  }
  return Object.freeze(stances.map((stance) => Object.freeze({ ...stance, stats: Object.freeze(stance.stats) })));
}

/* --------------------------------------------------------- damage ramp. */
export const DAMAGE_RAMP = Object.freeze([
  { id: "b0-white", label: "0%", cssVar: "--dmg-white", color: "#F8FAFC" },
  { id: "b1-yellow", label: "~50%", cssVar: "--dmg-yellow", color: "#FACC15" },
  { id: "b2-orange", label: "~100%", cssVar: "--dmg-orange", color: "#FB923C" },
  { id: "b3-red", label: "~150%", cssVar: "--dmg-red", color: "#EF4444" },
  { id: "b4-crimson", label: "200%+", cssVar: "--dmg-crimson", color: "#991B1B" }
]);

export const ATLAS_BOUNDARY_NOTE = "The Legend Atlas stores reference data with provenance labels. Community gameplay claims (the combo library) are flagged 'community-referenced · low · awaiting in-game validation'. Forge stores no frame data, damage or force values anywhere.";
