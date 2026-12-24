// Tournament Simulation Centre (v9.3.0) — bracket structures, fail-closed
// result reporting, standings, spectator desk and honesty labels.
import test from "node:test";
import assert from "node:assert/strict";
import {
  TOURNAMENT_FORMATS, BYE, SIMULATED_STRUCTURE_NOTE, OFFICIAL_IN_GAME_TOURNAMENT_PRESET,
  createTournament, validateEntrant, reportResult, clearResult, resolveBracket,
  computeStandings, computeGroupStandings, buildKnockoutFromGroups, generateSwissRound,
  spectatorDesk, bracketView, validateTournamentRecord
} from "../src/tournament-director.js";

const E = (n) => Array.from({ length: n }, (_, i) => ({ name: `Player ${i + 1}`, id: `p${i + 1}` }));

function playThrough(tournament, winners, winsNeeded = 2) {
  const entries = [...winners];
  for (let pass = 0; pass < 12; pass += 1) {
    let progressed = false;
    for (const match of resolveBracket(tournament)) {
      if (match.winnerId || match.resolvedSlots.some((slot) => slot === null)) continue;
      if (/only if|BYE/i.test(match.note)) continue; // conditional + bye matches never auto-report
      const [a, b] = match.resolvedSlots;
      const winner = entries.find(([id]) => id === match.id)?.[1] ?? a;
      if (winner !== a && winner !== b) continue;
      const scores = winner === a ? [winsNeeded, 0] : [0, winsNeeded];
      reportResult(tournament, match.id, { winnerId: winner, scores });
      progressed = true;
    }
    if (!progressed) break;
  }
}

test("the eight documented competition formats are exposed", () => {
  assert.deepEqual(TOURNAMENT_FORMATS, [
    "single-elimination", "double-elimination", "round-robin", "swiss",
    "group-stage", "league-season", "invitational", "custom"
  ]);
});

test("single elimination seeds 1v8 4v5 2v7 3v6 and crowns the reported champion", () => {
  const t = createTournament({ name: "SE8", format: "single-elimination", entrants: E(8) });
  assert.equal(t.matches.length, 7);
  assert.deepEqual(t.matches.filter((m) => m.round === 1).map((m) => m.slots),
    [["p1", "p8"], ["p4", "p5"], ["p2", "p7"], ["p3", "p6"]]);
  for (const [id, w] of [["wb-r1-m1", "p1"], ["wb-r1-m2", "p4"], ["wb-r1-m3", "p2"], ["wb-r1-m4", "p3"],
    ["wb-r2-m1", "p1"], ["wb-r2-m2", "p2"], ["wb-r3-m1", "p1"]]) {
    const match = resolveBracket(t).find((row) => row.id === id);
    const [a] = match.resolvedSlots;
    reportResult(t, id, { winnerId: w, scores: w === a ? [2, 1] : [1, 2] });
  }
  const final = resolveBracket(t).find((m) => m.id === "wb-r3-m1");
  assert.equal(final.effectiveWinnerId, "p1");
  assert.deepEqual(final.scores, [2, 1]);
});

test("byes auto-advance without a reported result", () => {
  const t = createTournament({ name: "SE5", format: "single-elimination", entrants: E(5) });
  const resolved = resolveBracket(t);
  const byeMatch = resolved.find((m) => m.resolvedSlots[1] === null && m.slots.some((slot) => slot && typeof slot !== "string" && slot.bye));
  assert.ok(byeMatch, "a BYE match exists for a 5-entrant field");
  assert.equal(byeMatch.effectiveWinnerId, byeMatch.resolvedSlots[0]);
});

test("result reporting is fail-closed against invalid series", () => {
  const t = createTournament({ name: "SE4", format: "single-elimination", entrants: E(4) });
  assert.throws(() => reportResult(t, "wb-r1-m1", { winnerId: "p9", scores: [2, 0] }), /resolved slots/);
  assert.throws(() => reportResult(t, "wb-r1-m1", { winnerId: "p1", scores: [9, 0] }), /scores must be two integers/);
  assert.throws(() => reportResult(t, "wb-r1-m1", { winnerId: "p1", scores: [1, 2] }), /winner must score exactly/);
  assert.throws(() => reportResult(t, "wb-r1-m1", { winnerId: "p1", scores: [2, 2] }), /loser cannot reach/);
  assert.throws(() => reportResult(t, "wb-r1-m1", { winnerId: "p1", scores: [2] }), /two integers/);
  assert.throws(() => reportResult(t, "nope", { winnerId: "p1", scores: [2, 0] }), /unknown match/);
  assert.throws(() => createTournament({ format: "gauntlet", entrants: E(4) }), /format must be one of/);
  assert.throws(() => createTournament({ format: "round-robin", entrants: [{ name: "solo" }] }), /at least two entrants/);
});

test("double elimination routes losers correctly and supports the bracket reset", () => {
  const t4 = createTournament({ name: "DE4", format: "double-elimination", entrants: E(4) });
  playThrough(t4, [["wb-r1-m1", "p1"], ["wb-r1-m2", "p3"], ["lb-r1-m1", "p2"], ["wb-r2-m1", "p1"], ["lb-r2-m1", "p3"], ["gf-1", "p3"]]);
  const reset = resolveBracket(t4).find((m) => m.id === "gf-2");
  assert.deepEqual(reset.resolvedSlots, ["p1", "p3"]);
  const desk4 = spectatorDesk(t4);
  assert.equal(desk4.conditionalPending, 1, "the reset match stays conditional until played");

  const t8 = createTournament({ name: "DE8", format: "double-elimination", entrants: E(8) });
  assert.equal(t8.matches.length, 15 + 1 - 1); // 7 WB + 6 LB + 2 GF = 15
  playThrough(t8, [["wb-r1-m1", "p1"], ["wb-r1-m2", "p4"], ["wb-r1-m3", "p2"], ["wb-r1-m4", "p3"],
    ["lb-r1-m1", "p8"], ["lb-r1-m2", "p6"], ["wb-r2-m1", "p1"], ["wb-r2-m2", "p2"],
    ["lb-r2-m1", "p8"], ["lb-r2-m2", "p6"], ["lb-r3-m1", "p6"], ["wb-r3-m1", "p1"], ["lb-r4-m1", "p6"], ["gf-1", "p1"]]);
  const gf = resolveBracket(t8).find((m) => m.id === "gf-1");
  assert.deepEqual(gf.resolvedSlots, ["p1", "p6"]);
  assert.ok(spectatorDesk(t8).complete);
});

test("round robin and league seasons schedule the correct fixture counts", () => {
  const rr5 = createTournament({ name: "RR5", format: "round-robin", entrants: E(5) });
  assert.equal(rr5.matches.filter((m) => !m.note.includes("BYE")).length, 10);
  const league = createTournament({ name: "L4", format: "league-season", entrants: E(4) });
  assert.equal(league.matches.filter((m) => !m.note.includes("BYE")).length, 12);
  const standings = computeStandings(rr5);
  assert.equal(standings.length, 5);
  for (const match of rr5.matches.filter((m) => !m.note.includes("BYE"))) {
    reportResult(rr5, match.id, { winnerId: match.slots[0], scores: [2, 0] });
  }
  const after = computeStandings(rr5);
  assert.equal(after.reduce((sum, row) => sum + row.wins, 0), 10, "10 fixtures produce 10 wins");
  assert.ok(after.every((row) => row.played === 4), "every entrant plays four fixtures");
  assert.equal(after[0].wins, Math.max(...after.map((row) => row.wins)));
});

test("swiss pairs top-vs-bottom in round one and splits winners from losers after", () => {
  const t = createTournament({ name: "SW4", format: "swiss", entrants: E(4) });
  assert.deepEqual(t.matches.map((m) => m.slots), [["p1", "p4"], ["p2", "p3"]]);
  for (const [id, w] of [["swiss-r1-m1", "p1"], ["swiss-r1-m2", "p3"]]) {
    const match = resolveBracket(t).find((row) => row.id === id);
    const [a] = match.resolvedSlots;
    reportResult(t, id, { winnerId: w, scores: w === a ? [2, 0] : [0, 2] });
  }
  const round2 = generateSwissRound(t);
  assert.deepEqual(round2.map((m) => m.slots), [["p1", "p3"], ["p2", "p4"]]);
  assert.throws(() => generateSwissRound({}), /not a Forge tournament record/);
});

test("group stage snake-seeds groups and cross-pairs the knockout", () => {
  const t = createTournament({ name: "GS8", format: "group-stage", entrants: E(8), groups: 2, advancePerGroup: 2 });
  assert.deepEqual(t.groups.map((g) => g.name), ["Group A", "Group B"]);
  assert.deepEqual(t.groups[0].entrants, ["p1", "p4", "p5", "p8"]);
  assert.deepEqual(t.groups[1].entrants, ["p2", "p3", "p6", "p7"]);
  for (const match of t.matches.filter((m) => m.bracket.startsWith("group-") && !m.note.includes("BYE"))) {
    reportResult(t, match.id, { winnerId: match.slots[0], scores: [2, 0] });
  }
  assert.throws(() => buildKnockoutFromGroups({ schema: "other" }), /not a Forge tournament record/);
  const knockout = buildKnockoutFromGroups(t);
  assert.deepEqual(knockout.filter((m) => m.round === 1).map((m) => m.slots), [["p1", "p3"], ["p2", "p4"]]);
  const groupA = computeGroupStandings(t, t.groups[0]);
  assert.equal(groupA[0].id, "p1");
});

test("custom formats validate their round definitions fail-closed", () => {
  const t = createTournament({
    name: "Showmatch", format: "custom", entrants: E(4),
    rounds: [{ matches: [["p1", "p2"]], note: "Opening showmatch" }, { matches: [["p3", "p4"]] }]
  });
  assert.equal(t.matches.length, 2);
  assert.throws(() => createTournament({ format: "custom", entrants: E(4), rounds: [{ matches: [["p1", "p9"]] }] }), /must reference two entrant ids/);
  assert.throws(() => createTournament({ format: "custom", entrants: E(4), rounds: [] }), /between 1 and 8 round/);
});

test("the official in-game tournament preset is documented and clearly separated", () => {
  assert.equal(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.entrants, 16);
  assert.equal(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.format, "double-elimination");
  assert.equal(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.bestOf, 3);
  assert.match(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.source, /Patch 11\.01/);
  assert.match(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.openBeta, /Patch 11\.02/);
  assert.match(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.openBeta, /Open Beta/);
  assert.match(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.openBeta, /peak Elo/);
  assert.match(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.note, /cannot control the in-game tournament service/);
  assert.match(SIMULATED_STRUCTURE_NOTE, /never an official Brawlhalla tournament result/);
});

test("the spectator desk reports pending work and honest completion", () => {
  const t = createTournament({ name: "SE4", format: "single-elimination", entrants: E(4) });
  const desk = spectatorDesk(t);
  assert.equal(desk.pending, 3);
  assert.equal(desk.complete, false);
  assert.equal(desk.reported, 0);
  const match = resolveBracket(t).find((m) => m.id === "wb-r1-m1");
  reportResult(t, "wb-r1-m1", { winnerId: "p1", scores: [2, 0] });
  assert.equal(spectatorDesk(t).reported, 1);
});

test("bracket view groups rounds for visualisation and carries the honesty note", () => {
  const t = createTournament({ name: "DE4", format: "double-elimination", entrants: E(4) });
  const view = bracketView(t);
  assert.ok(view.brackets.some((b) => b.bracket === "winners"));
  assert.ok(view.brackets.some((b) => b.bracket === "losers"));
  assert.ok(view.brackets.some((b) => b.bracket === "grand-final"));
  assert.match(view.note, /never an official Brawlhalla tournament result/);
});

test("clearResult removes a typo and downstream slots re-resolve", () => {
  const t = createTournament({ name: "SE4", format: "single-elimination", entrants: E(4) });
  reportResult(t, "wb-r1-m1", { winnerId: "p1", scores: [2, 0] });
  assert.equal(resolveBracket(t).find((m) => m.id === "wb-r2-m1").resolvedSlots[0], "p1");
  clearResult(t, "wb-r1-m1");
  assert.equal(resolveBracket(t).find((m) => m.id === "wb-r2-m1").resolvedSlots[0], null);
});

test("entrant validation and record validation reject malformed data", () => {
  assert.throws(() => validateEntrant({ name: "" }), /entrant\.name is required/);
  assert.throws(() => validateEntrant("not an object"), /must be an object/);
  const entrant = validateEntrant({ name: "Ada" }, 2);
  assert.equal(entrant.seed, 3);
  assert.equal(validateTournamentRecord({ schema: "wrong" }).ok, false);
  const good = createTournament({ name: "SE4", format: "single-elimination", entrants: E(4) });
  const check = validateTournamentRecord(good);
  assert.equal(check.ok, true, check.errors?.join("; "));
  const tampered = { ...good, matches: [...good.matches, { id: "extra" }] };
  assert.equal(validateTournamentRecord(tampered).ok, false);
});
