import { buildPlayerCoachBrief } from "./coach-insights.js";
import { PRACTICE_FOCUSES } from "./training-lab.js";
import { STUDY_PLANS } from "./study-room.js";

export const MATCH_NOTEBOOK_STORAGE_KEY = "forge.match-notebook.v1";
export const MATCH_NOTEBOOK_FORMAT = "forge-match-notebook";
export const MATCH_NOTEBOOK_VERSION = 1;
export const MAX_MATCH_REPORTS = 300;
export const MAX_MATCH_ANNOTATIONS = 200;
export const MAX_MATCH_NOTEBOOK_BYTES = 1_000_000;

const PLAN_IDS = new Set(STUDY_PLANS.map((plan) => plan.id));
const ANNOTATION_TYPES = new Set(["observation", "question", "hypothesis"]);
const CHECKSUM_STATES = new Set(["verified", "unavailable", "not-applicable"]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function safeText(value, max = 300) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max)
    : "";
}

function safeNumber(value, min = 0, max = Number.MAX_SAFE_INTEGER, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function safeDate(value) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return "";
  return new Date(value).toISOString();
}

function makeId(prefix, now, index = 0) {
  const stamp = now instanceof Date ? now.getTime() : Date.now();
  const salt = Math.floor(Math.random() * 0x1fffffff).toString(36);
  return `${prefix}-${stamp.toString(36)}-${index.toString(36)}-${salt}`;
}

function normaliseAnnotation(input, index = 0) {
  if (!isRecord(input)) return null;
  const createdAt = safeDate(input.createdAt);
  const type = ANNOTATION_TYPES.has(input.type) ? input.type : null;
  const text = safeText(input.text, 400);
  if (!createdAt || !type || !text) return null;
  return {
    id: /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(input.id ?? "") ? input.id : `annotation-${index + 1}`,
    createdAt,
    timestampMs: safeNumber(input.timestampMs, 0, 14_400_000, 0),
    type,
    text
  };
}

export function normalizeMatchReport(input, index = 0) {
  if (!isRecord(input)) throw new Error("Invalid match report: expected an object.");
  const createdAt = safeDate(input.createdAt);
  if (!createdAt) throw new Error("Match report has an invalid creation date.");
  const source = isRecord(input.source) ? input.source : {};
  const summary = isRecord(input.summary) ? input.summary : {};
  const metrics = isRecord(input.metrics) ? input.metrics : {};
  const sourceKind = ["native-binary", "json-export", "unknown"].includes(source.kind) ? source.kind : "unknown";
  const checksumState = CHECKSUM_STATES.has(source.checksumState) ? source.checksumState : "unavailable";
  const focus = PRACTICE_FOCUSES.includes(input.focus) ? input.focus : "Replay observation";
  const studyPlanId = PLAN_IDS.has(input.studyPlanId) ? input.studyPlanId : "quick-observation";
  const players = Array.isArray(input.players) ? input.players.slice(0, 8).map((player) => ({
    name: safeText(player?.name, 64) || "Player",
    team: Number.isInteger(player?.team) ? safeNumber(player.team, 0, 99) : null,
    inputCount: safeNumber(player?.inputCount, 0, 2_000_000, 0),
    selected: player?.selected === true
  })) : [];
  const durationLimit = safeNumber(summary.durationMs, 0, 14_400_000, 0);
  const annotations = Array.isArray(input.annotations)
    ? input.annotations.slice(-MAX_MATCH_ANNOTATIONS).map(normaliseAnnotation).filter((item) => item && (!durationLimit || item.timestampMs <= durationLimit))
    : [];
  const events = Array.isArray(input.events) ? input.events.slice(0, 80).map((event) => ({
    kind: event?.kind === "ko" ? "ko" : "marker",
    timestampMs: safeNumber(event?.timestampMs, 0, 14_400_000, 0),
    label: safeText(event?.label, 120) || "Replay marker"
  })) : [];
  const active = isRecord(metrics.activeSamples) ? metrics.activeSamples : {};
  const directions = isRecord(metrics.directionalSamples) ? metrics.directionalSamples : {};
  const findings = Array.isArray(input.findings) ? input.findings.slice(0, 8).map((item) => ({
    heading: safeText(item?.heading, 100),
    tag: ["OBSERVED", "SUPPORTED", "HYPOTHESIS", "UNKNOWN", "REVIEW PROMPT", "MATCH EVENT", "DATA LIMIT"].includes(item?.tag) ? item.tag : "UNKNOWN",
    body: safeText(item?.body, 800)
  })).filter((item) => item.heading && item.body) : [];

  const id = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(input.id ?? "") ? input.id : `report-import-${index + 1}`;
  return {
    schemaVersion: 1,
    id,
    createdAt,
    title: safeText(input.title, 120) || `Match review · ${createdAt.slice(0, 10)}`,
    source: {
      kind: sourceKind,
      fileName: safeText(source.fileName, 100) || "Replay source",
      formatVersion: Number.isInteger(source.formatVersion) ? safeNumber(source.formatVersion, 0, 10000) : null,
      checksumState
    },
    summary: {
      durationMs: safeNumber(summary.durationMs, 0, 14_400_000, 0),
      playerCount: safeNumber(summary.playerCount, 0, 8, players.length),
      inputCount: safeNumber(summary.inputCount, 0, 16_000_000, 0),
      koCount: safeNumber(summary.koCount, 0, 100_000, 0),
      resultEntryCount: safeNumber(summary.resultEntryCount, 0, 1000, 0),
      selectedPlayerKoCount: Number.isFinite(summary.selectedPlayerKoCount) ? safeNumber(summary.selectedPlayerKoCount, 0, 100000, 0) : null
    },
    matchContext: {
      playlistId: Number.isInteger(input.matchContext?.playlistId) ? safeNumber(input.matchContext.playlistId, 0, 1_000_000, 0) : null,
      playlistName: safeText(input.matchContext?.playlistName, 80),
      mapId: Number.isInteger(input.matchContext?.mapId) ? safeNumber(input.matchContext.mapId, 0, 1_000_000, 0) : null,
      onlineGame: typeof input.matchContext?.onlineGame === "boolean" ? input.matchContext.onlineGame : null
    },
    players,
    selectedPlayerName: safeText(input.selectedPlayerName, 64) || players.find((player) => player.selected)?.name || "Not selected",
    focus,
    studyPlanId,
    note: safeText(input.note, 500),
    videoOffsetSeconds: safeNumber(input.videoOffsetSeconds, 0, 86_400, 0),
    metrics: {
      sampleCount: safeNumber(metrics.sampleCount, 0, 2_000_000, 0),
      medianIntervalMs: metrics.medianIntervalMs === null ? null : safeNumber(metrics.medianIntervalMs, 0, 60_000, 0),
      p90IntervalMs: metrics.p90IntervalMs === null ? null : safeNumber(metrics.p90IntervalMs, 0, 60_000, 0),
      fullStateChanges: safeNumber(metrics.fullStateChanges, 0, 2_000_000, 0),
      directionalChanges: safeNumber(metrics.directionalChanges, 0, 2_000_000, 0),
      directionalSamples: {
        left: safeNumber(directions.left, 0, 2_000_000, 0),
        right: safeNumber(directions.right, 0, 2_000_000, 0),
        neutral: safeNumber(directions.neutral, 0, 2_000_000, 0),
        both: safeNumber(directions.both, 0, 2_000_000, 0)
      },
      activeSamples: {
        lightAttack: safeNumber(active.lightAttack, 0, 2_000_000, 0),
        heavyAttack: safeNumber(active.heavyAttack, 0, 2_000_000, 0),
        dodgeDash: safeNumber(active.dodgeDash, 0, 2_000_000, 0),
        jump: safeNumber(active.jump, 0, 2_000_000, 0),
        moveLeft: safeNumber(active.moveLeft, 0, 2_000_000, 0),
        moveRight: safeNumber(active.moveRight, 0, 2_000_000, 0),
        drop: safeNumber(active.drop, 0, 2_000_000, 0),
        pickupThrow: safeNumber(active.pickupThrow, 0, 2_000_000, 0)
      },
      activeSampleAvailability: Object.fromEntries(["lightAttack", "heavyAttack", "dodgeDash", "jump", "moveLeft", "moveRight", "drop", "pickupThrow"].map((key) => [key, isRecord(metrics.activeSampleAvailability) && typeof metrics.activeSampleAvailability[key] === "boolean" ? metrics.activeSampleAvailability[key] : Object.hasOwn(active, key)])),
      risingEdges: {
        lightAttack: safeNumber(metrics.risingEdges?.lightAttack, 0, 2_000_000, 0),
        heavyAttack: safeNumber(metrics.risingEdges?.heavyAttack, 0, 2_000_000, 0),
        dodgeDash: safeNumber(metrics.risingEdges?.dodgeDash, 0, 2_000_000, 0),
        jump: safeNumber(metrics.risingEdges?.jump, 0, 2_000_000, 0),
        moveLeft: safeNumber(metrics.risingEdges?.moveLeft, 0, 2_000_000, 0),
        moveRight: safeNumber(metrics.risingEdges?.moveRight, 0, 2_000_000, 0),
        drop: safeNumber(metrics.risingEdges?.drop, 0, 2_000_000, 0),
        pickupThrow: safeNumber(metrics.risingEdges?.pickupThrow, 0, 2_000_000, 0)
      }
    },
    findings,
    events,
    annotations
  };
}

export function createMatchReport(replay, options = {}) {
  if (!isRecord(replay) || !Array.isArray(replay.players) || replay.players.length === 0) {
    throw new Error("Import a replay with at least one participant before saving a report.");
  }
  const now = options.now instanceof Date ? options.now : new Date();
  const selectedPlayer = replay.players.find((player) => player.entityId === options.entityId) ?? replay.players[0];
  const brief = buildPlayerCoachBrief(replay, selectedPlayer.entityId);
  const metrics = brief.metrics ?? {};
  const source = replay.source ?? {};
  const summary = replay.summary ?? {};
  const metadata = replay.metadata ?? {};
  const durationMs = Number.isFinite(metadata.lengthMs)
    ? metadata.lengthMs
    : Number.isFinite(metadata.durationMs) ? metadata.durationMs : 0;
  const rawEvents = (replay.deaths ?? []).slice(0, 80).map((death) => {
    const player = replay.players.find((item) => item.entityId === death.entityId);
    return {
      kind: "ko",
      timestampMs: death.timestampMs,
      label: `KO · ${safeText(player?.name, 64) || "Unknown participant"}`
    };
  }).filter((event) => Number.isFinite(event.timestampMs) && event.timestampMs >= 0);
  const players = replay.players.slice(0, 8).map((player) => ({
    name: safeText(player.name, 64) || "Player",
    team: Number.isInteger(player.team) ? player.team : null,
    inputCount: safeNumber(player.inputCount, 0, 2_000_000, 0),
    selected: player.entityId === selectedPlayer.entityId
  }));

  return normalizeMatchReport({
    id: makeId("match", now),
    createdAt: now.toISOString(),
    title: `${selectedPlayer.name || "Player"} · ${now.toLocaleDateString("en-CA")}`,
    source: {
      kind: source.binaryParsedByForge ? "native-binary" : source.parser ? "json-export" : "unknown",
      fileName: source.filename || "Replay source",
      formatVersion: source.rawFormatVersion,
      checksumState: source.binaryParsedByForge
        ? replay.integrity?.checksumValid === true ? "verified" : "unavailable"
        : "not-applicable"
    },
    summary: {
      durationMs,
      playerCount: summary.playerCount ?? replay.players.length,
      inputCount: summary.inputCount ?? replay.inputSummary?.totalSamples ?? 0,
      koCount: summary.deathCount ?? replay.deaths?.length ?? 0,
      resultEntryCount: summary.resultEntryCount ?? metadata.resultEntryCount ?? 0,
      selectedPlayerKoCount: (replay.deaths ?? []).filter((death) => death.entityId === selectedPlayer.entityId).length
    },
    matchContext: {
      playlistId: Number.isInteger(metadata.playlistId) ? metadata.playlistId : null,
      playlistName: safeText(metadata.playlistName, 80),
      mapId: Number.isInteger(metadata.levelId) ? metadata.levelId : null,
      onlineGame: typeof metadata.onlineGame === "boolean" ? metadata.onlineGame : null
    },
    players,
    selectedPlayerName: selectedPlayer.name,
    focus: options.focus,
    studyPlanId: options.studyPlanId,
    note: options.note,
    videoOffsetSeconds: options.videoOffsetSeconds,
    metrics: {
      sampleCount: metrics.sampleCount ?? 0,
      medianIntervalMs: metrics.rhythm?.medianIntervalMs ?? null,
      p90IntervalMs: metrics.rhythm?.p90IntervalMs ?? null,
      fullStateChanges: metrics.rhythm?.fullStateChanges ?? 0,
      directionalChanges: metrics.rhythm?.directionalChanges ?? 0,
      directionalSamples: metrics.movement?.directionalSamples ?? {},
      activeSamples: metrics.activeSamples ?? {},
      risingEdges: metrics.risingEdges ?? {}
    },
    findings: (brief.insights ?? []).slice(0, 8),
    events: rawEvents
  });
}

export function addMatchAnnotation(reports, reportId, annotation, now = new Date()) {
  const list = normalizeMatchReports(reports);
  const index = list.findIndex((report) => report.id === reportId);
  if (index < 0) throw new Error("Choose a saved match report first.");
  const report = list[index];
  const timestampMs = Number(annotation?.timestampMs);
  if (!Number.isFinite(timestampMs) || timestampMs < 0 || (report.summary.durationMs > 0 && timestampMs > report.summary.durationMs)) {
    throw new Error("Annotation timestamp must fall inside the saved match duration.");
  }
  const type = ANNOTATION_TYPES.has(annotation?.type) ? annotation.type : "observation";
  const text = safeText(annotation?.text, 400);
  if (!text) throw new Error("Write a short note before saving the annotation.");
  if (report.annotations.length >= MAX_MATCH_ANNOTATIONS) throw new Error("This report has reached its annotation limit.");
  const created = now instanceof Date ? now : new Date();
  const nextReport = {
    ...report,
    annotations: [...report.annotations, {
      id: makeId("note", created, report.annotations.length),
      createdAt: created.toISOString(),
      timestampMs,
      type,
      text
    }].sort((a, b) => a.timestampMs - b.timestampMs)
  };
  list[index] = normalizeMatchReport(nextReport, index);
  return list;
}

export function normalizeMatchReports(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const output = [];
  for (const [index, item] of input.slice(-MAX_MATCH_REPORTS).entries()) {
    try {
      const report = normalizeMatchReport(item, index);
      if (seen.has(report.id)) continue;
      seen.add(report.id);
      output.push(report);
    } catch { /* Ignore malformed local records instead of breaking the notebook. */ }
  }
  return output;
}

export function loadMatchReports(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") return [];
  try {
    const raw = storage.getItem(MATCH_NOTEBOOK_STORAGE_KEY);
    if (!raw) return [];
    return normalizeMatchReports(JSON.parse(raw));
  } catch { return []; }
}

export function saveMatchReports(reports, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const clean = normalizeMatchReports(reports);
    if (clean.length > MAX_MATCH_REPORTS) return false;
    storage.setItem(MATCH_NOTEBOOK_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch { return false; }
}

export function deleteMatchReport(reports, reportId) {
  const clean = normalizeMatchReports(reports);
  return clean.filter((report) => report.id !== reportId);
}

export function createMatchNotebookPack(reports, options = {}) {
  const normalized = normalizeMatchReports(reports);
  const pack = {
    format: MATCH_NOTEBOOK_FORMAT,
    version: MATCH_NOTEBOOK_VERSION,
    createdAt: (options.now instanceof Date ? options.now : new Date()).toISOString(),
    reportCount: normalized.length,
    reports: normalized
  };
  if (new TextEncoder().encode(JSON.stringify(pack)).byteLength > MAX_MATCH_NOTEBOOK_BYTES) {
    throw new Error("Notebook backup exceeds the 1 MB portable export limit. Export fewer reports or remove older annotations first.");
  }
  return pack;
}

export function parseMatchNotebookPack(text) {
  if (typeof text !== "string" || new TextEncoder().encode(text).byteLength > MAX_MATCH_NOTEBOOK_BYTES) {
    throw new Error("Notebook backup must be a text file no larger than 1 MB.");
  }
  let parsed;
  try { parsed = JSON.parse(text); }
  catch { throw new Error("Notebook backup is not valid JSON."); }
  if (!isRecord(parsed) || parsed.format !== MATCH_NOTEBOOK_FORMAT || parsed.version !== MATCH_NOTEBOOK_VERSION || !Array.isArray(parsed.reports)) {
    throw new Error("Unsupported notebook backup format or version.");
  }
  if (parsed.reports.length > MAX_MATCH_REPORTS) throw new Error(`Notebook backup exceeds the ${MAX_MATCH_REPORTS}-report limit.`);
  return parsed.reports.map((item, index) => normalizeMatchReport(item, index));
}

function stableReport(report) {
  return JSON.stringify(normalizeMatchReport(report));
}

export function previewMatchNotebookImport(existingReports, incomingReports) {
  const existing = normalizeMatchReports(existingReports);
  // Preserve repeated IDs from the incoming pack until they have been compared.
  // Deduplicating first would hide conflicting copies contained in one backup.
  const incoming = Array.isArray(incomingReports)
    ? incomingReports.slice(0, MAX_MATCH_REPORTS).map((report, index) => normalizeMatchReport(report, index))
    : [];
  const byId = new Map(existing.map((report) => [report.id, report]));
  const seenIncoming = new Map();
  const additions = [];
  const duplicates = [];
  const conflicts = [];
  for (const report of incoming) {
    const existingMatch = byId.get(report.id);
    const priorIncoming = seenIncoming.get(report.id);
    const match = existingMatch ?? priorIncoming;
    if (!match) {
      additions.push(report);
      seenIncoming.set(report.id, report);
    } else if (stableReport(match) === stableReport(report)) {
      duplicates.push(report);
    } else {
      conflicts.push({ id: report.id, title: report.title });
    }
  }
  return { additions, duplicates, conflicts };
}

export function mergeMatchNotebookReports(existingReports, incomingReports) {
  const preview = previewMatchNotebookImport(existingReports, incomingReports);
  if (preview.conflicts.length) throw new Error(`Import has ${preview.conflicts.length} conflicting report ID(s). Nothing was changed.`);
  if (preview.additions.length + normalizeMatchReports(existingReports).length > MAX_MATCH_REPORTS) {
    throw new Error(`Import would exceed the ${MAX_MATCH_REPORTS}-report notebook limit.`);
  }
  return [...normalizeMatchReports(existingReports), ...preview.additions]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}


/**
 * Builds a descriptive comparison between two compact reports.
 * It never converts differences into an improvement grade or assumes that
 * display-name equality proves participant identity.
 */
export function compareMatchReports(leftInput, rightInput, { sameParticipantConfirmed = false } = {}) {
  const left = normalizeMatchReport(leftInput, 0);
  const right = normalizeMatchReport(rightInput, 1);
  if (left.id === right.id) throw new Error("Choose two different match reports to compare.");

  const warnings = [];
  if (!sameParticipantConfirmed) {
    warnings.push("Participant identity has not been confirmed. Display names alone cannot prove that both reports belong to the same person.");
  }
  if (left.selectedPlayerName !== right.selectedPlayerName) {
    warnings.push("The selected participant display names differ. Confirm that the same person is selected in both reports before interpreting the comparison.");
  }
  if (left.source.formatVersion !== right.source.formatVersion) {
    warnings.push("Replay format versions differ; parser and source-version context should be checked.");
  }
  if (!left.matchContext.playlistName || !right.matchContext.playlistName) {
    warnings.push("Playlist/mode context is missing from at least one report; comparability cannot be confirmed.");
  } else if (left.matchContext.playlistName !== right.matchContext.playlistName || left.matchContext.playlistId !== right.matchContext.playlistId) {
    warnings.push("The playlist or match mode labels differ.");
  }
  if (left.matchContext.mapId === null || right.matchContext.mapId === null) {
    warnings.push("Map context is missing from at least one report.");
  } else if (left.matchContext.mapId !== right.matchContext.mapId) {
    warnings.push("The recorded map identifiers differ.");
  }
  if (left.summary.durationMs && right.summary.durationMs) {
    const ratio = Math.max(left.summary.durationMs, right.summary.durationMs) / Math.max(1, Math.min(left.summary.durationMs, right.summary.durationMs));
    if (ratio > 1.25) warnings.push("Match durations differ by more than 25%; raw totals may not be directly comparable.");
  }
  if (left.metrics.sampleCount < 10 || right.metrics.sampleCount < 10) {
    warnings.push("At least one report has fewer than 10 selected-participant input samples; input percentages and rates may be unstable.");
  }
  if (left.source.checksumState !== "verified" || right.source.checksumState !== "verified") {
    warnings.push("At least one report does not have a verified native replay checksum. Confirm its source before relying on differences.");
  }

  const perMinute = (count, durationMs) => durationMs > 0 ? Math.round((count / (durationMs / 60_000)) * 100) / 100 : null;
  const pct = (count, total, available = true) => available && total > 0 ? Math.round((count / total) * 1000) / 10 : null;
  const activityKeys = [
    ["lightAttack", "Light attack input"],
    ["heavyAttack", "Heavy attack input"],
    ["dodgeDash", "Dodge / dash input"],
    ["jump", "Jump input"],
    ["moveLeft", "Move-left input"],
    ["moveRight", "Move-right input"],
    ["drop", "Drop input"],
    ["pickupThrow", "Pickup / throw input"]
  ];
  const inputActivity = activityKeys.map(([key, label]) => {
    const leftAvailable = left.metrics.activeSampleAvailability?.[key] === true;
    const rightAvailable = right.metrics.activeSampleAvailability?.[key] === true;
    const leftPercent = pct(left.metrics.activeSamples[key], left.metrics.sampleCount, leftAvailable);
    const rightPercent = pct(right.metrics.activeSamples[key], right.metrics.sampleCount, rightAvailable);
    return {
      key, label,
      left: leftPercent,
      right: rightPercent,
      delta: Number.isFinite(leftPercent) && Number.isFinite(rightPercent) ? Math.round((rightPercent - leftPercent) * 10) / 10 : null,
      leftAvailable, rightAvailable,
      unit: "% of samples"
    };
  });

  const metrics = [
    { key: "durationMs", label: "Match duration", unit: "ms", left: left.summary.durationMs, right: right.summary.durationMs },
    { key: "koCount", label: "Recorded KO markers (match)", unit: "events", left: left.summary.koCount, right: right.summary.koCount },
    { key: "inputSampleCount", label: "Selected participant input samples", unit: "samples", left: left.metrics.sampleCount, right: right.metrics.sampleCount },
    { key: "sampleRate", label: "Input samples per match minute", unit: "samples/min", left: perMinute(left.metrics.sampleCount, left.summary.durationMs), right: perMinute(right.metrics.sampleCount, right.summary.durationMs) },
    { key: "medianIntervalMs", label: "Median sample interval", unit: "ms", left: left.metrics.medianIntervalMs, right: right.metrics.medianIntervalMs },
    { key: "p90IntervalMs", label: "90th percentile sample interval", unit: "ms", left: left.metrics.p90IntervalMs, right: right.metrics.p90IntervalMs },
    { key: "directionalChanges", label: "Directional input-state changes", unit: "changes", left: left.metrics.directionalChanges, right: right.metrics.directionalChanges }
  ].map((item) => ({
    ...item,
    delta: Number.isFinite(item.left) && Number.isFinite(item.right) ? Math.round((item.right - item.left) * 100) / 100 : null
  }));

  const compareContext = (label, a, b, known) => ({
    label,
    left: known(a) ? String(a) : "Not recorded",
    right: known(b) ? String(b) : "Not recorded",
    status: !known(a) || !known(b) ? "unknown" : a === b ? "match" : "different"
  });
  const contextComparison = [
    compareContext("Playlist / mode", left.matchContext.playlistName, right.matchContext.playlistName, (value) => typeof value === "string" && value.length > 0),
    compareContext("Playlist ID", left.matchContext.playlistId, right.matchContext.playlistId, (value) => Number.isInteger(value)),
    compareContext("Map ID", left.matchContext.mapId, right.matchContext.mapId, (value) => Number.isInteger(value)),
    compareContext("Replay format", left.source.formatVersion, right.source.formatVersion, (value) => Number.isInteger(value)),
    compareContext("Source integrity", left.source.checksumState, right.source.checksumState, (value) => typeof value === "string" && value.length > 0)
  ];

  return {
    title: "Descriptive replay comparison",
    left: { id: left.id, title: left.title, selectedPlayerName: left.selectedPlayerName, createdAt: left.createdAt, matchContext: left.matchContext, formatVersion: left.source.formatVersion },
    right: { id: right.id, title: right.title, selectedPlayerName: right.selectedPlayerName, createdAt: right.createdAt, matchContext: right.matchContext, formatVersion: right.source.formatVersion },
    sameParticipantConfirmed: sameParticipantConfirmed === true,
    warnings,
    contextComparison,
    inputActivity,
    metrics,
    evidenceCoverage: {
      left: { sampleCount: left.metrics.sampleCount, availableInputFields: Object.values(left.metrics.activeSampleAvailability ?? {}).filter(Boolean).length, totalInputFields: activityKeys.length },
      right: { sampleCount: right.metrics.sampleCount, availableInputFields: Object.values(right.metrics.activeSampleAvailability ?? {}).filter(Boolean).length, totalInputFields: activityKeys.length }
    },
    interpretation: "Differences describe the two saved reports only. Input percentages are shown only where the source field was available. They are not a skill score, causal explanation or proof of improvement. Review mode, map, duration, sample coverage and video before drawing conclusions."
  };
}
