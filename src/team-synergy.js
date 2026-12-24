// SAGE FORGE — 2v2 Team Synergy Tracker (v9.0.0).
// Honest self-reported tracking: Brawlhalla replay files carry input states
// only (no positions, damage or team-hit events), so friendly-fire and
// damage-share numbers here are ENTERED BY YOU and aggregated with a printed
// method. Nothing is inferred from replays and nothing is uploaded.
export const SYNERGY_STORE_FORMAT = "forge.team-synergy.v1";
export const SYNERGY_STORE_MAX_ENTRIES = 200;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function boundedNumber(value, min, max, label) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${label} must be a number between ${min} and ${max}.`);
  }
  return Math.round(n * 100) / 100;
}

/** Fail-closed validation of one synergy session entry. */
export function validateSynergyEntry(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("A synergy entry must be an object.");
  }
  const entry = {};
  entry.id = typeof input.id === "string" && input.id.length >= 4 && input.id.length <= 64
    ? input.id : `synergy-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  entry.playedAt = typeof input.playedAt === "string" && ISO_DATE.test(input.playedAt)
    ? input.playedAt : new Date().toISOString().slice(0, 10);
  entry.partner = String(input.partner ?? "").trim();
  if (entry.partner.length < 1 || entry.partner.length > 40) {
    throw new Error("Partner name must be 1-40 characters.");
  }
  entry.partnerLegend = typeof input.partnerLegend === "string" ? input.partnerLegend.slice(0, 40) : "";
  entry.matches = boundedNumber(input.matches ?? 0, 0, 200, "Matches");
  if (!Number.isInteger(entry.matches)) throw new Error("Matches must be a whole number.");
  entry.wins = boundedNumber(input.wins ?? 0, 0, entry.matches, "Wins");
  if (!Number.isInteger(entry.wins)) throw new Error("Wins must be a whole number.");
  entry.damageShareSelf = boundedNumber(input.damageShareSelf ?? 50, 0, 100, "Your damage share %");
  entry.teamHitsPerMatch = boundedNumber(input.teamHitsPerMatch ?? 0, 0, 50, "Team hits per match");
  entry.friendlyFirePerMatch = boundedNumber(input.friendlyFirePerMatch ?? 0, 0, 50, "Friendly fire per match");
  entry.note = typeof input.note === "string" ? input.note.slice(0, 300) : "";
  return Object.freeze(entry);
}

export function loadSynergyEntries(storage) {
  try {
    const raw = storage?.getItem?.(SYNERGY_STORE_FORMAT);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (parsed?.schema !== SYNERGY_STORE_FORMAT || !Array.isArray(parsed.entries)) return [];
    const valid = [];
    for (const candidate of parsed.entries.slice(0, SYNERGY_STORE_MAX_ENTRIES)) {
      try { valid.push(validateSynergyEntry(candidate)); } catch { /* drop invalid row */ }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveSynergyEntries(entries, storage) {
  const validated = entries.slice(0, SYNERGY_STORE_MAX_ENTRIES).map(validateSynergyEntry);
  try {
    storage?.setItem?.(SYNERGY_STORE_FORMAT, JSON.stringify({ schema: SYNERGY_STORE_FORMAT, entries: validated }));
    return { saved: true };
  } catch (error) {
    return { saved: false, reason: error.message };
  }
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function rateBand(friendlyFire, shareDrift, winRate) {
  if (friendlyFire < 2 && shareDrift <= 8 && winRate >= 0.55) return { band: "S", method: "friendly fire < 2.0, damage-share drift ≤ 8 points, win rate ≥ 55%" };
  if (friendlyFire < 3 && shareDrift <= 12) return { band: "A", method: "friendly fire < 3.0 and damage-share drift ≤ 12 points" };
  if (friendlyFire < 4.5 && shareDrift <= 20) return { band: "B", method: "friendly fire < 4.5 and damage-share drift ≤ 20 points" };
  return { band: "C", method: "outside the A-band thresholds" };
}

/**
 * Aggregate synergy across entries. The method is printed next to every
 * number so the rating can be audited and argued with.
 */
export function aggregateSynergy(entries) {
  const valid = entries.filter((entry) => entry && Number.isFinite(entry.matches));
  if (!valid.length) {
    return { entries: 0, matches: 0, winRate: null, avgDamageShareSelf: null, shareDrift: null, avgTeamHits: null, avgFriendlyFire: null, rating: null, ratingMethod: null, trend: null, methodNote: "No entries yet — the aggregate prints its method once data exists." };
  }
  const matches = valid.reduce((sum, entry) => sum + entry.matches, 0);
  const wins = valid.reduce((sum, entry) => sum + entry.wins, 0);
  const weight = (entry) => Math.max(1, entry.matches);
  const weightedAvg = (pick) => {
    const totalWeight = valid.reduce((sum, entry) => sum + weight(entry), 0);
    return valid.reduce((sum, entry) => sum + pick(entry) * weight(entry), 0) / totalWeight;
  };
  const avgDamageShareSelf = weightedAvg((entry) => entry.damageShareSelf);
  const shareDrift = Math.abs(avgDamageShareSelf - 50);
  const avgTeamHits = weightedAvg((entry) => entry.teamHitsPerMatch);
  const friendlyFire = weightedAvg((entry) => entry.friendlyFirePerMatch);
  const winRate = matches ? wins / matches : null;
  const rating = rateBand(friendlyFire, shareDrift, winRate ?? 0);

  // Trend: first half vs second half of the chronologically sorted entries.
  const sorted = valid.slice().sort((a, b) => a.playedAt.localeCompare(b.playedAt));
  const half = Math.floor(sorted.length / 2);
  const avg = (list, pick) => (list.length ? list.reduce((sum, entry) => sum + pick(entry), 0) / list.length : null);
  const early = avg(sorted.slice(0, half || 1), (entry) => entry.friendlyFirePerMatch);
  const late = half ? avg(sorted.slice(half), (entry) => entry.friendlyFirePerMatch) : null;
  let trend = "flat";
  if (early !== null && late !== null) {
    if (late > early + 0.3) trend = "worsening";
    else if (late < early - 0.3) trend = "improving";
  }

  return {
    entries: valid.length,
    matches,
    winRate,
    avgDamageShareSelf: round1(avgDamageShareSelf),
    shareDrift: round1(shareDrift),
    avgTeamHits: round1(avgTeamHits),
    avgFriendlyFire: round1(friendlyFire),
    rating: rating.band,
    ratingMethod: rating.method,
    trend,
    methodNote: "Averages are weighted by matches per entry. Rating bands: S = ff<2.0 & drift≤8 & WR≥55%; A = ff<3.0 & drift≤12; B = ff<4.5 & drift≤20; C otherwise. All inputs are self-reported."
  };
}
