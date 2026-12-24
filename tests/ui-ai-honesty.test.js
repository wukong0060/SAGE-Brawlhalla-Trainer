/**
 * v16.0.0 honesty contract for the AI surfaces (angry-customer review P0/P1):
 *
 *  - No UI source may hardcode a model name: every visible model string is
 *    derived from the status/chat payload the route actually returned.
 *  - v16.0.0 "One Hattori": the R4 orb is a LAUNCHER for the one coach
 *    conversation — it must contain no composer, no send path and no
 *    chat-history persistence of its own.
 *  - The sidecar base is resolvable (window.__FORGE_SIDECAR_BASE__ / Tauri
 *    invoke) instead of a hardcoded port, and the CSP allows the ephemeral
 *    desktop port.
 *  - The desktop window opens at the stated 1366x768 target.
 *
 * Order matters in this file: the module-level sidecar-base override test is
 * declared LAST because it mutates bridge module state.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const BRIDGE = new URL("../src/ui/bridge.js", import.meta.url);
const ORB = new URL("../src/ui/components/HattoriOrb.jsx", import.meta.url);
const SYSTEM = new URL("../src/ui/pages/SystemHubPage.jsx", import.meta.url);

test("no UI source hardcodes a model name", () => {
  for (const url of [BRIDGE, ORB, SYSTEM]) {
    const text = readFileSync(url, "utf8");
    assert.equal(/GLM-5\.3-Flash|glm-5\.3-flash/.test(text), false, `${url.pathname} must not contain a model-name literal`);
  }
});

test("the Hattori orb is a launcher: no composer, no send path, no chat history", () => {
  const orb = readFileSync(ORB, "utf8");
  assert.equal(/<input|<textarea|<form/.test(orb), false, "the orb must not render a composer — the one conversation lives in the AI Coach workspace");
  assert.equal(/aiChatSend/.test(orb), false, "the orb must not send chat messages itself");
  assert.equal(/localStorage\.setItem/.test(orb), false, "the orb must not persist chat history (memory-only contract)");
  assert.match(orb, /import \{[^}]*probeAiStatus[^}]*\} from "\.\.\/bridge\.js"/, "the orb's honest badge comes from the real status probe");
  assert.match(orb, /openStaticView\("ai"\)/, "the orb's primary action opens the one coach conversation");
  assert.equal(/\bsidecarFetch\s*\(/.test(orb), false, "orb must not call sidecarFetch directly");
  const bridge = readFileSync(BRIDGE, "utf8");
  assert.match(bridge, /export async function aiChatSend/, "the unified conversation keeps its send path in the bridge");
});

test("probeAiStatus builds the badge label from the payload's real model (node route)", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).startsWith("http://127.0.0.1:8000")) throw new TypeError("sidecar down");
    return { ok: true, json: async () => ({ status: "configured", provider: "zsdk", model: "owner-configured-model", detail: "x" }) };
  };
  try {
    const { probeAiStatus } = await import(BRIDGE.href);
    const status = await probeAiStatus();
    assert.equal(status.online, true);
    assert.equal(status.source, "node-server");
    assert.equal(status.model, "owner-configured-model");
    assert.equal(status.label, "owner-configured-model ONLINE");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("probeAiStatus stays honest when configured but the payload omits a model", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).startsWith("http://127.0.0.1:8000")) throw new TypeError("sidecar down");
    return { ok: true, json: async () => ({ status: "configured", provider: "zsdk", model: null }) };
  };
  try {
    const { probeAiStatus } = await import(BRIDGE.href);
    const status = await probeAiStatus();
    assert.equal(status.online, true);
    assert.equal(status.model, null);
    assert.equal(status.label, "AI provider ONLINE");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("probeAiStatus fails closed to OFFLINE RULE COACH with no model when nothing answers", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError("nothing is running"); };
  try {
    const { probeAiStatus } = await import(BRIDGE.href);
    const status = await probeAiStatus();
    assert.deepEqual(status, { online: false, label: "OFFLINE RULE COACH", model: null, source: "none" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("aiChatSend routes to the Node route first when the badge came from node-server", async () => {
  const originalFetch = globalThis.fetch;
  const chatCalls = [];
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    if (target.startsWith("http://127.0.0.1:8000")) throw new TypeError("sidecar down");
    if (target === "/api/ai/chat") {
      chatCalls.push({ url: target, body: JSON.parse(init.body ?? "{}") });
      return { ok: true, json: async () => ({ status: "ok", reply: "grounded answer", model: "owner-configured-model" }) };
    }
    return { ok: true, json: async () => ({ status: "configured", model: "owner-configured-model" }) };
  };
  try {
    const { aiChatSend } = await import(BRIDGE.href);
    const result = await aiChatSend(
      { message: "review my replay", history: [{ role: "user", text: "hi" }, { role: "coach", text: "earlier" }], context: { activeView: "home" } },
      { online: true, source: "node-server", model: "owner-configured-model" },
    );
    assert.equal(result.ok, true);
    assert.equal(result.route, "node-server");
    assert.equal(result.reply, "grounded answer");
    assert.equal(result.model, "owner-configured-model");
    assert.equal(chatCalls.length, 1, "the node route answered; no sidecar attempt needed");
    const body = chatCalls[0].body;
    assert.equal(Array.isArray(body.messages), true);
    assert.equal(body.messages.at(-1).role, "user");
    assert.equal(body.messages.at(-1).content, "review my replay");
    assert.equal(body.messages[0].role, "user");
    assert.ok(body.messages.some((m) => m.role === "assistant" && m.content === "earlier"), "coach turns map to assistant");
    assert.equal(body.personaMode, undefined, "no invented persona mode is sent");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("aiChatSend goes sidecar-first after a sidecar probe and normalizes its protocol", async () => {
  const originalFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    seen.push(target);
    if (target.startsWith("http://127.0.0.1:8000/api/ai/chat")) {
      return { ok: true, json: async () => ({ status: "ok", reply: { reply: "sidecar reply", evidenceBasis: "Grounded in Replay · x.replay", nextStep: { label: "Open the Replay Data Player", target: "watch" } } }) };
    }
    throw new TypeError(`unexpected fetch: ${target}`);
  };
  try {
    const { aiChatSend } = await import(BRIDGE.href);
    const result = await aiChatSend({ message: "m", history: [], context: {} }, { online: true, source: "python-sidecar" });
    assert.equal(result.ok, true);
    assert.equal(result.route, "python-sidecar");
    assert.equal(result.reply, "sidecar reply");
    assert.equal(result.evidence, "Grounded in Replay · x.replay");
    assert.equal(result.next.target, "watch");
    assert.equal(seen.filter((t) => t === "/api/ai/chat").length, 0, "the node route is not called when the sidecar answers");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("aiChatSend falls across to the node route when the probed sidecar fails", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    if (target.startsWith("http://127.0.0.1:8000")) throw new TypeError("sidecar died between probe and send");
    if (target === "/api/ai/chat") {
      return { ok: true, json: async () => ({ status: "ok", reply: "node caught it", model: "m2" }) };
    }
    throw new TypeError(`unexpected fetch: ${target}`);
  };
  try {
    const { aiChatSend } = await import(BRIDGE.href);
    const result = await aiChatSend({ message: "m", history: [], context: {} }, { online: true, source: "python-sidecar" });
    assert.equal(result.ok, true);
    assert.equal(result.route, "node-server");
    assert.equal(result.reply, "node caught it");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("aiChatSend surfaces guardrail rejections instead of rewriting them", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).startsWith("http://127.0.0.1:8000")) throw new TypeError("sidecar down");
    if (String(url) === "/api/ai/chat") return { ok: true, json: async () => ({ status: "invalid", errors: ["reply exceeded the length limit"] }) };
    throw new TypeError(`unexpected fetch: ${url}`);
  };
  try {
    const { aiChatSend } = await import(BRIDGE.href);
    const result = await aiChatSend({ message: "m", history: [], context: {} }, { online: true, source: "node-server" });
    assert.equal(result.ok, false);
    assert.equal(result.rejected, true);
    assert.deepEqual(result.reasons, ["reply exceeded the length limit"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("aiChatSend returns route none (offline) when every route fails", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError("everything is down"); };
  try {
    const { aiChatSend } = await import(BRIDGE.href);
    const result = await aiChatSend({ message: "m", history: [], context: {} }, { online: true, source: "node-server" });
    assert.deepEqual(result, { ok: false, rejected: false, reasons: [], reply: null, model: null, route: "none" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("CSP allows the ephemeral desktop sidecar port and the window opens at 1366x768", () => {
  const server = readFileSync(new URL("../server.mjs", import.meta.url), "utf8");
  const conf = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
  assert.match(server, /connect-src 'self' http:\/\/127\.0\.0\.1:\* http:\/\/localhost:\*/);
  assert.equal(conf.app.security.csp.includes("http://127.0.0.1:*"), true, "desktop CSP must accept the ephemeral sidecar port");
  const win = conf.app.windows[0];
  assert.equal(win.width, 1366);
  assert.equal(win.height, 768);
  assert.equal(conf.app.withGlobalTauri, true, "the Tauri invoke bridge must be enabled for the sidecar handshake");
});

test("bridge resolves the sidecar base from the desktop shell instead of a hardcoded port", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.window = { __FORGE_SIDECAR_BASE__: "http://127.0.0.1:9321" };
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    return { ok: true, json: async () => ({ status: "unconfigured" }) };
  };
  try {
    const bridge = await import(BRIDGE.href);
    assert.equal(bridge.sidecarBase(), "http://127.0.0.1:9321");
    await bridge.probeAiStatus();
    assert.equal(seen.some((url) => url.startsWith("http://127.0.0.1:9321/api/ai/status")), true, "the probe uses the shell-provided base");
    assert.equal(bridge.setSidecarBase("http://evil.example.com"), false, "only loopback bases are accepted");
  } finally {
    delete globalThis.window;
    globalThis.fetch = originalFetch;
  }
});
