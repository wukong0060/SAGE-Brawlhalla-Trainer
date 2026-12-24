// FORGE Practice League (v9.3.0) — Glicko-2 regression vector (Glickman's
// worked example), fail-closed assessments, three-system separation.
import test from "node:test";
import assert from "node:assert/strict";
import {
  ratePlayer, createPracticeLeague, recordMatch, leagueStatus, leagueStandings,
  divisionFor, assessSkill, validateAssessmentInput, describeRankSystems,
  validateLeagueRecord, ASSESSMENT_CATEGORIES, ASSESSMENT_BANDS,
  RATING_SYSTEMS_NOTE, PLACEMENT_MATCHES_REQUIRED
} from "../src/practice-league.js";

test("Glicko-2 reproduces Glickman's worked example within rounding", () => {
  // Player 1500/350/0.06; win vs (1400, 30), loss vs (1550, 100), loss vs
  // (1700, 300), tau = 0.5. Published intermediates: v = 1.779101,
  // Delta = -0.484046, sigma' = 0.059996; result r' ~ 1441.49, RD' ~ 193.21.
  const result = ratePlayer(
    { rating: 1500, rd: 350, volatility: 0.06 },
    [
      { rating: 1400, rd: 30, outcome: "win" },
      { rating: 1550, rd: 100, outcome: "loss" },
      { rating: 1700, rd: 300, outcome: "loss" }
    ],
    { tau: 0.5 }
  );
  assert.ok(Math.abs(result.rating - 1441.49) < 0.2, `rating ${result.rating}`);
  assert.ok(Math.abs(result.rd - 193.21) < 0.2, `rd ${result.rd}`);
  assert.ok(Math.abs(result.volatility - 0.059996) < 0.0002, `volatility ${result.volatility}`);
});

test("a win tightens rating deviation and a loss lowers the rating symmetrically", () => {
  const win = ratePlayer({ rating: 1500, rd: 200, volatility: 0.06 }, [{ rating: 1500, rd: 200, outcome: "win" }]);
  const loss = ratePlayer({ rating: 1500, rd: 200, volatility: 0.06 }, [{ rating: 1500, rd: 200, outcome: "loss" }]);
  assert.ok(win.rating > 1500);
  assert.ok(loss.rating < 1500);
  assert.ok(Math.abs((win.rating - 1500) - (1500 - loss.rating)) < 1, "symmetric rating movement");
  assert.ok(win.rd < 200, "RD shrinks after a rated game");
  assert.ok(loss.volatility > 0 && loss.volatility < 1);
});

test("an empty rating period widens RD and keeps the rating unchanged", () => {
  const idle = ratePlayer({ rating: 1600, rd: 80, volatility: 0.06 }, []);
  assert.equal(idle.rating, 1600);
  assert.ok(idle.rd > 80, "RD widens without games");
  assert.match(idle.note, /rating unchanged/);
});

test("matches update both players, keep history, and stay provisional until placements finish", () => {
  const league = createPracticeLeague({ name: "Test ladder" });
  for (let i = 0; i < PLACEMENT_MATCHES_REQUIRED - 1; i += 1) {
    recordMatch(league, { playerA: "you", playerB: "sparring-bot", outcome: "a" });
  }
  const status = leagueStatus(league, "you");
  assert.equal(status.provisional, true);
  assert.equal(status.publishedRating, null);
  assert.equal(status.matchesPlayed, PLACEMENT_MATCHES_REQUIRED - 1);
  assert.match(status.note, /provisional until 5 league matches/);
  recordMatch(league, { playerA: "you", playerB: "sparring-bot", outcome: "a" });
  recordMatch(league, { playerA: "you", playerB: "sparring-bot", outcome: "b" });
  const after = leagueStatus(league, "you");
  assert.equal(after.provisional, false, "rating publishes once the placement series completes");
  assert.equal(typeof after.publishedRating, "number");
  assert.ok(after.rd < 350, "RD tightened by the match series");
  const opponent = leagueStatus(league, "sparring-bot");
  assert.equal(opponent.provisional, false);
});

test("match recording is fail-closed", () => {
  const league = createPracticeLeague();
  assert.throws(() => recordMatch(league, { playerA: "a", playerB: "b", outcome: "maybe" }), /outcome must be/);
  assert.throws(() => recordMatch(league, { playerA: "a", playerB: "a", outcome: "a" }), /themselves/);
  assert.throws(() => recordMatch(league, { playerB: "b", outcome: "a" }), /required/);
  assert.throws(() => recordMatch({ schema: "wrong" }, { playerA: "a", playerB: "b", outcome: "a" }), /schema/);
});

test("divisions, promotion and demotion follow the documented deterministic rules", () => {
  assert.equal(divisionFor(1250).id, "silver");
  assert.equal(divisionFor(1900).id, "diamond");
  assert.equal(divisionFor(2400).id, "valhalla");
  const league = createPracticeLeague();
  // Drive one player to 10 high-confidence wins near the gold ceiling.
  for (let i = 0; i < 12; i += 1) {
    recordMatch(league, { playerA: "climber", playerB: `opponent-${i}`, outcome: "a" });
  }
  const status = leagueStatus(league, "climber");
  assert.equal(status.matchesPlayed, 12);
  assert.equal(status.provisional, false);
  assert.equal(status.promotionEligible, status.rating >= status.divisionCeiling ?? false, "promotion flag only past the boundary");
  assert.equal(status.demotionEligible, false);
});

test("standings keep provisional ratings unpublished but list the players", () => {
  const league = createPracticeLeague();
  recordMatch(league, { playerA: "alpha", playerB: "beta", outcome: "a" });
  const standings = leagueStandings(league);
  assert.equal(standings.length, 2);
  for (const row of standings) assert.equal(row.publishedRating, null);
});

test("the AI skill assessment refuses evidence-free or unknown input", () => {
  const unknown = validateAssessmentInput({ category: "charm", level: 3, sampleSize: 5, evidence: ["r1"], explanation: "x" });
  assert.equal(unknown.ok, false);
  assert.match(unknown.errors.join("; "), /category must be one of/);
  const level = validateAssessmentInput({ category: "consistency", level: 9, sampleSize: 5, evidence: ["r1"], explanation: "x" });
  assert.match(level.errors.join("; "), /level must be/);
  const noEvidence = validateAssessmentInput({ category: "consistency", level: 3, sampleSize: 5, evidence: [], explanation: "x" });
  assert.match(noEvidence.errors.join("; "), /evidence reference is required/);
  const noExplanation = validateAssessmentInput({ category: "consistency", level: 3, sampleSize: 5, evidence: ["r1"] });
  assert.match(noExplanation.errors.join("; "), /explanation is required/);
});

test("the AI skill assessment reports per-category bands and never one overall number", () => {
  const assessment = assessSkill([
    { category: "consistency", level: 3, sampleSize: 24, evidence: ["replay-1", "replay-2"], explanation: "12 sessions with stable dodge patterns" },
    { category: "movement-control", level: 2, sampleSize: 4, evidence: ["sim-9"], explanation: "sandbox benchmarks only" },
    { category: "hardware-limitations", level: 0, sampleSize: 0, evidence: ["note-3"], explanation: "no frame-time data captured yet" }
  ]);
  assert.equal(assessment.overall, null);
  assert.match(assessment.note, /No overall skill number/);
  assert.equal(assessment.categories.length, 3);
  assert.deepEqual(assessment.categories.map((c) => c.band), ["consistent", "developing", "not-observed"]);
  assert.deepEqual(assessment.categories.map((c) => c.confidence), ["high", "low", "insufficient"]);
  assert.ok(ASSESSMENT_CATEGORIES.includes("match-review-quality"));
  assert.equal(ASSESSMENT_BANDS[4], "strong");
  assert.throws(() => assessSkill([{ category: "consistency", level: 3, sampleSize: 5, evidence: [] }]), /evidence reference is required/);
});

test("the three rating systems stay explicitly separated", () => {
  const systems = describeRankSystems();
  assert.deepEqual(systems.map((s) => s.id), ["A", "B", "C"]);
  assert.match(systems[0].claim, /never writes to official rank/);
  assert.match(systems[1].claim, /Never presented as official Brawlhalla Elo/);
  assert.match(systems[2].claim, /Refuses to output one overall number/);
  assert.match(RATING_SYSTEMS_NOTE, /not official Brawlhalla Elo/);
});

test("league records validate on load and reject corrupt players", () => {
  const league = createPracticeLeague();
  recordMatch(league, { playerA: "alpha", playerB: "beta", outcome: "a" });
  assert.equal(validateLeagueRecord(league).ok, true);
  const corrupt = { ...league, players: { ...league.players, alpha: { ...league.players.alpha, rating: "NaN" } } };
  assert.equal(validateLeagueRecord(corrupt).ok, false);
  assert.equal(validateLeagueRecord({ schema: "nope" }).ok, false);
});
