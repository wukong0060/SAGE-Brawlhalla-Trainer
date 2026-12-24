import test from "node:test";
import assert from "node:assert/strict";
import { buildGlobalSearchIndex, searchGlobalIndex, SEARCH_LIMIT } from "../src/global-search.js";

const INPUTS = {
  views: [{ title: "Game Codex", detail: "codex" }],
  codex: [
    { id: "c1", title: "Competitive milestones", category: "Ranked & competitive" },
    { id: "c2", title: "Colourblind-safe gem colours", category: "Accessibility" }
  ],
  techniques: [{ id: "t1", title: "Scythe pursuit timing", category: "Offensive" }],
  reports: [{ id: "r1", title: "Loss vs Rival A", opponent: "Rival A" }],
  replays: [{ id: "sha256:abc", label: "[11.00] SmallWasteland (7).replay", filename: "For review" }],
  knowledge: [{ id: "k1", title: "Ranked season reset basics", topic: "Ranked & competitive" }],
  drills: [{ id: "d1", title: "Dash-jump landing", category: "Movement" }]
};

test("the index flattens every supplied store into searchable entries", () => {
  const index = buildGlobalSearchIndex(INPUTS);
  const kinds = new Set(index.map((entry) => entry.kind));
  for (const kind of ["view", "codex", "technique", "report", "replay", "knowledge", "drill"]) {
    assert.ok(kinds.has(kind), `missing kind ${kind}`);
  }
  assert.equal(index.find((entry) => entry.kind === "replay").title, "[11.00] SmallWasteland (7).replay");
});

test("scoring prefers exact and prefix title matches over detail matches", () => {
  const index = buildGlobalSearchIndex(INPUTS);
  const results = searchGlobalIndex(index, "comp");
  assert.ok(results.length >= 2);
  assert.equal(results[0].title, "Competitive milestones");
  const detailOnly = searchGlobalIndex(index, "accessibility");
  assert.equal(detailOnly[0].title, "Colourblind-safe gem colours");
  const prefix = searchGlobalIndex(index, "scy");
  assert.equal(prefix[0].kind, "technique");
});

test("search is case-insensitive, capped and empty-safe", () => {
  const index = buildGlobalSearchIndex(INPUTS);
  assert.equal(searchGlobalIndex(index, "SMALLWASTELAND").length, 1);
  assert.equal(searchGlobalIndex(index, "").length, 0);
  assert.equal(searchGlobalIndex(index, "   ").length, 0);
  assert.equal(searchGlobalIndex(null, "codex").length, 0);
  const big = Array.from({ length: 60 }, (_, i) => ({ id: `x${i}`, title: `Common item ${i} dash`, category: "x" }));
  assert.equal(searchGlobalIndex(buildGlobalSearchIndex({ codex: big }), "dash").length, SEARCH_LIMIT);
});

test("unmatched queries return nothing rather than fuzzy noise", () => {
  const index = buildGlobalSearchIndex(INPUTS);
  assert.deepEqual(searchGlobalIndex(index, "zzzqqq"), []);
});
