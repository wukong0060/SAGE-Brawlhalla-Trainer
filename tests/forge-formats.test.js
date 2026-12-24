// Forge Format Layer / SFS 1.0 (v9.3.0) — registry, pack round-trip,
// integrity, safe import rules, standalone record digests.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import {
  SFS_STAGE, FORGEPACK_MAGIC, FORGEPACK_VERSION, FORMAT_REGISTRY,
  formatForExtension, encodeForgePack, decodeForgePack, packRoundTrip,
  parseForgeRecord, recordDigest
} from "../src/forge-formats.js";

const FILES = {
  "manifest.json": JSON.stringify({ bundle: "review", match: "SW-7" }),
  "notes/first-pass.md": "# First pass\n\nLedge call at 00:48 — verify in Training Mode.",
  "data/stage-notes.json": { stages: ["Small Brawlhaven", "Demon Island"] }
};

test("the registry documents the FORGE-domain formats with unique ids", () => {
  assert.equal(FORMAT_REGISTRY.length, 9);
  const ids = FORMAT_REGISTRY.map((format) => format.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const format of FORMAT_REGISTRY) {
    assert.match(format.extension, /^\.forge/);
    assert.match(format.schema, /^forge\./);
    assert.equal(format.integrity, "sha256");
  }
  assert.equal(formatForExtension(".forgereplay").id, "forge.replay-analysis.v1");
  assert.equal(formatForExtension(".bogus"), null);
  assert.equal(SFS_STAGE, "1.0");
});

test("packs round-trip byte-exactly with real sha-256 integrity", () => {
  const encoded = encodeForgePack({ name: "Review bundle", files: FILES, note: "review pack" });
  assert.match(encoded.text, new RegExp(`^${FORGEPACK_MAGIC}\\n`));
  assert.match(encoded.manifest.entries[0].sha256, /^[0-9a-f]{64}$/);
  const decoded = decodeForgePack(encoded.text);
  assert.equal(decoded.name, "Review bundle");
  assert.equal(decoded.files.length, 3);
  const roundTripped = packRoundTrip({ name: "Round trip", files: FILES });
  assert.deepEqual(roundTripped.files.map((file) => file.path), ["manifest.json", "notes/first-pass.md", "data/stage-notes.json"]);
});

test("import rejects tampering, size issues and structural mistakes", () => {
  const encoded = encodeForgePack({ name: "Tamper test", files: { "a.txt": "hello" } });
  const tampered = encoded.text.replace('"hello"', '"hellt"');
  assert.throws(() => decodeForgePack(tampered), /integrity check failed/);
  assert.throws(() => decodeForgePack("NO-MAGIC\n{}"), /magic header missing/);
  assert.throws(() => decodeForgePack(`${FORGEPACK_MAGIC}\n{"manifest":{"magic":"wrong"}}`), /magic mismatch/);
  const wrongVersion = JSON.parse(encoded.text.slice(encoded.text.indexOf("\n") + 1));
  wrongVersion.manifest.version = 99;
  assert.throws(() => decodeForgePack(`${FORGEPACK_MAGIC}\n${JSON.stringify(wrongVersion)}`), /unsupported pack version/);
  assert.throws(() => decodeForgePack(`${FORGEPACK_MAGIC}\nnot json`), /not valid JSON/);
  const big = "x".repeat(9 * 1024 * 1024);
  assert.throws(() => decodeForgePack(`${FORGEPACK_MAGIC}\n{"manifest":{},"payload":"${big}"}`), /import limit/);
});

test("safe import bans path traversal and absolute paths", () => {
  for (const path of ["../escape.txt", "a/../../b.txt", "C:\\evil.txt", "/absolute.txt", "ok/../nope.txt"]) {
    assert.throws(() => encodeForgePack({ name: "x", files: { [path]: "data" } }), /rejected|traversal/, `path ${path}`);
  }
  assert.throws(() => encodeForgePack({ name: "x", files: { "": "data" } }), /non-empty/);
  assert.throws(() => encodeForgePack({ name: "x", files: { ["segment\u0000hidden.txt"]: "data" } }), /control characters/);
});

test("packs never contain executable content", () => {
  assert.throws(() => encodeForgePack({ name: "x", files: { "run.js": "process.exit(1)" } }), /executable file type rejected/);
  assert.throws(() => encodeForgePack({ name: "x", files: { "task.sh": "#!/bin/sh\nrm -rf /" } }), /rejected/);
  assert.throws(() => encodeForgePack({ name: "x", files: { "payload.exe": "MZ..." } }), /executable file type rejected/);
  assert.throws(() => packRoundTrip({ name: "x", files: { "README.md": "#!/bin/sh\nlooks like markdown but starts with a shebang" } }), /magic-byte/);
  const ok = packRoundTrip({ name: "x", files: { "README.md": "# Heading\n\nMarkdown headings are fine." } });
  assert.equal(ok.files.length, 1);
});

test("duplicate manifest entries are rejected at import", () => {
  const encoded = encodeForgePack({ name: "Dup test", files: { "a.txt": "one", "b.txt": "two" } });
  const body = JSON.parse(encoded.text.slice(encoded.text.indexOf("\n") + 1));
  body.manifest.entries.push({ ...body.manifest.entries[0], path: "b.txt", sha256: body.manifest.entries[0].sha256 });
  const tampered = `${FORGEPACK_MAGIC}\n${JSON.stringify(body)}`;
  assert.throws(() => decodeForgePack(tampered), /duplicate path/);
  const missing = JSON.parse(encoded.text.slice(encoded.text.indexOf("\n") + 1));
  delete missing.payload["b.txt"];
  assert.throws(() => decodeForgePack(`${FORGEPACK_MAGIC}\n${JSON.stringify(missing)}`), /missing payload/);
  assert.throws(() => encodeForgePack({ name: "x", files: {} }), /without files/);
  assert.throws(() => encodeForgePack({ name: "", files: { "a.txt": "1" } }), /needs a name/);
});

test("the dependency-free sha256 matches node:crypto byte-for-byte", () => {
  const { createHash } = require("node:crypto");
  for (const sample of ["", "abc", "forge pack integrity", "x".repeat(5000)]) {
    assert.equal(recordDigest(sample), createHash("sha256").update(sample, "utf8").digest("hex"), `digest mismatch for ${sample.slice(0, 20)}`);
  }
});

test("standalone records validate schema and digest honestly", () => {
  const record = JSON.stringify({ schema: "forge.match-record.v1", id: "m1" });
  assert.equal(parseForgeRecord(record, "forge.match-record.v1").id, "m1");
  assert.throws(() => parseForgeRecord(record, "forge.player-model.v1"), /schema must be/);
  assert.throws(() => parseForgeRecord("{broken"), /not valid JSON/);
  const digest = recordDigest(record);
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.equal(recordDigest(record), digest, "digests are deterministic");
});
