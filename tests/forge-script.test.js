// ForgeScript v12.5.0 — sandbox, capability gates, registry bounds.
// The engine is exercised through the REAL Lua runtime (fengari, the same
// module the browser lazy-loads) — no mocks: scripts actually execute.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  SCRIPT_CAPABILITIES, FORGE_SCRIPT_BOUNDARIES,
  loadScripts, saveScripts, upsertScript, deleteScript,
  validateScriptDraft, sanitizeCapabilities, lintScript, runScript
} from "../src/forge-script.js";

const require = createRequire(import.meta.url);
const fengari = require("fengari");

function memoryStorage(initial = null) {
  let value = initial;
  return {
    getItem() { return value; },
    setItem(_key, next) { value = next; },
    raw() { return value; }
  };
}

test("the capability catalog is fail-closed and documented", () => {
  const ids = Object.keys(SCRIPT_CAPABILITIES);
  assert.ok(ids.includes("workspace.read"), "workspace read is the only data capability");
  assert.ok(ids.includes("ui.message"), "message capability exists");
  for (const id of ids) {
    assert.ok(SCRIPT_CAPABILITIES[id].description.length > 20, "every capability is described");
    assert.ok(SCRIPT_CAPABILITIES[id].grants.startsWith("forge."), "grants are forge.* APIs");
  }
});

test("sanitizeCapabilities keeps only known ids and dedups", () => {
  assert.deepEqual(sanitizeCapabilities(["workspace.read", "not-a-cap", "workspace.read"]), ["workspace.read"]);
  assert.deepEqual(sanitizeCapabilities(["ui.message"]), ["ui.message"]);
  assert.deepEqual(sanitizeCapabilities(null), []);
  assert.deepEqual(sanitizeCapabilities("workspace.read"), []);
});

test("lint catches syntax errors without executing anything", () => {
  const bad = lintScript("print('unterminated", fengari);
  assert.equal(bad.ok, false);
  assert.match(bad.error, /string|expected/i);
  const good = lintScript("local x = 40 + 2 return x", fengari);
  assert.equal(good.ok, true);
});

test("a pure-compute script runs: print and forge.log land in the log, nothing else is granted", () => {
  const result = runScript(`
    print("hello from lua")
    forge.log("engine log line")
    local sum = 0
    for i = 1, 10 do sum = sum + i end
    if sum ~= 55 then error("arithmetic broke") end
  `, { fengari, capabilities: [] });
  assert.equal(result.ok, true);
  assert.ok(result.logs.some((line) => line.includes("hello from lua")));
  assert.ok(result.logs.some((line) => line.includes("[forge.log] engine log line")));
});

test("stripped globals: io, os, debug, require, load are nil inside the sandbox", () => {
  const result = runScript(`
    for _, name in ipairs({"io", "os", "debug", "require", "load", "loadstring", "dofile", "package"}) do
      if _G[name] ~= nil then error("dangerous global survived: " .. name) end
    end
  `, { fengari, capabilities: [] });
  assert.equal(result.ok, true, result.error ?? "stripped globals must be nil");
});

test("workspace data only exists when the capability is granted", () => {
  const workspace = { appVersion: "12.5.0", trainingFocus: "improve neutral" };
  const denied = runScript(`
    if forge.workspace ~= nil then error("workspace leaked without grant") end
  `, { fengari, capabilities: [], workspace });
  assert.equal(denied.ok, true, denied.error ?? "no leak without capability");

  const granted = runScript(`
    if forge.workspace == nil then error("grant not honoured") end
    if forge.workspace.appVersion ~= "12.5.0" then error("wrong appVersion: " .. tostring(forge.workspace.appVersion)) end
    if forge.workspace.trainingFocus ~= "improve neutral" then error("wrong focus") end
  `, { fengari, capabilities: ["workspace.read"], workspace });
  assert.equal(granted.ok, true, granted.error ?? "granted workspace must be readable");

  // non-scalar values never cross the boundary (fail-closed context shaping)
  const sneaky = runScript(`
    if type(forge.workspace) ~= "table" then error("workspace must be a table") end
    -- injected nested objects are dropped before reaching the sandbox
    local ok = true
    for key, _ in pairs(forge.workspace) do
      if key == "nested" then ok = false end
    end
    if not ok then error("nested object leaked") end
  `, { fengari, capabilities: ["workspace.read"], workspace: { ...workspace, nested: { secret: 1 } } });
  assert.equal(sneaky.ok, true, sneaky.error ?? "nested values must not cross");
});

test("forge.message only exists with the ui.message grant", () => {
  const denied = runScript(`if forge.message ~= nil then error("message api leaked") end`, { fengari, capabilities: [] });
  assert.equal(denied.ok, true);
  const granted = runScript(`forge.message("one visible message")`, { fengari, capabilities: ["ui.message"] });
  assert.equal(granted.ok, true);
  assert.deepEqual(granted.messages, ["one visible message"]);
});

test("runaway loops stop at the instruction budget instead of hanging", () => {
  const result = runScript("while true do end", { fengari, capabilities: [], instructionBudget: 200_000 });
  assert.equal(result.ok, false);
  assert.match(result.error ?? "", /instruction budget exceeded/);
  assert.ok(result.durationMs < 15000, "must stop promptly, not hang");
});

test("runtime errors surface as failed runs with the lua message", () => {
  const result = runScript("error('deliberate failure')", { fengari, capabilities: [] });
  assert.equal(result.ok, false);
  assert.match(result.error ?? "", /deliberate failure/);
});

test("unknown capabilities are rejected fail-closed before any execution", () => {
  assert.throws(() => runScript("print(1)", { fengari, capabilities: ["network.out"] }), /fail-closed/);
  assert.throws(() => validateScriptDraft({ name: "x", code: "print(1)", capabilities: ["root.access"] }), /fail-closed/);
});

test("message and log output are length- and count-capped", () => {
  const long = "x".repeat(5000);
  const result = runScript(`
    for i = 1, 400 do forge.message("m" .. i) end
    for i = 1, 400 do print("l" .. i) end
    forge.message("${long}")
  `, { fengari, capabilities: ["ui.message"], instructionBudget: 4_000_000 });
  assert.equal(result.ok, true);
  assert.ok(result.messages.length <= FORGE_SCRIPT_BOUNDARIES.maxMessages, "messages capped");
  assert.ok(result.logs.length <= FORGE_SCRIPT_BOUNDARIES.maxLogLines, "logs capped");
  for (const message of result.messages) assert.ok(message.length <= FORGE_SCRIPT_BOUNDARIES.maxMessageChars);
});

test("registry: upsert, bounds, delete, and corrupt-storage recovery", () => {
  const storage = memoryStorage();
  for (let i = 0; i < 3; i += 1) {
    upsertScript(storage, { name: `script-${i}`, code: `print(${i})`, capabilities: [] });
  }
  let state = loadScripts(storage);
  assert.equal(state.scripts.length, 3);
  assert.equal(state.scripts[0].name, "script-2", "newest first");
  assert.ok(state.scripts[0].id.startsWith("fs-"));

  const updated = upsertScript(storage, { ...state.scripts[0], code: "print('updated')" });
  assert.equal(updated.record.id, state.scripts[0].id, "upsert keeps id");
  assert.equal(loadScripts(storage).scripts[0].code, "print('updated')");

  // name required, code required, unknown capability rejected
  assert.throws(() => upsertScript(storage, { name: "  ", code: "print(1)" }), /name/i);
  assert.throws(() => upsertScript(storage, { name: "x", code: "" }), /no code/i);
  assert.throws(() => upsertScript(storage, { name: "x", code: "a".repeat(70_000) }), /capped at/);

  state = deleteScript(storage, state.scripts[1].id);
  assert.equal(state.scripts.length, 2);

  // corrupt store -> honest fallback
  storage.setItem("forge.scripts.v1", "{not json");
  assert.deepEqual(loadScripts(storage), { version: 1, scripts: [] });
});

test("registry honours the 25-script cap without dropping silently", () => {
  const storage = memoryStorage();
  for (let i = 0; i < FORGE_SCRIPT_BOUNDARIES.maxScripts; i += 1) {
    upsertScript(storage, { name: `s${i}`, code: `print(${i})` });
  }
  assert.equal(loadScripts(storage).scripts.length, FORGE_SCRIPT_BOUNDARIES.maxScripts);
  assert.throws(() => upsertScript(storage, { name: "overflow", code: "print(1)" }), /at most 25/);
});

test("invalid stored records are filtered, not executed or trusted", () => {
  const hostile = JSON.stringify({
    version: 1,
    scripts: [
      { id: "ok-1", name: "fine", code: "print(1)", capabilities: ["workspace.read"], createdAt: "2026-01-01", updatedAt: "2026-01-02" },
      { id: "", name: "no id", code: "print(2)" },
      { id: "no-name", name: "", code: "print(3)" },
      { id: "no-code", name: "empty", code: "" },
      { id: "bad-caps", name: "badcaps", code: "print(4)", capabilities: ["root.access", "workspace.read"] },
      { id: "code-overflow", name: "big", code: "x".repeat(FORGE_SCRIPT_BOUNDARIES.maxCodeChars + 10) }
    ]
  });
  const state = loadScripts(memoryStorage(hostile));
  assert.deepEqual(state.scripts.map((entry) => entry.id), ["ok-1", "bad-caps"], "tampered capability lists are filtered, empty-name/code records dropped, oversized code truncated");
  assert.deepEqual(state.scripts.find((entry) => entry.id === "bad-caps").capabilities, ["workspace.read"], "unknown capabilities dropped from the surviving record");
  assert.ok(state.scripts.every((entry) => entry.code.length <= FORGE_SCRIPT_BOUNDARIES.maxCodeChars), "oversized stored code is dropped, never loaded whole");
});
