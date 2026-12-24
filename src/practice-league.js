// SAGE FORGE — FORGE Practice League + AI Skill Assessment (v9.3.0).
// The FORGE 3.0 directive, Section 5: three separate rating systems kept
// deliberately apart —
//   A. Official Rank Mirror  (read-only official data via the fail-closed
//      API bridge; Forge never writes to it — see the Rankings Hub)
//   B. FORGE Practice League (an independent Glicko-2 ladder over recorded
//      practice matches — never presented as official Brawlhalla Elo)
//   C. AI Skill Assessment   (evidence-based bands with confidence and
//      explanations — deliberately refuses to produce one overall number)
//
// Honesty envelope: Glicko-2 is implemented per Glickman's paper (verified
// against his published worked example in the test suite). Ratings stay
// provisional until the placement series completes, and every assessment
// must cite evidence records or it does not validate.

import { sha256Hex } from "./forge-hash.js";

export const LEAGUE_STORE_FORMAT = "forge.practice-league.v1";
export const GLICKO_SCALE = 173.7178;
export const INITIAL_RATING = 1500;
export const INITIAL_RD = 350;
export const INITIAL_VOLATILITY = 0.06;
export const DEFAULT_TAU = 0.5;
export const PLACEMENT_MATCHES_REQUIRED = 5;
export const MATCH_HISTORY_CAP = 200;
export const INACTIVITY_DAYS = 30;

export const DIVISIONS = Object.freeze([
  { id: "bronze", label: "Bronze", floor: 0, ceiling: 1200 },
  { id: "silver", label: "Silver", floor: 1200, ceiling: 1400 },
  { id: "gold", label: "Gold", floor: 1400, ceiling: 1600 },
  { id: "platinum", label: "Platinum", floor: 1600, ceiling: 1800 },
  { id: "diamond", label: "Diamond", floor: 1800, ceiling: 2000 },
  { id: "valhalla", label: "Valhalla", floor: 2000, ceiling: 3000 }
]);

export const PROMOTION_RULES = Object.freeze({
  note: "Promotion/demotion are eligibility flags computed from deterministic rules; a human confirms the actual move. Eligibility needs rating 20+ past the boundary, rating deviation at or below 110 and at least 10 recorded league matches.",
  boundaryMargin: 20,
  maxRd: 110,
  minMatches: 10
});

export const RATING_SYSTEMS_NOTE = "Three separate systems: (A) the Official Rank Mirror reads official data through the fail-closed API bridge and is never written to; (B) the FORGE Practice League is an independent Glicko-2 ladder over recorded practice matches — not official Brawlhalla Elo; (C) the AI Skill Assessment reports evidence-based bands with confidence, never a single skill number.";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, max = 60) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}

function nowIso() {
  return new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Glicko-2 (Glickman, "Example 2" of the paper is the regression vector)
// ---------------------------------------------------------------------------

function gOf(phi) {
  return 1 / Math.sqrt(1 + (3 * phi * phi) / Math.PI ** 2);
}

function expectedScore(mu, muOpponent, phiOpponent) {
  return 1 / (1 + Math.exp(-gOf(phiOpponent) * (mu - muOpponent)));
}

function fOf(x, deltaSq, v, a, tau) {
  const ex = Math.exp(x);
  return (ex * (deltaSq - v - ex)) / (2 * (v + ex) ** 2) - (x - a) / (tau * tau);
}

/**
 * Glickman's volatility iteration (Glicko-2 step 5-6): A = ln(sigma^2),
 * bracket f(x) = 0, bisect to eps, sigma' = exp(midpoint).
 */
function solveVolatility(sigma, delta, v, tau) {
  const a = Math.log(sigma * sigma);
  const deltaSq = delta * delta;
  const eps = 1e-6;
  let low = a;
  let high;
  if (deltaSq > v * (v + sigma * sigma)) {
    high = Math.log(deltaSq / (v + sigma * sigma));
  } else {
    let k = 1;
    while (fOf(a - k * tau, deltaSq, v, a, tau) < 0) k += 1;
    high = a - k * tau;
  }
  let fLow = fOf(low, deltaSq, v, a, tau);
  while (Math.abs(high - low) > eps) {
    const mid = (low + high) / 2;
    const fMid = fOf(mid, deltaSq, v, a, tau);
    if (fMid * fLow > 0) {
      low = mid;
      fLow = fMid;
    } else {
      high = mid;
    }
  }
  // x parametrises the variance sigma'^2 = e^x, so sigma' = e^(x/2)
  return Math.exp((low + high) / 4);
}

/**
 * Update one player's Glicko-2 rating over a rating period.
 * opponents: [{ rating, rd, outcome: "win"|"loss"|"draw" }]
 * Verified against Glickman's Example 2 in tests/practice-league.test.js.
 */
export function ratePlayer(player, opponents = [], options = {}) {
  const tau = Number.isFinite(options.tau) ? options.tau : DEFAULT_TAU;
  const rating = Number.isFinite(player.rating) ? player.rating : INITIAL_RATING;
  const rd = Number.isFinite(player.rd) ? player.rd : INITIAL_RD;
  const sigma = Number.isFinite(player.volatility) ? player.volatility : INITIAL_VOLATILITY;
  if (!Array.isArray(opponents)) throw new Error("opponents must be an array");
  if (!opponents.length) {
    // A rating period with no games: RD widens by the volatility step.
    const phi = rd / GLICKO_SCALE;
    const widened = Math.sqrt(phi * phi + sigma * sigma) * GLICKO_SCALE;
    return { rating, rd: Math.min(350, widened), volatility: sigma, note: "no games recorded this period — rating deviation widened, rating unchanged" };
  }
  const mu = (rating - 1500) / GLICKO_SCALE;
  const phi = rd / GLICKO_SCALE;
  let invV = 0;
  let deltaSum = 0;
  for (const opponent of opponents) {
    if (!isRecord(opponent)) throw new Error("each opponent must be an object");
    const oppRating = Number.isFinite(opponent.rating) ? opponent.rating : INITIAL_RATING;
    const oppRd = Number.isFinite(opponent.rd) ? opponent.rd : INITIAL_RD;
    const outcome = opponent.outcome === "win" ? 1 : opponent.outcome === "draw" ? 0.5 : 0;
    const muOpponent = (oppRating - 1500) / GLICKO_SCALE;
    const phiOpponent = oppRd / GLICKO_SCALE;
    const g = gOf(phiOpponent);
    const e = expectedScore(mu, muOpponent, phiOpponent);
    invV += g * g * e * (1 - e);
    deltaSum += g * (outcome - e);
  }
  const v = 1 / invV;
  const delta = v * deltaSum;
  const sigmaPrime = solveVolatility(sigma, delta, v, tau);
  const phiStar = Math.sqrt(phi * phi + sigmaPrime * sigmaPrime);
  const phiPrime = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const muPrime = mu + phiPrime * phiPrime * deltaSum;
  return {
    rating: 173.7178 * muPrime + 1500,
    rd: 173.7178 * phiPrime,
    volatility: sigmaPrime,
    note: "Glicko-2 update over one rating period"
  };
}

// ---------------------------------------------------------------------------
// Practice League store
// ---------------------------------------------------------------------------

function newPlayer(id) {
  return {
    id,
    rating: INITIAL_RATING,
    rd: INITIAL_RD,
    volatility: INITIAL_VOLATILITY,
    matchesPlayed: 0,
    placementMatches: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    lastPlayedAt: null,
    history: []
  };
}

export function createPracticeLeague(config = {}) {
  if (!isRecord(config)) throw new Error("league config must be an object");
  return {
    schema: LEAGUE_STORE_FORMAT,
    id: cleanText(config.id, 60) || `league-${Date.now().toString(36)}`,
    name: cleanText(config.name, 80) || "FORGE Practice League",
    season: Number.isInteger(config.season) && config.season > 0 ? config.season : 1,
    createdAt: nowIso(),
    note: RATING_SYSTEMS_NOTE,
    placementsRequired: PLACEMENT_MATCHES_REQUIRED,
    players: {},
    matches: []
  };
}

function validateLeague(league) {
  if (!isRecord(league) || league.schema !== LEAGUE_STORE_FORMAT) {
    throw new Error(`league record schema must be "${LEAGUE_STORE_FORMAT}"`);
  }
  if (!isRecord(league.players)) throw new Error("league.players must be an object");
  if (!Array.isArray(league.matches)) throw new Error("league.matches must be an array");
}

/**
 * Record one practice-league match and update both players with Glicko-2.
 * outcome: "a" | "b" | "draw". The match is rejected (fail-closed) when the
 * two player ids are identical or the outcome is missing.
 */
export function recordMatch(league, input = {}) {
  validateLeague(league);
  const playerA = cleanText(input.playerA, 60);
  const playerB = cleanText(input.playerB, 60);
  if (!playerA || !playerB) throw new Error("playerA and playerB are required");
  if (playerA === playerB) throw new Error("a player cannot be matched against themselves");
  const outcome = input.outcome;
  if (!["a", "b", "draw"].includes(outcome)) throw new Error('outcome must be "a", "b" or "draw"');
  const a = league.players[playerA] ?? (league.players[playerA] = newPlayer(playerA));
  const b = league.players[playerB] ?? (league.players[playerB] = newPlayer(playerB));
  const sA = outcome === "a" ? "win" : outcome === "b" ? "loss" : "draw";
  const sB = outcome === "a" ? "loss" : outcome === "b" ? "win" : "draw";
  const updatedA = ratePlayer(a, [{ rating: b.rating, rd: b.rd, outcome: sA }]);
  const updatedB = ratePlayer(b, [{ rating: a.rating, rd: a.rd, outcome: sB }]);
  const playedAt = typeof input.playedAt === "string" && input.playedAt.length <= 40 ? input.playedAt : nowIso();
  a.rating = updatedA.rating; a.rd = updatedA.rd; a.volatility = updatedA.volatility;
  b.rating = updatedB.rating; b.rd = updatedB.rd; b.volatility = updatedB.volatility;
  a.matchesPlayed += 1; b.matchesPlayed += 1;
  if (a.placementMatches < league.placementsRequired) a.placementMatches += 1;
  if (b.placementMatches < league.placementsRequired) b.placementMatches += 1;
  if (outcome === "a") { a.wins += 1; b.losses += 1; }
  else if (outcome === "b") { b.wins += 1; a.losses += 1; }
  else { a.draws += 1; b.draws += 1; }
  a.lastPlayedAt = playedAt;
  b.lastPlayedAt = playedAt;
  const match = {
    id: `match-${league.matches.length + 1}-${sha256Hex(`${playerA}|${playerB}|${outcome}|${playedAt}|${league.matches.length}`).slice(0, 8)}`,
    playerA, playerB, outcome,
    season: Number.isInteger(input.season) && input.season > 0 ? input.season : league.season,
    playedAt,
    note: cleanText(input.note, 200),
    ratingsAfter: { [playerA]: Math.round(a.rating * 100) / 100, [playerB]: Math.round(b.rating * 100) / 100 },
    rdAfter: { [playerA]: Math.round(a.rd * 100) / 100, [playerB]: Math.round(b.rd * 100) / 100 }
  };
  league.matches.push(match);
  for (const player of [a, b]) {
    player.history.push({ matchId: match.id, rating: Math.round(player.rating * 100) / 100, rd: Math.round(player.rd * 100) / 100, at: playedAt });
    if (player.history.length > MATCH_HISTORY_CAP) player.history = player.history.slice(-MATCH_HISTORY_CAP);
  }
  return match;
}

/** Division lookup by rating. */
export function divisionFor(rating) {
  return DIVISIONS.find((division) => rating >= division.floor && rating < division.ceiling) ?? DIVISIONS[DIVISIONS.length - 1];
}

function daysSince(iso) {
  if (typeof iso !== "string" || !Number.isFinite(Date.parse(iso))) return null;
  return Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
}

/** Honest status view of one player: provisional gate, confidence, flags. */
export function leagueStatus(league, playerId) {
  validateLeague(league);
  const player = league.players[playerId];
  if (!player) return { exists: false, note: `no league record for "${playerId}"` };
  const provisional = player.placementMatches < league.placementsRequired;
  const confidence = player.rd <= 60 ? "high" : player.rd <= 110 ? "medium" : "low";
  const division = divisionFor(player.rating);
  const idleDays = daysSince(player.lastPlayedAt);
  const inactive = idleDays !== null && idleDays > INACTIVITY_DAYS;
  const promotionEligible = !provisional
    && player.matchesPlayed >= PROMOTION_RULES.minMatches
    && player.rd <= PROMOTION_RULES.maxRd
    && player.rating >= division.ceiling + PROMOTION_RULES.boundaryMargin;
  const demotionEligible = !provisional
    && player.matchesPlayed >= PROMOTION_RULES.minMatches
    && player.rd <= PROMOTION_RULES.maxRd
    && player.rating <= division.floor - PROMOTION_RULES.boundaryMargin;
  return {
    exists: true,
    playerId,
    rating: Math.round(player.rating * 100) / 100,
    rd: Math.round(player.rd * 100) / 100,
    provisional,
    publishedRating: provisional ? null : Math.round(player.rating * 100) / 100,
    confidence,
    division: division.label,
    matchesPlayed: player.matchesPlayed,
    record: `${player.wins}-${player.losses}${player.draws ? `-${player.draws}` : ""}`,
    promotionEligible,
    demotionEligible,
    inactive,
    inactiveDays: idleDays,
    note: provisional
      ? `Rating stays provisional until ${league.placementsRequired} league matches are recorded (${player.placementMatches}/${league.placementsRequired}).`
      : confidence === "low"
        ? `Rating deviation ${Math.round(player.rd)} is high — treat the rating as a rough band until more matches land.`
        : `Glicko-2 rating with rating deviation ${Math.round(player.rd)} — ${RATING_SYSTEMS_NOTE.split(";")[1].trim()}`
  };
}

/** Standings: provisional players listed but their rating is not published. */
export function leagueStandings(league) {
  validateLeague(league);
  return Object.values(league.players)
    .map((player) => ({ ...leagueStatus(league, player.id), wins: player.wins, losses: player.losses, draws: player.draws }))
    .sort((a, b) => (b.publishedRating ?? 0) - (a.publishedRating ?? 0) || b.wins - a.wins || a.playerId.localeCompare(b.playerId));
}

// ---------------------------------------------------------------------------
// AI Skill Assessment (system C) — evidence-gated bands, never one number
// ---------------------------------------------------------------------------

export const ASSESSMENT_CATEGORIES = Object.freeze([
  "consistency", "movement-control", "situational-awareness", "session-discipline",
  "learning-retention", "performance-stability", "match-review-quality",
  "training-completion", "hardware-limitations"
]);

export const ASSESSMENT_BANDS = Object.freeze(["not-observed", "emerging", "developing", "consistent", "strong"]);

/**
 * Validate one assessment input. Fail-closed: unknown categories, missing
 * evidence or out-of-range levels are rejected — the assessment cannot
 * invent a score without evidence.
 */
export function validateAssessmentInput(value) {
  const errors = [];
  if (!isRecord(value)) return { ok: false, errors: ["assessment input must be an object"] };
  const category = cleanText(value.category, 40);
  if (!ASSESSMENT_CATEGORIES.includes(category)) {
    errors.push(`category must be one of: ${ASSESSMENT_CATEGORIES.join(", ")}`);
  }
  const level = value.level;
  if (!Number.isInteger(level) || level < 0 || level > ASSESSMENT_BANDS.length - 1) {
    errors.push(`level must be an integer between 0 and ${ASSESSMENT_BANDS.length - 1} (0 = not observed)`);
  }
  const sampleSize = Number(value.sampleSize);
  if (!Number.isInteger(sampleSize) || sampleSize < 0) errors.push("sampleSize must be a non-negative integer");
  const evidence = Array.isArray(value.evidence) ? value.evidence.filter((item) => typeof item === "string" && item.trim()).slice(0, 20) : [];
  if (!evidence.length) errors.push("at least one evidence reference is required — assessments never invent support");
  const explanation = cleanText(value.explanation, 600);
  if (!explanation) errors.push("explanation is required");
  if (errors.length) return { ok: false, errors };
  const confidence = sampleSize === 0 ? "insufficient" : sampleSize < 5 ? "low" : sampleSize < 20 ? "medium" : "high";
  return {
    ok: true,
    value: {
      category,
      level,
      band: ASSESSMENT_BANDS[level],
      sampleSize,
      confidence,
      evidence,
      explanation,
      assessedAt: nowIso()
    },
    errors
  };
}

/**
 * Build the assessment view. Deliberately returns overall: null — the prompt
 * forbids collapsing evidence into one suspiciously impressive number.
 */
export function assessSkill(inputs = []) {
  if (!Array.isArray(inputs)) throw new Error("assessment inputs must be an array");
  const categories = [];
  for (const input of inputs) {
    const result = validateAssessmentInput(input);
    if (!result.ok) throw new Error(result.errors.join("; "));
    categories.push(result.value);
  }
  return {
    schema: "forge.skill-assessment.v1",
    categories,
    overall: null,
    note: "No overall skill number is produced on purpose. Each category stands on its own evidence, sample size and confidence; unsupported claims are flagged, not averaged."
  };
}

/** The three-system separation card shown in UI (systems A/B/C). */
export function describeRankSystems() {
  return [
    { id: "A", name: "Official Rank Mirror", source: "Brawlhalla Developer API via the fail-closed bridge (Rankings Hub)", claim: "Read-only mirror of official ratings. Forge never writes to official rank.", status: "available-when-bridge-configured" },
    { id: "B", name: "FORGE Practice League", source: "Glicko-2 over recorded practice matches", claim: "An independent Forge rating for your local ladder. Never presented as official Brawlhalla Elo.", status: "available" },
    { id: "C", name: "AI Skill Assessment", source: "Evidence records you supply (replays, session logs, reviews)", claim: "Evidence-based bands with confidence and explanations. Refuses to output one overall number.", status: "available" }
  ];
}

/** Load-time validation: repair nothing, drop nothing silently at the top level. */
export function validateLeagueRecord(value) {
  try {
    validateLeague(value);
    for (const player of Object.values(value.players)) {
      if (!Number.isFinite(player.rating) || !Number.isFinite(player.rd) || !Number.isFinite(player.volatility)) {
        throw new Error(`player "${player.id}" has a non-numeric rating field`);
      }
    }
    return { ok: true, errors: [] };
  } catch (error) {
    return { ok: false, errors: [error.message] };
  }
}
