// Skill Passport (v11.0.0) — evidence-coverage headline (no overall number),
// three separate systems, printed method, snapshot history + deltas.
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSkillPassport, passportDelta, loadPassportHistory, recordPassportSnapshot, savePassportHistory,
  PASSPORT_SCHEMA, PASSPORT_BOUNDARIES, PASSPORT_METHOD, PASSPORT_HISTORY_CAP
} from "../src/skill-passport.js";

const fakeStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
};

function curriculumResult(sid, band, type = "knowledge-check", recordedAt = "2026-11-20T00:00:00.000Z") {
  return { schema: "forge.curriculum-result.v1", subskillId: sid, type, band, recordedAt, evidence: [{ kind: "session", ref: "local" }] };
}

const league = {
  schema: "forge.practice-league.v1",
  placementsRequired: 5,
  createdAt: "2026-11-01T00:00:00.000Z",
  players: {
    you: {
      id: "you", rating: 1520, rd: 120, volatility: 0.06, matchesPlayed: 8, wins: 5, losses: 3, draws: 0,
      placementMatches: 5, lastPlayedAt: "2026-11-20T00:00:00.000Z"
    }
  },
  matches: []
};

test("an empty-evidence passport states coverage honestly and prints method", () => {
  const passport = buildSkillPassport({ results: [], league: null, assessments: [] });
  assert.equal(passport.schema, PASSPORT_SCHEMA);
  assert.match(passport.headline.statement, /Evidence covers 0 of/);
  assert.equal(passport.headline.strongestDomain, null);
  assert.equal(passport.headline.currentFrontier, null);
  assert.equal(passport.league.exists, false);
  assert.match(passport.league.note, /No practice league store yet/);
  assert.match(passport.assessment.note, /No skill assessment recorded yet/);
  for (const domain of passport.domains) {
    assert.equal(domain.band, "not-started");
    assert.equal(domain.provisional, false, "not-started is not provisional — there is nothing to doubt yet");
    assert.match(domain.method, /Weakest assessed subskill/);
  }
  assert.match(passport.method, /weakest-assessed-subskill/);
  assert.match(PASSPORT_METHOD, /never official Brawlhalla Elo/);
});

test("recorded results produce bands, coverage and a frontier — never one number", () => {
  const results = [
    curriculumResult("sub-input-vocabulary", "developing"), curriculumResult("sub-input-vocabulary", "consistent"),
    curriculumResult("sub-input-consistency", "emerging"), curriculumResult("sub-ground-movement", "developing")
  ];
  const passport = buildSkillPassport({ results, league: null, assessments: [] });
  assert.ok(passport.headline.coveragePercent > 0);
  assert.match(passport.headline.statement, /Evidence covers 3 of/);
  assert.ok(passport.headline.strongestDomain, "a strongest domain exists once bands exist");
  const domainA = passport.domains.find((domain) => domain.id === "dom-inputs");
  assert.equal(domainA.band, "emerging", "weakest-assessed rule: A-02's single emerging attempt caps the domain");
  assert.equal(domainA.provisional, false, "3 domain attempts reach the provisional threshold");
  const domainB = passport.domains.find((domain) => domain.id === "dom-movement");
  assert.equal(domainB.provisional, true, "one attempt below the 3-attempt threshold is provisional");
  assert.match(PASSPORT_BOUNDARIES.headline, /not a skill rating/);
  assert.match(PASSPORT_BOUNDARIES.systems, /never merged into one score/);
});

test("league rows keep the three systems separate and provisional gating intact", () => {
  const passport = buildSkillPassport({ results: [], league, assessments: [] });
  assert.equal(passport.league.exists, true);
  assert.equal(passport.league.publishedRating, 1520, "placement series complete, so the rating publishes");
  assert.equal(passport.league.provisional, false);
  assert.ok(passport.league.division.length >= 1);
  assert.equal(passport.league.confidence, "low", "rd 120 lands in the low-confidence band");
  assert.match(passport.league.note, /Rating deviation 120 is high/);
  const provisionalLeague = { ...league, players: { ...league.players, you: { ...league.players.you, placementMatches: 2 } } };
  const provisional = buildSkillPassport({ results: [], league: provisionalLeague, assessments: [] });
  assert.equal(provisional.league.provisional, true);
  assert.match(provisional.league.note, /provisional until/);
});

test("assessment rows carry category bands only", () => {
  const assessments = [
    { category: "consistency", level: 3, sampleSize: 12, evidence: ["session-1"], explanation: "Band notes from my recorded sessions." },
    { category: "movement-control", level: 2, sampleSize: 9, evidence: ["session-2"], explanation: "Movement drills logged over two weeks." }
  ];
  const passport = buildSkillPassport({ results: [], league: null, assessments });
  assert.equal(passport.assessment.recorded, 2);
  assert.equal(passport.assessment.categories.length, 2);
  assert.match(passport.assessment.note, /No overall skill number|on purpose/);
});

test("snapshots round-trip, cap at 20 and delta-compare with printed method", () => {
  const storage = fakeStorage();
  const first = buildSkillPassport({ results: [], league: null, assessments: [], now: new Date("2026-11-01T00:00:00.000Z") });
  const results = [curriculumResult("sub-input-vocabulary", "developing"), curriculumResult("sub-input-vocabulary", "developing"), curriculumResult("sub-input-vocabulary", "consistent")];
  const second = buildSkillPassport({ results, league: null, assessments: [], now: new Date("2026-11-20T00:00:00.000Z") });
  const history = recordPassportSnapshot([], first, storage);
  recordPassportSnapshot(history, second, storage);
  const loaded = loadPassportHistory(storage);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].generatedAt, first.generatedAt);
  const delta = passportDelta(first, second);
  const rowA = delta.rows.find((row) => row.id === "dom-inputs");
  assert.ok(rowA.delta > 0, "A moved up after three developing attempts");
  assert.match(rowA.note, /moved up/);
  assert.match(delta.method, /ordinal difference/);
  assert.throws(() => passportDelta({ schema: "x" }, second), /previous passport snapshot/);
  assert.throws(() => passportDelta(first, { schema: "x" }), /current passport snapshot/);
  assert.throws(() => recordPassportSnapshot([], { schema: "x" }, storage), /built passport snapshot/);
  const many = Array.from({ length: PASSPORT_HISTORY_CAP + 5 }, () => first);
  const saved = savePassportHistory(many, storage);
  assert.equal(saved.snapshots.length, PASSPORT_HISTORY_CAP, "history cap enforced on save");
});

test("buildSkillPassport validates injected shapes", () => {
  assert.throws(() => buildSkillPassport({ results: "no" }), /array of curriculum results/);
  assert.throws(() => buildSkillPassport({ results: [], assessments: "no" }), /array of assessment inputs/);
});
