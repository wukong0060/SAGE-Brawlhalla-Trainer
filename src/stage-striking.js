// SAGE FORGE — Tournament Stage Striking Simulator (v9.0.0).
// A deterministic striking board over the community-documented Ranked 1v1 map
// set. Your per-stage win rates come from your own local stage notes; the
// opponent model is seeded and fully inspectable — no hidden judgment, and no
// claim that Forge simulates real opponents.
//
// Protocol (documented in UI): Bo3 shortlist striking "1–2–1" — you ban 1,
// opponent bans 2, you ban 1; the remaining stage is game 1. Later games are
// picked by the loser of the previous game (you pick your best remaining
// stage; the seeded opponent picks its strongest counter-ban against you).
import { RANKED_1V1_MAPS } from "./atlas-reference-data.js";

export const STAGE_STORE_FORMAT = "forge.stage-notes.v1";
export const STAGE_STORE_MAX_ENTRIES = 200;
export const DEFAULT_SHORTLIST_SIZE = 5;

export const SAMPLE_STAGE_PROFILE = Object.freeze({
  sample: true,
  label: "Sample profile — demonstration data, not your matches",
  stats: Object.freeze({
    "Small Brawlhaven": 0.684, "Small Fangwild": 0.49, "Apocalypse": 0.582,
    "Demon Island": 0.64, "Miami Dome": 0.515, "Small Blackguard Keep": 0.61,
    "Twilight Grove": 0.57, "Shipwreck Falls": 0.44
  })
});

export function getRankedMapSet() {
  return Object.freeze([...RANKED_1V1_MAPS]);
}

function finiteRate(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

/** Fail-closed validation of a user-entered stage note. */
export function validateStageEntry(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("A stage note must be an object.");
  }
  const entry = {};
  entry.id = typeof input.id === "string" && input.id.length >= 4 && input.id.length <= 64
    ? input.id : `stage-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  const stage = String(input.stage ?? "").trim();
  if (!RANKED_1V1_MAPS.includes(stage)) {
    throw new Error(`Stage "${stage}" is not in the documented Ranked 1v1 map set.`);
  }
  entry.stage = stage;
  entry.matches = Number.parseInt(input.matches ?? 0, 10);
  if (!Number.isInteger(entry.matches) || entry.matches < 0 || entry.matches > 10000) {
    throw new Error("Stage note matches must be an integer between 0 and 10000.");
  }
  entry.wins = Number.parseInt(input.wins ?? 0, 10);
  if (!Number.isInteger(entry.wins) || entry.wins < 0 || entry.wins > entry.matches) {
    throw new Error("Stage note wins must be an integer between 0 and the match count.");
  }
  entry.note = typeof input.note === "string" ? input.note.slice(0, 400) : "";
  entry.updatedAt = typeof input.updatedAt === "string" && input.updatedAt.length <= 40 ? input.updatedAt : new Date().toISOString();
  return Object.freeze(entry);
}

/** Load + re-validate persisted stage notes (invalid rows are dropped, not shown). */
export function loadStageNotes(storage) {
  try {
    const raw = storage?.getItem?.(STAGE_STORE_FORMAT);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (parsed?.schema !== STAGE_STORE_FORMAT || !Array.isArray(parsed.entries)) return [];
    const valid = [];
    for (const candidate of parsed.entries.slice(0, STAGE_STORE_MAX_ENTRIES)) {
      try { valid.push(validateStageEntry(candidate)); } catch { /* drop invalid row */ }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveStageNotes(entries, storage) {
  const validated = entries.slice(0, STAGE_STORE_MAX_ENTRIES).map(validateStageEntry);
  try {
    storage?.setItem?.(STAGE_STORE_FORMAT, JSON.stringify({ schema: STAGE_STORE_FORMAT, entries: validated }));
    return { saved: true };
  } catch (error) {
    return { saved: false, reason: error.message };
  }
}

/** Win rate per stage from notes; stages without notes are omitted. */
export function computeStageStats(entries) {
  const byStage = new Map();
  for (const entry of entries) {
    const current = byStage.get(entry.stage) ?? { stage: entry.stage, matches: 0, wins: 0 };
    current.matches += entry.matches;
    current.wins += entry.wins;
    byStage.set(entry.stage, current);
  }
  return [...byStage.values()]
    .filter((row) => row.matches > 0)
    .map((row) => ({ stage: row.stage, matches: row.matches, winRate: row.wins / row.matches }))
    .sort((a, b) => b.winRate - a.winRate);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic striking simulation over a shortlist.
 * shortlist: array of {stage, winRate} (winRate may be null when unknown —
 * those stages are simulated at a neutral 0.5 and flagged).
 * options: { bestOf (3|5), seed (number), opponentStyle ("ban-your-best"|"noisy") }
 */
export function simulateStageStriking(shortlist, options = {}) {
  if (!Array.isArray(shortlist) || shortlist.length < 3 || shortlist.length > 8) {
    throw new Error("Striking needs a shortlist of 3-8 stages.");
  }
  const bestOf = options.bestOf === 5 ? 5 : 3;
  const seed = Number.isFinite(options.seed) ? Math.floor(options.seed) : 20261113;
  const noisy = options.opponentStyle !== "ban-your-best";
  const rng = mulberry32(seed);
  const pool = shortlist.map((row) => ({
    stage: String(row.stage ?? ""),
    winRate: finiteRate(row.winRate) ? row.winRate : 0.5,
    known: finiteRate(row.winRate)
  }));
  if (pool.some((row) => !row.stage)) throw new Error("Every shortlist row needs a stage name.");

  const bans = { you: [], opponent: [] };
  const banned = new Set();
  const remaining = [...pool];

  const youBan = (label) => {
    remaining.sort((a, b) => a.winRate - b.winRate || a.stage.localeCompare(b.stage));
    const target = remaining.shift();
    banned.add(target.stage);
    bans.you.push({ stage: target.stage, reason: label, winRate: target.known ? target.winRate : null });
  };
  const opponentBan = () => {
    const ranked = remaining.slice().sort((a, b) => b.winRate - a.winRate || a.stage.localeCompare(b.stage));
    const index = noisy ? Math.min(ranked.length - 1, Math.floor(rng() * Math.min(2, ranked.length) + (rng() < 0.25 ? 1 : 0))) : 0;
    const target = ranked[Math.min(index, ranked.length - 1)];
    remaining.splice(remaining.indexOf(target), 1);
    banned.add(target.stage);
    bans.opponent.push({ stage: target.stage, winRate: target.known ? target.winRate : null });
  };

  const pattern = bestOf === 3 ? ["you", "opp", "opp", "you"] : ["you", "opp", "you", "opp", "opp", "you"];
  const banCount = Math.min(pattern.length, pool.length - 1);
  for (let step = 0; step < banCount; step += 1) {
    if (pattern[step] === "you") youBan(step === 0 ? "Your lowest recorded win rate" : `Your low win-rate stage (ban ${step + 1})`);
    else opponentBan();
  }

  const games = [];
  const unbanned = () => pool.filter((row) => !banned.has(row.stage));
  const game1 = unbanned().slice().sort((a, b) => b.winRate - a.winRate || a.stage.localeCompare(b.stage))[0];
  games.push({ game: 1, stage: game1.stage, picker: "Striking result — modelled as your best remaining stage", winRate: game1.known ? game1.winRate : null });
  for (let game = 2; game <= bestOf; game += 1) {
    const poolForGame = unbanned();
    if (!poolForGame.length) break;
    const youPick = poolForGame.slice().sort((a, b) => b.winRate - a.winRate || a.stage.localeCompare(b.stage))[0];
    games.push({ game, stage: youPick.stage, picker: game % 2 === 0 ? "You (loser picks, modelled as your best remaining)" : "Opponent (loser picks, modelled as strongest counter-ban against you)", winRate: youPick.known ? youPick.winRate : null });
  }

  return Object.freeze({
    bestOf,
    seed,
    opponentStyle: noisy ? "noisy" : "ban-your-best",
    protocol: bestOf === 3
      ? "Bo3 1–2–1: you ban 1 → opponent bans 2 → you ban 1 → remaining stage is game 1. Loser picks the next game from the unbanned stages."
      : "Bo5 1–1–2–1: alternating bans ending with your final ban; loser picks each next game.",
    bans: Object.freeze(bans),
    games: Object.freeze(games),
    unknownStages: Object.freeze(pool.filter((row) => !row.known).map((row) => row.stage)),
    note: "Opponent bans are modelled from YOUR recorded win rates with a seeded rule (or seeded noise). This is a thinking tool — real opponents ban for their own reasons."
  });
}
