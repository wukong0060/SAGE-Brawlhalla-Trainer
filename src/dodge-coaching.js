/**
 * SAGE FORGE v15.0.0 — Dodge live coaching bridge (customer directive §9).
 *
 * Short, context-sensitive feedback cards for the unified Hattori/AI Coach:
 * predicted dodge direction, repeated habit warnings, wrong-direction
 * corrections, unnecessary-dodge notes, input mismatches, missed punish
 * notes and suggested corrections.
 *
 * Anti-spam design (directive-enforced):
 *  - one active training focus at a time;
 *  - a rate limiter (minimum interval + per-minute cap + per-code cooldown);
 *  - quiet mode and configurable frequency live in the caller's settings;
 *  - during an active match the cards stay short — long explanations are
 *    post-match material (buildPostMatchDodgeDigest), not live spam.
 *
 * The Hattori offline engine stays deterministic: every builder here is
 * pure, and text is composed from the supplied evidence only.
 */

export const DODGE_COACHING_SCHEMA = "forge.dodge-coaching.v1";
export const DODGE_COACHING_SETTINGS_KEY = "forge.dodge-coaching.v1";

export const DODGE_CARD_KINDS = Object.freeze([
  "predicted-direction",
  "habit-repeat",
  "wrong-direction",
  "unnecessary-dodge",
  "input-mismatch",
  "missed-punish",
  "correction-tip"
]);

const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  quietMode: false,
  minIntervalMs: 9000,       // never more often than this during live play
  maxPerMinute: 4,
  cooldownByKindMs: 60000,   // same card kind re-fires at most once a minute
  audio: false
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/**
 * The live coach rate limiter. `nowMs` is injectable for tests.
 */
export function createDodgeCoachLimiter({ settings = {} } = {}) {
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  const fired = [];
  const lastByKind = new Map();
  return {
    settings: cfg,
    updateSettings(patch) {
      Object.assign(cfg, Object.fromEntries(Object.entries(patch ?? {}).filter(([key]) => key in DEFAULT_SETTINGS)));
      return { ...cfg };
    },
    /** Ask to fire one card; returns { allowed, reason } — callers render. */
    admit(kind, nowMs = Date.now()) {
      assert(DODGE_CARD_KINDS.includes(kind), `card kind must be one of: ${DODGE_CARD_KINDS.join(", ")}`);
      if (!cfg.enabled) return { allowed: false, reason: "dodge coaching disabled in settings" };
      if (cfg.quietMode) return { allowed: false, reason: "quiet mode — live cards are held; details go to the post-match digest" };
      const withinLastMinute = fired.filter((timestamp) => nowMs - timestamp < 60000);
      if (withinLastMinute.length >= cfg.maxPerMinute) return { allowed: false, reason: `per-minute cap (${cfg.maxPerMinute}) reached` };
      const lastAny = fired[fired.length - 1];
      if (lastAny !== undefined && nowMs - lastAny < cfg.minIntervalMs) return { allowed: false, reason: `minimum interval ${cfg.minIntervalMs} ms not elapsed` };
      const lastKind = lastByKind.get(kind);
      if (lastKind !== undefined && nowMs - lastKind < cfg.cooldownByKindMs) return { allowed: false, reason: `card kind "${kind}" is cooling down` };
      fired.push(nowMs);
      lastByKind.set(kind, nowMs);
      return { allowed: true };
    },
    stats(nowMs = Date.now()) {
      return { firedLastMinute: fired.filter((timestamp) => nowMs - timestamp < 60000).length, firedTotal: fired.length, settings: { ...cfg } };
    }
  };
}

/**
 * Card builders — every field traces to supplied evidence. Cards are SHORT
 * (live-play contract): headline + one line.
 */
export function buildDodgeCoachCard(kind, payload) {
  assert(DODGE_CARD_KINDS.includes(kind), `card kind must be one of: ${DODGE_CARD_KINDS.join(", ")}`);
  const card = { schema: DODGE_COACHING_SCHEMA, kind, builtAt: new Date().toISOString() };
  switch (kind) {
    case "predicted-direction": {
      const { prediction, context } = payload ?? {};
      assert(prediction?.prediction || prediction?.classification, "predicted-direction needs a profile prediction");
      return Object.freeze({
        ...card,
        headline: `Likely ${prediction.prediction ?? prediction.classification} (${Math.round((prediction.share ?? 0) * 100)}% of ${prediction.sampleCount ?? 0})`,
        line: prediction.confidence === "moderate"
          ? `In ${context ?? "this context"} their habit leans this way — evidence-backed, never certain.`
          : `Thin evidence in ${context ?? "this context"} — treat as a hint only.`,
        evidenceNote: prediction.disclaimer ?? ""
      });
    }
    case "habit-repeat": {
      const { streak, context } = payload ?? {};
      assert(Number.isFinite(streak?.length) && streak.length >= 2, "habit-repeat needs a streak of at least 2");
      return Object.freeze({
        ...card,
        headline: `${streak.classification} × ${streak.length} in a row`,
        line: `Same defensive answer ${streak.length} times in ${context ?? "this set"} — a reader is already punishing it.`
      });
    }
    case "wrong-direction": {
      const { expected, observed } = payload ?? {};
      assert(expected && observed, "wrong-direction needs expected + observed");
      return Object.freeze({
        ...card,
        headline: `You dodged ${observed} — the call was ${expected}`,
        line: "Direction selection drill: call it, then execute the call."
      });
    }
    case "unnecessary-dodge": {
      const { count, windowMs } = payload ?? {};
      assert(Number.isFinite(count) && count >= 1, "unnecessary-dodge needs a count");
      return Object.freeze({
        ...card,
        headline: `${count} dodge${count > 1 ? "s" : ""} with no threat in ${Math.round((windowMs ?? 1200) / 100) / 10}s`,
        line: "Dodge conservation: spend the dodge on real swings only."
      });
    }
    case "input-mismatch": {
      const { diagnosis } = payload ?? {};
      assert(diagnosis?.code, "input-mismatch needs a diagnosis code");
      return Object.freeze({
        ...card,
        headline: `Input check: ${diagnosis.code}`,
        line: diagnosis.explanation ?? "The physical input and the game action disagreed — see the Input Accuracy Lab."
      });
    }
    case "missed-punish": {
      const { windowMs, note } = payload ?? {};
      return Object.freeze({
        ...card,
        headline: "Their dodge ended — window open",
        line: note ?? `A dodge aftermath window (~${Math.round((windowMs ?? 600) / 100) / 10}s) passed without a punish attempt.`
      });
    }
    case "correction-tip": {
      const { tip } = payload ?? {};
      assert(typeof tip === "string" && tip.length >= 4, "correction-tip needs a tip");
      return Object.freeze({ ...card, headline: "One correction for this session", line: tip.slice(0, 140) });
    }
    default:
      return Object.freeze(card);
  }
}

/**
 * Post-match digest: the detailed material the live play withheld. Built
 * from recognition events, profiles and lab stats — pure summary work.
 */
export function buildPostMatchDodgeDigest({
  sessionId,
  events = [],
  profileSummary = null,
  hardReadStats = null,
  reactionStats = null,
  predictionStats = null,
  inputFindings = null
} = {}) {
  const counts = {};
  for (const event of events) counts[event.classification] = (counts[event.classification] ?? 0) + 1;
  const uncertain = events.filter((event) => event.classification === "unknown" || event.verificationState === "unverified");
  const focusCandidates = Object.entries(counts)
    .filter(([classification]) => !["none", "unknown"].includes(classification))
    .sort((a, b) => b[1] - a[1]);
  return {
    schema: "forge.dodge-digest.v1",
    sessionId: sessionId ?? null,
    generatedAt: new Date().toISOString(),
    dodgeCounts: counts,
    uncertainObservations: {
      count: uncertain.length,
      note: "Unknown classifications and unverified events stay uncertain — the digest never promotes them."
    },
    primaryImprovementFocus: focusCandidates.length
      ? {
          classification: focusCandidates[0][0],
          occurrences: focusCandidates[0][1],
          reason: "your most frequent confirmed dodge classification this session",
          evidenceNote: "derived from this session's events only"
        }
      : { note: "no confirmed dodge events — nothing to focus on yet" },
    opponentReading: profileSummary ?? { note: "no opponent profile in this session" },
    hardReads: hardReadStats ?? { note: "no hard reads recorded" },
    reaction: reactionStats ?? { note: "no reaction lab data" },
    prediction: predictionStats ?? { note: "no prediction lab data" },
    inputFindings: inputFindings ?? { note: "no input-accuracy findings" },
    evidenceNote: "Every line here is derived from recorded session evidence; interpretation is kept separate from the raw counts."
  };
}
