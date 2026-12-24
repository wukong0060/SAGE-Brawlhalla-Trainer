// Weapon Interaction Matrix (v11.0.0) — self-report notes, symmetric pair
// normalisation, printed aggregation method, empty seed, store round-trip.
import test from "node:test";
import assert from "node:assert/strict";
import {
  validateMatrixNote, normalisePair, aggregatePair, buildMatrix, matrixHighlights,
  saveMatrixNotes, loadMatrixNotes, deleteMatrixNote, weaponName,
  MATRIX_NOTE_SCHEMA, MATRIX_METHOD, MATRIX_BOUNDARIES, PROVISIONAL_SAMPLE, DIFFICULTY_BANDS
} from "../src/weapon-matrix.js";

const fakeStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
};

test("pair normalisation is symmetric and fail-closed", () => {
  const a = normalisePair("sword", "scythe");
  const b = normalisePair("scythe", "sword");
  assert.equal(a.key, b.key, "unordered pair key is identical both ways");
  assert.deepEqual(a.pair, ["scythe", "sword"]);
  assert.throws(() => normalisePair("sword", "sword"), /never played against itself/);
  assert.throws(() => normalisePair("sword", "nope"), /unknown weapon/);
  assert.throws(() => normalisePair("nope", "sword"), /unknown weapon/);
});

test("notes validate fail-closed and are always stamped user-recorded", () => {
  const note = validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "tough", summary: "Their dodge-read pressure beats my sword approach every time." });
  assert.equal(note.schema, MATRIX_NOTE_SCHEMA);
  assert.equal(note.provenance, "user-recorded");
  assert.equal(note.pairKey, "scythe|sword");
  assert.ok(note.id.startsWith("wmn-"));
  assert.throws(() => validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "crushed-by", summary: "A summary long enough." }), /difficulty must be one of/);
  assert.throws(() => validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "tough", summary: "short" }), /8-280/);
  assert.throws(() => validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "tough", summary: "x".repeat(281) }), /8-280/);
  assert.throws(() => validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "tough" }), /summary must be a string/);
  const dated = validateMatrixNote({ weaponA: "bow", weaponB: "axe", difficulty: "even", summary: "Even exchanges when I respect the axe ranges.", patchScope: "11.00", recordedAt: "2026-11-01T00:00:00.000Z" });
  assert.equal(dated.patchScope, "11.00");
  assert.equal(dated.recordedAt, "2026-11-01T00:00:00.000Z");
});

test("aggregation prints its method and marks small samples provisional", () => {
  const empty = aggregatePair([], "sword|scythe");
  assert.equal(empty.count, 0);
  assert.equal(empty.verdict, "no-notes");
  assert.equal(empty.score, null, "no notes means no score — never zero");
  assert.match(empty.method, /PROVISIONAL/);
  const notes = [
    validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "tough", summary: "Scythe read pressure punishes my approach." }),
    validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "tough", summary: "Lost neutral repeatedly to dodge reads." }),
    validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "even", summary: "Managed spacing well in the last set." })
  ];
  const agg = aggregatePair(notes, "scythe|sword");
  assert.equal(agg.count, 3);
  assert.equal(agg.score, -0.67, "(-1 -1 + 0) / 3 rounds to -0.67");
  assert.equal(agg.verdict, "leans-tough");
  assert.equal(agg.provisional, false, "3 notes = provisional threshold reached");
  assert.deepEqual(agg.distribution, { favourable: 0, even: 1, tough: 2 });
  const single = aggregatePair([notes[0]], "scythe|sword");
  assert.equal(single.provisional, true, "below the 3-note threshold stays provisional");
});

test("the matrix seeds EMPTY and labels empty cells as unknown", () => {
  const matrix = buildMatrix([]);
  assert.equal(matrix.schema, "forge.weapon-matrix.v1");
  assert.equal(matrix.cells.length, 105, "15 weapons -> 105 unordered pairs");
  assert.ok(matrix.cells.every((cell) => cell.count === 0 && cell.verdict === "no-notes"));
  assert.equal(matrix.stats.pairsCovered, 0);
  assert.match(matrix.note, /Empty cells are unknown/);
  assert.match(MATRIX_BOUNDARIES.seed, /ships EMPTY/);
  assert.match(MATRIX_BOUNDARIES.symmetry, /normalises to the unordered pair/);
  assert.equal(matrix.weapons.length, 15);
});

test("a filled matrix aggregates symmetrically and highlights supported pairs", () => {
  const notes = [
    validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "tough", summary: "Scythe dodge reads beat my approach." }),
    validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "tough", summary: "Lost neutral to read pressure again." }),
    validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "even", summary: "Better spacing in the last set." }),
    validateMatrixNote({ weaponA: "hammer", weaponB: "katars", difficulty: "favourable", summary: "Hammer strings out-range katar pressure." }),
    validateMatrixNote({ weaponA: "hammer", weaponB: "katars", difficulty: "favourable", summary: "Won most neutral exchanges." }),
    validateMatrixNote({ weaponA: "hammer", weaponB: "katars", difficulty: "even", summary: "Close set when they played patient." })
  ];
  const matrix = buildMatrix(notes);
  assert.equal(matrix.stats.notes, 6);
  assert.equal(matrix.stats.pairsCovered, 2);
  const highlights = matrixHighlights(matrix, 2);
  assert.equal(highlights.length, 2);
  assert.ok(highlights.every((cell) => cell.count >= PROVISIONAL_SAMPLE));
  assert.throws(() => matrixHighlights({ schema: "nope" }), /built matrix/);
});

test("matrix store round-trips, caps and deletes", () => {
  const storage = fakeStorage();
  const note = validateMatrixNote({ weaponA: "sword", weaponB: "scythe", difficulty: "tough", summary: "Their reads beat my approach consistently." });
  saveMatrixNotes([note], storage);
  const loaded = loadMatrixNotes(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, note.id);
  assert.deepEqual(loadMatrixNotes({ getItem: () => "not json" }), []);
  const many = Array.from({ length: 401 }, (_, i) => ({ ...note, id: `n${i}` }));
  assert.throws(() => saveMatrixNotes(many, storage), /400-note cap/);
  assert.deepEqual(deleteMatrixNote([note], note.id), []);
});

test("difficulty bands and weapon names resolve from the catalog", () => {
  assert.deepEqual([...DIFFICULTY_BANDS], ["favourable", "even", "tough"]);
  assert.equal(weaponName("rocket-lance"), "Rocket Lance");
  assert.equal(weaponName("unknown-x"), "unknown-x");
});
