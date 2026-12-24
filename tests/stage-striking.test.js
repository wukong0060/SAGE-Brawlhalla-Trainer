// Stage striking simulator (v9.1.0) — deterministic bans, validated notes,
// honest sample profile handling.
import test from "node:test";
import assert from "node:assert/strict";
import {
  getRankedMapSet, SAMPLE_STAGE_PROFILE, validateStageEntry, loadStageNotes,
  saveStageNotes, computeStageStats, simulateStageStriking
} from "../src/stage-striking.js";

const SHORTLIST = [
  { stage: "Small Brawlhaven", winRate: 0.684 },
  { stage: "Demon Island", winRate: 0.64 },
  { stage: "Apocalypse", winRate: 0.582 },
  { stage: "Miami Dome", winRate: 0.515 },
  { stage: "Small Fangwild", winRate: 0.49 }
];

test("the documented Ranked 1v1 map set is exposed with 31 stages", () => {
  const set = getRankedMapSet();
  assert.equal(set.length, 31);
  assert.ok(set.includes("Small Brawlhaven"));
  assert.ok(set.includes("Crumbling Chasm"));
});

test("striking simulations are deterministic per seed and ban stages from the shortlist only", () => {
  const first = simulateStageStriking(SHORTLIST, { bestOf: 3, seed: 42 });
  const second = simulateStageStriking(SHORTLIST, { bestOf: 3, seed: 42 });
  assert.deepEqual(first.games, second.games);
  assert.deepEqual(first.bans, second.bans);
  const pool = new Set(SHORTLIST.map((row) => row.stage));
  for (const ban of [...first.bans.you, ...first.bans.opponent]) assert.ok(pool.has(ban.stage));
  for (const game of first.games) assert.ok(pool.has(game.stage));
});

test("Bo3 1–2–1 pattern bans your worst stage first and leaves your best for game 1", () => {
  const result = simulateStageStriking(SHORTLIST, { bestOf: 3, seed: 1, opponentStyle: "ban-your-best" });
  assert.equal(result.bans.you[0].stage, "Small Fangwild");
  assert.equal(result.bans.you[0].winRate, 0.49);
  assert.deepEqual(result.bans.opponent.map((ban) => ban.stage), ["Small Brawlhaven", "Demon Island"]);
  assert.equal(result.bans.you[1].stage, "Miami Dome");
  assert.equal(result.games[0].stage, "Apocalypse");
  assert.equal(result.games[0].winRate, 0.582);
  assert.equal(result.bans.you.length + result.bans.opponent.length, 4);
});

test("Bo5 and shortlists of three and eight stages stay inside the protocol", () => {
  for (const size of [3, 5, 8]) {
    const list = getRankedMapSet().slice(0, size).map((stage, index) => ({ stage, winRate: 0.4 + index * 0.05 }));
    const result = simulateStageStriking(list, { bestOf: 5, seed: 7 });
    assert.equal(result.bestOf, 5);
    assert.ok(result.games.length >= 1 && result.games.length <= 5);
    const banned = new Set([...result.bans.you, ...result.bans.opponent].map((ban) => ban.stage));
    for (const game of result.games) assert.ok(!banned.has(game.stage));
  }
});

test("stages without recorded rates are simulated at neutral 50% and flagged", () => {
  const result = simulateStageStriking([
    { stage: "Small Brawlhaven", winRate: 0.7 }, { stage: "Twilight Grove" }, { stage: "Apocalypse", winRate: 0.5 }
  ], { seed: 3 });
  assert.deepEqual(result.unknownStages, ["Twilight Grove"]);
  const twilight = result.games.find((game) => game.stage === "Twilight Grove");
  if (twilight) assert.equal(twilight.winRate, null);
});

test("out-of-range rates are treated as unknown data, not fabricated", () => {
  const result = simulateStageStriking([
    { stage: "Small Brawlhaven", winRate: 1.5 }, { stage: "Twilight Grove" }, { stage: "Apocalypse", winRate: 0.5 }
  ], { seed: 3 });
  assert.ok(result.unknownStages.includes("Small Brawlhaven"));
  const brawlhaven = result.games.find((game) => game.stage === "Small Brawlhaven");
  if (brawlhaven) assert.equal(brawlhaven.winRate, null);
});

test("stage notes validate fail-closed and aggregate into win rates", () => {
  assert.throws(() => validateStageEntry({ stage: "Not A Stage", matches: 1, wins: 0 }));
  assert.throws(() => validateStageEntry({ stage: "Miami Dome", matches: 2, wins: 5 }));
  assert.throws(() => validateStageEntry({ stage: "Miami Dome", matches: -1, wins: 0 }));
  const entry = validateStageEntry({ stage: "Miami Dome", matches: 10, wins: 6 });
  assert.equal(entry.stage, "Miami Dome");
  const stats = computeStageStats([entry, validateStageEntry({ stage: "Miami Dome", matches: 10, wins: 4 })]);
  assert.equal(stats.length, 1);
  assert.equal(stats[0].matches, 20);
  assert.equal(stats[0].winRate, 0.5);
});

test("loadStageNotes drops invalid rows instead of crashing", () => {
  const storage = {
    getItem: () => JSON.stringify({ schema: "forge.stage-notes.v1", entries: [
      { stage: "Miami Dome", matches: 2, wins: 1 },
      { stage: "Bogus", matches: 2, wins: 1 }
    ] })
  };
  const notes = loadStageNotes(storage);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].stage, "Miami Dome");
  assert.equal(loadStageNotes({ getItem: () => "not json" }).length, 0);
  assert.equal(loadStageNotes({ getItem: () => null }).length, 0);
});

test("the sample profile is permanently labelled as sample data", () => {
  assert.equal(SAMPLE_STAGE_PROFILE.sample, true);
  assert.match(SAMPLE_STAGE_PROFILE.label, /Sample profile/);
  assert.match(SAMPLE_STAGE_PROFILE.label, /not your matches/);
});
