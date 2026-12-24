/**
 * Forge AI coach surfaces: conversational Coach Chat and the Replay Debrief.
 *
 * Both surfaces reuse the analyst bridge's evidence-registry discipline:
 * the caller supplies the ONLY evidence IDs that exist, model output that
 * cites anything else fails validation and is discarded. Chat replies are
 * plain interpretive text — they are ALWAYS labelled as interpretation in
 * the UI and are never written into evidence stores as facts.
 */

import { buildEvidenceRegistry, extractJsonBlock } from "./analyst-bridge.js";
import {
  DEFAULT_PERSONALITY_MODE, PERSONALITY_MODES, isPersonalityMode, personaSystemPromptExtension
} from "./companion/personality.js";

export const AI_COACH_PROTOCOL_VERSION = "forge.coach-chat.v1";
export const AI_DEBRIEF_PROTOCOL_VERSION = "forge.debrief.v1";
export const COACH_CHAT_PERSONA_ID = "hattori";

export const COACH_CHAT_LIMITS = Object.freeze({
  maxTurns: 12,
  maxMessageChars: 2000,
  maxReplyChars: 6000,
  maxContextChars: 14000
});

export const COACH_CHAT_SYSTEM_PROMPT = [
  "You speak as Hattori, FORGE's Brawlhalla development coach persona — the same persona the player talks to offline through the Hattori Companion — now answering as the optional AI layer about THEIR OWN locally recorded evidence.",
  "You receive a workspace context block: the active focus, session counts, replay import facts and an EVIDENCE REGISTRY of the only evidence IDs that exist in this workspace.",
  "",
  "RULES:",
  "1. Ground every claim in the context block or the knowledge library. If the workspace has little or no data, say so plainly and suggest what to record next.",
  "2. Never invent frame data, damage numbers, winrates, opponent names, patch notes or statistics that are not in the context block.",
  "3. Replay data is input-state data only: timestamps and recorded input flags. Never claim to see positions, hitboxes, damage or confirmed hits. Say \"recorded input flags\", not \"attacks landed\".",
  "4. When you refer to stored evidence, name it by its registry ID (e.g. [tend-9], [replay-3]). If you cannot support a point with registered evidence, label it clearly as a hypothesis to test.",
  "5. Exactly one next action at the end of each reply: ONE drill, check or review step. Never a weekly plan.",
  "6. Tone: direct, calm, no hype, no emojis. Keep replies under 220 words.",
  "7. You are an interpretation layer, not a source of truth. The player's own recorded evidence outranks you."
].join("\n");

export const DEBRIEF_SYSTEM_PROMPT = [
  "You are the Forge debrief writer. You turn one locally imported Brawlhalla replay's IMPORT FACTS into a short structured debrief.",
  "You receive import diagnostics (format, checksum, participants, input-sample counts, recorded KO markers), the player's own annotations and clips, plus an EVIDENCE REGISTRY of the only evidence IDs that exist.",
  "",
  "Return ONE JSON object and nothing else (no markdown fences, no commentary), with exactly this shape:",
  "{",
  '  "schema": "forge.debrief.v1",',
  '  "id": "debrief-<short-unique>",',
  '  "createdAt": "<ISO-8601>",',
  '  "headline": "<one sentence, what this replay can and cannot show>",',
  '  "observations": [{"statement": "<what the recorded data actually shows>", "evidenceIds": ["<registry IDs only>"], "kind": "recorded|interpretation"}],',
  '  "hypotheses": [{"statement": "<a testable explanation>", "test": "<how the player can check it next session"}],',
  '  "nextCheck": "<ONE thing to verify in the next session>",',
  '  "confidence": "high|medium|low|insufficient",',
  '  "boundariesAcknowledged": true',
  "}",
  "",
  "RULES:",
  "1. 1 to 4 observations, 1 to 3 hypotheses. Every observation kind is either \"recorded\" (directly from import facts) or \"interpretation\" (your reading).",
  "2. evidenceIds MUST be IDs from the EVIDENCE REGISTRY. Inventing an ID invalidates the whole debrief.",
  "3. Input data is input-state data: never claim positions, hitboxes, damage, reaction time or confirmed hits.",
  "4. If the replay has few samples or no annotations, set confidence \"insufficient\" or \"low\" and say what is missing.",
  "5. Tone: direct, restrained, no hype. Output raw JSON only."
].join("\n");

/**
 * Validate the persona mode requested by the LLM dock. Absent/empty falls
 * back to the companion's default mode; an unknown non-empty string fails
 * closed so a client bug cannot silently change the coach's voice.
 */
export function normalizePersonaMode(mode) {
  if (mode === undefined || mode === null || mode === "") {
    return { ok: true, mode: DEFAULT_PERSONALITY_MODE, fallback: true };
  }
  if (typeof mode !== "string") {
    return { ok: false, error: "personaMode must be a string when supplied." };
  }
  if (!isPersonalityMode(mode)) {
    return { ok: false, error: `Unknown persona mode "${mode}". Supported: ${Object.keys(PERSONALITY_MODES).join(", ")}.` };
  }
  return { ok: true, mode, fallback: false };
}

/**
 * The server-side system prompt for the LLM dock. v12.1.0 wires the Hattori
 * persona's own prompt extension (companion/personality.js) in front of the
 * evidence rules, so the offline Companion and this AI layer share one voice,
 * one honesty contract and the selected personality mode.
 */
export function buildCoachChatSystemPrompt(personaMode = DEFAULT_PERSONALITY_MODE) {
  const mode = isPersonalityMode(personaMode) ? personaMode : DEFAULT_PERSONALITY_MODE;
  return [
    personaSystemPromptExtension(mode),
    "",
    "Layer note: the offline Hattori Companion and this AI layer are one coach with two engines. Keep one voice: cite sources, one next action, no invented numbers, evidence outranks the persona.",
    COACH_CHAT_SYSTEM_PROMPT
  ].join("\n");
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Validate and normalise a chat history sent by the browser. Fails closed on
 * anything oversized, malformed or role-forged.
 */
export function normalizeChatHistory(messages) {
  if (!Array.isArray(messages)) return { ok: false, error: "Chat history must be an array of messages." };
  if (messages.length > COACH_CHAT_LIMITS.maxTurns * 2) {
    return { ok: false, error: `Chat history exceeds ${COACH_CHAT_LIMITS.maxTurns} turns.` };
  }
  const clean = [];
  for (const raw of messages) {
    if (!isRecord(raw)) return { ok: false, error: "Chat history contains a non-object message." };
    if (raw.role !== "user" && raw.role !== "assistant") {
      return { ok: false, error: 'Chat messages may only use roles "user" and "assistant".' };
    }
    if (typeof raw.content !== "string" || !raw.content.trim()) {
      return { ok: false, error: "Chat message content must be a non-empty string." };
    }
    if (raw.content.length > COACH_CHAT_LIMITS.maxMessageChars) {
      return { ok: false, error: `Chat message exceeds ${COACH_CHAT_LIMITS.maxMessageChars} characters.` };
    }
    clean.push({ role: raw.role, content: raw.content.trim() });
  }
  if (!clean.length || clean[clean.length - 1].role !== "user") {
    return { ok: false, error: "Chat history must end with a user message." };
  }
  return { ok: true, messages: clean };
}

/**
 * Build the compact workspace context injected into every coach-chat request.
 * Everything here comes from the caller's local stores — nothing invented.
 */
export function buildCoachChatContext(bundle) {
  const parts = [];
  const director = isRecord(bundle?.director) ? bundle.director : null;
  if (director) {
    const focus = isRecord(director.focus) ? director.focus : {};
    const focusStatement = isRecord(focus.focus) ? focus.focus.statement : null;
    parts.push(`ACTIVE FOCUS RULE: ${String(director.rule ?? "unknown")}`);
    parts.push(`CURRENT FOCUS: ${String(focusStatement ?? focus.observation ?? "none")}`.slice(0, 400));
    if (director.rationale) parts.push(`FOCUS RATIONALE: ${String(director.rationale).slice(0, 400)}`);
  }
  const progress = isRecord(bundle?.progress) ? bundle.progress : null;
  if (progress) {
    parts.push(`PRACTICE SESSIONS LOGGED: ${Number(progress.sessionCount ?? 0)}`);
    parts.push(`TOTAL PRACTICE MINUTES: ${Number(progress.totalMinutes ?? 0)}`);
    parts.push(`CURRENT STREAK DAYS: ${Number(progress.currentStreak ?? 0)}`);
  }
  const replay = isRecord(bundle?.replaySummary) ? bundle.replaySummary : null;
  if (replay) {
    parts.push(`LOADED REPLAY: ${String(replay.label ?? replay.id ?? "unnamed")}`.slice(0, 200));
    if (Number.isFinite(replay.participantCount)) parts.push(`REPLAY PARTICIPANTS: ${replay.participantCount}`);
    if (Number.isFinite(replay.inputSampleCount)) parts.push(`REPLAY INPUT SAMPLES: ${replay.inputSampleCount}`);
    if (Number.isFinite(replay.deathEventCount)) parts.push(`RECORDED KO MARKERS: ${replay.deathEventCount}`);
    if (replay.checksumValid === true) parts.push("REPLAY CHECKSUM: verified against stored value");
    if (Number.isFinite(replay.viewerDurationMs)) parts.push(`REPLAY DURATION MS: ${replay.viewerDurationMs}`);
  }
  const reports = Array.isArray(bundle?.reports) ? bundle.reports.slice(0, 8) : [];
  if (reports.length) {
    parts.push(`RECENT MATCH REPORTS: ${reports.map((report) => String(report?.title ?? report?.id ?? "untitled").slice(0, 80)).join(" | ")}`);
  }
  const annotations = Array.isArray(bundle?.annotations) ? bundle.annotations.slice(0, 8) : [];
  if (annotations.length) {
    parts.push(`PLAYER ANNOTATIONS (user-authored): ${annotations.map((item) => `${String(item?.tag ?? "note")}@${Number(item?.timestampMs ?? 0)}ms ${String(item?.note ?? "").slice(0, 120)}`.trim().slice(0, 170)).join(" | ")}`);
  }
  const registry = buildEvidenceRegistry({
    reports: bundle?.reports,
    replaySummaries: bundle?.replaySummaries ? [bundle.replaySummary].filter(isRecord) : [],
    tendencies: bundle?.tendencies,
    director: bundle?.director
  });
  let context = parts.join("\n");
  if (context.length > COACH_CHAT_LIMITS.maxContextChars) context = context.slice(0, COACH_CHAT_LIMITS.maxContextChars);
  return {
    text: context || "The workspace is empty: no focus, sessions or replays recorded yet.",
    evidenceRegistry: registry
  };
}

/** Build the full message list for a coach-chat completion request. */
export function buildCoachChatMessages(history, bundle, options = {}) {
  const persona = normalizePersonaMode(options?.personaMode);
  const personaMode = persona.ok ? persona.mode : DEFAULT_PERSONALITY_MODE;
  const context = buildCoachChatContext(bundle);
  const registryLines = context.evidenceRegistry.length
    ? context.evidenceRegistry.map((entry) => `- ${entry.id} (${entry.kind}): ${entry.label}`).join("\n")
    : "- (no registered evidence yet)";
  return [
    { role: "assistant", content: buildCoachChatSystemPrompt(personaMode) },
    {
      role: "user",
      content: [
        "WORKSPACE CONTEXT (the only data you may reason from):",
        context.text,
        "",
        "EVIDENCE REGISTRY (the only citable IDs):",
        registryLines,
        "",
        `PERSONA MODE: ${personaMode}`,
        "",
        "Answer the player's latest message now."
      ].join("\n")
    },
    ...history
  ];
}

/** Sanity-validate a chat reply before it is shown. */
export function validateChatReply(text) {
  if (typeof text !== "string" || !text.trim()) return { ok: false, errors: ["chat reply was empty"] };
  if (text.length > COACH_CHAT_LIMITS.maxReplyChars) return { ok: false, errors: ["chat reply exceeded the length limit"] };
  return { ok: true, value: text.trim() };
}

/**
 * Build the debrief bundle from the replay studio's local artefacts.
 * Fails when import diagnostics are missing — a debrief without verified
 * import facts is exactly the fabrication this module exists to prevent.
 */
export function buildDebriefBundle(input = {}) {
  const diagnostics = input.diagnostics;
  if (!isRecord(diagnostics) || !Array.isArray(diagnostics.participants)) {
    throw new Error("A debrief needs the replay's verified import diagnostics.");
  }
  const registry = buildEvidenceRegistry({
    reports: Array.isArray(input.reports) ? input.reports : [],
    replaySummaries: [input.replaySummary].filter(isRecord),
    tendencies: input.tendencies,
    director: input.director
  });
  return {
    replaySummary: isRecord(input.replaySummary) ? input.replaySummary : null,
    reports: Array.isArray(input.reports) ? input.reports : [],
    tendencies: input.tendencies,
    director: isRecord(input.director) ? input.director : null,
    debriefFacts: {
      filename: String(diagnostics.filename ?? "unknown"),
      formatVersion: diagnostics.formatVersion ?? null,
      checksumValid: diagnostics.checksumValid ?? null,
      participantCount: diagnostics.participantCount ?? null,
      inputSampleCount: diagnostics.inputSampleCount ?? null,
      deathEventCount: diagnostics.deathEventCount ?? null,
      viewerDurationMs: diagnostics.viewerDurationMs ?? null,
      warnings: Array.isArray(diagnostics.warnings) ? diagnostics.warnings.slice(0, 6) : [],
      annotations: (Array.isArray(input.annotations) ? input.annotations : []).slice(0, 10).map((item) => ({
        timestampMs: item?.timestampMs ?? null, tag: String(item?.tag ?? "note").slice(0, 40), note: String(item?.note ?? "").slice(0, 200)
      })),
      clips: (Array.isArray(input.clips) ? input.clips : []).slice(0, 6).map((item) => ({
        label: String(item?.label ?? "clip").slice(0, 80), startMs: item?.startMs ?? null, endMs: item?.endMs ?? null
      }))
    },
    evidenceRegistry: registry
  };
}

export function buildDebriefUserPrompt(bundle) {
  return [
    "REPLAY IMPORT FACTS (verified locally):",
    JSON.stringify({ facts: bundle.debriefFacts, workspace: { directorFocus: bundle.director?.focus ?? null, reports: bundle.reports.slice(0, 6).map((report) => ({ id: report?.id, title: String(report?.title ?? "").slice(0, 120) })) } }, null, 2),
    "",
    "EVIDENCE REGISTRY (the only citable IDs):",
    bundle.evidenceRegistry.length ? bundle.evidenceRegistry.map((entry) => `- ${entry.id} (${entry.kind}): ${entry.label}`).join("\n") : "- (no registered evidence yet)",
    "",
    "Return the single debrief JSON object now."
  ].join("\n");
}

const DEBRIEF_OBSERVATION_KINDS = new Set(["recorded", "interpretation"]);
const DEBRIEF_CONFIDENCE = new Set(["high", "medium", "low", "insufficient"]);

function cleanStatement(value, max = 400) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

/**
 * Validate a raw debrief model response against the contract AND the
 * evidence registry. Fail closed: any error discards the whole debrief.
 */
export function validateDebriefResponse(text, bundle) {
  const registryIds = new Set((bundle?.evidenceRegistry ?? []).map((entry) => entry.id));
  const parsed = extractJsonBlock(text);
  if (!parsed) return { ok: false, errors: ["response did not contain a parseable JSON object"] };
  const errors = [];
  if (parsed.schema !== "forge.debrief.v1") errors.push('schema must be "forge.debrief.v1"');
  if (typeof parsed.id !== "string" || !parsed.id.trim()) errors.push("id is required");
  if (typeof parsed.headline !== "string" || !parsed.headline.trim()) errors.push("headline is required");
  if (parsed.boundariesAcknowledged !== true) errors.push("boundariesAcknowledged must be true");
  if (!DEBRIEF_CONFIDENCE.has(parsed.confidence)) errors.push('confidence must be high|medium|low|insufficient');

  const observations = Array.isArray(parsed.observations) ? parsed.observations : [];
  if (observations.length < 1 || observations.length > 4) errors.push("observations must contain 1-4 items");
  for (const item of observations) {
    if (!isRecord(item) || !cleanStatement(item.statement)) { errors.push("every observation needs a statement"); break; }
    if (!DEBRIEF_OBSERVATION_KINDS.has(item.kind)) { errors.push('observation kind must be "recorded" or "interpretation"'); break; }
    const ids = Array.isArray(item.evidenceIds) ? item.evidenceIds : [];
    for (const id of ids) {
      if (!registryIds.has(id)) { errors.push(`evidence id "${id}" is not in the supplied registry (invented evidence)`); break; }
    }
  }

  const hypotheses = Array.isArray(parsed.hypotheses) ? parsed.hypotheses : [];
  if (hypotheses.length < 1 || hypotheses.length > 3) errors.push("hypotheses must contain 1-3 items");
  for (const item of hypotheses) {
    if (!isRecord(item) || !cleanStatement(item.statement) || !cleanStatement(item.test, 300)) {
      errors.push("every hypothesis needs a statement and a test"); break;
    }
  }

  if (!cleanStatement(parsed.nextCheck, 300)) errors.push("nextCheck is required");
  if (errors.length) return { ok: false, errors };

  const createdAt = typeof parsed.createdAt === "string" && !Number.isNaN(Date.parse(parsed.createdAt))
    ? parsed.createdAt
    : new Date().toISOString();
  return {
    ok: true,
    value: {
      schema: "forge.debrief.v1",
      id: parsed.id.trim().slice(0, 80),
      createdAt,
      headline: parsed.headline.trim().slice(0, 400),
      observations: observations.map((item) => ({
        statement: item.statement.trim().slice(0, 400),
        kind: item.kind,
        evidenceIds: (Array.isArray(item.evidenceIds) ? item.evidenceIds : []).filter((id) => registryIds.has(id))
      })),
      hypotheses: hypotheses.map((item) => ({ statement: item.statement.trim().slice(0, 400), test: item.test.trim().slice(0, 300) })),
      nextCheck: parsed.nextCheck.trim().slice(0, 300),
      confidence: parsed.confidence,
      boundariesAcknowledged: true
    },
    errors
  };
}
