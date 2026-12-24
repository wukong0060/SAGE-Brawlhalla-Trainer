// Workspace backup engine (v11.1.0) — REC-049 with full registry coverage.
//
// The decisive regression here is the SOURCE SCAN: every storage key the
// codebase writes (STORAGE_KEY-style constants and direct setItem/getItem
// literals) must appear in the backup registry, so a new engine can never
// ship outside backup coverage again (the v9.0.0–v11.0.0 registry silently
// missed 20 stores — this test makes that class of defect impossible).

import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildBackup, describeBackup, applyRestore, ALL_BACKUP_KEYS, STORE_FAMILIES, BACKUP_SCHEMA, BACKUP_MANIFEST_KEY, BACKUP_LIMITS } from "../src/workspace-backup.js";

const SRC_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src");

function listFiles(dir, extension, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) listFiles(full, extension, acc);
    else if (full.endsWith(extension)) acc.push(full);
  }
  return acc;
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    _map: map
  };
}

// ---------------------------------------------------------------------------
// Registry coverage against the real source tree
// ---------------------------------------------------------------------------

test("registry covers every storage key the source tree writes (coverage scan)", () => {
  // Two passes, mirroring scripts/scan_storage_keys.mjs:
  //   1. collect every `const NAME = "forge.*"` constant globally;
  //   2. collect every setItem call site, resolving identifier arguments
  //      through the global constant map.
  // Reads (getItem) are deliberately excluded: the registry backs up stores
  // that hold user data, and a defensive legacy read is not a store.
  const files = [...listFiles(SRC_ROOT, ".js"), ...listFiles(SRC_ROOT, ".jsx")];
  const constants = new Map();
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/const\s+([A-Za-z0-9_]*(?:KEY|STORE|Storage)[A-Za-z0-9_]*)\s*=\s*"(forge\.[A-Za-z0-9.-]+)"/g)) {
      constants.set(match[1], match[2]);
    }
  }
  const written = new Set();
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const call of source.matchAll(/setItem(?:\?\.|\?\?)?\s*\(\s*([A-Za-z0-9_"'.`]+)/g)) {
      const argument = call[1];
      const literal = /^["'`]/.test(argument)
        ? argument.slice(1, argument.lastIndexOf(argument[0]))
        : constants.get(argument);
      if (literal && /^forge\.[a-z0-9][A-Za-z0-9.-]*$/.test(literal)) written.add(literal);
    }
  }
  const missing = [...written].filter((key) => !ALL_BACKUP_KEYS.includes(key));
  assert.deepEqual(missing, [], `storage keys written by the source tree but missing from the backup registry: ${missing.join(", ")}`);
  assert.ok(written.size >= 45, `the scan should find at least 45 real store keys, found ${written.size} — if this drops, the scan broke`);
});

test("registry contains no phantom keys: every registered key is actually written", () => {
  // The v9.0.0 hand-written registry carried phantom keys (kebab-case guesses
  // like "forge.replay-library.v1" beside the real "forge.replayLibrary.v1")
  // that no release ever wrote — this test keeps the registry honest in BOTH
  // directions: no misses above, no phantoms here.
  const files = [...listFiles(SRC_ROOT, ".js"), ...listFiles(SRC_ROOT, ".jsx")];
  const constants = new Map();
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/const\s+([A-Za-z0-9_]*(?:KEY|STORE|Storage)[A-Za-z0-9_]*)\s*=\s*"(forge\.[A-Za-z0-9.-]+)"/g)) {
      constants.set(match[1], match[2]);
    }
  }
  const written = new Set();
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const call of source.matchAll(/setItem(?:\?\.|\?\?)?\s*\(\s*([A-Za-z0-9_"'.`]+)/g)) {
      const argument = call[1];
      const literal = /^["'`]/.test(argument)
        ? argument.slice(1, argument.lastIndexOf(argument[0]))
        : constants.get(argument);
      if (literal && /^forge\.[a-z0-9][A-Za-z0-9.-]*$/.test(literal)) written.add(literal);
    }
  }
  const phantoms = ALL_BACKUP_KEYS.filter((key) => !written.has(key));
  assert.deepEqual(phantoms, [], `registry keys that no code path ever writes (phantoms): ${phantoms.join(", ")}`);
});

test("registry structure: 62 keys, unique, sorted flat, eight families (v16.0.0: taskbar, companion captures, live-capture, chosen placement, runtime bridge, evidence provider join)", () => {
  assert.equal(ALL_BACKUP_KEYS.length, 62);
  assert.equal(new Set(ALL_BACKUP_KEYS).size, ALL_BACKUP_KEYS.length, "registry keys must be unique");
  assert.deepEqual(ALL_BACKUP_KEYS, [...ALL_BACKUP_KEYS].sort());
  assert.deepEqual(Object.keys(STORE_FAMILIES), ["Player model & focus", "Replays & studio", "Competitive & study", "Knowledge & labs", "Preferences", "Hattori Companion", "ForgeScript", "Road to Chosen"]);
  assert.ok(Object.values(STORE_FAMILIES).flat().every((key) => /^forge\.[a-z0-9][A-Za-z0-9.-]*$/.test(key)));
});

test("the 20 stores that v11.0.0's page registry missed are all covered now", () => {
  for (const key of [
    "forge.movement-simulator.v1", "forge.movement-simulator.profiles.v1", "forge.movement-simulator.comparisons.v1",
    "forge.match-notebook.v1", "forge.match-intelligence.v1", "forge.player-development.v1", "forge.training-progress.v2",
    "forge.skill-passport.v1", "forge.weapon-matrix.v1", "forge.combo-routes.v1", "forge.knowledge.custom.v1",
    "forge.knowledge.review.v1", "forge.codex-change-queue.v1", "forge.notifications.dismissed.v1",
    "forge.atlas-art-mode.v1", "forge.study.workspace.v1", "forge.file-hub-imports.v1",
    "forge.competitive-academy.v1", "forge.brawlhalla-training-environment.v1", "forge.dashboard.placements.v1"
  ]) {
    assert.ok(ALL_BACKUP_KEYS.includes(key), `${key} must be in the backup registry`);
  }
});

// ---------------------------------------------------------------------------
// buildBackup / describeBackup / applyRestore round-trip
// ---------------------------------------------------------------------------

test("export → wipe → restore round-trip reproduces every store byte-for-byte", () => {
  const original = {
    "forge.player-model.v1": JSON.stringify({ schema: "forge.player_model.v1", sessions: 42 }),
    "forge.weapon-matrix.v1": JSON.stringify({ notes: { "axe|blasters": ["patch-scoped note"] } }),
    "forge.dashboard.placements.v1": JSON.stringify({ order: ["vitals", "focus", "today"] })
  };
  const store = memoryStorage(original);
  const backup = buildBackup(store, { version: "11.1.0-test" });
  assert.equal(backup.storeCount, 3);
  const parsed = JSON.parse(backup.body);
  assert.equal(parsed.schema, BACKUP_SCHEMA);
  assert.equal(parsed.version, "11.1.0-test");
  assert.equal(Object.keys(parsed.stores).length, 3);

  const wiped = memoryStorage();
  const description = describeBackup(JSON.parse(backup.body), wiped);
  assert.equal(description.storeCount, 3);
  assert.equal(description.adds, 3);
  assert.equal(description.conflicts.length, 0);

  const result = applyRestore(description.parsed, wiped);
  assert.equal(result.applied, 3);
  assert.deepEqual(result.skipped, []);
  for (const [key, value] of Object.entries(original)) {
    assert.equal(wiped.getItem(key), value, `store ${key} must round-trip byte-for-byte`);
  }
});

test("preview reports conflicts and adds honestly, restore overwrites only archive keys", () => {
  const store = memoryStorage({
    "forge.player-model.v1": "current-value",
    "forge.unrelated.v1": "not-in-archive"
  });
  const archive = {
    schema: BACKUP_SCHEMA,
    stores: {
      "forge.player-model.v1": "archived-value",
      "forge.skill-passport.v1": "archived-passport"
    }
  };
  const description = describeBackup(archive, store);
  assert.equal(description.storeCount, 2);
  assert.equal(description.adds, 1);
  assert.deepEqual(description.conflicts, ["forge.player-model.v1"]);

  const result = applyRestore(archive, store);
  assert.equal(result.applied, 2);
  assert.equal(store.getItem("forge.player-model.v1"), "archived-value");
  assert.equal(store.getItem("forge.skill-passport.v1"), "archived-passport");
  assert.equal(store.getItem("forge.unrelated.v1"), "not-in-archive", "restore must not touch stores absent from the archive");
});

test("older archives that embedded the manifest inside stores restore cleanly and skip the meta key", () => {
  const store = memoryStorage();
  const archive = {
    schema: BACKUP_SCHEMA,
    stores: {
      [BACKUP_MANIFEST_KEY]: JSON.stringify({ exportedAt: "2026-11-12T00:00:00.000Z", version: "11.0.0", storeCount: 35 }),
      "forge.preferences.v1": "{}"
    }
  };
  const description = describeBackup(archive, store);
  assert.equal(description.storeCount, 2);
  const result = applyRestore(archive, store);
  assert.equal(result.applied, 1);
  assert.deepEqual(result.skipped, [BACKUP_MANIFEST_KEY], "stale embedded manifests must never be reapplied");
  assert.equal(store.getItem(BACKUP_MANIFEST_KEY), null);
});

test("restore accepts registry-external forge.* keys from older archives (user data is user data)", () => {
  const store = memoryStorage();
  const archive = { schema: BACKUP_SCHEMA, stores: { "forge.legacy-store.v1": "keep-me" } };
  const description = describeBackup(archive, store);
  const result = applyRestore(archive, store);
  assert.equal(result.applied, 1);
  assert.equal(store.getItem("forge.legacy-store.v1"), "keep-me");
});

// ---------------------------------------------------------------------------
// Fail-closed validation
// ---------------------------------------------------------------------------

test("rejects wrong schema, missing stores, non-object payloads", () => {
  const store = memoryStorage();
  assert.throws(() => describeBackup({ schema: "forge.other.v1", stores: {} }, store), /Backup schema must be/);
  assert.throws(() => describeBackup({ schema: BACKUP_SCHEMA }, store), /stores must be a JSON object/);
  assert.throws(() => describeBackup({ schema: BACKUP_SCHEMA, stores: [] }, store), /stores must be a JSON object/);
  assert.throws(() => describeBackup("not json at all", store), /Unexpected token|JSON/);
});

test("rejects keys outside the Forge key pattern (fail-closed restore)", () => {
  const store = memoryStorage();
  const archive = { schema: BACKUP_SCHEMA, stores: { "not-a-forge-key": "x" } };
  assert.throws(() => describeBackup(archive, store), /outside the Forge key pattern/);
});

test("rejects non-string store values", () => {
  const store = memoryStorage();
  const archive = { schema: BACKUP_SCHEMA, stores: { "forge.preferences.v1": { nested: true } } };
  assert.throws(() => describeBackup(archive, store), /must hold a string value/);
});

test("rejects archives over the store-count, per-store and total size bounds", () => {
  const store = memoryStorage();
  const tooMany = { schema: BACKUP_SCHEMA, stores: {} };
  for (let i = 0; i <= BACKUP_LIMITS.maxStores; i++) tooMany.stores[`forge.store.${i}.v1`] = "x";
  assert.throws(() => describeBackup(tooMany, store), /over the 256 limit/);

  const tooBig = { schema: BACKUP_SCHEMA, stores: { "forge.preferences.v1": "x".repeat(BACKUP_LIMITS.maxStoreBytes / 2 + 1) } };
  assert.throws(() => describeBackup(tooBig, store), /per-store limit/);

  const total = { schema: BACKUP_SCHEMA, stores: {} };
  // Each store stays under the 4 MiB per-store bound (byteLength counts UTF-16
  // ×2, so 1.8M chars ≈ 3.6 MB) while five of them together exceed 16 MiB.
  for (let i = 0; i < 5; i++) total.stores[`forge.bulk.${i}.v1`] = "x".repeat(1_800_000);
  assert.throws(() => describeBackup(total, store), /16 MiB total/);
});

test("buildBackup ignores empty stores and requires a storage-like argument", () => {
  const empty = memoryStorage();
  const backup = buildBackup(empty, { version: "test" });
  assert.equal(backup.storeCount, 0);
  assert.equal(JSON.parse(backup.body).version, "test");
  assert.throws(() => buildBackup(null), /localStorage-like/);
  assert.throws(() => describeBackup({ schema: BACKUP_SCHEMA, stores: {} }, null), /localStorage-like/);
});
