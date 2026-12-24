export const STUDY_WORKSPACE_STORAGE_KEY = "forge.study.workspace.v1";
export const STUDY_WORKSPACE_FORMAT = "forge-study-workspace";
export const STUDY_WORKSPACE_VERSION = 1;
export const MAX_STUDY_WORKSPACE_BYTES = 1_000_000;
export const MAX_STUDY_COLLECTIONS = 80;
export const MAX_STUDY_ITEMS = 400;
export const MAX_STUDY_SESSIONS = 600;

export const STUDY_ITEM_KINDS = [
  "reference", "video", "replay", "player-profile", "tournament-event", "match-set"
];
export const STUDY_SOURCE_KINDS = ["official", "community", "personal", "user-provided", "not-specified"];
export const STUDY_SOURCE_STATUSES = ["unreviewed", "opened", "needs-review"];

const idPattern = /^[a-z0-9][a-z0-9-]{2,79}$/i;
const validDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const validIso = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value)) && value.length <= 40;

function cleanText(value, field, max, { required = false } = {}) {
  if (typeof value !== "string") {
    if (required) throw new Error(`${field} must be text.`);
    return "";
  }
  const text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (required && !text) throw new Error(`${field} is required.`);
  if (text.length > max) throw new Error(`${field} must be ${max} characters or fewer.`);
  return text;
}

function cleanId(value, field) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !idPattern.test(value)) throw new Error(`${field} is not a valid record ID.`);
  return value;
}

function requiredId(value, field) {
  const id = cleanId(value, field);
  if (!id) throw new Error(`${field} is required.`);
  return id;
}

function cleanIdList(value, field, max) {
  if (!Array.isArray(value) || value.length > max) throw new Error(`${field} must contain no more than ${max} IDs.`);
  const ids = value.map((id) => cleanId(id, field));
  if (ids.some((id) => !id)) throw new Error(`${field} cannot contain empty IDs.`);
  return [...new Set(ids)];
}

function cleanTags(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 20) throw new Error("Tags must contain no more than 20 entries.");
  return [...new Set(value.map((tag, index) => cleanText(tag, `tags[${index}]`, 32, { required: true })))];
}

function cleanUrl(value, field = "URL") {
  const text = cleanText(value ?? "", field, 1200);
  if (!text) return "";
  let url;
  try { url = new URL(text); } catch { throw new Error(`${field} must be a valid HTTPS URL.`); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error(`${field} must be a credential-free HTTPS URL.`);
  return url.href;
}

function createId(prefix, options = {}) {
  if (options.id) return cleanId(options.id, "id");
  const now = typeof options.now === "function" ? options.now() : new Date();
  const time = now instanceof Date ? now.getTime() : Number(now);
  const random = typeof options.random === "function" ? options.random() : Math.random();
  return `${prefix}-${Math.max(0, time).toString(36)}-${Math.floor(Math.abs(random) * 0xFFFFFF).toString(36).padStart(5, "0")}`;
}

function nowIso(options = {}) {
  const value = typeof options.now === "function" ? options.now() : new Date();
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("A valid date is required.");
  return date.toISOString();
}

export function createEmptyStudyWorkspace() {
  return { version: 1, collections: [], items: [], sessions: [] };
}

export function parseStudyTimestamp(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 86400) return value;
  if (typeof value !== "string") throw new Error("Bookmark time must use MM:SS or HH:MM:SS.");
  const parts = value.trim().split(":");
  if (parts.length !== 2 && parts.length !== 3) throw new Error("Bookmark time must use MM:SS or HH:MM:SS.");
  if (!parts.every((part) => /^\d{1,2}$/.test(part))) throw new Error("Bookmark time must use numeric MM:SS or HH:MM:SS.");
  const nums = parts.map(Number);
  const seconds = parts.length === 2 ? nums[0] * 60 + nums[1] : nums[0] * 3600 + nums[1] * 60 + nums[2];
  const validTail = parts.length === 2 ? nums[1] < 60 : nums[1] < 60 && nums[2] < 60;
  if (!validTail || seconds > 86400) throw new Error("Bookmark time is outside the supported range.");
  return seconds;
}

export function formatStudyTimestamp(seconds) {
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 86400) return "";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return hours ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export function validateStudyCollection(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Study collection must be an object.");
  const id = requiredId(input.id, "collection id");
  const name = cleanText(input.name, "Collection name", 80, { required: true });
  const description = cleanText(input.description ?? "", "Collection description", 300);
  const createdAt = input.createdAt ?? new Date().toISOString();
  const updatedAt = input.updatedAt ?? createdAt;
  if (!validIso(createdAt) || !validIso(updatedAt)) throw new Error(`Collection ${id} has an invalid timestamp.`);
  return { id, name, description, archived: Boolean(input.archived), createdAt, updatedAt };
}

export function validateStudyItem(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Saved study item must be an object.");
  const id = requiredId(input.id, "study item id");
  if (!STUDY_ITEM_KINDS.includes(input.kind)) throw new Error(`Study item ${id} has an unsupported type.`);
  const title = cleanText(input.title, "Study item title", 120, { required: true });
  const url = cleanUrl(input.url, "Source URL");
  const sourceName = cleanText(input.sourceName ?? "", "Source name", 120);
  const sourceKind = input.sourceKind ?? "not-specified";
  const sourceStatus = input.sourceStatus ?? "unreviewed";
  if (!STUDY_SOURCE_KINDS.includes(sourceKind)) throw new Error(`Study item ${id} has an unsupported source class.`);
  if (!STUDY_SOURCE_STATUSES.includes(sourceStatus)) throw new Error(`Study item ${id} has an unsupported source status.`);
  const sourceCheckedOn = input.sourceCheckedOn ?? null;
  if (sourceCheckedOn !== null && !validDate(sourceCheckedOn)) throw new Error(`Study item ${id} has an invalid source check date.`);
  const eventDate = input.eventDate ?? null;
  if (eventDate !== null && !validDate(eventDate)) throw new Error(`Study item ${id} has an invalid event date.`);
  const bookmarkSeconds = input.bookmarkSeconds ?? null;
  if (bookmarkSeconds !== null && (!Number.isInteger(bookmarkSeconds) || bookmarkSeconds < 0 || bookmarkSeconds > 86400)) throw new Error(`Study item ${id} has an invalid bookmark timestamp.`);
  if (bookmarkSeconds !== null && !["video", "replay", "match-set"].includes(input.kind)) throw new Error(`Study item ${id} can only use a media timestamp for a video, replay or match/set record.`);
  const collectionIds = cleanIdList(input.collectionIds ?? [], "Collection links", MAX_STUDY_COLLECTIONS);
  const linkedKnowledgeId = cleanId(input.linkedKnowledgeId, "Knowledge reference link");
  const createdAt = input.createdAt ?? new Date().toISOString();
  const updatedAt = input.updatedAt ?? createdAt;
  if (!validIso(createdAt) || !validIso(updatedAt)) throw new Error(`Study item ${id} has an invalid timestamp.`);
  return {
    id, kind: input.kind, title, url, sourceName, sourceKind, sourceStatus, sourceCheckedOn, eventDate,
    context: cleanText(input.context ?? "", "Context", 240), bookmarkSeconds,
    observation: cleanText(input.observation ?? "", "Observed notes", 1400),
    interpretation: cleanText(input.interpretation ?? "", "Personal interpretation", 1400),
    openQuestion: cleanText(input.openQuestion ?? "", "Open question", 500),
    nextStep: cleanText(input.nextStep ?? "", "Next study step", 500),
    tags: cleanTags(input.tags), collectionIds, linkedKnowledgeId, createdAt, updatedAt
  };
}

export function validateStudySession(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Study session must be an object.");
  const id = requiredId(input.id, "study session id");
  const studyDate = input.studyDate;
  if (!validDate(studyDate)) throw new Error(`Study session ${id} has an invalid date.`);
  const minutes = input.minutes;
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) throw new Error(`Study session ${id} duration must be from 1 to 600 minutes.`);
  const itemId = cleanId(input.itemId, "Study item link");
  const collectionId = cleanId(input.collectionId, "Study collection link");
  const createdAt = input.createdAt ?? new Date().toISOString();
  const updatedAt = input.updatedAt ?? createdAt;
  if (!validIso(createdAt) || !validIso(updatedAt)) throw new Error(`Study session ${id} has an invalid timestamp.`);
  return {
    id, title: cleanText(input.title, "Study session title", 120, { required: true }),
    studyDate, minutes, itemId, collectionId,
    evidence: cleanText(input.evidence ?? "", "Source observations", 1400),
    interpretation: cleanText(input.interpretation ?? "", "Interpretation", 1400),
    openQuestion: cleanText(input.openQuestion ?? "", "Open question", 500),
    nextStep: cleanText(input.nextStep ?? "", "Next step", 500),
    tags: cleanTags(input.tags), createdAt, updatedAt
  };
}

export function validateStudyWorkspace(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Study workspace must be an object.");
  if (input.version !== 1) throw new Error("Unsupported study workspace version.");
  if (!Array.isArray(input.collections) || input.collections.length > MAX_STUDY_COLLECTIONS) throw new Error(`Study workspace supports up to ${MAX_STUDY_COLLECTIONS} collections.`);
  if (!Array.isArray(input.items) || input.items.length > MAX_STUDY_ITEMS) throw new Error(`Study workspace supports up to ${MAX_STUDY_ITEMS} saved items.`);
  if (!Array.isArray(input.sessions) || input.sessions.length > MAX_STUDY_SESSIONS) throw new Error(`Study workspace supports up to ${MAX_STUDY_SESSIONS} study sessions.`);
  const collections = input.collections.map(validateStudyCollection);
  const items = input.items.map(validateStudyItem);
  const sessions = input.sessions.map(validateStudySession);
  const checkUnique = (records, label) => {
    const ids = records.map((record) => record.id);
    if (new Set(ids).size !== ids.length) throw new Error(`Study workspace contains duplicate ${label} IDs.`);
  };
  checkUnique(collections, "collection");
  checkUnique(items, "item");
  checkUnique(sessions, "session");
  const collectionIds = new Set(collections.map((item) => item.id));
  const itemIds = new Set(items.map((item) => item.id));
  for (const item of items) for (const collectionId of item.collectionIds) {
    if (!collectionIds.has(collectionId)) throw new Error(`Study item ${item.id} links to missing collection ${collectionId}.`);
  }
  for (const session of sessions) {
    if (session.itemId && !itemIds.has(session.itemId)) throw new Error(`Study session ${session.id} links to missing item ${session.itemId}.`);
    if (session.collectionId && !collectionIds.has(session.collectionId)) throw new Error(`Study session ${session.id} links to missing collection ${session.collectionId}.`);
  }
  return { version: 1, collections, items, sessions };
}

export function createStudyCollection(input, options = {}) {
  const now = nowIso(options);
  return validateStudyCollection({
    id: createId("collection", options), name: input?.name, description: input?.description ?? "",
    archived: false, createdAt: now, updatedAt: now
  });
}

export function createStudyItem(input, workspace, options = {}) {
  const current = validateStudyWorkspace(workspace);
  const now = nowIso(options);
  const candidate = validateStudyItem({
    ...input, id: createId("study-item", options), createdAt: now, updatedAt: now
  });
  const collectionIds = new Set(current.collections.map((item) => item.id));
  for (const collectionId of candidate.collectionIds) if (!collectionIds.has(collectionId)) throw new Error(`Choose an existing collection before saving (${collectionId} was not found).`);
  return candidate;
}

export function createStudySession(input, workspace, options = {}) {
  const current = validateStudyWorkspace(workspace);
  const now = nowIso(options);
  const candidate = validateStudySession({
    ...input, id: createId("study-session", options), createdAt: now, updatedAt: now
  });
  if (candidate.itemId && !current.items.some((item) => item.id === candidate.itemId)) throw new Error("Choose an existing saved study item.");
  if (candidate.collectionId && !current.collections.some((item) => item.id === candidate.collectionId)) throw new Error("Choose an existing study collection.");
  return candidate;
}

export function updateStudyCollection(workspace, id, patch, options = {}) {
  const current = validateStudyWorkspace(workspace);
  const previous = current.collections.find((item) => item.id === id);
  if (!previous) throw new Error("Study collection was not found.");
  const next = validateStudyCollection({ ...previous, ...patch, id, createdAt: previous.createdAt, updatedAt: nowIso(options) });
  return validateStudyWorkspace({ ...current, collections: current.collections.map((item) => item.id === id ? next : item) });
}

export function updateStudyItem(workspace, id, patch, options = {}) {
  const current = validateStudyWorkspace(workspace);
  const previous = current.items.find((item) => item.id === id);
  if (!previous) throw new Error("Saved study item was not found.");
  const next = validateStudyItem({ ...previous, ...patch, id, createdAt: previous.createdAt, updatedAt: nowIso(options) });
  const collectionIds = new Set(current.collections.map((item) => item.id));
  if (next.collectionIds.some((collectionId) => !collectionIds.has(collectionId))) throw new Error("A selected collection no longer exists.");
  return validateStudyWorkspace({ ...current, items: current.items.map((item) => item.id === id ? next : item) });
}

export function deleteStudyCollection(workspace, id) {
  const current = validateStudyWorkspace(workspace);
  if (!current.collections.some((item) => item.id === id)) return current;
  return validateStudyWorkspace({
    ...current,
    collections: current.collections.filter((item) => item.id !== id),
    items: current.items.map((item) => ({ ...item, collectionIds: item.collectionIds.filter((collectionId) => collectionId !== id) })),
    sessions: current.sessions.map((session) => session.collectionId === id ? { ...session, collectionId: null } : session)
  });
}

export function deleteStudyItem(workspace, id) {
  const current = validateStudyWorkspace(workspace);
  if (!current.items.some((item) => item.id === id)) return current;
  return validateStudyWorkspace({
    ...current,
    items: current.items.filter((item) => item.id !== id),
    sessions: current.sessions.map((session) => session.itemId === id ? { ...session, itemId: null } : session)
  });
}

export function deleteStudySession(workspace, id) {
  const current = validateStudyWorkspace(workspace);
  return validateStudyWorkspace({ ...current, sessions: current.sessions.filter((session) => session.id !== id) });
}

export function loadStudyWorkspace(storage) {
  if (!storage) return createEmptyStudyWorkspace();
  try {
    const raw = storage.getItem(STUDY_WORKSPACE_STORAGE_KEY);
    return raw ? validateStudyWorkspace(JSON.parse(raw)) : createEmptyStudyWorkspace();
  } catch { return createEmptyStudyWorkspace(); }
}

export function saveStudyWorkspace(storage, workspace) {
  if (!storage) throw new Error("Browser storage is unavailable; the study workspace cannot be saved on this device.");
  const safe = validateStudyWorkspace(workspace);
  storage.setItem(STUDY_WORKSPACE_STORAGE_KEY, JSON.stringify(safe));
  return safe;
}

export function searchStudyItems(items, query = "", collectionId = "all", kind = "all") {
  const term = String(query ?? "").trim().toLowerCase();
  return items.filter((item) => {
    if (collectionId !== "all" && !item.collectionIds.includes(collectionId)) return false;
    if (kind !== "all" && item.kind !== kind) return false;
    if (!term) return true;
    return [item.title, item.sourceName, item.context, item.observation, item.interpretation, item.openQuestion, item.nextStep, ...item.tags]
      .join(" ").toLowerCase().includes(term);
  }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getStudyWorkspaceSummary(workspace) {
  const safe = validateStudyWorkspace(workspace);
  return {
    collections: safe.collections.filter((item) => !item.archived).length,
    archivedCollections: safe.collections.filter((item) => item.archived).length,
    items: safe.items.length,
    videos: safe.items.filter((item) => item.kind === "video" || item.kind === "match-set").length,
    sessions: safe.sessions.length,
    totalMinutes: safe.sessions.reduce((total, session) => total + session.minutes, 0),
    needsReview: safe.items.filter((item) => item.sourceStatus === "needs-review").length
  };
}

export function createStudyWorkspacePack(workspace, options = {}) {
  const safe = validateStudyWorkspace(workspace);
  const createdAt = options.createdAt ?? new Date().toISOString();
  if (!validIso(createdAt)) throw new Error("Study backup creation date must be a valid ISO timestamp.");
  const pack = {
    format: STUDY_WORKSPACE_FORMAT,
    formatVersion: STUDY_WORKSPACE_VERSION,
    createdAt,
    createdBy: "Forge Brawlhalla Pro Coach",
    workspace: safe
  };
  const text = JSON.stringify(pack);
  const bytes = typeof TextEncoder === "function" ? new TextEncoder().encode(text).length : text.length;
  if (bytes > MAX_STUDY_WORKSPACE_BYTES) throw new Error("Study workspace backup exceeds the 1 MB export limit.");
  return pack;
}

export function parseStudyWorkspacePack(text) {
  if (typeof text !== "string") throw new Error("Study workspace backup must be UTF-8 text.");
  const bytes = typeof TextEncoder === "function" ? new TextEncoder().encode(text).length : text.length;
  if (bytes > MAX_STUDY_WORKSPACE_BYTES) throw new Error("Study workspace backup exceeds the 1 MB import limit.");
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("The selected file is not valid JSON."); }
  if (parsed?.format !== STUDY_WORKSPACE_FORMAT || parsed?.formatVersion !== STUDY_WORKSPACE_VERSION) throw new Error("Unrecognised Forge study workspace format or version.");
  if (!validIso(parsed.createdAt)) throw new Error("Study workspace backup has an invalid creation timestamp.");
  return { format: parsed.format, formatVersion: parsed.formatVersion, createdAt: parsed.createdAt, workspace: validateStudyWorkspace(parsed.workspace) };
}

function classifyRecords(existing, incoming) {
  const map = new Map(existing.map((item) => [item.id, item]));
  const additions = [];
  const duplicates = [];
  const conflicts = [];
  for (const item of incoming) {
    const current = map.get(item.id);
    if (!current) additions.push(item);
    else if (JSON.stringify(current) === JSON.stringify(item)) duplicates.push(item.id);
    else conflicts.push({ id: item.id, title: item.name ?? item.title });
  }
  return { additions, duplicates, conflicts };
}

export function previewStudyWorkspaceImport(existingWorkspace, incomingWorkspace) {
  const existing = validateStudyWorkspace(existingWorkspace);
  const incoming = validateStudyWorkspace(incomingWorkspace);
  const collections = classifyRecords(existing.collections, incoming.collections);
  const items = classifyRecords(existing.items, incoming.items);
  const sessions = classifyRecords(existing.sessions, incoming.sessions);
  const conflicts = [
    ...collections.conflicts.map((item) => ({ type: "collection", ...item })),
    ...items.conflicts.map((item) => ({ type: "item", ...item })),
    ...sessions.conflicts.map((item) => ({ type: "session", ...item }))
  ];
  const mergedCounts = {
    collections: existing.collections.length + collections.additions.length,
    items: existing.items.length + items.additions.length,
    sessions: existing.sessions.length + sessions.additions.length
  };
  const exceedsCountLimit = mergedCounts.collections > MAX_STUDY_COLLECTIONS || mergedCounts.items > MAX_STUDY_ITEMS || mergedCounts.sessions > MAX_STUDY_SESSIONS;
  const additions = collections.additions.length + items.additions.length + sessions.additions.length;
  return {
    collections, items, sessions, conflicts, mergedCounts, exceedsCountLimit,
    canImport: conflicts.length === 0 && additions > 0 && !exceedsCountLimit,
    additionCount: additions,
    duplicateCount: collections.duplicates.length + items.duplicates.length + sessions.duplicates.length
  };
}

export function mergeStudyWorkspaceImport(existingWorkspace, incomingWorkspace) {
  const existing = validateStudyWorkspace(existingWorkspace);
  const incoming = validateStudyWorkspace(incomingWorkspace);
  const preview = previewStudyWorkspaceImport(existing, incoming);
  if (preview.conflicts.length) throw new Error(`Import stopped: conflicting study record IDs (${preview.conflicts.map((item) => `${item.type}:${item.id}`).join(", ")}). Nothing was overwritten.`);
  if (preview.exceedsCountLimit) throw new Error("Import stopped: the merged workspace would exceed one or more record limits.");
  return {
    workspace: validateStudyWorkspace({
      version: 1,
      collections: [...existing.collections, ...preview.collections.additions],
      items: [...existing.items, ...preview.items.additions],
      sessions: [...existing.sessions, ...preview.sessions.additions]
    }),
    ...preview
  };
}
