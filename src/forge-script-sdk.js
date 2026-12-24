/**
 * SAGE FORGE v14.0.0 — ForgeScript Extension SDK.
 *
 * The documented, validated developer surface over the REAL ForgeScript
 * sandbox (src/forge-script.js). The SDK adds no new capability and no new
 * runtime: scripts still run in the same fail-closed Lua 5.3 sandbox with
 * the same instruction budget and the same two capabilities. What the SDK
 * ships is the part that was SPECIFIED_ONLY until now:
 *
 *  - a versioned, machine-readable manifest of the runtime contract,
 *  - the complete `forge.*` API reference with each capability gate named,
 *  - a starter pack of validated examples that lint and run against the
 *    real engine (tests execute them — no decorative snippets),
 *  - `sdkExampleToDraft()`, the supported path from an SDK example to a
 *    registry draft (`upsertScript`), so integrations never hand-roll
 *    registry records.
 *
 * Honest scope: the native host-plugin system (a C/JS plugin loading native
 * modules into the shell process) remains out of scope and stays recorded
 * that way — ForgeScript's boundary is the browser sandbox, and the SDK does
 * not pretend otherwise.
 */

import {
  FORGE_SCRIPT_BOUNDARIES, SCRIPT_CAPABILITIES, validateScriptDraft
} from "./forge-script.js";

export const FORGE_SCRIPT_SDK_VERSION = "1.1.0";

export const SDK_RUNTIME_CONTRACT = Object.freeze({
  language: "Lua 5.3 (fengari, pure JS, MIT)",
  openedLibraries: Object.freeze(["base", "table", "string", "math"]),
  strippedGlobals: Object.freeze(["load", "loadstring", "dofile", "require", "io", "os", "package", "debug"]),
  instructionBudget: FORGE_SCRIPT_BOUNDARIES.instructionBudget,
  outputBounds: Object.freeze({
    logLines: FORGE_SCRIPT_BOUNDARIES.maxLogLines,
    messages: FORGE_SCRIPT_BOUNDARIES.maxMessages,
    messageChars: FORGE_SCRIPT_BOUNDARIES.maxMessageChars
  }),
  transports: Object.freeze([
    "browser: isolated opaque-origin sandbox frame (src/forge-script-sandbox.js) — the page never weakens its CSP",
    "node/tests: the same engine with the fengari module injected directly"
  ]),
  capabilityModel: "fail-closed: a capability that is not granted simply leaves its forge.* API nil inside the script",
  boundariesNote: FORGE_SCRIPT_BOUNDARIES.runTimeoutNote
});

/** The complete forge.* surface, each entry with its capability gate. */
export const SDK_API_REFERENCE = Object.freeze([
  Object.freeze({
    api: "forge.log(line)",
    capability: null,
    summary: "Write one line to the run's log panel. Always available.",
    bounds: "capped at the run's log-line budget"
  }),
  Object.freeze({
    api: "print(...)",
    capability: null,
    summary: "Standard Lua print — routed to the same log panel as forge.log.",
    bounds: "shares the log-line budget"
  }),
  Object.freeze({
    api: "forge.message(text)",
    capability: "ui.message",
    summary: "Raise one user-visible message in the script panel's output. Not a system notification.",
    bounds: "capped count and length (see the runtime contract)"
  }),
  Object.freeze({
    api: "forge.workspace.appVersion",
    capability: "workspace.read",
    summary: "The running Forge version string, filled by the host at grant time.",
    bounds: "scalar, read-only"
  }),
  Object.freeze({
    api: "forge.workspace.trainingFocus",
    capability: "workspace.read",
    summary: "The current Training Director focus statement (may be empty).",
    bounds: "scalar, capped at 400 characters, read-only"
  }),
  Object.freeze({
    api: "forge.workspace.generatedAt",
    capability: "workspace.read",
    summary: "ISO timestamp of when the host built the context.",
    bounds: "scalar, read-only"
  })
]);

/**
 * The starter pack. Every example here is exercised by the test suite
 * against the real engine — these are not decorative snippets.
 */
export const SDK_EXAMPLES = Object.freeze([
  Object.freeze({
    id: "sdk-hello",
    title: "Workspace hello (pure compute)",
    capabilities: Object.freeze([]),
    note: "No capabilities: logs only. The first script to run to prove the sandbox works.",
    code: `-- SDK example 1: pure computation, no capabilities.
-- forge.log and print are always available inside the sandbox.
local greeting = "hello from ForgeScript " .. tostring(_VERSION)
forge.log(greeting)
print("the same line, via print")
`
  }),
  Object.freeze({
    id: "sdk-focus-sentinel",
    title: "Focus sentinel (workspace + message)",
    capabilities: Object.freeze(["workspace.read", "ui.message"]),
    note: "Reads the host-built workspace context and raises one message with the current focus.",
    code: `-- SDK example 2: read the workspace context, raise one message.
-- Without BOTH grants, forge.workspace / forge.message are nil by design.
if not (forge.workspace and forge.message) then
  error("this script needs the workspace.read and ui.message capabilities")
end
local version = tostring(forge.workspace.appVersion or "unknown")
local focus = tostring(forge.workspace.trainingFocus or "")
if focus == "" then
  forge.message("Forge " .. version .. " has no active focus recorded.")
else
  forge.message("Forge " .. version .. " focus: " .. focus)
end
`
  }),
  Object.freeze({
    id: "sdk-drill-counter",
    title: "Drill counter (pure compute)",
    capabilities: Object.freeze([]),
    note: "Builds a session tally table with pure Lua and logs the result — the table library is the data structure a script has.",
    code: `-- SDK example 3: pure-compute tally (table + math only).
local drills = { "dash-jump landing", "dodge metronome", "throw timing" }
local reps = {}
local total = 0
for index, name in ipairs(drills) do
  local count = (index - 1) * 5 + 10
  reps[name] = count
  total = total + count
end
forge.log("planned reps: " .. total)
for name, count in pairs(reps) do
  forge.log(string.format("%s: %d", name, count))
end
`
  }),
  Object.freeze({
    id: "sdk-dodge-habit-rules",
    title: "Dodge habit rules (pure compute)",
    capabilities: Object.freeze([]),
    note: "The Dodge Profile Service's rule thresholds in pure Lua — weighted shares, the small-sample floor and the habit warning. A template for rule scripts over host-fed recognition data.",
    code: `-- SDK example 4: dodge habit rules (pure compute).
-- Weighted dodges from a recorded session; same thresholds as the
-- Dodge Profile Service: a 5-sample floor before any tendency claim.
local samples = {
  { name = "spot-dodge", count = 5, weight = 3.1 },
  { name = "grounded-directional-dodge", count = 2, weight = 1.2 },
  { name = "dodge-up", count = 1, weight = 0.4 },
  { name = "unknown", count = 1, weight = 0.2 }
}
local MIN_SAMPLES = 5
local raw = 0
local weighted = 0
for _, row in ipairs(samples) do
  raw = raw + row.count
  weighted = weighted + row.weight
end
if raw < MIN_SAMPLES then
  forge.log(string.format("only %d sample(s) — below the pattern floor (%d), no tendency claimed", raw, MIN_SAMPLES))
  return
end
table.sort(samples, function(a, b) return a.weight > b.weight end)
local top = samples[1]
local share = top.weight / weighted
forge.log(string.format("top habit: %s (%.0f%% of the weighted record)", top.name, share * 100))
if string.sub(top.name, 1, 7) == "unknown" then
  forge.log("dominant record is UNKNOWN events — correct the misclassifications before reading habits")
elseif share >= 0.5 then
  forge.log("habit warning: " .. top.name .. " is over half the weighted record — a reader can punish this; vary your defensive answers")
else
  forge.log("no dominant habit yet — keep mixing your dodges")
end
forge.log("reminder: a tendency is evidence, never certainty — the opponent can always choose differently")
`
  })
]);

/**
 * The supported path from an SDK example to a registry draft. Throws the
 * engine's own validation errors when a shape is wrong — callers pass the
 * result to upsertScript(storage, draft).
 */
export function sdkExampleToDraft(example) {
  const source = SDK_EXAMPLES.find((entry) => entry.id === example?.id) ?? null;
  if (!source) throw new Error("Unknown SDK example — the starter pack is fail-closed.");
  return validateScriptDraft({
    name: source.title,
    code: source.code,
    capabilities: [...source.capabilities],
    note: source.note
  });
}

/** Snapshot for panels and integrations. */
export function describeSdk() {
  return {
    version: FORGE_SCRIPT_SDK_VERSION,
    contract: SDK_RUNTIME_CONTRACT,
    api: SDK_API_REFERENCE,
    capabilities: Object.keys(SCRIPT_CAPABILITIES),
    examples: SDK_EXAMPLES.map((example) => ({
      id: example.id,
      title: example.title,
      capabilities: [...example.capabilities],
      note: example.note
    })),
    scopeNote: "The SDK documents and validates the ForgeScript browser sandbox. A native host-plugin system (native modules inside the shell process) stays out of scope and out of the promise."
  };
}
