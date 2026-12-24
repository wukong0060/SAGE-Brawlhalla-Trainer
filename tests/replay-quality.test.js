import test from "node:test";
import assert from "node:assert/strict";
import { assessReplayQuality } from "../src/replay-quality.js";

const binaryReplay = {
  source: { binaryParsedByForge: true, rawFormatVersion: 271 },
  integrity: { checksumValid: true },
  metadata: { lengthMs: 26287 },
  players: [{ entityId: 1, inputCount: 10 }, { entityId: 2, inputCount: 12 }],
  summary: { playerCount: 2, inputCount: 22, deathCount: 0, resultEntryCount: 0, unknownInputEntityIds: [], unknownDeathEntityIds: [] },
  deaths: [], warnings: ["No result entries." ]
};

test("quality inspector distinguishes structural validity from match skill", () => {
  const result = assessReplayQuality(binaryReplay);
  assert.equal(result.classification, "decoded");
  assert.equal(result.counts.warning, 0);
  assert.ok(result.checks.some((item) => item.id === "checksum" && item.status === "pass"));
  assert.match(result.title, /evidence coverage is limited/);
  assert.match(result.limitations.join(" "), /not gameplay quality or player skill/);
});

test("quality inspector warns when participant links are inconsistent", () => {
  const result = assessReplayQuality({
    ...binaryReplay,
    summary: { ...binaryReplay.summary, unknownDeathEntityIds: [9] }
  });
  assert.equal(result.classification, "caution");
  assert.ok(result.checks.some((item) => item.id === "entity-links" && item.status === "warn"));
});

test("quality inspector labels JSON normalization without claiming binary verification", () => {
  const result = assessReplayQuality({
    source: { binaryParsedByForge: false, rawFormatVersion: null },
    metadata: { lengthMs: null },
    players: [{ entityId: 1, inputCount: 3 }],
    summary: { playerCount: 1, inputCount: 3, deathCount: 0, resultEntryCount: null, unknownDeathOwnerIds: [] },
    deaths: [],
    warnings: ["Missing source format"]
  });
  assert.equal(result.classification, "caution");
  assert.ok(result.checks.some((item) => item.id === "checksum" && item.status === "info"));
  assert.match(result.checks.find((item) => item.id === "checksum").detail, /does not provide independent binary checksum verification/);
});

test("quality inspector rejects unnormalized values", () => {
  assert.throws(() => assessReplayQuality(null), /normalized Forge replay/);
});
