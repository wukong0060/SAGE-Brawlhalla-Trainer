// 2v2 Team Synergy tracker (v9.1.0) — fail-closed entry validation, printed
// aggregation method, S/A/B/C rating bands.
import test from "node:test";
import assert from "node:assert/strict";
import {
  validateSynergyEntry, loadSynergyEntries, saveSynergyEntries, aggregateSynergy
} from "../src/team-synergy.js";

test("synergy entries validate fail-closed across every field", () => {
  const ok = validateSynergyEntry({ partner: "Val", matches: 5, wins: 3, damageShareSelf: 52.4, teamHitsPerMatch: 6.2, friendlyFirePerMatch: 1.8 });
  assert.equal(ok.partner, "Val");
  assert.equal(ok.matches, 5);
  assert.equal(ok.damageShareSelf, 52.4);
  assert.throws(() => validateSynergyEntry({ partner: "", matches: 5 }));
  assert.throws(() => validateSynergyEntry({ partner: "Val", matches: 5, wins: 9 }));
  assert.throws(() => validateSynergyEntry({ partner: "Val", matches: 5, damageShareSelf: 140 }));
  assert.throws(() => validateSynergyEntry({ partner: "Val", matches: 5, friendlyFirePerMatch: -1 }));
  assert.throws(() => validateSynergyEntry({ partner: "Val", matches: 2.5 }));
});

test("aggregateSynergy computes weighted averages and prints its method", () => {
  const entries = [
    validateSynergyEntry({ partner: "Val", matches: 10, wins: 6, damageShareSelf: 52, teamHitsPerMatch: 6, friendlyFirePerMatch: 1.8, playedAt: "2026-11-01" }),
    validateSynergyEntry({ partner: "Val", matches: 8, wins: 5, damageShareSelf: 48, teamHitsPerMatch: 5.5, friendlyFirePerMatch: 1.2, playedAt: "2026-11-10" })
  ];
  const aggregate = aggregateSynergy(entries);
  assert.equal(aggregate.entries, 2);
  assert.equal(aggregate.matches, 18);
  assert.equal(aggregate.winRate, 11 / 18);
  assert.ok(Math.abs(aggregate.avgFriendlyFire - 1.5) < 1e-9);
  assert.equal(aggregate.rating, "S");
  assert.match(aggregate.ratingMethod, /friendly fire/);
  assert.equal(aggregate.trend, "improving");
});

test("the rating bands follow the printed thresholds", () => {
  const bandOf = (entries) => aggregateSynergy(entries).rating;
  const entry = (over = {}) => validateSynergyEntry({ partner: "Val", matches: 4, wins: 3, damageShareSelf: 50, teamHitsPerMatch: 3, friendlyFirePerMatch: 1, ...over });
  assert.equal(bandOf([entry({ friendlyFirePerMatch: 1, damageShareSelf: 52 })]), "S");
  assert.equal(bandOf([entry({ friendlyFirePerMatch: 2.5, damageShareSelf: 55 })]), "A");
  assert.equal(bandOf([entry({ friendlyFirePerMatch: 4, damageShareSelf: 60 })]), "B");
  assert.equal(bandOf([entry({ friendlyFirePerMatch: 6, damageShareSelf: 50 })]), "C");
});

test("empty stores aggregate to an honest null state", () => {
  const aggregate = aggregateSynergy([]);
  assert.equal(aggregate.entries, 0);
  assert.equal(aggregate.rating, null);
  assert.match(aggregate.methodNote, /No entries yet/);
});

test("load/save round-trips through storage and drops corrupt rows", () => {
  const entry = validateSynergyEntry({ partner: "Val", matches: 3, wins: 2 });
  const storage = {
    data: {},
    setItem(key, value) { this.data[key] = value; },
    getItem(key) { return this.data[key] ?? null; }
  };
  assert.equal(saveSynergyEntries([entry], storage).saved, true);
  const loaded = loadSynergyEntries(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].partner, "Val");
  storage.setItem("forge.team-synergy.v1", JSON.stringify({ schema: "forge.team-synergy.v1", entries: [{ partner: "Broken", matches: 9999 }] }));
  assert.equal(loadSynergyEntries(storage).length, 0);
  assert.equal(loadSynergyEntries({ getItem: () => "{" }).length, 0);
});
