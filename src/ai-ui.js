/**
 * Forge AI route client — v12.3.0 "One Coach" redesign.
 *
 * This module is the ONLY browser-side client for the local server's AI
 * endpoints. It never talks to a model directly and never holds credentials:
 * it calls the Forge local server (/api/ai/*). It renders nothing; the
 * unified coach workspace (src/coach-view.js) owns all UI and uses this
 * client for status probes and route calls. If the server is unreachable or
 * has no AI provider, every caller gets an honest state object it can show —
 * the rule-based offline mentor keeps working without any of this.
 *
 * All AI output is labelled as interpretation. Analyst and debrief payloads
 * that the server rejected (fail-closed validation) are surfaced as
 * rejections to the caller, never silently dropped. Chat history stays in
 * memory only and is never saved.
 */

export const AI_STATUS_URL = "/api/ai/status";
export const AI_ANALYST_URL = "/api/ai/analyst";
export const AI_CHAT_URL = "/api/ai/chat";
export const AI_DEBRIEF_URL = "/api/ai/debrief";

export const MAX_HISTORY_TURNS = 12;

/** Honest copy fragments shared by the coach view and its tests. */
export const SERVER_UNREACHABLE_LABEL = "SERVER UNREACHABLE";
export const NOT_CONFIGURED_LABEL = "NOT CONFIGURED";
export const INTERPRETATION_NOTE = "AI interpretation — verify against your recorded evidence.";
export const MEMORY_ONLY_NOTE = "Chat history lives in memory only and is never saved.";
export const FAIL_CLOSED_NOTE = "fail-closed validation";

export async function fetchAiStatus() {
  try {
    const response = await fetch(AI_STATUS_URL, { headers: { Accept: "application/json" } });
    const body = response.ok ? await response.json() : { configured: false, detail: `Status endpoint returned HTTP ${response.status}.` };
    return {
      reachable: true,
      configured: body.configured === true || body.status === "configured",
      model: typeof body.model === "string" && body.model ? body.model : null,
      detail: typeof body.detail === "string" ? body.detail : "",
      boundary: typeof body.boundary === "string" ? body.boundary : ""
    };
  } catch {
    return { reachable: false, configured: false, model: null, detail: "", boundary: "" };
  }
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body ?? {})
  });
  let payload = null;
  try { payload = await response.json(); } catch { payload = null; }
  return { ok: response.ok, httpStatus: response.status, payload };
}

/**
 * Chat through the local server. Returns a discriminated result:
 *   { kind: "ok", reply, persona, model, disclaimer }
 *   { kind: "unconfigured", message }
 *   { kind: "invalid", message, errors }   — discarded by fail-closed validation
 *   { kind: "error", message }
 *   { kind: "unreachable", message }
 */
export async function postCoachChat({ messages, bundle, personaMode } = {}) {
  try {
    const { ok, httpStatus, payload } = await postJson(AI_CHAT_URL, {
      messages: (messages ?? []).slice(-MAX_HISTORY_TURNS * 2),
      bundle: bundle ?? {},
      personaMode: typeof personaMode === "string" ? personaMode : undefined
    });
    if (ok && payload?.status === "ok") {
      return { kind: "ok", reply: payload.reply, persona: payload.persona ?? null, model: payload.model ?? null, disclaimer: payload.disclaimer ?? "" };
    }
    if (payload?.status === "unconfigured") return { kind: "unconfigured", message: payload.message ?? "No AI provider is configured on this server." };
    if (payload?.status === "invalid") return { kind: "invalid", message: payload.message ?? "The reply failed validation.", errors: payload.errors ?? [] };
    return { kind: "error", message: payload?.message ?? `The chat request failed (HTTP ${httpStatus}).` };
  } catch {
    return { kind: "unreachable", message: "Could not reach the Forge server. The offline mentor still works." };
  }
}

export async function postAnalystRequest(bundle) {
  try {
    const { ok, httpStatus, payload } = await postJson(AI_ANALYST_URL, bundle ?? {});
    if (ok && payload?.status === "ok") return { kind: "ok", recommendation: payload.recommendation };
    if (payload?.status === "invalid") return { kind: "invalid", message: payload.message ?? "Discarded.", errors: payload.errors ?? [] };
    if (payload?.status === "unconfigured") return { kind: "unconfigured", message: payload.message ?? "No AI provider on this Forge server." };
    return { kind: "error", message: payload?.message ?? `HTTP ${httpStatus}` };
  } catch {
    return { kind: "unreachable", message: "The Forge server did not answer. The rule-based focus stays active." };
  }
}

export async function postDebriefRequest(request) {
  try {
    const { ok, httpStatus, payload } = await postJson(AI_DEBRIEF_URL, request ?? {});
    if (ok && payload?.status === "ok") return { kind: "ok", debrief: payload.debrief };
    if (payload?.status === "invalid") return { kind: "invalid", message: payload.message ?? "Discarded.", errors: payload.errors ?? [] };
    if (payload?.status === "unconfigured") return { kind: "unconfigured", message: payload.message ?? "No AI provider on this Forge server." };
    return { kind: "error", message: payload?.message ?? `HTTP ${httpStatus}` };
  } catch {
    return { kind: "unreachable", message: "The Forge server did not answer." };
  }
}
