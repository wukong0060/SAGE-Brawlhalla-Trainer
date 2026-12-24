export const MATCH_INTELLIGENCE_STORAGE_KEY = "forge.match-intelligence.v1";
export const MATCH_INTELLIGENCE_FORMAT = "forge-match-intelligence";
export const MATCH_INTELLIGENCE_VERSION = 1;
export const MAX_OPPONENT_PROFILES = 100;
export const MAX_TENDENCY_OBSERVATIONS = 500;
export const MAX_TENDENCY_EVIDENCE = 50;
export const MAX_MATCH_INTELLIGENCE_BYTES = 1_000_000;

export const TENDENCY_CATEGORIES = Object.freeze([
  { id: "tempo", label: "Tempo & pacing" },
  { id: "space", label: "Spacing & stage position" },
  { id: "approach", label: "Approach & disengage" },
  { id: "defence", label: "Defensive response" },
  { id: "recovery", label: "Recovery & return" },
  { id: "adaptation", label: "Adaptation across a set" },
  { id: "other", label: "Other observation" }
]);

const CATEGORY_IDS = new Set(TENDENCY_CATEGORIES.map((item) => item.id));
const CONFIDENCE_LEVELS = new Set(["low", "medium", "high"]);
const TENDENCY_STATUSES = new Set(["hypothesis", "repeated", "challenged", "retired"]);
const EVIDENCE_KINDS = new Set(["support", "counterexample"]);
const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function safeText(value, max = 400) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max)
    : "";
}

function safeDate(value) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return "";
  return new Date(value).toISOString();
}

function safeId(value, fallback) {
  return typeof value === "string" && ID_PATTERN.test(value) ? value : fallback;
}

function makeId(prefix, now, index = 0) {
  const stamp = now instanceof Date ? now.getTime() : Date.now();
  const salt = Math.floor(Math.random() * 0x1fffffff).toString(36);
  return `${prefix}-${stamp.toString(36)}-${index.toString(36)}-${salt}`;
}

function safeTimestamp(value, report) {
  const timestampMs = Number(value);
  if (!Number.isFinite(timestampMs) || timestampMs < 0 || timestampMs > 14_400_000) {
    throw new Error("Evidence timestamp must be a valid non-negative match time.");
  }
  const duration = Number(report?.summary?.durationMs);
  if (duration > 0 && timestampMs > duration) {
    throw new Error("Evidence timestamp must fall inside the selected match duration.");
  }
  return Math.round(timestampMs);
}

function safeExternalUrl(value) {
  const text = safeText(value, 500);
  if (!text) return "";
  try {
    const url = new URL(text);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function normaliseOpponent(input, index = 0) {
  if (!isRecord(input)) return null;
  const createdAt = safeDate(input.createdAt);
  const updatedAt = safeDate(input.updatedAt) || createdAt;
  const label = safeText(input.label, 64);
  if (!createdAt || !label) return null;
  return {
    id: safeId(input.id, `opponent-${index + 1}`),
    label,
    notes: safeText(input.notes, 500),
    createdAt,
    updatedAt
  };
}

function normaliseEvidence(input, index = 0) {
  if (!isRecord(input)) return null;
  const createdAt = safeDate(input.createdAt);
  const reportId = safeText(input.reportId, 100);
  const kind = EVIDENCE_KINDS.has(input.kind) ? input.kind : null;
  const timestampMs = Number(input.timestampMs);
  if (!createdAt || !reportId || !kind || !Number.isFinite(timestampMs) || timestampMs < 0 || timestampMs > 14_400_000) return null;
  return {
    id: safeId(input.id, `evidence-${index + 1}`),
    kind,
    reportId,
    timestampMs: Math.round(timestampMs),
    note: safeText(input.note, 300),
    createdAt
  };
}

function normaliseObservation(input, index = 0) {
  if (!isRecord(input)) return null;
  const createdAt = safeDate(input.createdAt);
  const updatedAt = safeDate(input.updatedAt) || createdAt;
  const opponentId = safeText(input.opponentId, 100);
  const category = CATEGORY_IDS.has(input.category) ? input.category : "other";
  const statement = safeText(input.statement, 500);
  if (!createdAt || !opponentId || !statement) return null;
  const evidence = Array.isArray(input.evidence)
    ? input.evidence.slice(-MAX_TENDENCY_EVIDENCE).map(normaliseEvidence).filter(Boolean)
    : [];
  const confidence = CONFIDENCE_LEVELS.has(input.confidence) ? input.confidence : "low";
  const status = TENDENCY_STATUSES.has(input.status) ? input.status : "hypothesis";
  // Imported records cannot claim a stronger state than their evidence supports.
  const supportReports = new Set(evidence.filter((item) => item.kind === "support").map((item) => item.reportId));
  const hasCounterexample = evidence.some((item) => item.kind === "counterexample");
  const safeStatus = status === "repeated" && supportReports.size < 2
    ? "hypothesis"
    : status === "challenged" && !hasCounterexample
      ? "hypothesis"
      : status;
  return {
    id: safeId(input.id, `observation-${index + 1}`),
    opponentId,
    category,
    statement,
    context: safeText(input.context, 500),
    confidence,
    status: safeStatus,
    referenceUrl: safeExternalUrl(input.referenceUrl),
    evidence,
    createdAt,
    updatedAt
  };
}

export function normalizeMatchIntelligenceStore(input) {
  const source = isRecord(input) ? input : {};
  const opponents = Array.isArray(source.opponents)
    ? source.opponents.slice(-MAX_OPPONENT_PROFILES).map(normaliseOpponent).filter(Boolean)
    : [];
  const opponentIds = new Set(opponents.map((item) => item.id));
  const seenOpponents = new Set();
  const cleanOpponents = opponents.filter((item) => {
    if (seenOpponents.has(item.id)) return false;
    seenOpponents.add(item.id);
    return true;
  });
  const observations = Array.isArray(source.observations)
    ? source.observations.slice(-MAX_TENDENCY_OBSERVATIONS).map(normaliseObservation).filter((item) => item && opponentIds.has(item.opponentId))
    : [];
  const seenObservations = new Set();
  const cleanObservations = observations.filter((item) => {
    if (seenObservations.has(item.id)) return false;
    seenObservations.add(item.id);
    return true;
  });
  return { schemaVersion: 1, opponents: cleanOpponents, observations: cleanObservations };
}

export function createEmptyMatchIntelligenceStore() {
  return { schemaVersion: 1, opponents: [], observations: [] };
}

export function loadMatchIntelligenceStore(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") return createEmptyMatchIntelligenceStore();
  try {
    const raw = storage.getItem(MATCH_INTELLIGENCE_STORAGE_KEY);
    return raw ? normalizeMatchIntelligenceStore(JSON.parse(raw)) : createEmptyMatchIntelligenceStore();
  } catch {
    return createEmptyMatchIntelligenceStore();
  }
}

export function saveMatchIntelligenceStore(store, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const clean = normalizeMatchIntelligenceStore(store);
    storage.setItem(MATCH_INTELLIGENCE_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

function findReport(reports, reportId) {
  return Array.isArray(reports) ? reports.find((item) => item?.id === reportId) ?? null : null;
}

export function createOpponentProfile(storeInput, input, now = new Date()) {
  const store = normalizeMatchIntelligenceStore(storeInput);
  const label = safeText(input?.label, 64);
  if (!label) throw new Error("Enter a short opponent label or pseudonym.");
  const existing = store.opponents.find((item) => item.label.toLocaleLowerCase() === label.toLocaleLowerCase());
  if (existing) return { store, opponent: existing };
  if (store.opponents.length >= MAX_OPPONENT_PROFILES) throw new Error(`The workspace supports up to ${MAX_OPPONENT_PROFILES} opponent labels.`);
  const created = now instanceof Date ? now : new Date();
  const opponent = {
    id: makeId("opponent", created, store.opponents.length),
    label,
    notes: safeText(input?.notes, 500),
    createdAt: created.toISOString(),
    updatedAt: created.toISOString()
  };
  return { store: { ...store, opponents: [...store.opponents, opponent] }, opponent };
}

export function createTendencyObservation(storeInput, input, reports, now = new Date()) {
  const store = normalizeMatchIntelligenceStore(storeInput);
  const opponentId = safeText(input?.opponentId, 100);
  if (!store.opponents.some((item) => item.id === opponentId)) throw new Error("Choose an opponent label before saving an observation.");
  if (store.observations.length >= MAX_TENDENCY_OBSERVATIONS) throw new Error(`The workspace supports up to ${MAX_TENDENCY_OBSERVATIONS} observations.`);
  const report = findReport(reports, input?.reportId);
  if (!report) throw new Error("Choose a saved Match Vault report as the first evidence source.");
  const timestampMs = safeTimestamp(input?.timestampMs, report);
  const statement = safeText(input?.statement, 500);
  if (!statement) throw new Error("Describe the observed pattern before saving it.");
  const created = now instanceof Date ? now : new Date();
  const evidence = {
    id: makeId("evidence", created),
    kind: "support",
    reportId: report.id,
    timestampMs,
    note: safeText(input?.evidenceNote, 300),
    createdAt: created.toISOString()
  };
  const observation = normaliseObservation({
    id: makeId("tendency", created, store.observations.length),
    opponentId,
    category: input?.category,
    statement,
    context: input?.context,
    confidence: input?.confidence,
    status: "hypothesis",
    referenceUrl: safeExternalUrl(input?.referenceUrl),
    evidence: [evidence],
    createdAt: created.toISOString(),
    updatedAt: created.toISOString()
  });
  return { ...store, observations: [...store.observations, observation] };
}

export function addTendencyEvidence(storeInput, observationId, input, reports, now = new Date()) {
  const store = normalizeMatchIntelligenceStore(storeInput);
  const index = store.observations.findIndex((item) => item.id === observationId);
  if (index < 0) throw new Error("Choose an existing observation first.");
  const observation = store.observations[index];
  const report = findReport(reports, input?.reportId);
  if (!report) throw new Error("Choose a saved Match Vault report for this evidence.");
  if (!EVIDENCE_KINDS.has(input?.kind)) throw new Error("Choose supporting evidence or a counterexample.");
  if (observation.evidence.length >= MAX_TENDENCY_EVIDENCE) throw new Error(`An observation supports up to ${MAX_TENDENCY_EVIDENCE} evidence links.`);
  const timestampMs = safeTimestamp(input?.timestampMs, report);
  const note = safeText(input?.note, 300);
  const duplicate = observation.evidence.some((item) => item.reportId === report.id && item.timestampMs === timestampMs && item.kind === input.kind);
  if (duplicate) throw new Error("That report timestamp is already linked with the same evidence type.");
  const created = now instanceof Date ? now : new Date();
  const evidence = {
    id: makeId("evidence", created, observation.evidence.length),
    kind: input.kind,
    reportId: report.id,
    timestampMs,
    note,
    createdAt: created.toISOString()
  };
  const nextObservation = normaliseObservation({
    ...observation,
    evidence: [...observation.evidence, evidence],
    // New evidence reopens the item for explicit human review.
    status: "hypothesis",
    updatedAt: created.toISOString()
  });
  const observations = [...store.observations];
  observations[index] = nextObservation;
  return { ...store, observations };
}

export function setTendencyStatus(storeInput, observationId, status, now = new Date()) {
  const store = normalizeMatchIntelligenceStore(storeInput);
  if (!TENDENCY_STATUSES.has(status)) throw new Error("Choose a valid review status.");
  const index = store.observations.findIndex((item) => item.id === observationId);
  if (index < 0) throw new Error("Observation was not found.");
  const observation = store.observations[index];
  const supportReportCount = new Set(observation.evidence.filter((item) => item.kind === "support").map((item) => item.reportId)).size;
  const counterexampleCount = observation.evidence.filter((item) => item.kind === "counterexample").length;
  if (status === "repeated" && supportReportCount < 2) {
    throw new Error("Mark this as repeated only after supporting evidence from at least two different saved matches is linked.");
  }
  if (status === "challenged" && counterexampleCount < 1) {
    throw new Error("Link at least one counterexample before marking this observation as challenged.");
  }
  const updated = { ...observation, status, updatedAt: (now instanceof Date ? now : new Date()).toISOString() };
  const observations = [...store.observations];
  observations[index] = updated;
  return { ...store, observations };
}

export function deleteTendencyObservation(storeInput, observationId) {
  const store = normalizeMatchIntelligenceStore(storeInput);
  return { ...store, observations: store.observations.filter((item) => item.id !== observationId) };
}

export function deleteOpponentProfile(storeInput, opponentId) {
  const store = normalizeMatchIntelligenceStore(storeInput);
  if (store.observations.some((item) => item.opponentId === opponentId)) {
    throw new Error("Delete or reassign this opponent's observations before removing its label.");
  }
  return { ...store, opponents: store.opponents.filter((item) => item.id !== opponentId) };
}

export function buildOpponentReviewSummary(storeInput, reports = []) {
  const store = normalizeMatchIntelligenceStore(storeInput);
  const reportIds = new Set((Array.isArray(reports) ? reports : []).map((item) => item?.id).filter(Boolean));
  const evidence = store.observations.flatMap((item) => item.evidence.map((link) => ({ ...link, observationId: item.id })));
  const linkedEvidence = evidence.filter((item) => reportIds.has(item.reportId));
  const missingEvidence = evidence.filter((item) => !reportIds.has(item.reportId));
  const statusCounts = Object.fromEntries([...TENDENCY_STATUSES].map((status) => [status, store.observations.filter((item) => item.status === status).length]));
  const categoryCounts = Object.fromEntries(TENDENCY_CATEGORIES.map((category) => [category.id, store.observations.filter((item) => item.category === category.id).length]));
  return {
    opponentCount: store.opponents.length,
    observationCount: store.observations.length,
    evidenceCount: evidence.length,
    linkedEvidenceCount: linkedEvidence.length,
    missingEvidenceCount: missingEvidence.length,
    reportsReferenced: new Set(linkedEvidence.map((item) => item.reportId)).size,
    statusCounts,
    categoryCounts,
    interpretation: "These are user-authored observations linked to saved reports. Forge does not automatically detect opponent tendencies or infer intent."
  };
}

export function buildMatchReviewTimeline(reportsInput, { limit = 200 } = {}) {
  const reports = Array.isArray(reportsInput) ? reportsInput : [];
  const cap = Math.max(1, Math.min(500, Number.isInteger(limit) ? limit : 200));
  const items = [];
  for (const report of reports) {
    if (!report || typeof report.id !== "string") continue;
    const matchCreatedAt = safeDate(report.createdAt);
    for (const event of Array.isArray(report.events) ? report.events : []) {
      const timestampMs = Number(event?.timestampMs);
      if (!Number.isFinite(timestampMs) || timestampMs < 0) continue;
      items.push({
        id: `${report.id}:event:${timestampMs}:${items.length}`,
        reportId: report.id,
        reportTitle: safeText(report.title, 120) || "Saved match",
        matchCreatedAt,
        timestampMs,
        kind: event.kind === "ko" ? "recorded-ko" : "recorded-marker",
        label: safeText(event.label, 120) || "Recorded replay event",
        evidence: "Recorded replay marker"
      });
    }
    for (const annotation of Array.isArray(report.annotations) ? report.annotations : []) {
      const timestampMs = Number(annotation?.timestampMs);
      if (!Number.isFinite(timestampMs) || timestampMs < 0) continue;
      const type = ["observation", "question", "hypothesis"].includes(annotation.type) ? annotation.type : "observation";
      items.push({
        id: `${report.id}:annotation:${annotation.id ?? items.length}`,
        reportId: report.id,
        reportTitle: safeText(report.title, 120) || "Saved match",
        matchCreatedAt,
        timestampMs,
        kind: `user-${type}`,
        label: safeText(annotation.text, 400),
        evidence: "User-authored timestamp annotation"
      });
    }
  }
  return items.sort((a, b) => (b.matchCreatedAt || "").localeCompare(a.matchCreatedAt || "") || a.timestampMs - b.timestampMs).slice(0, cap);
}

export function createMatchIntelligencePack(storeInput, options = {}) {
  const store = normalizeMatchIntelligenceStore(storeInput);
  const pack = {
    format: MATCH_INTELLIGENCE_FORMAT,
    version: MATCH_INTELLIGENCE_VERSION,
    createdAt: (options.now instanceof Date ? options.now : new Date()).toISOString(),
    opponentCount: store.opponents.length,
    observationCount: store.observations.length,
    store
  };
  if (new TextEncoder().encode(JSON.stringify(pack)).byteLength > MAX_MATCH_INTELLIGENCE_BYTES) {
    throw new Error("Match intelligence backup exceeds the 1 MB export limit.");
  }
  return pack;
}

export function parseMatchIntelligencePack(text) {
  if (typeof text !== "string" || new TextEncoder().encode(text).byteLength > MAX_MATCH_INTELLIGENCE_BYTES) {
    throw new Error("Match intelligence backup must be a text file no larger than 1 MB.");
  }
  let parsed;
  try { parsed = JSON.parse(text); }
  catch { throw new Error("Match intelligence backup is not valid JSON."); }
  if (!isRecord(parsed) || parsed.format !== MATCH_INTELLIGENCE_FORMAT || parsed.version !== MATCH_INTELLIGENCE_VERSION || !isRecord(parsed.store)) {
    throw new Error("Unsupported match intelligence backup format or version.");
  }
  const store = normalizeMatchIntelligenceStore(parsed.store);
  if (store.opponents.length !== (parsed.store.opponents ?? []).length || store.observations.length !== (parsed.store.observations ?? []).length) {
    // Invalid references/records are not silently accepted into a restored pack.
    throw new Error("Backup contains invalid opponent or observation records. Nothing was imported.");
  }
  return store;
}

function stable(value) {
  return JSON.stringify(value);
}

export function previewMatchIntelligenceImport(existingInput, incomingInput) {
  const existing = normalizeMatchIntelligenceStore(existingInput);
  const incoming = normalizeMatchIntelligenceStore(incomingInput);
  const additions = { opponents: [], observations: [] };
  const duplicates = { opponents: [], observations: [] };
  const conflicts = [];
  for (const kind of ["opponents", "observations"]) {
    const current = new Map(existing[kind].map((item) => [item.id, item]));
    const seen = new Map();
    for (const item of incoming[kind]) {
      const prior = current.get(item.id) ?? seen.get(item.id);
      if (!prior) {
        additions[kind].push(item);
        seen.set(item.id, item);
      } else if (stable(prior) === stable(item)) duplicates[kind].push(item);
      else conflicts.push({ kind, id: item.id, label: item.label ?? item.statement ?? item.id });
    }
  }
  const mergedOpponentIds = new Set([...existing.opponents, ...additions.opponents].map((item) => item.id));
  const orphaned = additions.observations.filter((item) => !mergedOpponentIds.has(item.opponentId));
  if (orphaned.length) conflicts.push(...orphaned.map((item) => ({ kind: "observation", id: item.id, label: item.statement, reason: "missing-opponent" })));
  return { additions, duplicates, conflicts };
}

export function mergeMatchIntelligenceImport(existingInput, incomingInput) {
  const existing = normalizeMatchIntelligenceStore(existingInput);
  const preview = previewMatchIntelligenceImport(existing, incomingInput);
  if (preview.conflicts.length) throw new Error(`Import has ${preview.conflicts.length} conflict(s). Nothing was changed.`);
  if (existing.opponents.length + preview.additions.opponents.length > MAX_OPPONENT_PROFILES) throw new Error(`Import would exceed the ${MAX_OPPONENT_PROFILES}-opponent limit.`);
  if (existing.observations.length + preview.additions.observations.length > MAX_TENDENCY_OBSERVATIONS) throw new Error(`Import would exceed the ${MAX_TENDENCY_OBSERVATIONS}-observation limit.`);
  return normalizeMatchIntelligenceStore({
    schemaVersion: 1,
    opponents: [...existing.opponents, ...preview.additions.opponents],
    observations: [...existing.observations, ...preview.additions.observations]
  });
}
