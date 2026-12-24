// ForgeCore engine layer (v11.0.0) — registry validation, event bus caps,
// handler-error isolation, health snapshot, and the default inventory contract.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  createForgeCore, validateEngineEntry, getForgeCore, resetForgeCoreForTests,
  FORGE_ENGINES, FORGE_CORE_SCHEMA, ENGINE_STATUSES, BUS_HISTORY_CAP, BUS_PAYLOAD_MAX_CHARS,
  FORGE_CORE_BOUNDARIES
} from "../src/forge-core.js";

test("engine entries validate fail-closed on every field", () => {
  const entry = validateEngineEntry({ id: "test.engine", name: "Test engine", module: "src/app.js", purpose: "A purpose long enough to pass validation.", since: "1.0.0", status: "active" });
  assert.equal(entry.id, "test.engine");
  assert.throws(() => validateEngineEntry({ ...entry, id: "bad id" }), /lowercase dotted or simple/);
  assert.throws(() => validateEngineEntry({ ...entry, module: "app.js" }), /src\/ relative path/);
  assert.throws(() => validateEngineEntry({ ...entry, since: "1.0" }), /semver-like/);
  assert.throws(() => validateEngineEntry({ ...entry, status: "magic" }), /status must be one of/);
  assert.throws(() => validateEngineEntry({ ...entry, purpose: "x" }), /3-220/);
});

test("createForgeCore rejects duplicate ids and empty registries", () => {
  const engine = { id: "dup.engine", name: "Duplicate engine", module: "src/app.js", purpose: "Purpose text here.", since: "1.0.0", status: "active" };
  assert.throws(() => createForgeCore({ engines: [engine, { ...engine }] }), /duplicate engine id/);
  assert.throws(() => createForgeCore({ engines: [] }), /without engines/);
});

test("the default engine inventory points at files that exist", () => {
  assert.ok(FORGE_ENGINES.length >= 40, `inventory holds ${FORGE_ENGINES.length} engines`);
  const ids = new Set(FORGE_ENGINES.map((engine) => engine.id));
  assert.equal(ids.size, FORGE_ENGINES.length, "no duplicate ids in the default inventory");
  for (const engine of FORGE_ENGINES) {
    assert.ok(existsSync(new URL(`../${engine.module}`, import.meta.url)), `${engine.module} missing for ${engine.id}`);
    assert.ok(ENGINE_STATUSES.includes(engine.status));
  }
  for (const required of ["core.registry", "curriculum", "tournament.director", "practice.league", "device.intelligence", "forge.formats", "combo.router", "weapon.matrix", "knowledge.graph", "file.hub"]) {
    assert.ok(ids.has(required), `inventory must include ${required}`);
  }
});

test("the event bus caps payloads, isolates handler errors and bounds history", () => {
  resetForgeCoreForTests();
  const core = createForgeCore({});
  let brokenCalls = 0;
  let goodCalls = 0;
  core.subscribe("test.topic", () => { brokenCalls += 1; throw new Error("subscriber exploded"); });
  core.subscribe("test.topic", () => { goodCalls += 1; });
  const stamp = core.emit("test.topic", { hello: "world" });
  assert.equal(stamp.seq, 1);
  assert.equal(brokenCalls, 1, "broken handler was called");
  assert.equal(goodCalls, 1, "healthy handler still ran after the broken one");
  const snapshot = core.snapshot();
  assert.equal(snapshot.bus.handlerErrors[0].count, 1, "handler error captured, not thrown");
  assert.throws(() => core.emit("test.topic", { blob: "x".repeat(BUS_PAYLOAD_MAX_CHARS + 10) }), /character cap/);
  assert.equal(core.snapshot().bus.dropped, 1, "the over-cap emit is counted as rejected, never queued");
  for (let i = 0; i < BUS_HISTORY_CAP + 10; i += 1) core.emit("flood.topic", { i });
  assert.equal(core.history().length, BUS_HISTORY_CAP, "history ring stays capped");
  assert.equal(core.history()[0].payload.i, 10, "oldest entries rotated out");
  assert.throws(() => core.emit("test.topic", "not an object"), /payload must be an object/);
  assert.throws(() => core.subscribe("", () => {}), /3-80/);
  const unsub = core.subscribe("second.topic", () => {});
  unsub();
  assert.equal(core.snapshot().bus.subscriptions, 2, "two live handlers on test.topic; the second.topic handler unsubscribed itself");
});

test("the health snapshot prints boundaries and counts honestly", () => {
  const core = createForgeCore({});
  const snapshot = core.snapshot();
  assert.equal(snapshot.schema, FORGE_CORE_SCHEMA);
  assert.equal(snapshot.engines.total, FORGE_ENGINES.length);
  assert.equal(snapshot.engines.byStatus.active + snapshot.engines.byStatus.optional + snapshot.engines.byStatus["honest-boundary"], FORGE_ENGINES.length);
  assert.match(snapshot.boundaries.plugins, /REC-068 \(Plugin capability interface\) stays SPECIFIED_ONLY/iu);
  assert.match(snapshot.boundaries.plugins, /ForgeScript Studio/iu); // v12.5.0: the one scripted surface is ForgeScript, not a core plugin loader
  assert.match(snapshot.note, /does not own any store/);
  assert.match(FORGE_CORE_BOUNDARIES.bus, /never sent over the network/);
});

test("the default core instance is a singleton until reset", () => {
  resetForgeCoreForTests();
  const first = getForgeCore();
  assert.equal(getForgeCore(), first);
  resetForgeCoreForTests();
  assert.notEqual(getForgeCore(), first);
});
