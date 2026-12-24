/**
 * Pure request handlers for the Forge AI endpoints. server.mjs wires these
 * to HTTP; keeping them pure makes the fail-closed behaviour unit-testable.
 *
 * Every handler returns { httpStatus, payload } and never throws for
 * expected conditions. No handler ever echoes credentials.
 */

import { requestAnalystRecommendation } from "./analyst-bridge.js";
import {
  COACH_CHAT_SYSTEM_PROMPT, COACH_CHAT_PERSONA_ID, DEBRIEF_SYSTEM_PROMPT,
  buildCoachChatMessages, normalizeChatHistory, normalizePersonaMode, validateChatReply,
  buildDebriefBundle, buildDebriefUserPrompt, validateDebriefResponse
} from "./ai-coach.js";

export const AI_CHAT_MAX_TOKENS = 700;
export const AI_CHAT_TEMPERATURE = 0.4;
export const AI_DEBRIEF_TEMPERATURE = 0.2;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function aiStatusPayload(provider) {
  return {
    status: provider?.configured ? "configured" : "unconfigured",
    configured: Boolean(provider?.configured),
    provider: provider?.provider ?? "none",
    model: provider?.configured ? provider.model : null,
    detail: provider?.detail ?? "No AI provider available.",
    boundary: "AI replies are interpretations generated from your local bundle. Analyst and debrief output that fails evidence validation is discarded; nothing is written to your evidence stores automatically."
  };
}

export async function handleAiStatus(_body, { provider } = {}) {
  return { httpStatus: provider?.configured ? 200 : 200, payload: aiStatusPayload(provider) };
}

export async function handleAiAnalyst(body, { provider } = {}) {
  if (!provider?.configured || typeof provider.chat !== "function") {
    return {
      httpStatus: 501,
      payload: { status: "unconfigured", message: "No AI provider on this Forge server. The rule-based Training Director focus stays active." }
    };
  }
  if (!isRecord(body)) {
    return { httpStatus: 400, payload: { status: "error", message: "Analyst bundle must be a JSON object." } };
  }
  const result = await requestAnalystRecommendation(body, { chat: provider.chat, model: provider.model });
  if (result.status === "ok") return { httpStatus: 200, payload: result };
  if (result.status === "invalid") return { httpStatus: 422, payload: result };
  if (result.status === "unconfigured") return { httpStatus: 501, payload: result };
  return { httpStatus: 502, payload: result };
}

export async function handleAiChat(body, { provider } = {}) {
  if (!provider?.configured || typeof provider.chat !== "function") {
    return {
      httpStatus: 501,
      payload: { status: "unconfigured", message: "No AI provider on this Forge server. The rule-based coach surfaces stay active." }
    };
  }
  if (!isRecord(body)) {
    return { httpStatus: 400, payload: { status: "error", message: "Chat request must be a JSON object." } };
  }
  const persona = normalizePersonaMode(body.personaMode);
  if (!persona.ok) {
    return { httpStatus: 422, payload: { status: "invalid", message: persona.error } };
  }
  const history = normalizeChatHistory(Array.isArray(body.messages) ? body.messages : []);
  if (!history.ok) return { httpStatus: 422, payload: { status: "invalid", message: history.error } };
  let bundle = body.bundle;
  if (bundle !== undefined && !isRecord(bundle)) {
    return { httpStatus: 422, payload: { status: "invalid", message: "Chat bundle must be a JSON object when supplied." } };
  }
  void COACH_CHAT_SYSTEM_PROMPT; // re-exported for tests; the persona-wired builder owns the prompt
  const messages = buildCoachChatMessages(history.messages, bundle ?? {}, { personaMode: persona.mode });
  const result = await provider.chat({
    messages,
    temperature: AI_CHAT_TEMPERATURE,
    maxTokens: AI_CHAT_MAX_TOKENS,
    timeoutMs: 30_000
  });
  if (!result.ok) {
    return { httpStatus: 502, payload: { status: "error", message: result.error } };
  }
  const validated = validateChatReply(result.content);
  if (!validated.ok) {
    return { httpStatus: 422, payload: { status: "invalid", errors: validated.errors, message: "Chat reply failed validation and was discarded." } };
  }
  return {
    httpStatus: 200,
    payload: {
      status: "ok",
      reply: validated.value,
      persona: { id: COACH_CHAT_PERSONA_ID, mode: persona.mode },
      model: result.model ?? provider.model,
      protocol: "forge.coach-chat.v1",
      disclaimer: "AI interpretation grounded in the workspace bundle you sent. Verify against your own recorded evidence."
    }
  };
}

export async function handleAiDebrief(body, { provider } = {}) {
  if (!provider?.configured || typeof provider.chat !== "function") {
    return {
      httpStatus: 501,
      payload: { status: "unconfigured", message: "No AI provider on this Forge server. The rule-based replay insights stay active." }
    };
  }
  if (!isRecord(body)) {
    return { httpStatus: 400, payload: { status: "error", message: "Debrief request must be a JSON object." } };
  }
  let bundle;
  try {
    bundle = buildDebriefBundle(body);
  } catch (error) {
    return { httpStatus: 422, payload: { status: "invalid", message: error.message } };
  }
  const messages = [
    { role: "assistant", content: DEBRIEF_SYSTEM_PROMPT },
    { role: "user", content: buildDebriefUserPrompt(bundle) }
  ];
  const result = await provider.chat({ messages, temperature: AI_DEBRIEF_TEMPERATURE, maxTokens: 900, timeoutMs: 30_000 });
  if (!result.ok) return { httpStatus: 502, payload: { status: "error", message: result.error } };
  const validated = validateDebriefResponse(result.content, bundle);
  if (!validated.ok) {
    return { httpStatus: 422, payload: { status: "invalid", errors: validated.errors, message: "Debrief failed evidence validation and was discarded." } };
  }
  return {
    httpStatus: 200,
    payload: {
      status: "ok",
      debrief: validated.value,
      model: result.model ?? provider.model,
      disclaimer: "Generated from the verified import facts and your own annotations. Interpretations must still be checked against the data."
    }
  };
}
