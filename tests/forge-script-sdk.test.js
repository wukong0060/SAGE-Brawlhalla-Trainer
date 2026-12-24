/**
 * v15.0.0 ForgeScript Extension SDK — the starter pack is executable, the
 * contract matches the real engine, and the example→draft path feeds the
 * registry. Every SDK example here runs through the REAL Lua runtime
 * (fengari, the module the browser lazy-loads) — the SDK's own promise.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  FORGE_SCRIPT_SDK_VERSION, SDK_RUNTIME_CONTRACT, SDK_API_REFERENCE,
  SDK_EXAMPLES, sdkExampleToDraft, describeSdk
} from "../src/forge-script-sdk.js";
import {
  SCRIPT_CAPABILITIES, FORGE_SCRIPT_BOUNDARIES, upsertScript, loadScripts, runScript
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

test("the SDK contract mirrors the real engine boundaries, verbatim", () => {
  assert.equal(SDK_RUNTIME_CONTRACT.instructionBudget, FORGE_SCRIPT_BOUNDARIES.instructionBudget);
  assert.deepEqual(SDK_RUNTIME_CONTRACT.outputBounds, {
    logLines: FORGE_SCRIPT_BOUNDARIES.maxLogLines,
    messages: FORGE_SCRIPT_BOUNDARIES.maxMessages,
    messageChars: FORGE_SCRIPT_BOUNDARIES.maxMessageChars
  });
  assert.match(SDK_RUNTIME_CONTRACT.capabilityModel, /fail-closed/);
  assert.ok(SDK_RUNTIME_CONTRACT.strippedGlobals.includes("io") && SDK_RUNTIME_CONTRACT.strippedGlobals.includes("os"));
  assert.match(SDK_RUNTIME_CONTRACT.language, /Lua 5\.3/);
});

test("the API reference documents the whole forge.* surface with its capability gate", () => {
  for (const entry of SDK_API_REFERENCE) {
    assert.ok(entry.api.startsWith("forge.") || entry.api.startsWith("print"), `undocumented api: ${entry.api}`);
    assert.ok(entry.summary.length > 20);
    if (entry.capability) {
      assert.ok(SCRIPT_CAPABILITIES[entry.capability], `${entry.api} gates on an unknown capability`);
      const apiHead = entry.api.split("(")[0];
      assert.ok(apiHead.startsWith(SCRIPT_CAPABILITIES[entry.capability].grants), `${entry.api} does not match its capability grant ${SCRIPT_CAPABILITIES[entry.capability].grants}`);
    } else {
      assert.match(entry.summary + entry.bounds, /Always available|log panel|same log/i);
    }
  }
  const documented = new Set(SDK_API_REFERENCE.map((entry) => entry.api));
  assert.ok(documented.has("forge.log(line)"), "forge.log documented");
  assert.ok(documented.has("forge.workspace.appVersion"), "workspace read documented");
  assert.ok(documented.has("forge.message(text)"), "message documented");
});

test("every SDK example is a real script: it runs through the actual Lua engine", () => {
  assert.ok(SDK_EXAMPLES.length >= 3, "the starter pack ships at least three examples");
  for (const example of SDK_EXAMPLES) {
    const unknownCaps = example.capabilities.filter((id) => !SCRIPT_CAPABILITIES[id]);
    assert.deepEqual(unknownCaps, [], `${example.id} grants an unknown capability`);
    const result = runScript(example.code, { fengari, capabilities: example.capabilities });
    assert.equal(result.ok, true, `${example.id} failed to run: ${result.error ?? "unknown"}`);
    assert.ok(result.logs.length >= 1 || result.messages.length >= 1, `${example.id} produced no output`);
    for (const line of result.logs) assert.ok(line.length <= FORGE_SCRIPT_BOUNDARIES.maxMessageChars, "log line over bounds");
  }
});

test("the workspace example degrades fail-closed without its grants", () => {
  const example = SDK_EXAMPLES.find((entry) => entry.id === "sdk-focus-sentinel");
  const stripped = runScript(example.code, { fengari, capabilities: [] });
  assert.equal(stripped.ok, false, "the sentinel errors honestly when its grants are missing");
  assert.match(stripped.error ?? "", /capabilities/i);
  // and runs green with them — the context fields come from the host grant
  const granted = runScript(example.code, {
    fengari,
    capabilities: ["workspace.read", "ui.message"],
    workspace: { appVersion: "17.0.0", trainingFocus: "hold centre before engaging", generatedAt: "2026-11-25T00:00:00Z" }
  });
  assert.equal(granted.ok, true);
  const joined = (granted.messages ?? []).join(" ") + (granted.logs ?? []).join(" ");
  assert.match(joined, /17\.0\.0/);
  assert.match(joined, /hold centre before engaging/);
});

test("sdkExampleToDraft produces registry-valid drafts and refuses unknown ids", () => {
  for (const example of SDK_EXAMPLES) {
    const draft = sdkExampleToDraft(example);
    assert.equal(draft.name, example.title);
    assert.equal(draft.code, example.code);
    assert.deepEqual([...draft.capabilities].sort(), [...example.capabilities].sort(), "the same capability set (order canonicalised by the validator)");
  }
  assert.throws(() => sdkExampleToDraft({ id: "not-in-the-pack" }), /fail-closed/);
  // the draft round-trips into the real registry through the engine's own path
  const storage = memoryStorage();
  for (const example of SDK_EXAMPLES) {
    upsertScript(storage, sdkExampleToDraft(example));
  }
  const stored = JSON.parse(storage.raw());
  assert.equal(stored.scripts.length, SDK_EXAMPLES.length, "all three starter scripts registered");
});

test("describeSdk prints the honest scope note and the version", () => {
  const snapshot = describeSdk();
  assert.equal(snapshot.version, FORGE_SCRIPT_SDK_VERSION);
  assert.match(snapshot.scopeNote, /out of scope and out of the promise/);
  assert.deepEqual(snapshot.examples.map((example) => example.id), SDK_EXAMPLES.map((example) => example.id));
  assert.deepEqual(snapshot.capabilities.sort(), Object.keys(SCRIPT_CAPABILITIES).sort());
  assert.equal(snapshot.contract, SDK_RUNTIME_CONTRACT);
});

test("v15.0.0: the dodge habit rules example encodes the profile service thresholds in Lua", () => {
  const example = SDK_EXAMPLES.find((entry) => entry.id === "sdk-dodge-habit-rules");
  assert.ok(example, "the dodge rules example ships in the starter pack");
  assert.deepEqual(example.capabilities, [], "it is pure compute — no grants needed");
  const result = runScript(example.code, { fengari, capabilities: [] });
  assert.equal(result.ok, true, `the rules script runs: ${result.error ?? ""}`);
  const output = result.logs.join("\n");
  assert.match(output, /top habit: spot-dodge \(63% of the weighted record\)/, "weighted share computed in Lua");
  assert.match(output, /habit warning: spot-dodge/, "the over-half habit warning fires");
  assert.match(output, /never certainty/, "the certainty disclaimer is part of the output");
  // The small-sample floor: same script shape, thin data, no claim.
  const thin = example.code
    .replace("count = 5, weight = 3.1", "count = 2, weight = 1.0")
    .replace("count = 2, weight = 1.2", "count = 1, weight = 0.5")
    .replace("count = 1, weight = 0.4", "count = 1, weight = 0.4")
    .replace("{ name = \"unknown\", count = 1, weight = 0.2 }", "");
  const thinResult = runScript(thin, { fengari, capabilities: [] });
  assert.equal(thinResult.ok, true);
  assert.match(thinResult.logs.join("\n"), /below the pattern floor \(5\), no tendency claimed/);
  // Version moved with the SDK's first starter-pack extension.
  assert.equal(FORGE_SCRIPT_SDK_VERSION, "1.1.0");
});
