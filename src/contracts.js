/**
 * Shared evidence and recommendation contracts (P2 of the Forge master spec).
 *
 * Every cross-module record — evidence references, coach recommendations,
 * focus-lifecycle entries — validates against these schemas before it may be
 * stored or displayed. Validation fails closed: an invalid record never
 * becomes data. Exactly one focus is a structural property of the
 * recommendation contract, not a convention.
 */

export const CONTRACTS_VERSION = "forge.contracts.v1";

export const RECOMMENDATION_SCHEMA = "forge.recommendation.v1";
export const FOCUS_RECORD_SCHEMA = "forge.focus-record.v1";

export const FOUNDATION_IDS = Object.freeze([
  "F01", "F02", "F03", "F04", "F05", "F06", "F07", "F08", "F09", "F10", "F11", "F12"
]);

export const RECOMMENDATION_CATEGORIES = Object.freeze([...FOUNDATION_IDS, "general"]);

export const CONFIDENCE_LEVELS = Object.freeze(["high", "medium", "low", "insufficient"]);

export const EVIDENCE_KINDS = Object.freeze([
  "replay", "note", "stat", "simulator", "checklist", "observation", "hypothesis"
]);

export const RECOMMENDATION_SOURCES = Object.freeze(["rule", "analyst", "user"]);

export const REVIEW_TRIGGER_KINDS = Object.freeze(["next-sessions", "date", "manual"]);

export const FOCUS_STATUSES = Object.freeze(["proposed", "active", "worked", "avoided", "resolved", "dropped"]);

const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function safeText(value, max = 600) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max)
    : "";
}

function safeIsoDate(value) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return null;
  return new Date(value).toISOString();
}

/**
 * Validate one evidence reference. Evidence is the unit of accountability:
 * a recommendation may only cite IDs that exist in a workspace store, and
 * callers that bridge external output (the AI analyst) must check the ID
 * against the registry they supplied.
 */
export function validateEvidenceRef(value) {
  const errors = [];
  if (!isRecord(value)) return { ok: false, errors: ["evidence entry must be an object"] };
  const id = safeText(value.id, 100);
  if (!id || !ID_PATTERN.test(id)) errors.push("evidence.id must be a non-empty short identifier");
  if (!EVIDENCE_KINDS.includes(value.kind)) errors.push(`evidence.kind must be one of: ${EVIDENCE_KINDS.join(", ")}`);
  const label = safeText(value.label ?? "", 200);
  let timestampMs = null;
  if (value.timestampMs !== null && value.timestampMs !== undefined) {
    const parsed = Number(value.timestampMs);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 14_400_000) errors.push("evidence.timestampMs must be a match-time in milliseconds (0–14,400,000)");
    else timestampMs = Math.round(parsed);
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: { id, kind: value.kind, label, ...(timestampMs !== null ? { timestampMs } : {}) },
    errors
  };
}

/**
 * Validate the coaching recommendation contract (spec §10.1 merged with the
 * analyst contract): Observation → Interpretation → Evidence → Confidence →
 * exactly ONE focus → Success criterion → Review trigger. The focus is a
 * single object, so "a list of tips" cannot validate by construction.
 */
export function validateRecommendation(value) {
  const errors = [];
  if (!isRecord(value)) return { ok: false, errors: ["recommendation must be an object"] };
  if (value.schema !== RECOMMENDATION_SCHEMA) errors.push(`recommendation.schema must be "${RECOMMENDATION_SCHEMA}"`);
  const id = safeText(value.id, 100);
  if (!id || !ID_PATTERN.test(id)) errors.push("recommendation.id must be a non-empty short identifier");
  const createdAt = safeIsoDate(value.createdAt);
  if (!createdAt) errors.push("recommendation.createdAt must be an ISO-8601 date");
  const observation = safeText(value.observation);
  if (!observation) errors.push("recommendation.observation is required");
  const interpretation = safeText(value.interpretation);
  if (!interpretation) errors.push("recommendation.interpretation is required");

  let evidence = [];
  if (!Array.isArray(value.evidence)) errors.push("recommendation.evidence must be an array");
  else {
    evidence = value.evidence.map((item, index) => ({ item, index }));
  }

  if (!CONFIDENCE_LEVELS.includes(value.confidence)) errors.push(`recommendation.confidence must be one of: ${CONFIDENCE_LEVELS.join(", ")}`);
  if (typeof value.generalLesson !== "boolean") errors.push("recommendation.generalLesson must be a boolean");

  // Evidence rules: cited evidence must validate; empty evidence is only
  // allowed for an explicitly labelled general lesson; "insufficient"
  // confidence must not pretend to rest on evidence.
  const validatedEvidence = [];
  if (Array.isArray(value.evidence)) {
    value.evidence.forEach((item, index) => {
      const result = validateEvidenceRef(item);
      if (!result.ok) errors.push(`evidence[${index}]: ${result.errors.join("; ")}`);
      else validatedEvidence.push(result.value);
    });
  }
  if (validatedEvidence.length === 0 && value.generalLesson !== true) {
    errors.push("a recommendation without evidence must set generalLesson to true (explicit general lesson)");
  }
  if (validatedEvidence.length > 0 && value.generalLesson === true) {
    errors.push("generalLesson recommendations must not cite evidence");
  }
  if (value.confidence === "insufficient" && validatedEvidence.length > 0) {
    errors.push('confidence "insufficient" requires empty evidence');
  }
  if (validatedEvidence.length > 0 && value.confidence === "insufficient") {
    errors.push("evidence-backed recommendations need high, medium or low confidence");
  }

  // The one-focus rule, enforced structurally.
  const focus = value.focus;
  if (!isRecord(focus)) {
    errors.push("recommendation.focus must be a single object (exactly one focus)");
  } else {
    if (typeof focus.statement !== "string") errors.push("focus.statement must be a string holding exactly one focus");
    const statement = safeText(focus.statement, 400);
    if (!statement) errors.push("focus.statement is required");
    if (!RECOMMENDATION_CATEGORIES.includes(focus.category)) errors.push(`focus.category must be a foundation ID (F01–F12) or "general"`);
    if (focus.drillRef !== undefined && focus.drillRef !== null && safeText(focus.drillRef, 100) === "") {
      errors.push("focus.drillRef must be null or a short identifier");
    }
  }

  const successCriterion = safeText(value.successCriterion);
  if (!successCriterion) errors.push("recommendation.successCriterion is required");

  const trigger = value.reviewTrigger;
  let cleanTrigger = null;
  if (!isRecord(trigger)) {
    errors.push("recommendation.reviewTrigger must be an object");
  } else if (!REVIEW_TRIGGER_KINDS.includes(trigger.kind)) {
    errors.push(`reviewTrigger.kind must be one of: ${REVIEW_TRIGGER_KINDS.join(", ")}`);
  } else {
    if (trigger.kind === "next-sessions") {
      const sessions = Number(trigger.value);
      if (!Number.isInteger(sessions) || sessions < 1 || sessions > 30) errors.push("reviewTrigger.value must be a session count between 1 and 30");
      else cleanTrigger = { kind: "next-sessions", value: sessions };
    } else if (trigger.kind === "date") {
      const date = safeIsoDate(trigger.value);
      if (!date) errors.push("reviewTrigger.value must be an ISO-8601 date for kind \"date\"");
      else cleanTrigger = { kind: "date", value: date };
    } else {
      cleanTrigger = { kind: "manual", value: null };
    }
  }

  if (!RECOMMENDATION_SOURCES.includes(value.source)) errors.push(`recommendation.source must be one of: ${RECOMMENDATION_SOURCES.join(", ")}`);

  let sampleSize = null;
  if (value.sampleSize !== undefined && value.sampleSize !== null) {
    const parsed = Number(value.sampleSize);
    if (!Number.isInteger(parsed) || parsed < 0) errors.push("recommendation.sampleSize must be a non-negative integer");
    else sampleSize = parsed;
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      schema: RECOMMENDATION_SCHEMA,
      id,
      createdAt,
      observation,
      interpretation,
      evidence: validatedEvidence,
      confidence: value.confidence,
      generalLesson: value.generalLesson,
      focus: {
        statement: safeText(focus.statement, 400),
        category: focus.category,
        drillRef: focus.drillRef ? safeText(focus.drillRef, 100) : null
      },
      successCriterion,
      reviewTrigger: cleanTrigger,
      source: value.source,
      ...(sampleSize !== null ? { sampleSize } : {})
    },
    errors
  };
}

/**
 * Validate a focus-lifecycle record: the recommendation plus its state in the
 * ledger (proposed → active → worked/avoided, or dropped). The lifecycle is
 * what turns one-off advice into a coaching loop.
 */
export function validateFocusRecord(value) {
  const errors = [];
  if (!isRecord(value)) return { ok: false, errors: ["focus record must be an object"] };
  if (value.schema !== FOCUS_RECORD_SCHEMA) errors.push(`focus record schema must be "${FOCUS_RECORD_SCHEMA}"`);
  const id = safeText(value.id, 100);
  if (!id || !ID_PATTERN.test(id)) errors.push("focus record id is invalid");
  const proposedAt = safeIsoDate(value.proposedAt);
  if (!proposedAt) errors.push("focus record proposedAt must be an ISO-8601 date");
  const recommendation = validateRecommendation(value.recommendation);
  if (!recommendation.ok) errors.push(...recommendation.errors.map((error) => `recommendation: ${error}`));
  if (!FOCUS_STATUSES.includes(value.status)) errors.push(`focus record status must be one of: ${FOCUS_STATUSES.join(", ")}`);
  let reviewedAt = null;
  if (value.reviewedAt !== null && value.reviewedAt !== undefined) {
    reviewedAt = safeIsoDate(value.reviewedAt);
    if (!reviewedAt) errors.push("focus record reviewedAt must be null or an ISO-8601 date");
  }
  const reviewNote = safeText(value.reviewNote ?? "", 600);
  const terminal = ["worked", "avoided", "resolved", "dropped"];
  if (terminal.includes(value.status) && !reviewedAt) errors.push(`status "${value.status}" requires reviewedAt`);
  if (!terminal.includes(value.status) && reviewedAt) errors.push("reviewedAt requires a terminal status");
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      schema: FOCUS_RECORD_SCHEMA,
      id,
      proposedAt,
      recommendation: recommendation.value,
      status: value.status,
      ...(reviewedAt ? { reviewedAt } : {}),
      reviewNote
    },
    errors
  };
}

export function validateFocusStore(value) {
  const errors = [];
  if (!isRecord(value)) return { ok: false, errors: ["focus store must be an object"] };
  if (value.schema !== "forge.focus-store.v1") errors.push('focus store schema must be "forge.focus-store.v1"');
  let activeFocus = null;
  if (value.activeFocus !== null && value.activeFocus !== undefined) {
    const active = validateFocusRecord(value.activeFocus);
    if (!active.ok) errors.push(...active.errors.map((error) => `activeFocus: ${error}`));
    else if (!["proposed", "active"].includes(active.value.status)) errors.push("activeFocus status must be proposed or active");
    else activeFocus = active.value;
  } else if (value.activeFocus === undefined) {
    errors.push("focus store activeFocus must be null or a focus record");
  }
  if (!Array.isArray(value.history)) errors.push("focus store history must be an array");
  const history = [];
  if (Array.isArray(value.history)) {
    value.history.forEach((item, index) => {
      const record = validateFocusRecord(item);
      if (!record.ok) errors.push(`history[${index}]: ${record.errors.join("; ")}`);
      else if (!["worked", "avoided", "resolved", "dropped"].includes(record.value.status)) errors.push(`history[${index}]: history entries must have a terminal status`);
      else history.push(record.value);
    });
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { schema: "forge.focus-store.v1", activeFocus, history }, errors };
}
