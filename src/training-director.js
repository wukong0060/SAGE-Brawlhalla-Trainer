/**
 * Training Director v1 (P3 of the Forge master spec).
 *
 * One transparent, rule-based ladder selects exactly ONE current focus,
 * links it to evidence that actually exists in the local workspace, and
 * tracks the focus lifecycle (propose → practise → review) so advice becomes
 * a coaching loop instead of a chat log. The priority ladder is documented
 * in DIRECTOR_RULES and every state names the rule that fired.
 *
 * The director composes existing stores — it does not replace the adaptive
 * coach, the practice cycles or the opponent notebook.
 */
import {
  RECOMMENDATION_SCHEMA, validateRecommendation, validateFocusRecord, validateFocusStore
} from "./contracts.js";

export const TRAINING_DIRECTOR_VERSION = "forge.training-director.v1";
export const TRAINING_DIRECTOR_STORAGE_KEY = "forge.training-director.v1";
export const DIRECTOR_STATE_SCHEMA = "forge.director-state.v1";

/** Priority order: earlier rules win when their conditions hold.
 *  v12.2.0 (M-A): "legend-gameplan" slots in after the explicit user
 *  override — a user-selected doctrine gameplan is deliberate direction for
 *  today's session, so it outranks the automatic evidence ladder but never
 *  outranks the review gate or a hand-pinned focus. */
export const DIRECTOR_RULES = Object.freeze([
  "review-due",         // an accepted focus has not been reviewed yet
  "user-override",      // the user pinned their own focus
  "legend-gameplan",    // the user pinned a legend's doctrine gameplan (M-A)
  "repeated-tendency",  // opponent notebook shows a repeated, evidence-backed pattern
  "training-room",      // the logged Training Room session shows a spacing/habit signal (v13.0.0)
  "adaptive-fallback",  // the rule-based adaptive coach recommendation
  "cold-start"          // not enough local history for anything personal
]);

/** Tendency category → player-development foundation, kept explicit and testable. */
const TENDENCY_FOUNDATION_MAP = Object.freeze({
  tempo: "F06", space: "F07", approach: "F03", defence: "F05",
  recovery: "F06", adaptation: "F08", other: "general"
});

const REVIEW_DUE_DAYS = 2;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Local text guard, same shape as contracts.js safeText (fixes the
 *  ReferenceError that crashed any object-form user-override since v1). */
function safeText(value, max = 600) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max)
    : "";
}

function safeId(value, fallback) {
  return typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(value) ? value : fallback;
}

function makeFocusId(now, index = 0) {
  const stamp = now instanceof Date && Number.isFinite(now.getTime()) ? now.getTime() : Date.now();
  const salt = Math.floor(Math.random() * 0x1fffffff).toString(36);
  return `focus-${stamp.toString(36)}-${index.toString(36)}-${salt}`;
}

function buildRecommendation(fields) {
  const candidate = { schema: RECOMMENDATION_SCHEMA, generalLesson: false, ...fields };
  const validated = validateRecommendation(candidate);
  if (!validated.ok) throw new Error(`Training Director produced an invalid recommendation: ${validated.errors.join("; ")}`);
  return validated.value;
}

export function createEmptyFocusStore(now = new Date()) {
  return { schema: "forge.focus-store.v1", activeFocus: null, history: [] };
}

export function normalizeFocusStore(input) {
  const validated = validateFocusStore(input);
  return validated.ok ? validated.value : createEmptyFocusStore();
}

export function loadFocusStore(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") return createEmptyFocusStore();
  try {
    const raw = storage.getItem(TRAINING_DIRECTOR_STORAGE_KEY);
    if (!raw) return createEmptyFocusStore();
    return normalizeFocusStore(JSON.parse(raw));
  } catch {
    return createEmptyFocusStore();
  }
}

export function saveFocusStore(store, storage = globalThis.localStorage) {
  const validated = validateFocusStore(store);
  if (!validated.ok) throw new Error(`Refusing to save an invalid focus store: ${validated.errors.join("; ")}`);
  if (storage && typeof storage.setItem === "function") {
    storage.setItem(TRAINING_DIRECTOR_STORAGE_KEY, JSON.stringify(validated.value));
  }
  return validated.value;
}

function activeFocusRecord(store) {
  if (!isRecord(store) || !isRecord(store.activeFocus)) return null;
  return ["proposed", "active"].includes(store.activeFocus.status) ? store.activeFocus : null;
}

function reviewIsDue(record, now, reports = [], snapshots = 0) {
  const nowMs = now instanceof Date ? now.getTime() : Date.now();
  const proposedMs = Date.parse(record.proposedAt);
  const ageDays = (nowMs - proposedMs) / 86_400_000;
  if (ageDays >= REVIEW_DUE_DAYS) return true;
  // New local evidence recorded after the focus was proposed also makes the
  // review due: the user has played since the focus was set.
  const newestEvidence = (Array.isArray(reports) ? reports : [])
    .reduce((latest, report) => Math.max(latest, Date.parse(report?.createdAt) || 0), 0);
  return newestEvidence > proposedMs || (Number.isFinite(snapshots) && snapshots > 0 && !record.reviewedAt && ageDays > 0.5);
}

/**
 * Repeated tendencies come from the match-intelligence store: an observation
 * reaches status "repeated" only through multiple independent supporting
 * evidence entries (enforced by that module), which is why the director can
 * treat it as the strongest local signal.
 */
function findRepeatedTendency(tendencies) {
  let best = null;
  for (const opponent of isRecord(tendencies) && Array.isArray(tendencies.opponents) ? tendencies.opponents : []) {
    for (const observation of Array.isArray(opponent?.observations) ? opponent.observations : []) {
      if (observation?.status !== "repeated") continue;
      const supports = (Array.isArray(observation.evidence) ? observation.evidence : [])
        .filter((item) => item?.kind === "support").length;
      if (supports < 2) continue;
      const score = supports * 10 + (Date.parse(observation?.updatedAt) || 0) / 1e13;
      if (!best || score > best.score) {
        best = { opponent, observation, supports, score };
      }
    }
  }
  return best;
}

function confidenceFromSupports(supports) {
  if (supports >= 4) return "high";
  return "medium";
}

/**
 * Validate a structured legend gameplan (the shape produced by
 * `getLegendGameplan` in companion/knowledge.js). Returns null when the
 * input is absent, and { plan, error } when present — so the caller can
 * warn honestly about a malformed selection instead of silently ignoring it.
 */
function normalizeLegendGameplan(input) {
  if (input === undefined || input === null) return null;
  if (!isRecord(input)) return { plan: null, error: "gameplan input was not an object" };
  const entryId = typeof input.entryId === "string" && /^LG-\d{1,4}$/.test(input.entryId) ? input.entryId : null;
  const legendName = typeof input.legendName === "string" && input.legendName.trim() ? input.legendName.trim().slice(0, 80) : null;
  const statement = typeof input.statement === "string" && input.statement.trim() ? input.statement.trim().slice(0, 400) : null;
  const lines = Array.isArray(input.lines) && input.lines.length === 4
    && input.lines.every((line) => isRecord(line)
      && typeof line.weapon === "string" && line.weapon.trim()
      && ["opening", "closing"].includes(line.phase)
      && typeof line.line === "string" && line.line.trim())
    ? input.lines.map((line) => ({ weapon: line.weapon.slice(0, 40), phase: line.phase, line: line.line.slice(0, 400) }))
    : null;
  if (!entryId || !legendName || !statement || !lines) {
    return { plan: null, error: "gameplan input was missing entryId, legendName, statement or the four doctrine lines" };
  }
  return { plan: { entryId, legendName, statement, lines }, error: null };
}

/**
 * Validate a Training Room session summary (the shape produced by
 * `summarizeTrainingRoom` + `normalizeTrainingRoomSummary`). Returns null
 * when absent, { summary, error } when present, so a malformed record warns
 * instead of silently disappearing (same pattern as legend gameplans).
 */
function normalizeTrainingRoomInput(input) {
  if (input === undefined || input === null) return null;
  if (!isRecord(input)) return { summary: null, error: "training-room input was not an object" };
  const sampled = Number(input.sampledFrames);
  const spacing = isRecord(input.spacing) ? input.spacing : {};
  const habits = isRecord(input.playerHabits) ? input.playerHabits : {};
  const percents = [spacing.closePercent, spacing.midPercent, spacing.farPercent];
  if (!Number.isFinite(sampled) || sampled < 0 || percents.some((value) => !Number.isFinite(value))) {
    return { summary: null, error: "training-room input was missing sampledFrames or the spacing percents" };
  }
  return {
    summary: {
      sampledFrames: Math.round(sampled),
      closePercent: Math.round(spacing.closePercent),
      midPercent: Math.round(spacing.midPercent),
      farPercent: Math.round(spacing.farPercent),
      attacks: Number(habits.attacks) || 0,
      attackHits: Number(habits.attackHits) || 0,
      dodges: Number(habits.dodges) || 0,
      gravityCancels: Number(habits.gravityCancels) || 0,
      chaseDodges: Number(habits.chaseDodges) || 0,
      ledgeCancels: Number(habits.ledgeCancels) || 0,
      averageDistance: Number.isFinite(spacing.averageDistance) ? Number(spacing.averageDistance) : null,
      loggedAt: typeof input.loggedAt === "string" ? input.loggedAt : null
    },
    error: null
  };
}

/**
 * Pick the deterministic one-focus candidate from a Training Room session.
 * Order = signal strength: habit gaps first (dodge tech never used), then the
 * dominant spacing band. Every number is a Forge simulator calibration and
 * the wording says so.
 */
function trainingRoomFinding(summary) {
  const habits = summary;
  if (habits.dodges >= 8 && habits.gravityCancels === 0) {
    return {
      statement: "In the Training Room, jump out of one spot dodge (gravity cancel) during the next practice block",
      observation: `The last logged Training Room session recorded ${habits.dodges} spot dodges and 0 gravity cancels. The player is practising defence but never taking the dodge-cancel jump option.`,
      category: "F05",
      drillRef: null
    };
  }
  if (habits.attacks >= 8 && habits.attackHits === 0) {
    return {
      statement: "In the Training Room, land one practice attack per approach instead of swinging from outside strike range",
      observation: `The last logged Training Room session recorded ${habits.attacks} practice attacks with 0 connects — the swings start outside the simulator's strike range.`,
      category: "F03",
      drillRef: null
    };
  }
  if (habits.dashes >= 15 && habits.chaseDodges === 0) {
    return {
      statement: "In the Training Room, turn five dashes into chase dodges (dodge inside the dash window) before ending the session",
      observation: `The last logged Training Room session recorded ${habits.dashes} dashes and 0 chase dodges — dash momentum is never converted into the dodge.`,
      category: "F06",
      drillRef: null
    };
  }
  if (summary.sampledFrames >= 120) {
    if (summary.closePercent >= 55) {
      return {
        statement: "In the Training Room, hold the mid range for one full block instead of drifting into strike range",
        observation: `The last logged Training Room session spent ${summary.closePercent}% of sampled frames inside close range (average distance ${Number.isFinite(summary.averageDistance) ? Math.round(summary.averageDistance) + "px" : "unrecorded"}).`,
        category: "F07",
        drillRef: null
      };
    }
    if (summary.farPercent >= 65) {
      return {
        statement: "In the Training Room, enter strike range deliberately and dodge out once per approach",
        observation: `The last logged Training Room session spent ${summary.farPercent}% of sampled frames at far range — the practice never enters the dummy's threat band.`,
        category: "approach",
        drillRef: null
      };
    }
  }
  return null;
}

/**
 * Build the director state. Inputs are plain store objects already loaded by
 * the caller (app state), so this function stays pure and deterministic.
 */
export function buildTrainingDirectorState({
  adaptive = null,
  tendencies = null,
  reports = [],
  focusStore = null,
  overrideFocus = null,
  legendGameplan = null,
  trainingRoomSummary = null,
  snapshots = 0,
  now = new Date()
} = {}) {
  const warnings = [];
  const ledger = focusStore ? normalizeFocusStore(focusStore) : createEmptyFocusStore();
  const cleanReports = Array.isArray(reports) ? reports.filter(isRecord) : [];
  const active = activeFocusRecord(ledger);

  // Rule 1 — review-due: an unreviewed focus blocks new advice. Coaching
  // without the review step is how the loop silently dies.
  if (active && reviewIsDue(active, now, cleanReports, snapshots)) {
    const statement = active.recommendation.focus.statement;
    const focus = buildRecommendation({
      id: `review-${active.id}`,
      createdAt: now.toISOString(),
      observation: `The focus "${statement}" was accepted but has not been reviewed yet.`,
      interpretation: "A focus only produces progress if the next session is checked against it. Forge pauses new recommendations until this one is reviewed.",
      evidence: [{ id: active.id, kind: "observation", label: "Focus ledger" }],
      confidence: "medium",
      focus: {
        statement: `Report back on the previous focus: ${statement}`,
        category: active.recommendation.focus.category,
        drillRef: active.recommendation.focus.drillRef
      },
      successCriterion: "The earlier focus is marked worked or avoided in the focus ledger, with a one-line note.",
      reviewTrigger: { kind: "manual", value: null },
      source: "rule",
      sampleSize: 0
    });
    return {
      schema: DIRECTOR_STATE_SCHEMA,
      version: TRAINING_DIRECTOR_VERSION,
      generatedAt: now.toISOString(),
      rule: "review-due",
      focus,
      followUps: ["Mark the earlier focus as worked or avoided in the ledger", "Add a one-line note about what changed"],
      rationale: `Rule "review-due" fired: the focus from ${active.proposedAt.slice(0, 10)} has not been reviewed.`,
      dataFreshness: { reports: cleanReports.length, snapshots, activeFocus: active.id },
      warnings
    };
  }

  // Rule 2 — user override wins over everything except the review gate.
  if (isRecord(overrideFocus) || typeof overrideFocus === "string") {
    const statement = typeof overrideFocus === "string" ? overrideFocus : safeText(overrideFocus.statement ?? overrideFocus.focus?.statement, 400);
    if (statement) {
      const focus = buildRecommendation({
        id: `override-${Date.parse(now.toISOString())}`,
        createdAt: now.toISOString(),
        observation: "The user pinned this focus manually.",
        interpretation: "The director respects an explicit user decision and keeps it as the single current focus.",
        evidence: [],
        generalLesson: true,
        confidence: "insufficient",
        focus: { statement, category: "general", drillRef: null },
        successCriterion: "The user reports whether the pinned focus was addressed in the next session.",
        reviewTrigger: { kind: "manual", value: null },
        source: "user",
        sampleSize: 0
      });
      return {
        schema: DIRECTOR_STATE_SCHEMA,
        version: TRAINING_DIRECTOR_VERSION,
        generatedAt: now.toISOString(),
        rule: "user-override",
        focus,
        followUps: ["Log the next session against this focus"],
        rationale: 'Rule "user-override" fired: the user pinned a focus manually.',
        dataFreshness: { reports: cleanReports.length, snapshots, activeFocus: active?.id ?? null },
        warnings
      };
    }
  }

  // Rule 3 — legend gameplan (v12.2.0, M-A): the user pinned a legend's
  // doctrine gameplan (neutral/kill lines from the companion LG-1xx library)
  // as today's one focus. Doctrine, not evidence: confidence stays low and
  // the review gate still applies like any other focus.
  const gameplan = normalizeLegendGameplan(legendGameplan);
  if (gameplan && !gameplan.plan) {
    warnings.push(`The selected legend gameplan was ignored (${gameplan.error}).`);
  }
  if (gameplan?.plan) {
    const { entryId, legendName, statement, lines } = gameplan.plan;
    // The observation field caps at 600 chars (forge.recommendation.v1), so
    // each doctrine line is summarised here; the verbatim lines live in the
    // director state and in the LG entry itself (drillRef).
    const observation = `The player pinned today's session to ${legendName}'s doctrine gameplan (${entryId}, Forge doctrine library): ${lines.map((line) => `${line.weapon} ${line.phase} — ${line.line.slice(0, 110)}${line.line.length > 110 ? "…" : ""}`).join(" | ")}`;
    const focus = buildRecommendation({
      id: `gameplan-${entryId}`,
      createdAt: now.toISOString(),
      observation,
      interpretation: `A gameplan is a hypothesis to test, not a measured weakness: the doctrine lines from ${entryId} set today's neutral and kill plans, and the next session's review decides whether they carried the plan. Doctrine stays qualitative — no frame or damage claims.`,
      evidence: [{ id: entryId, kind: "hypothesis", label: `Legend gameplan — ${legendName} (Forge doctrine library)` }],
      confidence: "low",
      focus: { statement, category: "general", drillRef: entryId },
      successCriterion: "Log the next session against the gameplan: note which doctrine line actually carried the plan (opening or closing, which weapon), then review the focus with that note.",
      reviewTrigger: { kind: "next-sessions", value: 2 },
      source: "rule",
      sampleSize: 0
    });
    return {
      schema: DIRECTOR_STATE_SCHEMA,
      version: TRAINING_DIRECTOR_VERSION,
      generatedAt: now.toISOString(),
      rule: "legend-gameplan",
      focus,
      gameplan: { entryId, legendName },
      followUps: [
        `Open the ${legendName} gameplan entry (${entryId}) in the companion library`,
        "Log the next session against the opening line, then review"
      ],
      rationale: `Rule "legend-gameplan" fired: the user selected ${legendName}'s doctrine gameplan (${entryId}) as today's one focus.`,
      dataFreshness: { reports: cleanReports.length, snapshots, activeFocus: active?.id ?? null },
      warnings
    };
  }

  // Rule 4 — repeated tendency from the opponent notebook.
  const tendency = findRepeatedTendency(tendencies);
  if (tendency) {
    const { observation, supports } = tendency;
    const evidence = [
      { id: safeId(observation.id, `tendency-unknown`), kind: "hypothesis", label: `Repeated tendency (${supports} supporting records)` },
      ...((Array.isArray(observation.evidence) ? observation.evidence : [])
        .filter((item) => item?.kind === "support" && item?.reportId)
        .slice(0, 4)
        .map((item) => ({ id: safeId(item.reportId, "report-unknown"), kind: "note", label: item.note || "Match note", timestampMs: item.timestampMs })))
    ];
    const focus = buildRecommendation({
      id: `tendency-${safeId(observation.id, "unknown")}`,
      createdAt: now.toISOString(),
      observation: `Opponent notebook records "${observation.statement}" as a repeated pattern, supported by ${supports} independent evidence entries.`,
      interpretation: "A repeated opponent-side pattern is the strongest locally evidenced coaching signal available; the next match should test it deliberately.",
      evidence,
      confidence: confidenceFromSupports(supports),
      focus: {
        statement: `Play one match testing the tendency "${observation.statement}" — look for it deliberately, then tag supporting or counter evidence in the notebook.`,
        category: TENDENCY_FOUNDATION_MAP[observation.category] ?? "general",
        drillRef: null
      },
      successCriterion: "At least one new tagged observation confirms or challenges the tendency; the hypothesis status is updated either way.",
      reviewTrigger: { kind: "next-sessions", value: 2 },
      source: "rule",
      sampleSize: supports
    });
    if (supports < 3) {
      warnings.push("Tendency evidence is thin (2 records) — treat the pattern as provisional.");
    }
    return {
      schema: DIRECTOR_STATE_SCHEMA,
      version: TRAINING_DIRECTOR_VERSION,
      generatedAt: now.toISOString(),
      rule: "repeated-tendency",
      focus,
      followUps: ["Tag evidence in the opponent notebook after the match", "Retire or confirm the hypothesis based on what you see"],
      rationale: `Rule "repeated-tendency" fired: "${observation.statement}" has ${supports} supporting records.`,
      dataFreshness: { reports: cleanReports.length, snapshots, activeFocus: active?.id ?? null },
      warnings
    };
  }

  // Rule 5 — training room (v13.0.0): the last logged simulator session shows
  // a deterministic spacing/habit signal. Simulator evidence stays below match
  // evidence (repeated-tendency) and above the generic adaptive fallback, and
  // its confidence is capped at "low": these are Forge calibrations, not game
  // measurements.
  const room = normalizeTrainingRoomInput(trainingRoomSummary);
  if (room && !room.summary) {
    warnings.push(`The logged Training Room summary was ignored (${room.error}).`);
  }
  if (room?.summary) {
    const finding = trainingRoomFinding(room.summary);
    if (finding) {
      const focus = buildRecommendation({
        id: `training-room-${Date.parse(room.summary.loggedAt ?? now.toISOString())}`,
        createdAt: now.toISOString(),
        observation: `${finding.observation} All numbers are Forge simulator calibrations from the Training Room (not game data).`,
        interpretation: "A simulator session is a controlled habit check, not match evidence: the finding describes what the practice actually drilled, and the next Training Room block tests the correction directly.",
        evidence: [{ id: "training-room-summary", kind: "observation", label: `Training Room session (${room.summary.sampledFrames} sampled frames)` }],
        confidence: "low",
        focus: { statement: finding.statement, category: finding.category, drillRef: finding.drillRef },
        successCriterion: "Log one more Training Room session and check whether the habit counter moved (gravity cancels, connects or chase dodges above zero).",
        reviewTrigger: { kind: "next-sessions", value: 1 },
        source: "rule",
        sampleSize: room.summary.sampledFrames
      });
      return {
        schema: DIRECTOR_STATE_SCHEMA,
        version: TRAINING_DIRECTOR_VERSION,
        generatedAt: now.toISOString(),
        rule: "training-room",
        focus,
        followUps: [
          "Run one Training Room block against the same dummy setup",
          "Log the session and review whether the counter moved"
        ],
        rationale: 'Rule "training-room" fired: the logged simulator session shows a spacing/habit signal.',
        dataFreshness: { reports: cleanReports.length, snapshots, activeFocus: active?.id ?? null, trainingRoomLoggedAt: room.summary.loggedAt },
        warnings
      };
    }
  }

  // Rule 6 — adaptive fallback: wrap the existing rule-based recommender.
  if (isRecord(adaptive) && typeof adaptive.planId === "string") {
    const isReplaySourced = adaptive.source === "replay-snapshot";
    const confidenceBySource = {
      "replay-snapshot": "medium",
      "active-cycle": "low",
      "cycle-reflection": "low",
      "recommendation-feedback": "low",
      "practice-history": "low",
      "foundation": "insufficient"
    };
    const confidence = confidenceBySource[adaptive.source] ?? "insufficient";
    const focus = buildRecommendation({
      id: `adaptive-${safeId(adaptive.planId, "plan")}-${Date.parse(now.toISOString())}`,
      createdAt: now.toISOString(),
      observation: adaptive.reason,
      interpretation: `Forge's local rule ladder selected "${adaptive.title}" (source: ${adaptive.source}). This is a practice-coverage recommendation, not a measured weakness.`,
      evidence: isReplaySourced ? [{ id: "replay-snapshot", kind: "replay", label: "Replay snapshot from the current import" }] : [],
      generalLesson: !isReplaySourced,
      confidence,
      focus: { statement: `${adaptive.title}: ${adaptive.reason}`, category: "general", drillRef: adaptive.planId },
      successCriterion: "Complete the recommended review and log whether it produced one concrete observation.",
      reviewTrigger: { kind: "next-sessions", value: 3 },
      source: "rule",
      sampleSize: 0
    });
    return {
      schema: DIRECTOR_STATE_SCHEMA,
      version: TRAINING_DIRECTOR_VERSION,
      generatedAt: now.toISOString(),
      rule: "adaptive-fallback",
      focus,
      followUps: ["Open the recommended study plan", "Log a practice session against this focus"],
      rationale: `Rule "adaptive-fallback" fired: no active review gate or repeated tendency; adaptive source "${adaptive.source}".`,
      dataFreshness: { reports: cleanReports.length, snapshots, activeFocus: active?.id ?? null },
      warnings
    };
  }

  // Rule 6 — cold start.
  const focus = buildRecommendation({
    id: `cold-start-${Date.parse(now.toISOString())}`,
    createdAt: now.toISOString(),
    observation: "There is not yet enough local history for a personal recommendation.",
    interpretation: "Forge starts every player with one short, honest observation exercise before claiming to know anything.",
    evidence: [],
    generalLesson: true,
    confidence: "insufficient",
    focus: {
      statement: "Run one short review session: import a replay or complete a quick observation drill, then note one visible fact.",
      category: "general",
      drillRef: "quick-observation"
    },
    successCriterion: "One session logged and one observation recorded in the workspace.",
    reviewTrigger: { kind: "next-sessions", value: 1 },
    source: "rule",
    sampleSize: 0
  });
  return {
    schema: DIRECTOR_STATE_SCHEMA,
    version: TRAINING_DIRECTOR_VERSION,
    generatedAt: now.toISOString(),
    rule: "cold-start",
    focus,
    followUps: ["Import a replay in Replay Review", "Or complete a quick observation drill in the Dojo"],
    rationale: 'Rule "cold-start" fired: no active focus, no repeated tendency, no adaptive input.',
    dataFreshness: { reports: cleanReports.length, snapshots, activeFocus: null },
    warnings
  };
}

/**
 * Ledger operations. Accepting a focus activates it; reviewing it records the
 * outcome and moves it to history. Two consecutive "avoided" outcomes raise a
 * warning on the next director run.
 */
export function acceptFocusRecord(store, directorState, now = new Date()) {
  const clean = normalizeFocusStore(store);
  if (clean.activeFocus) throw new Error("A focus is already active — review it before accepting a new one.");
  const record = validateFocusRecord({
    schema: "forge.focus-record.v1",
    id: makeFocusId(now),
    proposedAt: now.toISOString(),
    recommendation: directorState.focus,
    status: "active",
    reviewNote: ""
  });
  if (!record.ok) throw new Error(`Cannot accept focus: ${record.errors.join("; ")}`);
  const next = { schema: "forge.focus-store.v1", activeFocus: record.value, history: clean.history };
  saveShape(next);
  return next;
}

export function reviewFocusRecord(store, { outcome, note = "" }, now = new Date()) {
  if (!["worked", "avoided"].includes(outcome)) throw new Error('Focus review outcome must be "worked" or "avoided".');
  const clean = normalizeFocusStore(store);
  if (!clean.activeFocus) throw new Error("No active focus to review.");
  const record = validateFocusRecord({
    ...clean.activeFocus,
    status: outcome,
    reviewedAt: now.toISOString(),
    reviewNote: String(note ?? "").slice(0, 600)
  });
  if (!record.ok) throw new Error(`Cannot review focus: ${record.errors.join("; ")}`);
  const next = { schema: "forge.focus-store.v1", activeFocus: null, history: [record.value, ...clean.history].slice(0, 100) };
  saveShape(next);
  return next;
}

function saveShape(next) {
  const validated = validateFocusStore(next);
  if (!validated.ok) throw new Error(`Focus store became invalid: ${validated.errors.join("; ")}`);
  return validated.value;
}

/** Warnings that depend on ledger history (called on each director run). */
export function focusLedgerWarnings(store) {
  const clean = normalizeFocusStore(store);
  const recent = clean.history.slice(0, 2);
  if (recent.length === 2 && recent.every((item) => item.status === "avoided")) {
    return ["The last two focuses were marked avoided — consider pinning your own focus or shortening the next one."];
  }
  return [];
}
