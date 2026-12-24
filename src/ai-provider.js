/**
 * Forge AI provider layer — SERVER-SIDE ONLY.
 *
 * This module is imported by server.mjs (and tests). It is NEVER imported by
 * the browser bundle: no credentials, SDK code or model traffic may reach the
 * client. The browser only sees the small JSON API served by server.mjs.
 *
 * Providers, in "auto" priority order:
 *   1. "zsdk"   — the z-ai-web-dev-sdk chat completions client, when the SDK
 *                 is installed next to the Forge server (local dev sandbox).
 *   2. "openai" — any OpenAI-compatible chat/completions endpoint configured
 *                 with FORGE_AI_API_KEY (+ optional FORGE_AI_BASE_URL).
 *   3. "none"   — no provider. Every AI surface must degrade honestly to the
 *                 rule-based coach; nothing may fake an AI answer.
 *
 * The unified chat signature used across providers is:
 *   chat({ messages, temperature, maxTokens, timeoutMs })
 *     -> { ok: true, content, model } | { ok: false, error }
 * It never throws for expected failures; callers branch on `ok`.
 */

import { pathToFileURL } from "node:url";

export const AI_PROVIDER_DEFAULTS = Object.freeze({
  // Canonical model default (v12.2.0). ONE default across Node and Python —
  // keep in sync with backend/provider.py AI_MODEL_DEFAULT; both sides honour
  // FORGE_AI_MODEL as the owner override. Contract: docs/AI_PROVIDER_CONTRACT.md.
  model: "glm-5.3-flash",
  baseUrl: "https://api.z.ai/api/paas/v4",
  timeoutMs: 30_000,
  maxTokens: 900,
  temperature: 0.3,
  chatMaxTokens: 700
});

const PROVIDER_NAMES = new Set(["auto", "zsdk", "openai", "none"]);

function readEnv(env, name, fallback = "") {
  const value = env?.[name];
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

/**
 * ONE key-resolution order across Node and Python (v12.2.0):
 *   1. FORGE_AI_API_KEY — the canonical Forge variable.
 *   2. ZAI_API_KEY      — accepted labelled alias (sidecar heritage), so an
 *                         owner with either variable set gets a working AI
 *                         layer on both engines. Never both required.
 * Python mirror: backend/provider.py ProviderState.api_key — keep in sync;
 * the contract lives in docs/AI_PROVIDER_CONTRACT.md.
 */
export const KEY_RESOLUTION_ORDER = Object.freeze(["FORGE_AI_API_KEY", "ZAI_API_KEY"]);

export function resolveApiKey(env = process.env) {
  const canonical = readEnv(env, "FORGE_AI_API_KEY");
  if (canonical) return { key: canonical, source: "FORGE_AI_API_KEY", alias: false };
  const alias = readEnv(env, "ZAI_API_KEY");
  if (alias) return { key: alias, source: "ZAI_API_KEY", alias: true };
  return { key: "", source: null, alias: false };
}

/**
 * Try to load the z-ai-web-dev-sdk module. Returns the module namespace or
 * null. The SDK is an optional peer: the Forge server works without it.
 */
export async function loadZaiSdk() {
  const explicit = readEnv(process.env, "FORGE_AI_SDK_PATH");
  if (explicit) {
    try {
      const target = explicit.startsWith("/") || /^[A-Za-z]:[\\/]/.test(explicit)
        ? import(pathToFileUrl(explicit))
        : import(explicit);
      const mod = await target;
      const sdk = mod?.default ?? mod;
      return sdk && typeof sdk.create === "function" ? mod : null;
    } catch {
      return null;
    }
  }
  try {
    const mod = await import("z-ai-web-dev-sdk");
    const sdk = mod?.default ?? mod;
    return sdk && typeof sdk.create === "function" ? mod : null;
  } catch {
    return null;
  }
}

function pathToFileUrl(filePath) {
  return pathToFileURL(filePath).href;
}

/**
 * Wrap the z-ai SDK into the unified chat signature. `sdkModule` is the
 * module namespace; tests may inject a fake module instead.
 */
export function createZaiChat(sdkModule, options = {}) {
  const model = options.model ?? AI_PROVIDER_DEFAULTS.model;
  const timeoutMs = options.timeoutMs ?? AI_PROVIDER_DEFAULTS.timeoutMs;
  if (!sdkModule) return null;
  const sdkFactory = sdkModule?.default ?? sdkModule;
  if (!sdkFactory || typeof sdkFactory.create !== "function") return null;
  return async function chat(request = {}) {
    let client;
    try {
      client = await sdkFactory.create();
    } catch (error) {
      return { ok: false, error: `AI SDK initialisation failed: ${error?.message ?? "unknown error"}.` };
    }
    if (!client?.chat?.completions || typeof client.chat.completions.create !== "function") {
      return { ok: false, error: "AI SDK does not expose chat.completions.create." };
    }
    const payload = {
      messages: Array.isArray(request.messages) ? request.messages : [],
      thinking: { type: "disabled" }
    };
    if (Number.isFinite(request.temperature)) payload.temperature = request.temperature;
    if (Number.isFinite(request.maxTokens)) payload.max_tokens = request.maxTokens;
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), request.timeoutMs ?? timeoutMs) : null;
    try {
      const completion = await client.chat.completions.create(payload);
      const content = typeof completion?.choices?.[0]?.message?.content === "string" ? completion.choices[0].message.content.trim() : "";
      if (!content) {
        return { ok: false, error: "AI provider returned an empty completion." };
      }
      return { ok: true, content, model: completion?.model ?? model };
    } catch (error) {
      if (error?.name === "AbortError" || error?.code === "ABORT_ERR") {
        return { ok: false, error: "AI request timed out." };
      }
      return { ok: false, error: `AI request failed: ${error?.message ?? "unknown error"}.` };
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
}

/**
 * Wrap any OpenAI-compatible endpoint into the unified chat signature.
 * `config` needs { key, baseUrl, model }.
 */
export function createOpenAiCompatibleChat(config, fetchImpl = globalThis.fetch) {
  if (!config?.key) return null;
  return async function chat(request = {}) {
    if (typeof fetchImpl !== "function") return { ok: false, error: "No fetch implementation available." };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), request.timeoutMs ?? AI_PROVIDER_DEFAULTS.timeoutMs);
    try {
      const response = await fetchImpl(`${(config.baseUrl ?? AI_PROVIDER_DEFAULTS.baseUrl).replace(/\/+$/, "")}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.key}` },
        body: JSON.stringify({
          model: config.model ?? AI_PROVIDER_DEFAULTS.model,
          temperature: Number.isFinite(request.temperature) ? request.temperature : AI_PROVIDER_DEFAULTS.temperature,
          max_tokens: Number.isFinite(request.maxTokens) ? request.maxTokens : AI_PROVIDER_DEFAULTS.maxTokens,
          messages: Array.isArray(request.messages) ? request.messages : []
        })
      });
      if (!response.ok) return { ok: false, error: `AI endpoint returned HTTP ${response.status}.` };
      const data = await response.json();
      const rawContent = data?.choices?.[0]?.message?.content;
      const content = typeof rawContent === "string" ? rawContent.trim() : "";
      if (!content) {
        return { ok: false, error: "AI provider returned an empty completion." };
      }
      return { ok: true, content, model: data?.model ?? config.model ?? AI_PROVIDER_DEFAULTS.model };
    } catch (error) {
      if (error?.name === "AbortError" || error?.code === "ABORT_ERR") return { ok: false, error: "AI request timed out." };
      return { ok: false, error: `AI request failed: ${error?.message ?? "unknown error"}.` };
    } finally {
      clearTimeout(timer);
    }
  };
}

/**
 * Resolve the active provider from the environment.
 * FORGE_AI_PROVIDER forces a choice ("zsdk" | "openai" | "none" | "auto");
 * with "auto" the local SDK wins (no key egress), then the key-based endpoint.
 * The resolved object never contains the raw key once the chat function is
 * built — only `model`, `provider` and `chat` are exposed to route handlers.
 */
export async function resolveAiProvider(env = process.env, options = {}) {
  const forced = readEnv(env, "FORGE_AI_PROVIDER", "auto").toLowerCase();
  if (!PROVIDER_NAMES.has(forced)) {
    return { provider: "none", model: null, configured: false, chat: null, detail: `Unknown FORGE_AI_PROVIDER "${forced}".` };
  }
  const resolvedKey = resolveApiKey(env);
  const key = resolvedKey.key;
  const keyDetail = resolvedKey.alias
    ? "Key read from ZAI_API_KEY (accepted alias of FORGE_AI_API_KEY)."
    : null;
  const baseUrl = readEnv(env, "FORGE_AI_BASE_URL", AI_PROVIDER_DEFAULTS.baseUrl);
  const model = readEnv(env, "FORGE_AI_MODEL", AI_PROVIDER_DEFAULTS.model);
  const timeoutMs = options.timeoutMs ?? AI_PROVIDER_DEFAULTS.timeoutMs;

  if (forced === "none") {
    return { provider: "none", model: null, configured: false, chat: null, detail: "AI provider disabled by configuration." };
  }
  if (forced === "openai") {
    if (!key) return { provider: "none", model: null, configured: false, chat: null, detail: "FORGE_AI_PROVIDER=openai requires FORGE_AI_API_KEY (or the ZAI_API_KEY alias)." };
    const chat = createOpenAiCompatibleChat({ key, baseUrl, model }, options.fetchImpl);
    return { provider: "openai", model, configured: true, chat, detail: keyDetail ?? "Key-based OpenAI-compatible endpoint." };
  }
  // "auto" (and forced "zsdk"): the local SDK wins when present — no key
  // material leaves the machine — then the key-based endpoint is tried.
  const sdkModule = options.sdkModule !== undefined ? options.sdkModule : await loadZaiSdk();
  const chat = createZaiChat(sdkModule, { model, timeoutMs });
  if (chat) return { provider: "zsdk", model, configured: true, chat, detail: "Local z-ai SDK provider (no key in the app)." };
  if (key) {
    const openaiChat = createOpenAiCompatibleChat({ key, baseUrl, model }, options.fetchImpl);
    if (openaiChat) return { provider: "openai", model, configured: true, chat: openaiChat, detail: keyDetail ?? "Key-based OpenAI-compatible endpoint (SDK not installed)." };
  }
  if (forced === "zsdk") {
    return { provider: "none", model: null, configured: false, chat: null, detail: "FORGE_AI_PROVIDER=zsdk but the z-ai-web-dev-sdk package is not installed next to the server." };
  }
  return { provider: "none", model: null, configured: false, chat: null, detail: "No AI provider available: install z-ai-web-dev-sdk or set FORGE_AI_API_KEY (ZAI_API_KEY is accepted as a labelled alias)." };
}
