// SAGE FORGE — bridge between the React 18 R4 layer and the static shell.
// The static app.js exposes `window.ForgeBridge` (read-only surface +
// openView) and dispatches `forge:view-changed`. Everything here fails
// soft: the React layer stays useful even when the bridge is absent.

export function getBridge() {
  return typeof window !== "undefined" ? window.ForgeBridge ?? null : null;
}

export function activeView() {
  return getBridge()?.activeView?.() ?? null;
}

export function openStaticView(view) {
  const bridge = getBridge();
  if (!bridge?.openView?.(view)) return false;
  closeWorkspaceIfOpen();
  return true;
}

export function onForgeEvent(name, handler) {
  if (typeof window === "undefined") return () => {};
  const listener = (event) => handler(event.detail ?? null);
  window.addEventListener(name, listener);
  return () => window.removeEventListener(name, listener);
}

/** The R4 workspace listens for this; the topbar button dispatches it. */
export function openR4Workspace(tab = null) {
  window.dispatchEvent(new CustomEvent("forge:open-r4", { detail: { tab } }));
}

function closeWorkspaceIfOpen() {
  window.dispatchEvent(new CustomEvent("forge:close-r4"));
}

/* ------------------------- AI sidecar client ------------------------- */

// v12.2.0: the sidecar base is resolvable instead of hardcoded. Desktop
// (Tauri) resolves the ephemeral port once via the start_python_sidecar
// command and publishes it on window.__FORGE_SIDECAR_BASE__; the browser
// fallback stays the documented dev port 8000. Either way, probe and send
// use the SAME base — an online badge can never come from a route the send
// path cannot reach.
const DEFAULT_SIDECAR_PORT = 8000;
let resolvedSidecarBase = null;
let sidecarResolution = null;

export function setSidecarBase(base) {
  const value = String(base ?? "").trim();
  if (!/^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(value) && !/^https?:\/\/localhost(:\d+)?$/.test(value)) return false;
  resolvedSidecarBase = value.replace(/\/+$/, "");
  return true;
}

export function sidecarBase() {
  if (resolvedSidecarBase) return resolvedSidecarBase;
  if (typeof window !== "undefined" && typeof window.__FORGE_SIDECAR_BASE__ === "string" && window.__FORGE_SIDECAR_BASE__) {
    setSidecarBase(window.__FORGE_SIDECAR_BASE__);
    if (resolvedSidecarBase) return resolvedSidecarBase;
  }
  return `http://127.0.0.1:${DEFAULT_SIDECAR_PORT}`;
}

/**
 * Desktop wiring (v12.2.0): ask Tauri for the sidecar URL the Rust shell
 * actually started (ephemeral port), exactly once, fail-soft. In the browser
 * there is no __TAURI__ host and the dev-port fallback stands.
 */
export async function resolveSidecarBaseAsync() {
  if (resolvedSidecarBase || sidecarResolution) return sidecarBase();
  sidecarResolution = (async () => {
    try {
      const tauri = typeof window !== "undefined" ? window.__TAURI__ ?? null : null;
      const url = await tauri?.invoke?.("start_python_sidecar");
      if (typeof url === "string" && url) setSidecarBase(url);
    } catch { /* offline desktop: the dev-port probe still runs fail-closed */ }
  })();
  await sidecarResolution;
  return sidecarBase();
}

export async function sidecarFetch(path, options = {}, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${sidecarBase()}${path}`, {
      ...options,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
    });
    const payload = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, payload };
  } catch {
    return { ok: false, status: 0, payload: null };
  } finally {
    clearTimeout(timer);
  }
}

/** Build the badge label from the model the probe actually saw — never a hardcoded name. */
function statusLabel(configured, model) {
  if (!configured) return "OFFLINE RULE COACH";
  const name = typeof model === "string" && model.trim() ? model.trim() : "AI provider";
  return `${name} ONLINE`;
}

/** AI status probe: Python sidecar first, then the Node server, fail-closed.
 *  The result carries the source that answered AND its real model, so the
 *  send path and every label stay consistent with what was actually probed. */
export async function probeAiStatus() {
  await resolveSidecarBaseAsync();
  const sidecar = await sidecarFetch("/api/ai/status", {}, 2500);
  if (sidecar.ok && sidecar.payload?.status) {
    const configured = sidecar.payload.status === "configured";
    return {
      online: configured,
      label: statusLabel(configured, sidecar.payload.model),
      model: configured ? (sidecar.payload.model ?? null) : null,
      source: "python-sidecar",
    };
  }
  try {
    const response = await fetch("/api/ai/status", { signal: AbortSignal.timeout(2500) });
    const payload = await response.json();
    const configured = payload?.status === "configured" || payload?.provider === "z-ai-sdk" || payload?.provider === "key-endpoint";
    return {
      online: Boolean(configured),
      label: statusLabel(Boolean(configured), payload?.model),
      model: configured ? (payload?.model ?? null) : null,
      source: "node-server",
    };
  } catch {
    return { online: false, label: "OFFLINE RULE COACH", model: null, source: "none" };
  }
}

function normalizeSidecarChatPayload(payload) {
  if (payload?.status === "ok" && payload?.reply?.reply) {
    return { ok: true, reply: payload.reply.reply, evidence: payload.reply.evidenceBasis ?? null, next: payload.reply.nextStep ?? null, model: null };
  }
  if (payload?.status === "rejected") {
    return { ok: false, rejected: true, reasons: Array.isArray(payload.reasons) ? payload.reasons : [], reply: null };
  }
  return { ok: false, rejected: false, reasons: [], reply: null };
}

function normalizeNodeChatPayload(payload) {
  if (payload?.status === "ok" && typeof payload?.reply === "string") {
    return { ok: true, reply: payload.reply, evidence: null, next: null, model: payload.model ?? null };
  }
  if (payload?.status === "invalid") {
    return { ok: false, rejected: true, reasons: Array.isArray(payload.errors) ? payload.errors : [payload.message ?? "reply failed validation"], reply: null };
  }
  return { ok: false, rejected: false, reasons: [], reply: null };
}

/**
 * ONE send path for the floating coach (v12.2.0). Routes through the source
 * the status probe found online, and falls back to the other route before
 * giving up — the badge can no longer claim a route the composer cannot use.
 * Both protocols are normalized to one shape; `model` is whatever the
 * answering route reported (never a hardcoded name).
 */
export async function aiChatSend({ message, history = [], context = {} }, status = { source: "none" }, timeoutMs = 20000) {
  const routes = status?.source === "python-sidecar" ? ["sidecar", "node"] : ["node", "sidecar"];
  const bundle = {};
  if (context?.replaySummary && typeof context.replaySummary === "object") bundle.replaySummary = context.replaySummary;
  const cappedHistory = Array.isArray(history) ? history.slice(-12).map((entry) => ({
    role: entry?.role === "coach" ? "assistant" : "user",
    content: String(entry?.text ?? "").slice(0, 2000),
  })).filter((entry) => entry.content && (entry.role === "user" || entry.role === "assistant")) : [];
  const messages = [...cappedHistory, { role: "user", content: String(message ?? "").slice(0, 2000) }];

  for (const route of routes) {
    if (route === "sidecar") {
      const sidecar = await sidecarFetch("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({
          mode: context?.activeView === "watch" || context?.replaySummary ? "analyst" : "tutor",
          message,
          context: { activeView: context?.activeView ?? null, replaySummary: context?.replaySummary ?? null },
        }),
      }, timeoutMs);
      if (sidecar.ok) {
        const result = normalizeSidecarChatPayload(sidecar.payload);
        if (result.ok || result.rejected) return { ...result, route: "python-sidecar" };
      }
      continue; // sidecar unreachable/failed → try the Node route before offline
    }
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, bundle }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const payload = await response.json().catch(() => null);
      if (response.ok) {
        const result = normalizeNodeChatPayload(payload);
        if (result.ok || result.rejected) return { ...result, route: "node-server" };
      }
    } catch { /* Node route unreachable → next route / offline */ }
  }
  return { ok: false, rejected: false, reasons: [], reply: null, model: null, route: "none" };
}

export function replaySummary() {
  return getBridge()?.replaySummary?.() ?? null;
}
