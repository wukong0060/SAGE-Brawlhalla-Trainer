/**
 * Forge AI analyst bridge.
 *
 * Optional bridge between the local rule-based Training Director and a
 * chat-completions LLM. The model never talks to the user directly: it must
 * return a recommendation that validates against the shared contract, cite
 * ONLY evidence IDs from the registry the caller supplied, and produce
 * exactly one focus. Anything that fails validation is discarded — the
 * rule-based focus stays active. No key, no call; the product never depends
 * on the bridge being configured.
 */
import { validateRecommendation } from "./contracts.js";

export const ANALYST_PROTOCOL_VERSION = "forge.analyst.v1";
export const ANALYST_DEFAULTS = Object.freeze({
  baseUrl: "https://api.z.ai/api/paas/v4",
  model: "glm-4.6",
  timeoutMs: 30_000,
  maxTokens: 900,
  temperature: 0.2
});

export const ANALYST_SYSTEM_PROMPT = [
  "You are the Forge AI analyst: a personal Brawlhalla coach analyst working on LOCAL, USER-OWNED evidence.",
  "You receive a JSON bundle containing the rule-based Training Director state and an EVIDENCE REGISTRY listing the only evidence IDs that exist in this workspace.",
  "",
  "Return ONE JSON object and nothing else (no markdown fences, no commentary), with exactly this shape:",
  '{',
  '  "schema": "forge.recommendation.v1",',
  '  "id": "analyst-<short-unique>",',
  '  "createdAt": "<ISO-8601>",',
  '  "observation": "<what the registered evidence actually shows>",',
  '  "interpretation": "<a clearly labelled possible explanation>",',
  '  "evidence": [{"id": "<MUST be an ID from the registry>", "kind": "replay|note|stat|simulator|checklist|observation|hypothesis", "label": "<short label>", "timestampMs": null}],',
  '  "confidence": "high|medium|low|insufficient",',
  '  "generalLesson": false,',
  '  "focus": {"statement": "<ONE specific, drillable focus>", "category": "F01|F02|F03|F04|F05|F06|F07|F08|F09|F10|F11|F12|general", "drillRef": null},',
  '  "successCriterion": "<what evidence would show progress>",',
  '  "reviewTrigger": {"kind": "next-sessions|date|manual", "value": 2},',
  '  "source": "analyst",',
  '  "sampleSize": 0',
  '}',
  "",
  "RULES:",
  "1. EXACTLY ONE focus. Never a list, never options, never a weekly plan.",
  "2. Cite ONLY evidence IDs present in the EVIDENCE REGISTRY. If the registry is empty or nothing in it supports a diagnosis, set evidence [] and confidence \"insufficient\" and generalLesson true, and give a general-practice focus.",
  "3. Never invent frame data, winrates, opponent names, patch notes or statistics that are not in the bundle.",
  "4. confidence \"insufficient\" requires empty evidence; cited evidence requires high, medium or low confidence.",
  "5. Tone: direct, restrained, no hype. The user just finished a session.",
  "6. Output raw JSON only."
].join("\n");

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Build the evidence registry from the caller's bundle. The registry is the
 * anti-hallucination boundary: any evidence ID in the model's answer that is
 * not registered here fails validation.
 */
export function buildEvidenceRegistry(bundle) {
  const entries = [];
  const seen = new Set();
  const add = (id, kind, label) => {
    if (typeof id !== "string" || !id || seen.has(id)) return;
    seen.add(id);
    entries.push({ id, kind, label: String(label ?? "").slice(0, 160) });
  };
  for (const report of Array.isArray(bundle?.reports) ? bundle.reports : []) {
    if (isRecord(report) && report.id) add(report.id, "note", report.title || report.label || "Match report");
  }
  for (const snapshot of Array.isArray(bundle?.replaySummaries) ? bundle.replaySummaries : []) {
    if (isRecord(snapshot) && snapshot.id) add(snapshot.id, "replay", snapshot.label || "Replay summary");
  }
  const tendencies = bundle?.tendencies;
  for (const opponent of isRecord(tendencies) && Array.isArray(tendencies.opponents) ? tendencies.opponents : []) {
    for (const observation of Array.isArray(opponent?.observations) ? opponent.observations : []) {
      if (isRecord(observation) && observation.id) add(observation.id, "hypothesis", observation.statement || "Opponent tendency");
    }
  }
  const director = bundle?.director;
  if (isRecord(director) && isRecord(director.focus)) {
    for (const item of Array.isArray(director.focus.evidence) ? director.focus.evidence : []) {
      if (isRecord(item) && item.id) add(item.id, EVIDENCE_KIND(item.kind), item.label);
    }
  }
  return entries;
}

function EVIDENCE_KIND(kind) {
  return ["replay", "note", "stat", "simulator", "checklist", "observation", "hypothesis"].includes(kind) ? kind : "observation";
}

export function buildAnalystUserPrompt(bundle) {
  const registry = buildEvidenceRegistry(bundle);
  const director = isRecord(bundle?.director) ? bundle.director : null;
  const payload = {
    protocol: ANALYST_PROTOCOL_VERSION,
    context: {
      reports: (Array.isArray(bundle?.reports) ? bundle.reports : []).slice(0, 20).map((report) => ({
        id: report.id, title: String(report.title ?? "").slice(0, 160), createdAt: report.createdAt ?? null
      })),
      replaySummaries: (Array.isArray(bundle?.replaySummaries) ? bundle.replaySummaries : []).slice(0, 10),
      tendencies: isRecord(bundle?.tendencies) ? {
        opponents: (Array.isArray(bundle.tendencies.opponents) ? bundle.tendencies.opponents : []).slice(0, 20).map((opponent) => ({
          id: opponent.id, label: opponent.label,
          observations: (Array.isArray(opponent.observations) ? opponent.observations : []).slice(0, 10).map((observation) => ({
            id: observation.id, category: observation.category, status: observation.status, statement: observation.statement,
            supportCount: (Array.isArray(observation.evidence) ? observation.evidence : []).filter((item) => item?.kind === "support").length
          }))
        }))
      } : { opponents: [] }
    },
    ruleBasedSuggestion: director ? { rule: director.rule, focus: director.focus, rationale: director.rationale } : null,
    evidenceRegistry: registry
  };
  return [
    "WORKSPACE BUNDLE (the only data you may reason from):",
    JSON.stringify(payload, null, 2),
    "",
    "Respond with the single JSON recommendation object now."
  ].join("\n");
}

/** Extract the first balanced JSON object from a model response. */
export function extractJsonBlock(text) {
  if (typeof text !== "string") return null;
  const withoutFences = text.replace(/```(?:json)?/gi, "");
  const start = withoutFences.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < withoutFences.length; i++) {
    const char = withoutFences[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(withoutFences.slice(start, i + 1)); }
        catch { return null; }
      }
    }
  }
  return null;
}

/**
 * Validate a raw model response against the contract AND the registry.
 * Fail closed: every error is reported, nothing partial is returned.
 */
export function validateAnalystResponse(text, bundle) {
  const registryIds = new Set(buildEvidenceRegistry(bundle).map((entry) => entry.id));
  const parsed = extractJsonBlock(text);
  if (!parsed) return { ok: false, errors: ["response did not contain a parseable JSON object"] };
  const validated = validateRecommendation(parsed);
  if (!validated.ok) return { ok: false, errors: validated.errors };
  const value = validated.value;
  const errors = [];
  if (value.source !== "analyst") errors.push('analyst response must set source "analyst"');
  for (const item of value.evidence) {
    if (!registryIds.has(item.id)) errors.push(`evidence id "${item.id}" is not in the supplied registry (invented evidence)`);
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, value, errors };
}

function readEnv(env, name, fallback) {
  const value = typeof env?.[name] === "string" && env[name].trim() ? env[name].trim() : fallback;
  return value;
}

export function resolveAnalystEnv(env) {
  // Callers pass their environment explicitly (the server passes process.env;
  // the browser passes nothing, which correctly yields "unconfigured").
  const source = env ?? {};
  const key = readEnv(source, "FORGE_AI_API_KEY", "");
  return {
    configured: Boolean(key),
    key,
    baseUrl: readEnv(source, "FORGE_AI_BASE_URL", ANALYST_DEFAULTS.baseUrl).replace(/\/+$/, ""),
    model: readEnv(source, "FORGE_AI_MODEL", ANALYST_DEFAULTS.model),
    timeoutMs: ANALYST_DEFAULTS.timeoutMs
  };
}

/**
 * Request an analyst recommendation. Returns a status object — never throws
 * for expected conditions (no key, invalid model output, HTTP error).
 *
 * Two transports are supported:
 *  - `options.chat`: the unified provider chat function from ai-provider.js
 *    (used by the Forge server for both the z-ai SDK and key-based endpoints).
 *  - `options.fetchImpl` + `config`: the original direct OpenAI-compatible
 *    HTTP flow (kept for the desktop build and existing tests).
 * The chat transport wins when both are supplied.
 */
export async function requestAnalystRecommendation(bundle, options = {}) {
  const config = options.config ?? resolveAnalystEnv(options.env);
  const chatImpl = typeof options.chat === "function" ? options.chat : null;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (!config.configured && !chatImpl) return { status: "unconfigured", message: "No AI key configured (FORGE_AI_API_KEY). The rule-based focus stays active." };
  if (!chatImpl && typeof fetchImpl !== "function") return { status: "error", message: "No fetch implementation available." };

  const userPrompt = buildAnalystUserPrompt(bundle);
  if (chatImpl) {
    const result = await chatImpl({
      messages: [
        { role: "assistant", content: ANALYST_SYSTEM_PROMPT },
        { role: "user", content: userPrompt }
      ],
      temperature: ANALYST_DEFAULTS.temperature,
      maxTokens: ANALYST_DEFAULTS.maxTokens,
      timeoutMs: config.timeoutMs ?? ANALYST_DEFAULTS.timeoutMs
    });
    if (!result.ok) return { status: "error", message: result.error };
    const validated = validateAnalystResponse(result.content, bundle);
    if (!validated.ok) {
      return { status: "invalid", errors: validated.errors, message: "Analyst response failed contract validation and was discarded." };
    }
    return { status: "ok", recommendation: validated.value };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs ?? ANALYST_DEFAULTS.timeoutMs);
  try {
    const response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${config.key}`
      },
      body: JSON.stringify({
        model: config.model ?? ANALYST_DEFAULTS.model,
        temperature: ANALYST_DEFAULTS.temperature,
        max_tokens: ANALYST_DEFAULTS.maxTokens,
        messages: [
          { role: "system", content: ANALYST_SYSTEM_PROMPT },
          { role: "user", content: userPrompt }
        ]
      })
    });
    if (!response.ok) {
      return { status: "error", message: `LLM endpoint returned HTTP ${response.status}.` };
    }
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    const validated = validateAnalystResponse(typeof content === "string" ? content : "", bundle);
    if (!validated.ok) {
      return { status: "invalid", errors: validated.errors, message: "Analyst response failed contract validation and was discarded." };
    }
    return { status: "ok", recommendation: validated.value };
  } catch (error) {
    if (error?.name === "AbortError") return { status: "error", message: "LLM request timed out." };
    return { status: "error", message: `LLM request failed: ${error?.message ?? "unknown error"}.` };
  } finally {
    clearTimeout(timer);
  }
}
