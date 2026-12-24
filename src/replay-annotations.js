/**
 * Replay Studio Annotation Layer (Master Spec §6.3 module 5).
 *
 * User-authored timestamp notes attached to a loaded replay. Annotations are
 * local, portable and clearly separated from recorded evidence: a note is an
 * observation by the user, never a fact extracted from the replay file.
 *
 * Storage is fail-closed: a damaged localStorage payload returns an empty
 * store instead of blocking the workspace. Portable packs are validated
 * before merge and duplicate IDs are skipped, mirroring the Match Vault
 * backup contract.
 */

export const REPLAY_ANNOTATION_STORAGE_KEY = "forge.replayAnnotations.v1";
export const REPLAY_ANNOTATION_FORMAT = "forge-replay-annotations";
export const REPLAY_ANNOTATION_VERSION = 1;
export const MAX_REPLAY_ANNOTATIONS = 400;
export const MAX_ANNOTATION_NOTE_LENGTH = 500;

export const ANNOTATION_TAGS = Object.freeze([
  { id: "observation", label: "Observation" },
  { id: "mistake", label: "Mistake to review" },
  { id: "good-play", label: "Good play" },
  { id: "question", label: "Open question" },
  { id: "adaptation", label: "Adaptation idea" }
]);

function finiteNonNegative(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function makeId() {
  const random = typeof crypto?.randomUUID === "function"
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(16).slice(2, 10);
  return `ann-${Date.now().toString(36)}-${random}`;
}

export function getAnnotationTagLabel(tagId) {
  return ANNOTATION_TAGS.find((tag) => tag.id === tagId)?.label ?? "Observation";
}

/**
 * Create a validated annotation record. `replayId` is the replay's own
 * fingerprint (checksum when available, otherwise the source filename) so
 * notes stay attached to the match they were written against.
 */
export function createReplayAnnotation(input = {}, options = {}) {
  const replayId = typeof input.replayId === "string" ? input.replayId.trim() : "";
  if (!replayId || replayId.length > 160) {
    throw new Error("An annotation needs the loaded replay's identifier (checksum or filename).");
  }
  if (!finiteNonNegative(input.timestampMs)) {
    throw new Error("Annotations attach to a recorded timestamp in milliseconds.");
  }
  const tag = ANNOTATION_TAGS.some((item) => item.id === input.tag) ? input.tag : "observation";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (!note) throw new Error("Write a short note before saving the annotation.");
  if (note.length > MAX_ANNOTATION_NOTE_LENGTH) {
    throw new Error(`Keep annotation notes within ${MAX_ANNOTATION_NOTE_LENGTH} characters.`);
  }
  const createdAt = options.now instanceof Date ? options.now.toISOString() : new Date().toISOString();
  return Object.freeze({
    id: makeId(),
    replayId,
    timestampMs: input.timestampMs,
    tag,
    note,
    createdAt
  });
}

export function normalizeReplayAnnotations(source) {
  if (!Array.isArray(source)) return [];
  const seen = new Set();
  const clean = [];
  for (const item of source) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id) continue;
    if (seen.has(item.id)) continue;
    if (typeof item.replayId !== "string" || !item.replayId || item.replayId.length > 160) continue;
    if (!finiteNonNegative(item.timestampMs)) continue;
    if (typeof item.note !== "string" || !item.note.trim() || item.note.length > MAX_ANNOTATION_NOTE_LENGTH) continue;
    if (typeof item.createdAt !== "string") continue;
    seen.add(item.id);
    clean.push({
      id: item.id,
      replayId: item.replayId,
      timestampMs: item.timestampMs,
      tag: ANNOTATION_TAGS.some((tag) => tag.id === item.tag) ? item.tag : "observation",
      note: item.note,
      createdAt: item.createdAt
    });
  }
  return clean.slice(0, MAX_REPLAY_ANNOTATIONS);
}

export function sortReplayAnnotations(annotations) {
  return normalizeReplayAnnotations(annotations)
    .slice()
    .sort((a, b) => a.timestampMs - b.timestampMs || a.createdAt.localeCompare(b.createdAt));
}

export function annotationsForReplay(annotations, replayId) {
  return sortReplayAnnotations(annotations).filter((item) => item.replayId === replayId);
}

export function annotationsInWindow(annotations, replayId, startMs, endMs) {
  if (!finiteNonNegative(startMs) || !finiteNonNegative(endMs) || endMs < startMs) return [];
  return annotationsForReplay(annotations, replayId)
    .filter((item) => item.timestampMs >= startMs && item.timestampMs <= endMs);
}

export function addReplayAnnotation(annotations, annotation) {
  const clean = normalizeReplayAnnotations(annotations);
  if (clean.length >= MAX_REPLAY_ANNOTATIONS) {
    throw new Error(`The annotation layer holds up to ${MAX_REPLAY_ANNOTATIONS} notes. Remove older annotations first.`);
  }
  return sortReplayAnnotations([...clean, annotation]);
}

export function updateReplayAnnotation(annotations, annotationId, patch = {}) {
  const clean = normalizeReplayAnnotations(annotations);
  let updated = null;
  const next = clean.map((item) => {
    if (item.id !== annotationId) return item;
    const note = patch.note !== undefined ? patch.note : item.note;
    if (typeof note !== "string" || !note.trim() || note.length > MAX_ANNOTATION_NOTE_LENGTH) {
      throw new Error(`Notes must contain text and stay within ${MAX_ANNOTATION_NOTE_LENGTH} characters.`);
    }
    const tag = patch.tag !== undefined
      ? (ANNOTATION_TAGS.some((tag) => tag.id === patch.tag) ? patch.tag : item.tag)
      : item.tag;
    updated = { ...item, tag, note: note.trim() };
    return updated;
  });
  if (!updated) throw new Error("That annotation no longer exists.");
  return next;
}

export function deleteReplayAnnotation(annotations, annotationId) {
  return normalizeReplayAnnotations(annotations).filter((item) => item.id !== annotationId);
}

export function loadReplayAnnotationStore(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") return [];
  try {
    const raw = storage.getItem(REPLAY_ANNOTATION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return normalizeReplayAnnotations(Array.isArray(parsed) ? parsed : parsed?.annotations);
  } catch { return []; }
}

export function saveReplayAnnotations(annotations, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const clean = normalizeReplayAnnotations(annotations);
    if (clean.length > MAX_REPLAY_ANNOTATIONS) return false;
    storage.setItem(REPLAY_ANNOTATION_STORAGE_KEY, JSON.stringify({ schemaVersion: REPLAY_ANNOTATION_VERSION, annotations: clean }));
    return true;
  } catch { return false; }
}

export function createReplayAnnotationPack(annotations, options = {}) {
  const clean = sortReplayAnnotations(annotations);
  return {
    format: REPLAY_ANNOTATION_FORMAT,
    version: REPLAY_ANNOTATION_VERSION,
    createdAt: (options.now instanceof Date ? options.now : new Date()).toISOString(),
    annotationCount: clean.length,
    annotations: clean
  };
}

export function parseReplayAnnotationPack(text) {
  let parsed;
  try {
    parsed = typeof text === "string" ? JSON.parse(text) : null;
  } catch {
    throw new Error("That file is not valid JSON, so it was not imported.");
  }
  if (!parsed || typeof parsed !== "object" || parsed.format !== REPLAY_ANNOTATION_FORMAT) {
    throw new Error("That file is not a Forge replay-annotation backup.");
  }
  if (parsed.version !== REPLAY_ANNOTATION_VERSION) {
    throw new Error(`Unsupported annotation backup version ${String(parsed.version)}. This build reads version ${REPLAY_ANNOTATION_VERSION}.`);
  }
  const clean = normalizeReplayAnnotations(parsed.annotations);
  return { annotations: clean, skipped: (Array.isArray(parsed.annotations) ? parsed.annotations.length : 0) - clean.length };
}

export function mergeReplayAnnotationImport(current, incoming) {
  const clean = normalizeReplayAnnotations(current);
  const seen = new Set(clean.map((item) => item.id));
  const merged = [...clean];
  let added = 0;
  for (const item of normalizeReplayAnnotations(incoming)) {
    if (seen.has(item.id)) continue;
    if (merged.length >= MAX_REPLAY_ANNOTATIONS) break;
    seen.add(item.id);
    merged.push(item);
    added += 1;
  }
  return { annotations: sortReplayAnnotations(merged), added, conflicting: incoming.length - added };
}
