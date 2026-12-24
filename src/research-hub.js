// SAGE FORGE — Multi-Source Research & Patch Intelligence Hub (Blueprint D,
// Module 3, offline shell side). Implements the 5-tier trust hierarchy from
// RESEARCH_SOURCES.md as a fail-closed local index: tier-tagged records,
// staleness flags from review horizons, scored search, and a deterministic
// cross-source synthesizer that always cites its tier tags and never merges
// tiers into one label. The Python sidecar (backend/research_engine.py)
// mirrors this for online GLM synthesis; the offline engine never claims a
// model is involved.
//
// Honesty contract:
// - Tier 5 (user-submitted / model-generated) is only ever created
//   explicitly by a user action — the offline synthesizer never writes
//   Tier 5 records, and nothing here auto-writes to evidence stores.
// - Stale records (checkedDate + reviewHorizonDays < today) are flagged,
//   never silently trusted.
// - Seed records are sourced from the repo's own source register
//   (RESEARCH_SOURCES.md checked dates + the official Patch 11.00 record);
//   no invented facts.

export const RESEARCH_HUB_SCHEMA = "forge.research-hub.v1";
export const RESEARCH_HUB_VERSION = "1.0.0";

// Trust tiers, highest trust first (RESEARCH_SOURCES.md).
export const TRUST_TIERS = Object.freeze([
  { tier: 1, label: "Official Brawlhalla", horizonDays: 30, description: "Official patch notes and the developer API. The only source for balance truth." },
  { tier: 2, label: "In-game Training Mode verified", horizonDays: 90, description: "Facts the user recorded through the documented Training Mode procedure. Highest local authority." },
  { tier: 3, label: "Community wiki reference", horizonDays: 90, description: "brawlhalla.wiki.gg — qualitative claims only, labelled community-referenced." },
  { tier: 4, label: "Reputable engineering reference", horizonDays: 180, description: "Format/tooling documentation (e.g. BrawlhallaReplayReader). Engineering truth, not game truth." },
  { tier: 5, label: "User-submitted / AI interpretation", horizonDays: 0, description: "Always labelled, never auto-trusted; AI output additionally contract-validated." },
]);

export function tierByLabel(tier) {
  const n = Number(tier);
  const found = TRUST_TIERS.find((entry) => entry.tier === n);
  if (!found) throw new RangeError(`research-hub: unknown tier ${tier} (expected 1–5)`);
  return found;
}

// Common English stopwords excluded from search terms so natural-language
// questions cannot fabricate matches ("not" must not hit "are not published").
export const STOPWORDS = Object.freeze(new Set([
  "not", "and", "the", "for", "with", "from", "that", "this", "are", "was",
  "were", "has", "have", "had", "into", "than", "then", "when", "what",
  "which", "their", "there", "they", "you", "your", "can", "may", "will",
  "only", "also", "but", "its", "who", "how", "why", "does", "did", "out",
]));

export function contentTerms(text) {
  return String(text ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((term) => term.length >= 3 && !STOPWORDS.has(term));
}

function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) {
    throw new TypeError(`research-hub: invalid checkedDate "${value}" (expected YYYY-MM-DD)`);
  }
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time)) throw new TypeError(`research-hub: invalid checkedDate "${value}"`);
  // Reject calendar-rollover dates ("2026-13-01" parses as 2027-01-01).
  if (new Date(time).toISOString().slice(0, 10) !== value) {
    throw new TypeError(`research-hub: invalid calendar date "${value}"`);
  }
  return time;
}

function normalizeRecord(record) {
  const errors = [];
  if (!record || typeof record !== "object") errors.push("record must be an object");
  if (!record.id || typeof record.id !== "string") errors.push("id required");
  if (!Number.isInteger(record.tier) || record.tier < 1 || record.tier > 5) errors.push("tier must be 1–5");
  if (!record.title || typeof record.title !== "string") errors.push("title required");
  if (!record.claim || typeof record.claim !== "string") errors.push("claim required");
  if (!record.checkedDate) errors.push("checkedDate required");
  if (record.sourceUrl && !/^https:\/\//.test(record.sourceUrl)) errors.push("sourceUrl must be HTTPS");
  if (errors.length) throw new Error(`research-hub record invalid: ${errors.join("; ")}`);
  parseDate(record.checkedDate); // strict calendar validation, fails closed
  const tierSpec = tierByLabel(record.tier);
  const horizonDays = Number.isFinite(record.reviewHorizonDays) ? record.reviewHorizonDays : tierSpec.horizonDays;
  return {
    id: record.id,
    tier: record.tier,
    title: record.title,
    claim: record.claim,
    detail: typeof record.detail === "string" ? record.detail : "",
    sourceKind: record.sourceKind ?? tierSpec.label,
    sourceTitle: record.sourceTitle ?? tierSpec.label,
    sourceUrl: record.sourceUrl ?? null,
    checkedDate: record.checkedDate,
    reviewHorizonDays: horizonDays,
    patchScope: record.patchScope ?? null,
    tags: Array.isArray(record.tags) ? record.tags.map((tag) => String(tag).toLowerCase()) : [],
  };
}

// Seed records: every row is sourced from RESEARCH_SOURCES.md / the repo's
// existing wiki snapshot and official patch record. Nothing invented.
export const SEED_RECORDS = Object.freeze([
  {
    id: "T3-dash-jump-window",
    tier: 3,
    title: "Dash-jump input window",
    claim: "Dash into a jump inside the community-documented nine-frame input window.",
    sourceTitle: "Brawlhalla Wiki — Movement",
    sourceUrl: "https://brawlhalla.wiki.gg/wiki/Movement",
    checkedDate: "2026-11-07",
    patchScope: "11.00",
    tags: ["movement", "dash-jump", "wiki"],
  },
  {
    id: "T3-gravity-cancel",
    tier: 3,
    title: "Gravity cancel (GC)",
    claim: "Dodge straight up, then attack immediately on landing to turn a dodge into an aerial option from the ground.",
    sourceTitle: "Brawlhalla Wiki — Movement",
    sourceUrl: "https://brawlhalla.wiki.gg/wiki/Movement",
    checkedDate: "2026-11-07",
    patchScope: "11.00",
    tags: ["movement", "gravity-cancel", "wiki"],
  },
  {
    id: "T3-throw-modifiers",
    tier: 3,
    title: "Weapon-throw speed modifiers",
    claim: "Community wiki documents standard throws at 1.0×, hammer throws slower at 0.85×, and spear throws faster at 1.10×.",
    sourceTitle: "Brawlhalla Wiki — Weapons",
    sourceUrl: "https://brawlhalla.wiki.gg/wiki/Weapons",
    checkedDate: "2026-11-07",
    patchScope: "11.00",
    tags: ["weapon-throw", "wiki"],
  },
  {
    id: "T1-patch-1102-record",
    tier: 1,
    title: "Patch 11.02 official balance record",
    claim: "Official patch notes for Patch 11.02 (2026-12-08) record qualitative balance adjustments for twelve weapon/unarmed entries, the weapon-spawn update graduating into all queues with a Training Mode and replay spawn viewer, and In-Game Tournaments moving to Open Beta.",
    detail: "Official notes list Axe, Battle Boots, Blasters, Bow, Cannon, Gauntlets, Hammer, Katars, Rocket Lance, Scythe, Spear and Unarmed changes (no Sword, Orb, Chakram or Greatsword lines). Numeric values stay in the official notes and await in-game Training Mode validation; no map-pool rotation is listed.",
    sourceTitle: "Official Brawlhalla patch notes — Patch 11.02",
    sourceUrl: "https://www.brawlhalla.com/news/patch-1102-my-hero-academia/",
    checkedDate: "2026-12-24",
    patchScope: "11.02",
    tags: ["patch", "official", "balance", "weapon-spawn", "tournaments"],
  },
  {
    id: "T1-patch-1100-record",
    tier: 1,
    title: "Patch 11.00 official balance record",
    claim: "Official patch notes for Patch 11.00 (2026-10-13) are recorded as the prior balance reference, superseded as the balance baseline by Patch 11.02; balance specifics await in-game validation.",
    sourceTitle: "Official Brawlhalla patch feed",
    sourceUrl: "https://www.brawlhalla.com/news/",
    checkedDate: "2026-11-07",
    patchScope: "11.00",
    tags: ["patch", "official", "balance"],
  },
  {
    id: "T4-replay-format",
    tier: 4,
    title: "Replay binary format (≥268)",
    claim: "BrawlhallaReplayReader format documentation covers the timestamped input-state layout the workspace decodes (formats 268–272; 272 is checksum-gated forward compatibility over the documented 271 layout).",
    sourceTitle: "BrawlhallaReplayReader (MIT)",
    sourceUrl: "https://github.com/brawlhalla-replay-reader",
    checkedDate: "2026-11-04",
    tags: ["replay", "format", "engineering"],
  },
  {
    id: "T3-dodge-frames",
    tier: 3,
    title: "Dodge i-frame windows (community)",
    claim: "Community wiki describes dodge invulnerability windows as shorter in the air than on the ground; exact frames are not published and are not claimed.",
    sourceTitle: "Brawlhalla Wiki — Dodge",
    sourceUrl: "https://brawlhalla.wiki.gg/wiki/Dodge",
    checkedDate: "2026-11-07",
    patchScope: "11.00",
    tags: ["dodge", "movement", "wiki"],
  },
  {
    id: "T3-wall-slip",
    tier: 3,
    title: "Wall-slip warning sequence",
    claim: "Repeated wall touches advance an exclamation-mark warning sequence before jump and dodge privileges are revoked; the community wiki describes the stages qualitatively without an exact counter.",
    sourceTitle: "Brawlhalla Wiki — Movement",
    sourceUrl: "https://brawlhalla.wiki.gg/wiki/Movement",
    checkedDate: "2026-11-07",
    patchScope: "11.00",
    tags: ["edgeguard", "wall-slip", "wiki"],
  },
]);

/** Build a fail-closed index; every record is validated on the way in. */
export function createResearchIndex(records = SEED_RECORDS) {
  if (!Array.isArray(records)) throw new TypeError("research-hub: records must be an array");
  const normalized = records.map(normalizeRecord);
  const tokens = new Map();
  for (const record of normalized) {
    const bag = new Set();
    for (const text of [record.id, record.title, record.claim, record.detail, record.tags.join(" ")].join(" ").toLowerCase().split(/[^a-z0-9]+/)) {
      if (text.length >= 2) bag.add(text);
    }
    tokens.set(record.id, bag);
  }
  return {
    records: normalized,
    tokens,
    builtAt: new Date().toISOString(),
  };
}

function isStale(record, today) {
  if (!record.reviewHorizonDays || record.reviewHorizonDays <= 0) return false;
  const expires = parseDate(record.checkedDate) + record.reviewHorizonDays * 86400000;
  return parseDate(today) > expires;
}

/** Scored search with tier filter and staleness flags. */
export function searchResearch(index, query, { tier = null, today = null, limit = 20 } = {}) {
  if (!index || !Array.isArray(index.records)) throw new TypeError("research-hub: index invalid");
  const q = String(query ?? "").trim().toLowerCase();
  const terms = q ? contentTerms(q) : [];
  const tierFilter = tier === null || tier === undefined ? null : Number(tier);
  if (tierFilter !== null && (tierFilter < 1 || tierFilter > 5)) throw new RangeError("research-hub: tier filter must be 1–5");
  const results = [];
  for (const record of index.records) {
    if (tierFilter !== null && record.tier !== tierFilter) continue;
    const bag = index.tokens.get(record.id);
    let score = 0;
    for (const term of terms) {
      // Whole-token matching only — substring hits ("all" inside "wall")
      // fabricate matches and the honest-answer rule forbids that.
      const word = new RegExp(`\\b${term}\\b`);
      if (bag.has(term)) score += 3;
      else if (word.test(record.title.toLowerCase())) score += 2;
      else if (word.test(record.claim.toLowerCase())) score += 1;
    }
    if (terms.length && score === 0) continue;
    results.push({
      record,
      score,
      stale: today ? isStale(record, today) : null,
      tierLabel: tierByLabel(record.tier).label,
    });
  }
  results.sort((a, b) => b.score - a.score || a.record.tier - b.record.tier);
  return results.slice(0, Number.isFinite(limit) ? limit : 20);
}

/**
 * Deterministic cross-source synthesizer. Groups matched records by tier,
 * cites every line with its tier tag, flags stale rows, names the gaps
 * (which tiers have no evidence), and suggests a training-lab drill preset.
 * It never writes Tier 5 records and never merges tiers into one claim.
 */
export function synthesizeResearch(index, question, { today = null, limit = 6 } = {}) {
  if (typeof question !== "string" || question.trim().length < 3) {
    throw new RangeError("research-hub: question must be at least 3 characters");
  }
  const matches = searchResearch(index, question, { today, limit });
  const byTier = new Map();
  for (const match of matches) {
    if (!byTier.has(match.record.tier)) byTier.set(match.record.tier, []);
    byTier.get(match.record.tier).push(match);
  }
  const citations = [];
  for (const tier of [...byTier.keys()].sort((a, b) => a - b)) {
    const tierSpec = tierByLabel(tier);
    for (const match of byTier.get(tier)) {
      citations.push({
        tierTag: `[Tier ${tier} ${tierSpec.label}]`,
        tier,
        title: match.record.title,
        claim: match.record.claim,
        sourceTitle: match.record.sourceTitle,
        sourceUrl: match.record.sourceUrl,
        stale: match.stale === true ? true : match.stale === null ? null : false,
      });
    }
  }
  const coveredTiers = new Set(citations.map((c) => c.tier));
  const gaps = [2, 5]
    .filter((tier) => !coveredTiers.has(tier))
    .map((tier) => ({
      tier,
      label: tierByLabel(tier).label,
      gap: tier === 2
        ? "No user-verified Training Mode record matches this question — verify the top wiki candidates in-game before relying on them."
        : "The offline synthesizer never generates AI interpretation; connect the optional AI sidecar for a Tier 5 reading (always labelled, contract-validated).",
    }));
  const staleCount = citations.filter((c) => c.stale === true).length;
  return {
    schema: RESEARCH_HUB_SCHEMA,
    question: question.trim(),
    answer: {
      headline: matches.length
        ? `${matches.length} source record(s) matched across ${coveredTiers.size} tier(s); ${staleCount} stale.`
        : "No source record matched. The offline engine answers only from the indexed records — nothing is invented.",
      method: "Deterministic tier-grouped synthesis over the local index. Every line cites its tier; tiers are never merged; stale rows are flagged, not trusted.",
    },
    citations,
    gaps,
    drillPreset: matches.length
      ? {
          destination: "Training Lab",
          suggestion: `Build one focus rep around "${matches[0].record.title}" and verify the claim in Training Mode before adding it to your notes.`,
        }
      : null,
    onlineEnhancement: "The Python sidecar (backend/research_engine.py) mirrors this index and adds GLM synthesis only when a provider is configured; its output arrives separately labelled and is never auto-written.",
    provenance: "RESEARCH_SOURCES.md trust hierarchy (5 tiers).",
  };
}

export function summarizeResearchHub() {
  return Object.freeze({
    schema: RESEARCH_HUB_SCHEMA,
    version: RESEARCH_HUB_VERSION,
    tiers: TRUST_TIERS.length,
    seedRecords: SEED_RECORDS.length,
  });
}

export function validateResearchHub() {
  const errors = [];
  if (TRUST_TIERS.length !== 5) errors.push("trust hierarchy must stay the documented 5 tiers");
  if (TRUST_TIERS[0].tier !== 1 || TRUST_TIERS[4].tier !== 5) errors.push("tier ordering drifted");
  const index = createResearchIndex();
  if (index.records.length !== SEED_RECORDS.length) errors.push("seed index size drifted");
  const hits = searchResearch(index, "weapon-throw modifiers");
  if (!hits.some((hit) => hit.record.id === "T3-throw-modifiers")) errors.push("search missed the throw-modifiers record");
  const tierOnly = searchResearch(index, "patch", { tier: 1 });
  if (!tierOnly.length || tierOnly.some((hit) => hit.record.tier !== 1)) errors.push("tier filter leaked");
  const staleToday = searchResearch(index, "dash-jump", { today: "2027-06-01" });
  if (staleToday.length && staleToday[0].stale !== true) errors.push("staleness flag failed for lapsed horizon");
  const freshToday = searchResearch(index, "dash-jump", { today: "2026-11-13" });
  if (freshToday.length && freshToday[0].stale !== false) errors.push("fresh record flagged stale");
  const synthesis = synthesizeResearch(index, "how do weapon throws compare in speed?");
  if (!synthesis.citations.length) errors.push("synthesis produced no citations");
  if (synthesis.citations.some((c) => !/^\[Tier \d/.test(c.tierTag))) errors.push("synthesis citations missing tier tags");
  if (synthesis.gaps.some((gap) => gap.tier === 5 && !/sidecar/.test(gap.gap))) errors.push("tier 5 gap must route to the sidecar, not invent");
  try { synthesizeResearch(index, "hi"); errors.push("synthesis must reject short questions"); } catch { /* expected */ }
  try { createResearchIndex([{ id: "x", tier: 9, title: "t", claim: "c", checkedDate: "2026-11-01" }]); errors.push("index must reject tier > 5"); } catch { /* expected */ }
  if (errors.length) {
    throw new Error(`research-hub validation failed: ${errors.join("; ")}`);
  }
  return summarizeResearchHub();
}
