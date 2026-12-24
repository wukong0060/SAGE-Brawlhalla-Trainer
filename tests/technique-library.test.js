import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TECHNIQUE_SEEDS,
  TECHNIQUE_CATEGORIES,
  validateTechniqueEntry,
  searchTechniques,
  filterTechniques,
  loadTechniqueEntries,
  saveTechniqueEntries,
  mergeTechniqueEntries,
} from "../src/technique-library.js";

test("every seed entry validates and carries a source with a checked date", () => {
  assert.ok(TECHNIQUE_SEEDS.length >= 10);
  for (const seed of TECHNIQUE_SEEDS) {
    const result = validateTechniqueEntry({ ...seed, origin: "seed" });
    assert.equal(result.ok, true, `seed ${seed.id} must validate: ${result.errors?.join("; ")}`);
    assert.ok(TECHNIQUE_CATEGORIES.includes(seed.category));
    assert.ok(seed.source?.kind, "seed needs a source kind");
    assert.ok(seed.source?.title, "seed needs a source title");
    assert.match(seed.source?.checked ?? "", /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("the library stays frame-data-free (no damage, frame counts or combo truth)", () => {
  const banned = /\b(\d{1,2}\s*(?:frames?|dmg|damage)|startup\s*\d|true\s*combo\s*into\s*\d)/i;
  for (const seed of TECHNIQUE_SEEDS) {
    assert.doesNotMatch(seed.summary, banned, `${seed.id} must stay qualitative`);
  }
  const rejected = validateTechniqueEntry({
    name: "Fake numbers",
    category: "Movement",
    summary: "This move takes 12 frames to start and deals 24 damage on hit, true combo into 3.",
    source: { kind: "User-authored (hypothesis)" },
  });
  assert.equal(rejected.ok, false);
});

test("user entries require either a source or the hypothesis label", () => {
  const missing = validateTechniqueEntry({ name: "Anonymous technique", summary: "A description long enough to pass.", category: "Neutral" });
  assert.equal(missing.ok, false);
  const hypothesis = validateTechniqueEntry({
    name: "My read on delayed jumps",
    summary: "A personal hypothesis about opponents who delay aerial jumps before landing.",
    category: "Neutral",
    source: { kind: "User-authored (hypothesis)" },
  });
  assert.equal(hypothesis.ok, true);
  assert.equal(hypothesis.entry.origin, "user");
});

test("search and filters operate on name, summary, category and tags", () => {
  assert.equal(searchTechniques(TECHNIQUE_SEEDS, "scythe").length >= 1, true);
  assert.equal(filterTechniques(TECHNIQUE_SEEDS, { category: "Movement" }).every((entry) => entry.category === "Movement"), true);
  assert.equal(filterTechniques(TECHNIQUE_SEEDS, { category: "All" }).length, TECHNIQUE_SEEDS.length);
});

test("storage round-trip validates entries and survives corrupt data", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(saveTechniqueEntries(TECHNIQUE_SEEDS.map((seed) => ({ ...seed, origin: "seed" })), storage), true);
  const loaded = loadTechniqueEntries(storage);
  assert.equal(loaded.length, TECHNIQUE_SEEDS.length);
  store.set("forge.technique-library.v1", "[{bad");
  assert.deepEqual(loadTechniqueEntries(storage), []);
});

test("merge skips duplicates and invalid rows without overwriting", () => {
  const base = TECHNIQUE_SEEDS.map((seed) => ({ ...seed, origin: "seed" }));
  const result = mergeTechniqueEntries(base, [
    { ...TECHNIQUE_SEEDS[0], summary: "Overwrite attempt that should be ignored because the id already exists." },
    { ...TECHNIQUE_SEEDS[1], id: "tech-new-one", summary: "A new valid entry arriving from an export pack." },
    { name: "bad" },
  ]);
  assert.equal(result.added.length, 1);
  assert.equal(result.entries.find((entry) => entry.id === TECHNIQUE_SEEDS[0].id).summary, TECHNIQUE_SEEDS[0].summary);
});
