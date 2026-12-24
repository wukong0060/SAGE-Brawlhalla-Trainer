// SAGE FORGE — ForgeScript engine (v12.4.0).
//
// Permissioned user scripts (spec: "Extension Workshop / ForgeScript Studio:
// controlled Lua extensions ... safely permissioned"). A real Lua 5.3
// runtime (fengari, pure JS, MIT) runs each script in a fresh sandboxed
// state:
//   - only the base/table/string/math libraries are opened — no io, os,
//     package, debug; `load`, `loadstring`, `dofile` and `require` are
//     stripped from globals, so a script cannot compile or fetch more code;
//   - an instruction-count hook bounds runaway loops (budget exceeded is an
//     error, not a hang);
//   - every capability beyond pure computation (reading the workspace
//     context, raising a visible message) must be granted explicitly and is
//     validated fail-closed: requesting a capability that is not granted
//     simply leaves that API nil inside the script;
//   - output is bounded (log lines, user-visible messages, message length).
//
// The engine is transport-agnostic: callers inject a fengari module object
// ({ lua, lauxlib, lualib, to_luastring, to_jsstring }). Node tests inject
// require("fengari"); the browser UI runs scripts through the isolated
// opaque-origin sandbox frame instead (src/forge-script-sandbox.js +
// sandbox/forge-lua.html) so the page never weakens its strict CSP.
//
// Python research workers are NOT part of this module by design: Python does
// not run in the browser. The optional permissioned worker lives in the
// Python sidecar (backend/main.py, POST /api/script/py) and is off unless
// the sidecar is started with FORGE_ENABLE_PY_WORKERS=1.

export const SCRIPTS_STORAGE_KEY = "forge.scripts.v1";
export const FORGE_SCRIPT_NOTE =
  "ForgeScript runs your Lua 5.3 code in a sandbox on this machine: no file, network, process or OS access, and a hard instruction budget. Capabilities beyond pure computation must be granted explicitly and stay visible on every script.";
export const FORGE_SCRIPT_BOUNDARIES = Object.freeze({
  maxScripts: 25,
  maxCodeChars: 64_000,
  maxNameChars: 60,
  maxNoteChars: 240,
  maxLogLines: 200,
  maxMessages: 50,
  maxMessageChars: 2_000,
  instructionBudget: 2_000_000,
  runTimeoutNote: "the instruction-count hook stops runaway loops; wall-clock limits depend on the device"
});

export const SCRIPT_CAPABILITIES = Object.freeze({
  "workspace.read": Object.freeze({
    label: "Read workspace context",
    description: "Grants the read-only `forge.workspace` table the host fills in (app version, training focus, store counts). No other app data leaves the sandbox.",
    grants: "forge.workspace"
  }),
  "ui.message": Object.freeze({
    label: "Show messages",
    description: "Grants `forge.message(text)` — captured, length-capped and displayed in this panel's output (not a system notification).",
    grants: "forge.message"
  })
});

const CAPABILITY_IDS = new Set(Object.keys(SCRIPT_CAPABILITIES));

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function safeText(value, max) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
}

/* ------------------------------------------------------------- registry -- */

export function sanitizeCapabilities(value) {
  const list = Array.isArray(value) ? value : [];
  const seen = [];
  for (const entry of list) {
    const id = typeof entry === "string" ? entry : "";
    if (CAPABILITY_IDS.has(id) && !seen.includes(id)) seen.push(id);
  }
  return seen.sort();
}

export function validateScriptDraft({ name, code, capabilities = [], note = "" }) {
  const cleanName = safeText(name, FORGE_SCRIPT_BOUNDARIES.maxNameChars);
  if (!cleanName) throw new Error("Give the script a name (up to 60 characters).");
  if (typeof code !== "string" || !code.trim()) throw new Error("The script has no code.");
  if (code.length > FORGE_SCRIPT_BOUNDARIES.maxCodeChars) {
    throw new Error(`Scripts are capped at ${FORGE_SCRIPT_BOUNDARIES.maxCodeChars} characters (this one is ${code.length}).`);
  }
  const granted = sanitizeCapabilities(capabilities);
  if (Array.isArray(capabilities) && granted.length !== capabilities.length) {
    throw new Error("Unknown capability requested — ForgeScript capabilities are fail-closed.");
  }
  const cleanNote = safeText(note, FORGE_SCRIPT_BOUNDARIES.maxNoteChars);
  return { name: cleanName, code, capabilities: granted, note: cleanNote };
}

export function loadScripts(storage) {
  const fallback = { version: 1, scripts: [] };
  if (!storage) return fallback;
  try {
    const parsed = JSON.parse(storage.getItem(SCRIPTS_STORAGE_KEY) || "null");
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.scripts)) return fallback;
    const scripts = parsed.scripts.slice(0, FORGE_SCRIPT_BOUNDARIES.maxScripts).filter(isRecord).map((entry) => ({
      id: safeText(entry.id, 40),
      name: safeText(entry.name, FORGE_SCRIPT_BOUNDARIES.maxNameChars),
      code: typeof entry.code === "string" ? entry.code : "",
      capabilities: sanitizeCapabilities(entry.capabilities),
      note: safeText(entry.note, FORGE_SCRIPT_BOUNDARIES.maxNoteChars),
      createdAt: safeText(entry.createdAt, 40),
      updatedAt: safeText(entry.updatedAt, 40)
    })).filter((entry) => entry.id && entry.name && entry.code && entry.code.length <= FORGE_SCRIPT_BOUNDARIES.maxCodeChars);
    return { version: 1, scripts };
  } catch {
    return fallback;
  }
}

export function saveScripts(storage, state) {
  if (!storage) return false;
  try {
    const safe = loadScripts({ getItem: () => JSON.stringify(state) });
    storage.setItem(SCRIPTS_STORAGE_KEY, JSON.stringify(safe));
    return true;
  } catch {
    return false;
  }
}

function makeId() {
  const bytes = new Uint8Array(8);
  (globalThis.crypto ?? { getRandomValues: (b) => b.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function upsertScript(storage, draft) {
  const clean = validateScriptDraft(draft);
  const requestedId = typeof draft?.id === "string" && draft.id ? draft.id : null;
  const state = loadScripts(storage);
  const existingIndex = requestedId ? state.scripts.findIndex((entry) => entry.id === requestedId) : -1;
  const id = existingIndex >= 0 ? state.scripts[existingIndex].id : `fs-${makeId()}`;
  const previous = existingIndex >= 0 ? state.scripts[existingIndex] : null;
  const now = new Date().toISOString();
  const record = {
    id,
    name: clean.name,
    code: clean.code,
    capabilities: clean.capabilities,
    note: clean.note,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now
  };
  const scripts = existingIndex >= 0
    ? state.scripts.map((entry) => (entry.id === id ? record : entry))
    : [record, ...state.scripts];
  if (scripts.length > FORGE_SCRIPT_BOUNDARIES.maxScripts) {
    throw new Error(`The script registry holds at most ${FORGE_SCRIPT_BOUNDARIES.maxScripts} scripts.`);
  }
  const next = { version: 1, scripts };
  saveScripts(storage, next);
  return { state: next, record };
}

export function deleteScript(storage, id) {
  const state = loadScripts(storage);
  const next = { version: 1, scripts: state.scripts.filter((entry) => entry.id !== id) };
  saveScripts(storage, next);
  return next;
}

/* --------------------------------------------------------------- engine -- */

const STRIPPED_GLOBALS = Object.freeze(["load", "loadstring", "dofile", "require", "os", "io", "debug", "package"]);

function pushSafeRuntime(fengari, L, { logs, messages, capabilities, workspace, bounds }) {
  const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari;
  // v14.0.0 fix: the documented libraries are registered as GLOBALS through
  // luaL_requiref — a bare luaopen_* call only pushes the module on the
  // stack, which left `string` nil inside every script (the SDK's
  // drill-counter example caught it). base registers _G; the rest land in it.
  const registerLib = (name, open) => {
    lauxlib.luaL_requiref(L, to_luastring(name), open, 1);
    lua.lua_pop(L, 1);
  };
  registerLib("_G", lualib.luaopen_base);
  registerLib("table", lualib.luaopen_table);
  registerLib("string", lualib.luaopen_string);
  registerLib("math", lualib.luaopen_math);
  for (const name of STRIPPED_GLOBALS) {
    lua.lua_pushnil(L);
    lua.lua_setglobal(L, to_luastring(name));
  }
  // print() -> bounded log capture
  lua.lua_pushcfunction(L, (state) => {
    const parts = [];
    for (let i = 1; i <= lua.lua_gettop(state); i += 1) {
      const value = lua.lua_tostring(state, i);
      parts.push(value ? to_jsstring(value) : String(lua.lua_typename(state, lua.lua_type(state, i))));
    }
    if (logs.length < bounds.maxLogLines) logs.push(parts.join("\t").slice(0, bounds.maxMessageChars));
    return 0;
  });
  lua.lua_setglobal(L, to_luastring("print"));

  // forge table — only granted capability APIs exist at all.
  lua.lua_newtable(L);
  lua.lua_pushcfunction(L, (state) => {
    const text = lauxlib.luaL_checkstring(state, 1);
    if (logs.length < bounds.maxLogLines) logs.push(`[forge.log] ${to_jsstring(text)}`.slice(0, bounds.maxMessageChars));
    return 0;
  });
  lua.lua_setfield(L, -2, to_luastring("log"));
  if (capabilities.includes("workspace.read")) {
    lua.lua_pushliteral(L, "workspace");
    lua.lua_newtable(L);
    const pushValue = (key, value) => {
      lua.lua_pushliteral(L, key);
      if (typeof value === "number") lua.lua_pushnumber(L, value);
      else lua.lua_pushliteral(L, String(value ?? ""));
      lua.lua_settable(L, -3);
    };
    for (const [key, value] of Object.entries(workspace ?? {})) {
      if (value !== null && typeof value === "object") continue; // scalar context only, fail-closed
      pushValue(key, value);
    }
    lua.lua_settable(L, -3);
  }
  if (capabilities.includes("ui.message")) {
    lua.lua_pushliteral(L, "message");
    lua.lua_pushcfunction(L, (state) => {
      const text = lauxlib.luaL_checkstring(state, 1);
      const clean = to_jsstring(text).slice(0, bounds.maxMessageChars);
      if (messages.length < bounds.maxMessages) messages.push(clean);
      return 0;
    });
    lua.lua_settable(L, -3);
  }
  lua.lua_pushliteral(L, "sandbox");
  lua.lua_pushliteral(L, "forge-script/1 (Lua 5.3, capability-gated)");
  lua.lua_settable(L, -3);
  lua.lua_setglobal(L, to_luastring("forge"));
}

/**
 * Compile-only check. No code executes.
 */
export function lintScript(code, fengari) {
  const { lua, lauxlib, to_luastring, to_jsstring } = fengari;
  const L = lauxlib.luaL_newstate();
  try {
    const status = lauxlib.luaL_loadbuffer(L, to_luastring(String(code ?? "")), null, to_luastring("lint"));
    if (status === lua.LUA_OK) return { ok: true, error: null };
    const error = lua.lua_tostring(L, -1);
    return { ok: false, error: error ? to_jsstring(error) : "syntax error" };
  } finally {
    lua.lua_close(L);
  }
}

/**
 * Run a script in a fresh sandbox. Returns { ok, logs, messages, error, durationMs }.
 * `workspace` is only embedded when "workspace.read" is granted.
 */
export function runScript(code, { fengari, capabilities = [], workspace = null, instructionBudget = FORGE_SCRIPT_BOUNDARIES.instructionBudget } = {}) {
  const { lua, lauxlib, to_luastring, to_jsstring } = fengari;
  const granted = sanitizeCapabilities(capabilities);
  if (Array.isArray(capabilities) && granted.length !== capabilities.length) {
    throw new Error("Unknown capability requested — ForgeScript capabilities are fail-closed.");
  }
  const logs = [];
  const messages = [];
  const started = Date.now();
  const L = lauxlib.luaL_newstate();
  let ok = false;
  let error = null;
  try {
    pushSafeRuntime(fengari, L, {
      logs, messages, capabilities: granted,
      workspace: granted.includes("workspace.read") ? workspace : null,
      bounds: FORGE_SCRIPT_BOUNDARIES
    });
    if (typeof lua.lua_sethook === "function") {
      // The count hook fires every 1,000 VM instructions; the closure counts
      // firings so the total stays bounded by instructionBudget regardless of
      // the sampling interval.
      const samplingInterval = 1000;
      const maxFirings = Math.max(1, Math.floor(instructionBudget / samplingInterval));
      let firings = 0;
      lua.lua_sethook(L, (state) => {
        firings += 1;
        if (firings > maxFirings) {
          lauxlib.luaL_error(state, to_luastring("instruction budget exceeded"));
        }
      }, lua.LUA_MASKCOUNT, samplingInterval);
    }
    const loadStatus = lauxlib.luaL_loadbuffer(L, to_luastring(String(code ?? "")), null, to_luastring("forgescript"));
    if (loadStatus !== lua.LUA_OK) {
      const raw = lua.lua_tostring(L, -1);
      error = raw ? to_jsstring(raw) : "syntax error";
      return { ok: false, logs, messages, error, durationMs: Date.now() - started };
    }
    const runStatus = lua.lua_pcall(L, 0, 0, 0);
    if (runStatus !== lua.LUA_OK) {
      const raw = lua.lua_tostring(L, -1);
      error = raw ? to_jsstring(raw) : "runtime error";
      return { ok: false, logs, messages, error, durationMs: Date.now() - started };
    }
    ok = true;
    return { ok: true, logs, messages, error: null, durationMs: Date.now() - started };
  } finally {
    lua.lua_close(L);
  }
}
