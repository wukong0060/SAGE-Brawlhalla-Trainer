// SAGE FORGE ForgeScript sandbox runtime (v12.4.0).
//
// Loaded ONLY inside /sandbox/forge-lua.html (opaque-origin iframe). The
// rules below mirror src/forge-script.js exactly — tests/forge-script.test.js
// pins the Node-side engine and tests/forge-script-sandbox.test.js pins this
// file's critical literals, so the two cannot drift silently.
(function () {
  "use strict";
  var F = globalThis.fengari;
  if (!F || !F.lua) {
    if (window.parent !== window) window.parent.postMessage({ forgeSandboxRpc: true, kind: "error", error: "fengari failed to initialise in the sandbox frame" }, "*");
    return;
  }
  var lua = F.lua, lauxlib = F.lauxlib, lualib = F.lualib;
  var to_luastring = F.to_luastring, to_jsstring = F.to_jsstring;
  var BOUNDS = {
    maxLogLines: 200,
    maxMessages: 50,
    maxMessageChars: 2000,
    instructionBudget: 2000000
  };
  var STRIPPED = ["load", "loadstring", "dofile", "require", "os", "io", "debug", "package"];
  var KNOWN_CAPS = ["ui.message", "workspace.read"];

  function sanitizeCaps(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length; i++) {
      if (KNOWN_CAPS.indexOf(list[i]) >= 0 && out.indexOf(list[i]) < 0) out.push(list[i]);
    }
    return out.sort();
  }

  function newRuntime(logs, messages, caps, workspace) {
    var L = lauxlib.luaL_newstate();
    lualib.luaopen_base(L); lualib.luaopen_table(L);
    lualib.luaopen_string(L); lualib.luaopen_math(L);
    for (var i = 0; i < STRIPPED.length; i++) {
      lua.lua_pushnil(L); lua.lua_setglobal(L, to_luastring(STRIPPED[i]));
    }
    lua.lua_pushcfunction(L, function (s) {
      var parts = [];
      for (var k = 1; k <= lua.lua_gettop(s); k++) {
        var v = lua.lua_tostring(s, k);
        parts.push(v ? to_jsstring(v) : "#value");
      }
      if (logs.length < BOUNDS.maxLogLines) logs.push(parts.join("\t").slice(0, BOUNDS.maxMessageChars));
      return 0;
    });
    lua.lua_setglobal(L, to_luastring("print"));
    lua.lua_newtable(L);
    lua.lua_pushcfunction(L, function (s) {
      var t = lauxlib.luaL_checkstring(s, 1);
      if (logs.length < BOUNDS.maxLogLines) logs.push(("[forge.log] " + to_jsstring(t)).slice(0, BOUNDS.maxMessageChars));
      return 0;
    });
    lua.lua_setfield(L, -2, to_luastring("log"));
    if (caps.indexOf("workspace.read") >= 0) {
      lua.lua_pushliteral(L, "workspace");
      lua.lua_newtable(L);
      var ws = workspace && typeof workspace === "object" ? workspace : {};
      for (var key in ws) {
        var value = ws[key];
        if (value === null || typeof value === "object") continue; // scalars only, fail-closed
        lua.lua_pushliteral(L, String(key).slice(0, 60));
        if (typeof value === "number" && isFinite(value)) lua.lua_pushnumber(L, value);
        else lua.lua_pushliteral(L, String(value).slice(0, 400));
        lua.lua_settable(L, -3);
      }
      lua.lua_settable(L, -3);
    }
    if (caps.indexOf("ui.message") >= 0) {
      lua.lua_pushliteral(L, "message");
      lua.lua_pushcfunction(L, function (s) {
        var t = lauxlib.luaL_checkstring(s, 1);
        var clean = to_jsstring(t).slice(0, BOUNDS.maxMessageChars);
        if (messages.length < BOUNDS.maxMessages) messages.push(clean);
        return 0;
      });
      lua.lua_settable(L, -3);
    }
    lua.lua_pushliteral(L, "sandbox");
    lua.lua_pushliteral(L, "forge-script/1 (Lua 5.3, capability-gated, opaque iframe)");
    lua.lua_settable(L, -3);
    lua.lua_setglobal(L, to_luastring("forge"));
    return L;
  }

  function setBudget(L, budget) {
    var samplingInterval = 1000;
    var maxFirings = Math.max(1, Math.floor(budget / samplingInterval));
    var firings = 0;
    lua.lua_sethook(L, function (s) {
      firings += 1;
      if (firings > maxFirings) lauxlib.luaL_error(s, to_luastring("instruction budget exceeded"));
    }, lua.LUA_MASKCOUNT, samplingInterval);
  }

  function reply(payload) {
    window.parent.postMessage(Object.assign({ forgeSandboxRpc: true }, payload), "*");
  }

  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.forgeSandboxRequest !== true) return;
    var caps = sanitizeCaps(data.capabilities);
    var logs = [], messages = [];
    var started = Date.now();
    var L = null;
    try {
      if (data.kind === "lint") {
        L = lauxlib.luaL_newstate();
        var status = lauxlib.luaL_loadbuffer(L, to_luastring(String(data.code == null ? "" : data.code)), null, to_luastring("lint"));
        if (status === lua.LUA_OK) {
          reply({ id: data.id, kind: "lint", ok: true, error: null });
        } else {
          var raw = lua.lua_tostring(L, -1);
          reply({ id: data.id, kind: "lint", ok: false, error: raw ? to_jsstring(raw) : "syntax error" });
        }
        return;
      }
      if (Array.isArray(data.capabilities) && caps.length !== data.capabilities.length) {
        reply({ id: data.id, kind: "run", ok: false, logs: [], messages: [], error: "Unknown capability requested — ForgeScript capabilities are fail-closed.", durationMs: 0 });
        return;
      }
      L = newRuntime(logs, messages, caps, caps.indexOf("workspace.read") >= 0 ? data.workspace : null);
      setBudget(L, typeof data.instructionBudget === "number" ? data.instructionBudget : BOUNDS.instructionBudget);
      var loadStatus = lauxlib.luaL_loadbuffer(L, to_luastring(String(data.code == null ? "" : data.code)), null, to_luastring("forgescript"));
      if (loadStatus !== lua.LUA_OK) {
        var raw2 = lua.lua_tostring(L, -1);
        reply({ id: data.id, kind: "run", ok: false, logs: logs, messages: messages, error: raw2 ? to_jsstring(raw2) : "syntax error", durationMs: Date.now() - started });
        return;
      }
      var runStatus = lua.lua_pcall(L, 0, 0, 0);
      if (runStatus !== lua.LUA_OK) {
        var raw3 = lua.lua_tostring(L, -1);
        reply({ id: data.id, kind: "run", ok: false, logs: logs, messages: messages, error: raw3 ? to_jsstring(raw3) : "runtime error", durationMs: Date.now() - started });
        return;
      }
      reply({ id: data.id, kind: "run", ok: true, logs: logs, messages: messages, error: null, durationMs: Date.now() - started });
    } catch (error) {
      reply({ id: data.id, kind: data.kind, ok: false, logs: logs, messages: messages, error: String((error && error.message) || error), durationMs: Date.now() - started });
    } finally {
      if (L) { try { lua.lua_close(L); } catch (_e) { /* state already half-closed */ } }
    }
  });

  reply({ kind: "ready" });
})();
