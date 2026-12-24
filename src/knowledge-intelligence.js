import { KNOWLEDGE_ENTRIES } from "./knowledge-base.js";

export const KNOWLEDGE_PACK_FORMAT = "forge-knowledge-pack";
export const KNOWLEDGE_PACK_VERSION = 1;
export const MAX_KNOWLEDGE_PACK_BYTES = 1_000_000;
export const MAX_KNOWLEDGE_PACK_ENTRIES = 500;
export const CUSTOM_KNOWLEDGE_STORAGE_KEY = "forge.knowledge.custom.v1";
export const KNOWLEDGE_REVIEW_STORAGE_KEY = "forge.knowledge.review.v1";

const requiredText = ["id", "category", "title", "summary", "sourceTitle", "sourceUrl", "sourceKind", "checkedOn", "version", "relatedView", "relatedLabel", "status", "confidence"];
const idPattern = /^[\p{L}\p{N}][\p{L}\p{N}-]{0,79}$/u;
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

function boundedString(value, max, field) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error(`Invalid knowledge entry: ${field} must be a non-empty string of at most ${max} characters.`);
  return value.trim();
}

export function validateKnowledgeEntry(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Each knowledge entry must be an object.");
  const entry = {};
  for (const field of requiredText) entry[field] = boundedString(input[field], field === "summary" ? 600 : 180, field);
  if (!idPattern.test(entry.id)) throw new Error("Knowledge entry id may contain letters, numbers and hyphens only.");
  if (!validDate(entry.checkedOn)) throw new Error(`Invalid checkedOn date for ${entry.id}.`);
  let url;
  try { url = new URL(entry.sourceUrl); } catch { throw new Error(`Invalid source URL for ${entry.id}.`); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error(`Source URL must be a credential-free HTTPS URL for ${entry.id}.`);
  if (!Array.isArray(input.facts) || input.facts.length < 2 || input.facts.length > 20) throw new Error(`Entry ${entry.id} must contain 2–20 facts.`);
  if (!Array.isArray(input.tags) || input.tags.length > 30) throw new Error(`Entry ${entry.id} must contain no more than 30 tags.`);
  entry.facts = input.facts.map((fact, index) => boundedString(fact, 800, `facts[${index}]`));
  entry.tags = [...new Set(input.tags.map((tag, index) => boundedString(tag, 48, `tags[${index}]`)))];
  if (!Number.isInteger(input.reviewDays) || input.reviewDays < 1 || input.reviewDays > 365) throw new Error(`reviewDays must be an integer from 1 to 365 for ${entry.id}.`);
  entry.reviewDays = input.reviewDays;
  return entry;
}

export function createKnowledgePack(entries = KNOWLEDGE_ENTRIES, options = {}) {
  if (!Array.isArray(entries) || entries.length > MAX_KNOWLEDGE_PACK_ENTRIES) throw new Error("Knowledge pack entry count is outside the supported limit.");
  const validated = entries.map(validateKnowledgeEntry);
  const ids = validated.map((entry) => entry.id);
  if (new Set(ids).size !== ids.length) throw new Error("Knowledge pack contains duplicate entry IDs.");
  const pack = {
    format: KNOWLEDGE_PACK_FORMAT,
    formatVersion: KNOWLEDGE_PACK_VERSION,
    createdAt: options.createdAt ?? new Date().toISOString(),
    createdBy: "Forge Brawlhalla Pro Coach",
    entries: validated
  };
  const serialized = JSON.stringify(pack);
  const byteLength = typeof TextEncoder === "function" ? new TextEncoder().encode(serialized).length : serialized.length;
  if (byteLength > MAX_KNOWLEDGE_PACK_BYTES) throw new Error("Export would exceed the 1 MB knowledge pack limit.");
  return pack;
}

export function parseKnowledgePack(text) {
  if (typeof text !== "string") throw new Error("Knowledge pack must be read as UTF-8 text.");
  const byteLength = typeof TextEncoder === "function" ? new TextEncoder().encode(text).length : text.length;
  if (byteLength > MAX_KNOWLEDGE_PACK_BYTES) throw new Error("Knowledge pack exceeds the 1 MB import limit.");
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("The selected file is not valid JSON."); }
  if (!parsed || parsed.format !== KNOWLEDGE_PACK_FORMAT || parsed.formatVersion !== KNOWLEDGE_PACK_VERSION) {
    throw new Error("Unrecognised Forge knowledge pack format or version.");
  }
  if (!Array.isArray(parsed.entries) || parsed.entries.length > MAX_KNOWLEDGE_PACK_ENTRIES) throw new Error("Knowledge pack must contain no more than 500 entries.");
  const entries = parsed.entries.map(validateKnowledgeEntry);
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) throw new Error("Knowledge pack contains duplicate entry IDs.");
  return { format: parsed.format, formatVersion: parsed.formatVersion, createdAt: String(parsed.createdAt ?? ""), entries };
}

export function previewKnowledgeImport(existingEntries, incomingEntries) {
  const existing = new Map(existingEntries.map((entry) => [entry.id, entry]));
  const additions = [];
  const duplicates = [];
  const conflicts = [];
  for (const raw of incomingEntries) {
    const entry = validateKnowledgeEntry(raw);
    const current = existing.get(entry.id);
    if (!current) additions.push(entry);
    else if (JSON.stringify(validateKnowledgeEntry(current)) === JSON.stringify(entry)) duplicates.push(entry.id);
    else conflicts.push({ id: entry.id, title: entry.title });
  }
  const exceedsCountLimit = existingEntries.length + additions.length > MAX_KNOWLEDGE_PACK_ENTRIES;
  return { additions, duplicates, conflicts, exceedsCountLimit, canImport: conflicts.length === 0 && additions.length > 0 && !exceedsCountLimit };
}

export function mergeKnowledgeEntries(existingEntries, incomingEntries) {
  const preview = previewKnowledgeImport(existingEntries, incomingEntries);
  if (preview.conflicts.length) throw new Error(`Import stopped: ${preview.conflicts.map((item) => item.id).join(", ")} already exists with different content. Rename conflicting IDs in the source pack and retry.`);
  if (preview.exceedsCountLimit) throw new Error(`Import stopped: the merged library would exceed ${MAX_KNOWLEDGE_PACK_ENTRIES} entries.`);
  return { entries: [...existingEntries.map(validateKnowledgeEntry), ...preview.additions], ...preview };
}

function readStorage(storage, key, fallback) {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

export function loadCustomKnowledgeEntries(storage) {
  const value = readStorage(storage, CUSTOM_KNOWLEDGE_STORAGE_KEY, []);
  const builtInIds = new Set(KNOWLEDGE_ENTRIES.map((entry) => entry.id));
  if (!Array.isArray(value) || value.length > MAX_KNOWLEDGE_PACK_ENTRIES - builtInIds.size) return [];
  const accepted = [];
  const seen = new Set(builtInIds);
  for (const item of value) {
    try {
      const entry = validateKnowledgeEntry(item);
      if (!seen.has(entry.id)) { accepted.push(entry); seen.add(entry.id); }
    } catch { /* Ignore malformed local entries rather than breaking startup. */ }
  }
  return accepted;
}

export function saveCustomKnowledgeEntries(storage, entries) {
  if (!storage) throw new Error("Local storage is unavailable; imported entries cannot be saved in this browser.");
  const validated = entries.map(validateKnowledgeEntry);
  const customLimit = MAX_KNOWLEDGE_PACK_ENTRIES - KNOWLEDGE_ENTRIES.length;
  if (validated.length > customLimit) throw new Error(`Too many custom knowledge entries; this build supports ${customLimit} imported records alongside its built-in library.`);
  storage.setItem(CUSTOM_KNOWLEDGE_STORAGE_KEY, JSON.stringify(validated));
  return validated;
}

export function loadKnowledgeReviewState(storage) {
  const value = readStorage(storage, KNOWLEDGE_REVIEW_STORAGE_KEY, { version: 1, entries: {} });
  if (!value || value.version !== 1 || !value.entries || typeof value.entries !== "object" || Array.isArray(value.entries)) return { version: 1, entries: {} };
  return value;
}

export function saveKnowledgeReviewState(storage, reviewState) {
  if (!storage) throw new Error("Local storage is unavailable; review changes cannot be saved.");
  const safe = { version: 1, entries: {} };
  for (const [id, state] of Object.entries(reviewState.entries ?? {})) {
    if (!idPattern.test(id) || !state || typeof state !== "object") continue;
    safe.entries[id] = {
      pending: Boolean(state.pending),
      reviewedAt: validDate(state.reviewedAt) ? state.reviewedAt : null,
      note: typeof state.note === "string" ? state.note.slice(0, 300) : ""
    };
  }
  storage.setItem(KNOWLEDGE_REVIEW_STORAGE_KEY, JSON.stringify(safe));
  return safe;
}

function daysBetween(startDate, today) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${today}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return Infinity;
  return Math.max(0, Math.floor((end - start) / 86400000));
}

export function getEditorialReviewStatus(entry, reviewState = { entries: {} }, today = new Date().toISOString().slice(0, 10)) {
  const saved = reviewState.entries?.[entry.id] ?? {};
  const reviewDate = saved.reviewedAt || entry.checkedOn;
  const ageDays = daysBetween(reviewDate, today);
  const due = ageDays > entry.reviewDays;
  const pending = Boolean(saved.pending);
  return {
    pending,
    due,
    reviewedAt: saved.reviewedAt ?? null,
    note: saved.note ?? "",
    ageDays,
    label: pending ? "Flagged" : due ? "Review due" : "Current",
    tone: pending || due ? "stale" : "current"
  };
}

export function getKnowledgeReviewQueue(entries, reviewState, today = new Date().toISOString().slice(0, 10)) {
  return entries.map((entry) => ({ entry, status: getEditorialReviewStatus(entry, reviewState, today) }))
    .filter(({ status }) => status.pending || status.due)
    .sort((a, b) => Number(b.status.pending) - Number(a.status.pending) || b.status.ageDays - a.status.ageDays || a.entry.title.localeCompare(b.entry.title));
}

export function markKnowledgeReviewed(reviewState, id, note = "", today = new Date().toISOString().slice(0, 10)) {
  if (!idPattern.test(id) || !validDate(today)) throw new Error("Invalid reference ID or review date.");
  return {
    version: 1,
    entries: {
      ...(reviewState.entries ?? {}),
      [id]: { pending: false, reviewedAt: today, note: String(note).trim().slice(0, 300) }
    }
  };
}

export function flagKnowledgeForReview(reviewState, id, note = "") {
  if (!idPattern.test(id)) throw new Error("Invalid reference ID.");
  const previous = reviewState.entries?.[id] ?? {};
  return {
    version: 1,
    entries: {
      ...(reviewState.entries ?? {}),
      [id]: { ...previous, pending: true, note: String(note).trim().slice(0, 300) }
    }
  };
}

const STUDY_LINKS = {
  "Practice & replay": ["quick-observation", "input-rhythm-audit", "complete-review"],
  "Game basics & settings": ["mechanics-vocabulary", "quick-observation"],
  "Modes & maps": ["stage-space-review", "quick-observation"],
  "Ranked & competitive": ["complete-review", "quick-observation"],
  "Progression": ["complete-review"],
  "Legends & lore": ["quick-observation"],
  "Platforms & community": ["quick-observation"],
  "Events & customization": ["quick-observation"]
};

export function getKnowledgeStudyPlanIds(entry) {
  const byCategory = STUDY_LINKS[entry.category] ?? ["quick-observation"];
  if (entry.tags?.some((tag) => /movement|input/i.test(tag))) return ["movement-audit", "input-rhythm-audit", ...byCategory].filter((id, index, all) => all.indexOf(id) === index);
  return [...byCategory];
}
