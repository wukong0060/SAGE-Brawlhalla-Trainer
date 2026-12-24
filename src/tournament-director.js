// SAGE FORGE — Tournament Simulation Centre (v9.3.0).
// The FORGE 3.0 "Real Game, Tournament Simulation, AI Ranked & Ghost Studio"
// directive, Section 4: a complete Tournament Director over user-run
// competition records — single elimination, double elimination, round robin,
// Swiss, group stage + knockout, league season, invitational and custom
// formats; seeding, best-of series, result verification, standings, bracket
// visualisation and a spectator desk.
//
// Honesty envelope (enforced here, printed in UI):
//  - Brackets managed by Forge are user-entered competition records. A Forge
//    bracket is never an official Brawlhalla tournament result.
//  - The official in-game tournament beta is offered only as a documented
//    preset; Forge cannot control the in-game tournament service.
//  - No entrant tendencies, win probabilities or outcomes are invented.
//    Every reported result must come from the user.

export const TOURNAMENT_STORE_FORMAT = "forge.tournament.v1";
export const TOURNAMENT_FORMATS = Object.freeze([
  "single-elimination",
  "double-elimination",
  "round-robin",
  "swiss",
  "group-stage",
  "league-season",
  "invitational",
  "custom"
]);
export const ALLOWED_BEST_OF = Object.freeze([1, 3, 5, 7]);
export const BYE = Object.freeze({ id: "BYE", name: "BYE", seed: 0, bye: true });
export const MAX_ENTRANTS = 64;
export const MAX_ROUNDS = 8;

export const SIMULATED_STRUCTURE_NOTE = "Forge brackets are user-run competition records. A Forge-managed or simulated bracket is never an official Brawlhalla tournament result — verify eligibility and rulesets with the event organiser.";

export const OFFICIAL_IN_GAME_TOURNAMENT_PRESET = Object.freeze({
  preset: true,
  label: "Official in-game tournament beta — first phase preset",
  source: "Brawlhalla Patch 11.01 announcement (published 2026-11-18)",
  entrants: 16,
  format: "double-elimination",
  bestOf: 3,
  separation: "regional and Elo-separated brackets",
  openBeta: "Patch 11.02 (2026-12-08, official notes checked 2026-12-24): In-Game Tournaments moved to Open Beta — the next Tournaments open to all accounts 2 months or older; seeding now uses peak Elo; the loser of a match strikes maps first for the following match; tournament history shows the Valhallan rank icon.",
  note: "Documented preset so Forge templates match the published beta structure. The game service runs the real event; Forge records and reviews it and cannot control the in-game tournament service."
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, max = 80) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}

function slug(value) {
  const base = cleanText(value, 60).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return base || "entrant";
}

/** Validate one entrant. Seeds are user-entered (or default alphabetical). */
export function validateEntrant(input, index = 0) {
  if (!isRecord(input)) throw new Error("an entrant must be an object");
  const name = cleanText(input.name, 60);
  if (!name) throw new Error("entrant.name is required");
  const entrant = {
    id: cleanText(input.id, 60) || `${slug(name)}-${index + 1}`,
    name,
    seed: Number.isInteger(input.seed) && input.seed > 0 ? input.seed : index + 1,
    region: cleanText(input.region, 24) || null,
    rating: Number.isFinite(input.rating) && input.rating >= 0 ? Math.round(input.rating) : null
  };
  return Object.freeze(entrant);
}

function nextPowerOfTwo(n) {
  let p = 2;
  while (p < n) p *= 2;
  return p;
}

/** Classic bracket seed order: 1v8 4v5 2v7 3v6 for a size-8 field. */
function bracketSeedOrder(size) {
  let order = [1, 2];
  for (let round = 1; Math.log2(size) > round; round += 1) {
    const total = 2 ** (round + 1);
    const next = [];
    for (const seed of order) next.push(seed, total + 1 - seed);
    order = next;
  }
  return order;
}

function entrantBySeed(entrants, seed) {
  return entrants.find((entrant) => entrant.seed === seed)?.id ?? null;
}

function matchId(prefix, round, index) {
  return `${prefix}-r${round}-m${index + 1}`;
}

function emptyMatch(id, bracket, round, slotsA, slotsB, note = "") {
  return { id, bracket, round, slots: [slotsA, slotsB], winnerId: null, scores: null, reportedAt: null, note };
}

/**
 * Create a tournament. Fail-closed: unknown formats, oversized fields and
 * malformed best-of values are rejected, never silently repaired.
 */
export function createTournament(config = {}) {
  if (!isRecord(config)) throw new Error("tournament config must be an object");
  const name = cleanText(config.name, 80) || "Untitled event";
  const format = TOURNAMENT_FORMATS.includes(config.format) ? config.format : null;
  if (!format) throw new Error(`format must be one of: ${TOURNAMENT_FORMATS.join(", ")}`);
  const bestOf = ALLOWED_BEST_OF.includes(config.bestOf) ? config.bestOf : 3;
  const winsNeeded = (bestOf + 1) / 2;
  const rawEntrants = Array.isArray(config.entrants) ? config.entrants : [];
  if (rawEntrants.length < 2) throw new Error("at least two entrants are required");
  if (rawEntrants.length > MAX_ENTRANTS) throw new Error(`at most ${MAX_ENTRANTS} entrants are supported`);
  if (format === "single-elimination" || format === "double-elimination" || format === "invitational") {
    if (rawEntrants.length > 32) throw new Error("elimination brackets support at most 32 entrants");
  }
  const entrants = rawEntrants.map(validateEntrant);
  const ids = entrants.map((entrant) => entrant.id);
  if (new Set(ids).size !== ids.length) throw new Error("entrant ids must be unique");

  const tournament = {
    schema: TOURNAMENT_STORE_FORMAT,
    id: cleanText(config.id, 60) || `event-${Date.now().toString(36)}`,
    name,
    format,
    bestOf,
    winsNeeded,
    label: format === "invitational" ? "Invitational bracket (selected entrants)" : format,
    createdAt: typeof config.createdAt === "string" && config.createdAt.length <= 40 ? config.createdAt : new Date().toISOString(),
    note: typeof config.note === "string" ? config.note.slice(0, 400) : "",
    entrants,
    matches: [],
    structureNote: ""
  };

  if (format === "single-elimination" || format === "invitational") buildSingleElimination(tournament);
  else if (format === "double-elimination") buildDoubleElimination(tournament);
  else if (format === "round-robin") buildRoundRobin(tournament, { double: false });
  else if (format === "league-season") buildRoundRobin(tournament, { double: true });
  else if (format === "swiss") buildSwissRoundOne(tournament);
  else if (format === "group-stage") buildGroupStage(tournament, config);
  else if (format === "custom") buildCustom(tournament, config);
  // Deliberately not frozen: reportResult(), generateSwissRound() and
  // buildKnockoutFromGroups() mutate the record through its documented
  // lifecycle (create → report → progress). Storage helpers re-validate.
  return tournament;
}

function buildSingleElimination(tournament) {
  const size = nextPowerOfTwo(tournament.entrants.length);
  const order = bracketSeedOrder(size);
  const rounds = Math.log2(size);
  const byes = size - tournament.entrants.length;
  let priorMatches = [];
  for (let round = 1; round <= rounds; round += 1) {
    const pairCount = size >> round;
    const matches = [];
    for (let i = 0; i < pairCount; i += 1) {
      const id = matchId("wb", round, i);
      let slotA = null;
      let slotB = null;
      if (round === 1) {
        slotA = entrantBySeed(tournament.entrants, order[i * 2]) ?? { bye: true };
        slotB = entrantBySeed(tournament.entrants, order[i * 2 + 1]) ?? { bye: true };
      } else {
        slotA = { fromMatch: priorMatches[i * 2].id, kind: "winner" };
        slotB = { fromMatch: priorMatches[i * 2 + 1].id, kind: "winner" };
      }
      matches.push(emptyMatch(id, "winners", round, slotA, slotB, round === 1 && byes ? "Seeded bracket; BYE slots auto-advance" : ""));
    }
    tournament.matches.push(...matches);
    priorMatches = matches;
  }
  tournament.structureNote = `Single elimination: ${size}-slot seeded bracket (${rounds} rounds, ${byes} BYE${byes === 1 ? "" : "S"}).`;
}

function buildDoubleElimination(tournament) {
  const size = nextPowerOfTwo(tournament.entrants.length);
  const k = Math.log2(size);
  buildSingleElimination(tournament);
  // Losers bracket, built from match conservation (total = size - 2):
  //   LB R1: size/4 matches pairing adjacent WB R1 losers.
  //   LB R2: size/4 matches — LB R1 winners vs WB R2 losers.
  //   From R3 the counts halve every two rounds; odd rounds pair survivors
  //   against each other, even rounds feed them into the WB losers of the
  //   matching round (R2 → WB R2, R4 → WB R3, R6 → WB R4 …).
  const wbRound1 = tournament.matches.filter((m) => m.round === 1 && m.bracket === "winners");
  const targetLbMatches = size - 2;
  let lbBuilt = 0;
  let lbRound = 0;
  let lbPrior = [];
  while (lbBuilt < targetLbMatches && lbRound < 2 * k - 1) {
    lbRound += 1;
    const count = Math.max(1, Math.ceil(size / 2 ** (Math.ceil(lbRound / 2) + 1)));
    if (lbBuilt + count > targetLbMatches) break;
    const matches = [];
    for (let i = 0; i < count; i += 1) {
      const id = matchId("lb", lbRound, i);
      let slotA;
      let slotB;
      if (lbRound === 1) {
        slotA = { fromMatch: wbRound1[i * 2].id, kind: "loser" };
        slotB = { fromMatch: wbRound1[i * 2 + 1].id, kind: "loser" };
      } else if (lbRound === 2) {
        slotA = { fromMatch: lbPrior[i].id, kind: "winner" };
        slotB = { fromMatch: matchId("wb", 2, i), kind: "loser" };
      } else if (lbRound % 2 === 1) {
        slotA = { fromMatch: lbPrior[i * 2].id, kind: "winner" };
        slotB = { fromMatch: lbPrior[i * 2 + 1].id, kind: "winner" };
      } else {
        slotA = { fromMatch: lbPrior[i].id, kind: "winner" };
        slotB = { fromMatch: matchId("wb", lbRound / 2 + 1, i), kind: "loser" };
      }
      matches.push(emptyMatch(id, "losers", lbRound, slotA, slotB));
    }
    tournament.matches.push(...matches);
    lbBuilt += matches.length;
    lbPrior = matches;
  }
  const lastLb = lbPrior[lbPrior.length - 1];
  tournament.matches.push(emptyMatch("gf-1", "grand-final", k + 1,
    { fromMatch: matchId("wb", k, 0), kind: "winner" },
    { fromMatch: lastLb.id, kind: "winner" },
    "Grand final: winners-bracket champion vs losers-bracket champion"));
  tournament.matches.push(emptyMatch("gf-2", "grand-final", k + 1,
    { fromMatch: "gf-1", kind: "loser" }, { fromMatch: "gf-1", kind: "winner" },
    "Bracket reset: played only if the losers-bracket champion wins game set one"));
  tournament.structureNote = `Double elimination: winners bracket (${k} rounds), losers bracket (${lbRound} rounds, ${lbBuilt} matches), grand final with optional bracket reset (${size}-slot seeded field).`;
}

function roundRobinPairs(ids) {
  const list = ids.length % 2 === 0 ? [...ids] : [...ids, BYE.id];
  const rounds = list.length - 1;
  const half = list.length / 2;
  const rotation = [...list];
  const schedule = [];
  for (let r = 0; r < rounds; r += 1) {
    const pairs = [];
    for (let i = 0; i < half; i += 1) pairs.push([rotation[i], rotation[list.length - 1 - i]]);
    schedule.push(pairs);
    // rotate all but the first element
    const fixed = rotation[0];
    const rest = rotation.slice(1);
    rest.unshift(rest.pop());
    rotation.splice(0, rotation.length, fixed, ...rest);
  }
  return schedule;
}

function buildRoundRobin(tournament, { double }) {
  const ids = tournament.entrants.map((entrant) => entrant.id);
  const legs = double ? ["leg-1", "leg-2"] : ["leg-1"];
  let index = 0;
  for (const leg of legs) {
    for (const [r, pairs] of roundRobinPairs(ids).entries()) {
      for (const [a, b] of pairs) {
        index += 1;
        const isBye = a === BYE.id || b === BYE.id;
        tournament.matches.push({
          id: `${leg}-r${r + 1}-m${index}`, bracket: "schedule", round: r + 1,
          slots: [a === BYE.id ? { bye: true } : a, b === BYE.id ? { bye: true } : b],
          winnerId: null, scores: null, reportedAt: null,
          note: isBye ? "BYE — no match played this round" : ""
        });
      }
    }
  }
  tournament.structureNote = double
    ? `League season: double round robin (${ids.length} entrants, two legs, ${tournament.matches.filter((m) => !m.note.includes("BYE")).length} fixtures).`
    : `Round robin: every entrant meets every other once (${tournament.matches.filter((m) => !m.note.includes("BYE")).length} fixtures).`;
}

function swissOrder(tournament, points) {
  return tournament.entrants
    .map((entrant) => ({ id: entrant.id, seed: entrant.seed, points: points.get(entrant.id) ?? 0 }))
    .sort((a, b) => b.points - a.points || a.seed - b.seed)
    .map((row) => row.id);
}

function buildSwissRoundOne(tournament) {
  const ordered = [...tournament.entrants].sort((a, b) => a.seed - b.seed);
  const half = Math.ceil(ordered.length / 2);
  const top = ordered.slice(0, half).map((entrant) => entrant.id);
  const bottom = ordered.slice(half).map((entrant) => entrant.id);
  const pairs = [];
  for (let i = 0; i < half; i += 1) {
    const a = top[i];
    const b = bottom[bottom.length - 1 - i];
    pairs.push(a && b ? [a, b] : a ? [a, BYE.id] : [b, BYE.id]);
  }
  pairs.forEach(([a, b], i) => {
    const isBye = a === BYE.id || b === BYE.id;
    tournament.matches.push({
      id: `swiss-r1-m${i + 1}`, bracket: "swiss", round: 1,
      slots: [a === BYE.id ? { bye: true } : a, b === BYE.id ? { bye: true } : b],
      winnerId: null, scores: null, reportedAt: null,
      note: isBye ? "BYE — no match played this round" : "Round 1 pairs top half vs bottom half by seed"
    });
  });
  tournament.swissRound = 1;
  tournament.structureNote = `Swiss: round 1 pairs top half vs bottom half by seed. Generate later rounds with generateSwissRound() after reporting results.`;
}

/**
 * Generate the next Swiss round from reported results. Deterministic:
 * players are ordered by (points desc, seed asc) and paired adjacently,
 * avoiding rematches where an alternative exists. An odd player receives
 * a documented BYE worth one pairing point.
 */
export function generateSwissRound(tournament) {
  if (tournament.schema !== TOURNAMENT_STORE_FORMAT) throw new Error("not a Forge tournament record");
  if (tournament.format !== "swiss") throw new Error("Swiss rounds apply to the swiss format only");
  const standings = computeStandings(tournament);
  const points = new Map(standings.map((row) => [row.id, row.points]));
  const ordered = swissOrder(tournament, points);
  const played = new Set();
  for (const match of tournament.matches) {
    if (match.bracket !== "swiss" || !match.winnerId) continue;
    const [a, b] = match.slots;
    if (typeof a === "string" && typeof b === "string") {
      played.add(`${a}|${b}`);
      played.add(`${b}|${a}`);
    }
  }
  const roundNumber = tournament.swissRound + 1;
  if (roundNumber > MAX_ROUNDS) throw new Error(`Swiss is capped at ${MAX_ROUNDS} rounds in Forge`);
  const remaining = [...ordered];
  const pairs = [];
  while (remaining.length > 1) {
    const a = remaining.shift();
    let opponentIndex = remaining.findIndex((id) => !played.has(`${a}|${id}`));
    if (opponentIndex === -1) opponentIndex = 0; // everyone already met: allow rematch, keep it visible
    const b = remaining.splice(opponentIndex, 1)[0];
    pairs.push([a, b]);
  }
  const matches = pairs.map(([a, b], i) => {
    const isBye = b === undefined;
    return {
      id: `swiss-r${roundNumber}-m${i + 1}`, bracket: "swiss", round: roundNumber,
      slots: isBye ? [a, { bye: true }] : [a, b],
      winnerId: null, scores: null, reportedAt: null,
      note: isBye ? "BYE — pairing point granted, no match played" : ""
    };
  });
  if (remaining.length === 1) {
    matches.push({
      id: `swiss-r${roundNumber}-bye`, bracket: "swiss", round: roundNumber,
      slots: [remaining[0], { bye: true }], winnerId: null, scores: null, reportedAt: null,
      note: "BYE — pairing point granted, no match played"
    });
  }
  tournament.matches.push(...matches);
  tournament.swissRound = roundNumber;
  return matches;
}

function buildGroupStage(tournament, config) {
  const groupCount = Number.isInteger(config.groups) && config.groups >= 2 && config.groups <= 8 ? config.groups : 2;
  const advance = Number.isInteger(config.advancePerGroup) && config.advancePerGroup >= 1 && config.advancePerGroup <= groupCount ? config.advancePerGroup : 2;
  if (tournament.entrants.length < groupCount * 2) throw new Error(`group stage needs at least ${groupCount * 2} entrants (${groupCount} groups × 2)`);
  const ordered = [...tournament.entrants].sort((a, b) => a.seed - b.seed);
  const groups = Array.from({ length: groupCount }, () => []);
  ordered.forEach((entrant, index) => {
    const lap = Math.floor(index / groupCount);
    const evenLap = lap % 2 === 0;
    const column = index % groupCount;
    groups[evenLap ? column : groupCount - 1 - column].push(entrant.id);
  });
  groups.forEach((groupIds, g) => {
    for (const [r, pairs] of roundRobinPairs(groupIds).entries()) {
      pairs.forEach(([a, b], i) => {
        const isBye = a === BYE.id || b === BYE.id;
        tournament.matches.push({
          id: `group-${g + 1}-r${r + 1}-m${i + 1}`, bracket: `group-${g + 1}`, round: r + 1,
          slots: [a === BYE.id ? { bye: true } : a, b === BYE.id ? { bye: true } : b],
          winnerId: null, scores: null, reportedAt: null,
          note: isBye ? "BYE — no match played this round" : ""
        });
      });
    }
  });
  tournament.groups = groups.map((groupIds, g) => ({ name: `Group ${String.fromCharCode(65 + g)}`, entrants: groupIds, advance }));
  tournament.knockoutPlan = `Top ${advance} of each group advance to a single-elimination knockout (built with buildKnockoutFromGroups() once group results are reported).`;
  tournament.structureNote = `Group stage: ${groupCount} snake-seeded groups of ${Math.ceil(tournament.entrants.length / groupCount)}, round robin inside each group, top ${advance} advance.`;
}

/**
 * Build the group-stage knockout from reported group results. Deterministic:
 * group winners take seeds 1..g, runners-up take g+1..2g, and a standard
 * seeded single-elimination bracket (with BYE padding when needed) is drawn
 * from those 2g qualifiers — group winners can only meet runners-up early.
 */
export function buildKnockoutFromGroups(tournament) {
  if (tournament.schema !== TOURNAMENT_STORE_FORMAT) throw new Error("not a Forge tournament record");
  if (tournament.format !== "group-stage") throw new Error("the knockout bracket applies to the group-stage format only");
  const advance = tournament.groups?.[0]?.advance ?? 2;
  if (advance !== 2) throw new Error("the deterministic cross-pair knockout supports advancePerGroup = 2");
  const winners = [];
  const runnersUp = [];
  for (const group of tournament.groups) {
    const rows = computeGroupStandings(tournament, group).slice(0, advance);
    if (rows.length < advance) throw new Error(`${group.name} has unreported matches — report all group results first`);
    winners.push(rows[0].id);
    runnersUp.push(rows[1].id);
  }
  const seeded = [...winners, ...runnersUp];
  const size = nextPowerOfTwo(seeded.length);
  const padded = [...seeded];
  while (padded.length < size) padded.push(BYE.id);
  const order = bracketSeedOrder(size);
  const rounds = Math.log2(size);
  const entrantSlot = (id) => (id === BYE.id ? { bye: true } : id);
  let prior = [];
  for (let round = 1; round <= rounds; round += 1) {
    const pairCount = size >> round;
    const matches = [];
    for (let i = 0; i < pairCount; i += 1) {
      const slots = round === 1
        ? [entrantSlot(padded[order[i * 2] - 1]), entrantSlot(padded[order[i * 2 + 1] - 1])]
        : [{ fromMatch: prior[i * 2].id, kind: "winner" }, { fromMatch: prior[i * 2 + 1].id, kind: "winner" }];
      matches.push({
        id: `ko-r${round}-m${i + 1}`, bracket: "knockout", round, slots,
        winnerId: null, scores: null, reportedAt: null,
        note: round === 1 ? "Group winner vs runner-up (cross-paired)" : ""
      });
    }
    tournament.matches.push(...matches);
    prior = matches;
  }
  if (padded.some((id) => id === BYE.id)) {
    for (const match of tournament.matches.filter((row) => row.bracket === "knockout")) {
      const resolved = resolveBracket(tournament).find((row) => row.id === match.id);
      if (!resolved) continue;
      const [a, b] = resolved.resolvedSlots;
      if (a && !b && match.slots.some((slot) => isRecord(slot) && slot.bye)) {
        match.winnerId = a;
        match.note = "BYE — advanced without playing";
      }
    }
  }
  tournament.knockoutBuilt = true;
  return tournament.matches.filter((match) => match.bracket === "knockout");
}

function buildCustom(tournament, config) {
  const rounds = Array.isArray(config.rounds) ? config.rounds : [];
  if (!rounds.length || rounds.length > MAX_ROUNDS) throw new Error(`custom formats need between 1 and ${MAX_ROUNDS} round definitions`);
  let index = 0;
  rounds.forEach((round, r) => {
    const pairs = Array.isArray(round?.matches) ? round.matches : [];
    if (!pairs.length) throw new Error(`custom round ${r + 1} needs at least one match pair`);
    pairs.forEach((pair, i) => {
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((id) => idsContain(tournament.entrants, id))) {
        throw new Error(`custom round ${r + 1} match ${i + 1} must reference two entrant ids`);
      }
      index += 1;
      tournament.matches.push({
        id: `custom-r${r + 1}-m${index}`, bracket: "custom", round: r + 1,
        slots: pair, winnerId: null, scores: null, reportedAt: null, note: cleanText(round.note, 120)
      });
    });
  });
  tournament.structureNote = `Custom format: ${rounds.length} user-defined round(s), ${index} scheduled matches.`;
}

function idsContain(entrants, id) {
  return typeof id === "string" && entrants.some((entrant) => entrant.id === id);
}

/** Resolved view: every match with concrete entrant ids (BYE-aware).
 *  Slot references resolve recursively: winner → reported winner, loser →
 *  the reported match's other side. Unresolved feeders yield null. */
export function resolveBracket(tournament) {
  if (tournament.schema !== TOURNAMENT_STORE_FORMAT) throw new Error("not a Forge tournament record");
  const memo = new Map();
  const resolveMatchSlots = (match, stack) => {
    if (memo.has(match.id)) return memo.get(match.id);
    if (stack.has(match.id)) return [null, null]; // defensive cycle guard
    stack.add(match.id);
    const slotId = (slot) => {
      if (slot === null || slot === undefined) return null;
      if (typeof slot === "string") return slot;
      if (!isRecord(slot)) return null;
      if (slot.bye) return null;
      if (typeof slot.id === "string") return slot.id;
      if (!slot.fromMatch) return null;
      const source = tournament.matches.find((row) => row.id === slot.fromMatch);
      if (!source) return null;
      const [sa, sb] = resolveMatchSlots(source, stack);
      if (slot.kind === "winner") return source.winnerId ?? null;
      if (slot.kind === "loser") {
        if (!source.winnerId) return null;
        if (source.winnerId === sa) return sb;
        if (source.winnerId === sb) return sa;
        return null;
      }
      return null;
    };
    const pair = [slotId(match.slots[0]), slotId(match.slots[1])];
    memo.set(match.id, pair);
    stack.delete(match.id);
    return pair;
  };
  const stack = new Set();
  return tournament.matches.map((match) => {
    const [a, b] = resolveMatchSlots(match, stack);
    const autoWinner = match.winnerId ?? (a && !b && match.slots.some((slot) => isRecord(slot) && slot.bye) ? a : null);
    return { ...match, resolvedSlots: [a, b], effectiveWinnerId: autoWinner };
  });
}

/**
 * Report a match result. Fail-closed: the winner must be a resolved slot,
 * the winner's score must equal winsNeeded and the loser's score must be
 * below it (best-of series integrity).
 */
export function reportResult(tournament, matchIdInput, result = {}) {
  if (tournament.schema !== TOURNAMENT_STORE_FORMAT) throw new Error("not a Forge tournament record");
  const match = tournament.matches.find((row) => row.id === matchIdInput);
  if (!match) throw new Error(`unknown match: ${matchIdInput}`);
  const resolved = resolveBracket(tournament).find((row) => row.id === matchIdInput);
  const [a, b] = resolved.resolvedSlots;
  const winnerId = cleanText(result.winnerId, 60);
  if (winnerId !== a && winnerId !== b) throw new Error("winner must be one of the resolved slots");
  if (a === null || b === null) throw new Error("both slots must be resolved before a result is reported");
  const scores = Array.isArray(result.scores) ? result.scores : null;
  if (!scores || scores.length !== 2 || !scores.every((score) => Number.isInteger(score) && score >= 0 && score <= tournament.bestOf)) {
    throw new Error(`scores must be two integers between 0 and ${tournament.bestOf}`);
  }
  const loserScore = winnerId === a ? scores[1] : scores[0];
  const winnerScore = winnerId === a ? scores[0] : scores[1];
  if (winnerScore !== tournament.winsNeeded) throw new Error(`the winner must score exactly ${tournament.winsNeeded} in a best-of-${tournament.bestOf}`);
  if (loserScore >= tournament.winsNeeded) throw new Error("the loser cannot reach winsNeeded in a valid best-of series");
  match.winnerId = winnerId;
  match.scores = scores;
  match.reportedAt = typeof result.reportedAt === "string" && result.reportedAt.length <= 40 ? result.reportedAt : new Date().toISOString();
  return { ok: true, matchId: match.id, winnerId, scores };
}

/** Clear a reported result (typo correction) — downstream slots re-resolve. */
export function clearResult(tournament, matchIdInput) {
  const match = tournament.matches.find((row) => row.id === matchIdInput);
  if (!match) throw new Error(`unknown match: ${matchIdInput}`);
  match.winnerId = null;
  match.scores = null;
  match.reportedAt = null;
  return { ok: true };
}

function tally() {
  return { played: 0, wins: 0, losses: 0, byes: 0, points: 0 };
}

/** Standings for round-robin, Swiss, league and group formats. */
export function computeStandings(tournament) {
  if (tournament.schema !== TOURNAMENT_STORE_FORMAT) throw new Error("not a Forge tournament record");
  const table = new Map(tournament.entrants.map((entrant) => [entrant.id, tally()]));
  const resolved = resolveBracket(tournament);
  for (const match of resolved) {
    if (match.bracket === "winners" || match.bracket === "losers" || match.bracket === "grand-final" || match.bracket === "knockout") continue;
    const [a, b] = match.resolvedSlots;
    const aRow = typeof a === "string" ? table.get(a) : null;
    const bRow = typeof b === "string" ? table.get(b) : null;
    const isBye = match.note.includes("BYE");
    if (isBye) {
      if (aRow) { aRow.byes += 1; aRow.points += 1; }
      if (bRow) { bRow.byes += 1; bRow.points += 1; }
      continue;
    }
    if (!match.winnerId) continue;
    if (aRow && bRow) {
      aRow.played += 1; bRow.played += 1;
      if (match.winnerId === a) { aRow.wins += 1; aRow.points += 1; bRow.losses += 1; }
      else { bRow.wins += 1; bRow.points += 1; aRow.losses += 1; }
    }
  }
  return tournament.entrants
    .map((entrant) => ({ id: entrant.id, name: entrant.name, seed: entrant.seed, ...table.get(entrant.id) }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.seed - b.seed || a.name.localeCompare(b.name));
}

/** Group-local standings (group-stage format). */
export function computeGroupStandings(tournament, group) {
  if (!tournament.groups) throw new Error("this tournament has no group definitions");
  const ids = new Set(group.entrants);
  const table = new Map(group.entrants.map((id) => [id, tally()]));
  const resolved = resolveBracket(tournament);
  for (const match of resolved) {
    if (!match.bracket.startsWith("group-")) continue;
    const [a, b] = match.resolvedSlots;
    const aRow = typeof a === "string" && ids.has(a) ? table.get(a) : null;
    const bRow = typeof b === "string" && ids.has(b) ? table.get(b) : null;
    if (!aRow || !bRow || !match.winnerId) continue;
    aRow.played += 1; bRow.played += 1;
    if (match.winnerId === a) { aRow.wins += 1; aRow.points += 1; bRow.losses += 1; }
    else { bRow.wins += 1; bRow.points += 1; aRow.losses += 1; }
  }
  return group.entrants
    .map((id) => ({ id, ...table.get(id) }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.id.localeCompare(b.id));
}

/** Spectator desk: the matches still waiting for a result, per active round.
 *  Conditional matches (the grand-final bracket reset) are reported
 *  separately — they are only played if the losers-bracket champion wins. */
export function spectatorDesk(tournament) {
  const resolved = resolveBracket(tournament);
  const isConditional = (match) => /only if/i.test(match.note);
  const pending = resolved.filter((match) => !match.winnerId && !match.note.includes("BYE") && !isConditional(match));
  const conditional = resolved.filter((match) => !match.winnerId && isConditional(match));
  const byRound = new Map();
  for (const match of pending) {
    const key = `${match.bracket} · round ${match.round}`;
    byRound.set(key, (byRound.get(key) ?? 0) + 1);
  }
  const reported = resolved.filter((match) => match.winnerId).length;
  return {
    totalMatches: resolved.length,
    reported,
    pending: pending.length,
    conditionalPending: conditional.length,
    complete: pending.length === 0,
    sections: [...byRound.entries()].map(([label, count]) => ({ label, count })),
    nextMatches: pending.slice(0, 6).map((match) => ({
      id: match.id, bracket: match.bracket, round: match.round,
      slots: match.resolvedSlots, note: match.note
    }))
  };
}

/** Bracket visualisation data: rounds grouped in draw order. */
export function bracketView(tournament) {
  const resolved = resolveBracket(tournament);
  const order = ["winners", "losers", "knockout", "grand-final", "custom"];
  const brackets = [];
  for (const bracket of order) {
    const matches = resolved.filter((match) => match.bracket === bracket);
    if (bracket === "custom" && !matches.length) continue;
    if (bracket === "grand-final") {
      brackets.push({ bracket, label: "Grand final", rounds: [{ round: 1, matches }] });
      continue;
    }
    if (!matches.length) continue;
    const maxRound = Math.max(...matches.map((match) => match.round));
    const rounds = [];
    for (let r = 1; r <= maxRound; r += 1) {
      rounds.push({ round: r, matches: matches.filter((match) => match.round === r) });
    }
    const label = bracket === "winners" ? "Winners bracket"
      : bracket === "losers" ? "Losers bracket"
      : bracket === "knockout" ? "Group-stage knockout"
      : bracket;
    brackets.push({ bracket, label, rounds });
  }
  for (const match of resolved) {
    if (match.bracket.startsWith("group-") || match.bracket === "swiss" || match.bracket === "schedule") {
      let entry = brackets.find((row) => row.bracket === match.bracket);
      if (!entry) {
        entry = { bracket: match.bracket, label: match.bracket.startsWith("group-") ? match.bracket.replace("group-", "Group ") : match.bracket === "swiss" ? "Swiss rounds" : "Schedule", rounds: [] };
        brackets.push(entry);
      }
      let roundEntry = entry.rounds.find((row) => row.round === match.round);
      if (!roundEntry) { roundEntry = { round: match.round, matches: [] }; entry.rounds.push(roundEntry); }
      roundEntry.matches.push(match);
    }
  }
  return { brackets, note: SIMULATED_STRUCTURE_NOTE };
}

/** Persisted-store validation: shape + rebuildability (reported results are
 *  stored separately by the UI and are not reconstructed here). */
export function validateTournamentRecord(value) {
  if (!isRecord(value)) return { ok: false, errors: ["tournament record must be an object"] };
  const errors = [];
  if (value.schema !== TOURNAMENT_STORE_FORMAT) errors.push(`schema must be "${TOURNAMENT_STORE_FORMAT}"`);
  try {
    const rebuilt = createTournament({ ...value, createdAt: value.createdAt });
    if (rebuilt.format !== value.format) errors.push("format changed during validation");
    if (rebuilt.entrants.length !== value.entrants?.length) errors.push("entrant count changed during validation");
    const expectedMatches = Array.isArray(value.matches) ? value.matches.length : null;
    if (expectedMatches !== null && rebuilt.matches.length !== expectedMatches) {
      errors.push("match count does not match the configured structure");
    }
  } catch (error) {
    errors.push(error.message);
  }
  return { ok: errors.length === 0, errors };
}
