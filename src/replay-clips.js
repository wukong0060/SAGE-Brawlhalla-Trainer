/**
 * Replay Studio Clip Book (Master Spec §6.3 module 8).
 *
 * A clip is a saved timestamp interval on the replay clock — not a trimmed
 * media file. Clips let a coach return to a moment (or a bounded window
 * around it) during review, attach them to reports, and export the list.
 * A clip never claims to contain footage; if a companion video exists, the
 * user can align it themselves through the existing offset controls.
 */

export const REPLAY_CLIP_STORAGE_KEY = "forge.replayClips.v1";
export const REPLAY_CLIP_FORMAT = "forge-replay-clips";
export const REPLAY_CLIP_VERSION = 1;
export const MAX_REPLAY_CLIPS = 200;
export const MAX_CLIP_LABEL_LENGTH = 80;
export const MAX_REPLAY_CLIP_DURATION_MS = 120000;
export const DEFAULT_CLIP_CONTEXT_MS = 4000;

function finiteNonNegative(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function makeId() {
  const random = typeof crypto?.randomUUID === "function"
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(16).slice(2, 10);
  return `clip-${Date.now().toString(36)}-${random}`;
}

/**
 * Create a validated clip. `endMs` may be omitted to save a point clip that
 * spans DEFAULT_CLIP_CONTEXT_MS before and after the timestamp.
 */
export function createReplayClip(input = {}, options = {}) {
  const replayId = typeof input.replayId === "string" ? input.replayId.trim() : "";
  if (!replayId || replayId.length > 160) {
    throw new Error("A clip needs the loaded replay's identifier (checksum or filename).");
  }
  if (!finiteNonNegative(input.startMs)) {
    throw new Error("Clips are saved on the replay clock in milliseconds.");
  }
  let { startMs, endMs } = input;
  if (!finiteNonNegative(endMs)) {
    const context = finiteNonNegative(options.contextMs) && options.contextMs > 0 ? options.contextMs : DEFAULT_CLIP_CONTEXT_MS;
    startMs = Math.max(0, startMs - context);
    endMs = startMs + context * 2;
  }
  if (endMs <= startMs) throw new Error("A clip must span a positive amount of replay time.");
  const duration = endMs - startMs;
  if (duration > MAX_REPLAY_CLIP_DURATION_MS) {
    throw new Error(`Clips are review bookmarks, not exports: keep them within ${Math.round(MAX_REPLAY_CLIP_DURATION_MS / 1000)} seconds.`);
  }
  const label = typeof input.label === "string" && input.label.trim()
    ? input.label.trim().slice(0, MAX_CLIP_LABEL_LENGTH)
    : "Untitled clip";
  const createdAt = options.now instanceof Date ? options.now.toISOString() : new Date().toISOString();
  return Object.freeze({
    id: makeId(),
    replayId,
    label,
    startMs,
    endMs,
    durationMs: duration,
    note: typeof input.note === "string" ? input.note.trim().slice(0, 300) : "",
    createdAt
  });
}

export function normalizeReplayClips(source) {
  if (!Array.isArray(source)) return [];
  const seen = new Set();
  const clean = [];
  for (const item of source) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id) continue;
    if (seen.has(item.id)) continue;
    if (typeof item.replayId !== "string" || !item.replayId || item.replayId.length > 160) continue;
    if (!finiteNonNegative(item.startMs) || !finiteNonNegative(item.endMs) || item.endMs <= item.startMs) continue;
    if (item.endMs - item.startMs > MAX_REPLAY_CLIP_DURATION_MS) continue;
    seen.add(item.id);
    clean.push({
      id: item.id,
      replayId: item.replayId,
      label: typeof item.label === "string" && item.label.trim() ? item.label.trim().slice(0, MAX_CLIP_LABEL_LENGTH) : "Untitled clip",
      startMs: item.startMs,
      endMs: item.endMs,
      durationMs: item.endMs - item.startMs,
      note: typeof item.note === "string" ? item.note.slice(0, 300) : "",
      createdAt: typeof item.createdAt === "string" ? item.createdAt : ""
    });
  }
  return clean.slice(0, MAX_REPLAY_CLIPS);
}

export function sortReplayClips(clips) {
  return normalizeReplayClips(clips)
    .slice()
    .sort((a, b) => a.startMs - b.startMs || a.createdAt.localeCompare(b.createdAt));
}

export function clipsForReplay(clips, replayId) {
  return sortReplayClips(clips).filter((item) => item.replayId === replayId);
}

export function addReplayClip(clips, clip) {
  const clean = normalizeReplayClips(clips);
  if (clean.length >= MAX_REPLAY_CLIPS) {
    throw new Error(`The clip book holds up to ${MAX_REPLAY_CLIPS} clips. Remove older clips first.`);
  }
  return sortReplayClips([...clean, clip]);
}

export function deleteReplayClip(clips, clipId) {
  return normalizeReplayClips(clips).filter((item) => item.id !== clipId);
}

/** Do two clips overlap on the same replay? Useful for duplicate warnings. */
export function clipsOverlap(a, b) {
  if (!a || !b || a.replayId !== b.replayId) return false;
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

export function loadReplayClipStore(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") return [];
  try {
    const raw = storage.getItem(REPLAY_CLIP_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return normalizeReplayClips(Array.isArray(parsed) ? parsed : parsed?.clips);
  } catch { return []; }
}

export function saveReplayClips(clips, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const clean = normalizeReplayClips(clips);
    if (clean.length > MAX_REPLAY_CLIPS) return false;
    storage.setItem(REPLAY_CLIP_STORAGE_KEY, JSON.stringify({ schemaVersion: REPLAY_CLIP_VERSION, clips: clean }));
    return true;
  } catch { return false; }
}

export function createReplayClipPack(clips, options = {}) {
  const clean = sortReplayClips(clips);
  return {
    format: REPLAY_CLIP_FORMAT,
    version: REPLAY_CLIP_VERSION,
    createdAt: (options.now instanceof Date ? options.now : new Date()).toISOString(),
    clipCount: clean.length,
    clips: clean
  };
}

export function parseReplayClipPack(text) {
  let parsed;
  try {
    parsed = typeof text === "string" ? JSON.parse(text) : null;
  } catch {
    throw new Error("That file is not valid JSON, so it was not imported.");
  }
  if (!parsed || typeof parsed !== "object" || parsed.format !== REPLAY_CLIP_FORMAT) {
    throw new Error("That file is not a Forge replay-clip backup.");
  }
  if (parsed.version !== REPLAY_CLIP_VERSION) {
    throw new Error(`Unsupported clip backup version ${String(parsed.version)}. This build reads version ${REPLAY_CLIP_VERSION}.`);
  }
  const clean = normalizeReplayClips(parsed.clips);
  return { clips: clean, skipped: (Array.isArray(parsed.clips) ? parsed.clips.length : 0) - clean.length };
}

export function mergeReplayClipImport(current, incoming) {
  const clean = normalizeReplayClips(current);
  const seen = new Set(clean.map((item) => item.id));
  const merged = [...clean];
  let added = 0;
  for (const item of normalizeReplayClips(incoming)) {
    if (seen.has(item.id)) continue;
    if (merged.length >= MAX_REPLAY_CLIPS) break;
    seen.add(item.id);
    merged.push(item);
    added += 1;
  }
  return { clips: sortReplayClips(merged), added, conflicting: incoming.length - added };
}
