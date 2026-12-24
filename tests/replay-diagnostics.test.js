import test from "node:test";
import assert from "node:assert/strict";
import {
  buildReplayDiagnostics, summarizeReplayDiagnostics,
  recordReplayImport, setReplayLibraryTag, deleteReplayLibraryEntry, sortReplayLibrary,
  loadReplayLibrary, saveReplayLibrary, makeReplayLibraryEntryId, attachChecksumIdentity,
  REPLAY_LIBRARY_TAGS, MAX_REPLAY_LIBRARY_ENTRIES
} from "../src/replay-diagnostics.js";

function normalizedReplay(overrides = {}) {
  return {
    metadata: { lengthMs: 5000, formatVersion: 271 },
    source: { binaryParsedByForge: true, rawFormatVersion: 271, filename: "test.replay" },
    integrity: { checksumStored: "abc", checksumCalculated: "abc", checksumValid: true },
    summary: { playerCount: 2, inputCount: 6, deathCount: 1, resultEntryCount: 0 },
    players: [
      { entityId: 1, name: "A", team: 0, heroIds: [3] },
      { entityId: 2, name: "B", team: 1, heroIds: [7] }
    ],
    inputs: {
      "1": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 1000, inputState: 8 }, { timestampMs: 5200, inputState: 0 }],
      "2": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 2000, inputState: 4 }, { timestampMs: 5100, inputState: 0 }]
    },
    deaths: [{ entityId: 2, timestampMs: 3000 }],
    warnings: [],
    ...overrides
  };
}

test("binary import diagnostics report format, checksum, coverage and participants", () => {
  const report = buildReplayDiagnostics(normalizedReplay(), { fileSizeBytes: 810, now: new Date("2026-11-07T00:00:00Z") });
  assert.equal(report.parserPath, "native-binary");
  assert.equal(report.formatVersion, 271);
  assert.equal(report.supportedFormat, true);
  assert.equal(report.checksumStored, true);
  assert.equal(report.checksumValid, true);
  assert.equal(report.participantCount, 2);
  assert.equal(report.inputSampleCount, 6);
  assert.equal(report.deathEventCount, 1);
  assert.equal(report.resultEntryCount, 0);
  assert.equal(report.declaredLengthMs, 5000);
  assert.equal(report.viewerDurationMs, 5200);
  assert.equal(report.fileSizeBytes, 810);
  assert.equal(report.participants[0].sampleCount, 3);
  assert.equal(report.participants[0].firstSampleMs, 0);
  assert.equal(report.participants[0].lastSampleMs, 5200);
  assert.ok(report.coverage.some((line) => line.includes("beyond the declared match length")));
  assert.ok(report.quality.checks.length > 0, "quality assessment is embedded");
  assert.ok(report.boundaries.some((line) => line.includes("not hit counts")));
});

test("JSON import diagnostics never claim binary verification", () => {
  const report = buildReplayDiagnostics(normalizedReplay({
    source: { binaryParsedByForge: false, filename: "export.json" },
    integrity: {},
    metadata: { lengthMs: 4000, formatVersion: 271 }
  }));
  assert.equal(report.parserPath, "normalized-json");
  assert.equal(report.formatVersion, 271);
  assert.equal(report.supportedFormat, null);
  assert.equal(report.checksumValid, null);
  assert.ok(report.boundaries.some((line) => line.includes("do not inherit binary checksum verification")));
});

test("coverage and sample-free files are described honestly", () => {
  const tailGap = buildReplayDiagnostics(normalizedReplay({
    inputs: { "1": [{ timestampMs: 0, inputState: 0 }, { timestampMs: 3000, inputState: 0 }], "2": [{ timestampMs: 0, inputState: 0 }] },
    deaths: [],
    summary: { playerCount: 2, inputCount: 3, deathCount: 0, resultEntryCount: 0 }
  }));
  assert.ok(tailGap.coverage.some((line) => line.includes("no recorded samples")));
  const empty = buildReplayDiagnostics(normalizedReplay({ inputs: {}, deaths: [] }));
  assert.equal(empty.inputSampleCount, 0);
  assert.ok(empty.coverage.some((line) => line.includes("playback cannot run")));
  const warnings = buildReplayDiagnostics(normalizedReplay({ warnings: ["Unsupported optional section skipped."] }));
  assert.deepEqual(warnings.warnings, ["Unsupported optional section skipped."]);
});

test("diagnostics require a normalized replay and summarize to one line", () => {
  assert.throws(() => buildReplayDiagnostics(null), /normalized Forge replay/);
  assert.throws(() => buildReplayDiagnostics({ players: 3 }), /normalized Forge replay/);
  const binary = summarizeReplayDiagnostics(buildReplayDiagnostics(normalizedReplay()));
  assert.match(binary, /2 participants · 6 samples · format 271 · checksum valid/);
  const json = summarizeReplayDiagnostics(buildReplayDiagnostics(normalizedReplay({
    source: { binaryParsedByForge: false, filename: "export.json" }, integrity: {}
  })));
  assert.match(json, /JSON import · not binary-verified/);
  assert.equal(summarizeReplayDiagnostics(null), "Diagnostics unavailable");
});

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); }
  };
}

function libraryDiagnostics(filename = "match.replay", checksum = "cafe1234") {
  return attachChecksumIdentity(buildReplayDiagnostics(normalizedReplay({
    source: { binaryParsedByForge: true, rawFormatVersion: 271, filename }
  })), checksum);
}

test("library entries prefer the embedded checksum identity and refresh on re-import", () => {
  const report = libraryDiagnostics();
  assert.equal(makeReplayLibraryEntryId(report), "sha256:cafe1234");
  assert.equal(makeReplayLibraryEntryId(attachChecksumIdentity(report, undefined)), "file:match.replay:0");
  let library = recordReplayImport([], report, { now: new Date("2026-11-07T00:00:00Z") });
  assert.equal(library.length, 1);
  assert.equal(library[0].tag, "review");
  assert.equal(library[0].importCount, 1);
  library = recordReplayImport(library, libraryDiagnostics(), { now: new Date("2026-11-07T01:00:00Z") });
  assert.equal(library.length, 1, "same replay must not duplicate");
  assert.equal(library[0].importCount, 2);
  assert.equal(library[0].firstImportedAt, "2026-11-07T00:00:00.000Z");
  assert.equal(library[0].lastImportedAt, "2026-11-07T01:00:00.000Z");
  library = recordReplayImport(library, libraryDiagnostics("other.replay", "beef5678"));
  assert.equal(library.length, 2);
  assert.throws(() => recordReplayImport("nope", report), /array of import entries/);
  assert.throws(() => recordReplayImport([], null), /import diagnostics/);
});

test("library tags update with validation and entries can be deleted and sorted", () => {
  const report = libraryDiagnostics();
  let library = recordReplayImport([], report);
  const entryId = library[0].id;
  library = setReplayLibraryTag(library, entryId, "opponent");
  assert.equal(library[0].tag, "opponent");
  assert.throws(() => setReplayLibraryTag(library, entryId, "bogus"), /Unknown library tag/);
  assert.equal(sortReplayLibrary("junk").length, 0);
  library = deleteReplayLibraryEntry(library, entryId);
  assert.equal(library.length, 0);
  assert.equal(REPLAY_LIBRARY_TAGS.length, 4);
});

test("library storage round-trips, caps entries and survives damaged payloads", () => {
  const storage = memoryStorage();
  assert.deepEqual(loadReplayLibrary(storage), []);
  assert.deepEqual(loadReplayLibrary(null), []);
  let library = [];
  for (let index = 0; index < MAX_REPLAY_LIBRARY_ENTRIES + 5; index++) {
    library = recordReplayImport(library, libraryDiagnostics(`file${index}.replay`, `sha${index}`));
  }
  assert.equal(saveReplayLibrary(library, storage), true);
  const loaded = loadReplayLibrary(storage);
  assert.equal(loaded.length, MAX_REPLAY_LIBRARY_ENTRIES);
  assert.equal(loaded[0].filename, `file${MAX_REPLAY_LIBRARY_ENTRIES + 4}.replay`, "most recent import stays first");
  storage.setItem("forge.replayLibrary.v1", "not-json{");
  assert.deepEqual(loadReplayLibrary(storage), []);
  storage.setItem("forge.replayLibrary.v1", JSON.stringify({ schemaVersion: 1, entries: [{ id: "x" }, 42, null] }));
  assert.equal(loadReplayLibrary(storage).length, 1);
  assert.equal(saveReplayLibrary([], null), false);
});
