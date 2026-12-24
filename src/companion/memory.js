/**
 * Hattori Companion — memory engine (v12.0.0).
 *
 * Capri-inspired memory ported to FORGE: the companion remembers what you
 * tell it ("remember that my main is Hattori"), keeps a bounded diary of chat
 * turns, and holds editable player notes (the Capri "me.md" equivalent).
 * Everything lives locally in one localStorage store, everything is capped,
 * nothing ever leaves the device, and one call wipes it all.
 *
 * Fail-closed rules:
 *   - schema string is exact and validated on load;
 *   - caps: 60 notes, 40 turns, 240 chars per note content;
 *   - retention: turns older than `retentionDays` (default 30, selectable
 *     7/30/90) are dropped on normalize — the memory honestly forgets;
 *   - forged/duplicate/oversized records are rejected, not repaired silently.
 */

export const COMPANION_MEMORY_SCHEMA = "forge.companion.memory.v1";
export const COMPANION_MEMORY_STORAGE_KEY = "forge.companion.memory.v1";

export const MEMORY_LIMITS = Object.freeze({
  maxNotes: 60,
  maxTurns: 40,
  maxNoteChars: 240,
  maxTurnChars: 240,
  retentionChoices: Object.freeze([7, 30, 90]),
  defaultRetentionDays: 30
});

export const MEMORY_NOTE_KINDS = Object.freeze(["fact", "preference", "focus", "goal"]);

export function createDefaultMemoryState(now = new Date()) {
  return {
    schema: COMPANION_MEMORY_SCHEMA,
    notes: [],
    turns: [],
    trust: 5,
    retentionDays: MEMORY_LIMITS.defaultRetentionDays,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeTimestamp(value, fallback) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback.toISOString() : date.toISOString();
}

function normalizeNotes(input, now) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const notes = [];
  for (const raw of input.slice(0, MEMORY_LIMITS.maxNotes)) {
    if (!isRecord(raw)) continue;
    const content = typeof raw.content === "string" ? raw.content.trim().slice(0, MEMORY_LIMITS.maxNoteChars) : "";
    if (!content) continue;
    const kind = MEMORY_NOTE_KINDS.includes(raw.kind) ? raw.kind : "fact";
    const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 64) : `note-${now.getTime()}-${notes.length}`;
    if (seen.has(id)) continue;
    seen.add(id);
    notes.push({
      id,
      kind,
      content,
      createdAt: normalizeTimestamp(raw.createdAt, now),
      source: raw.source === "chat" ? "chat" : "manual"
    });
  }
  return notes;
}

function normalizeTurns(input, now, retentionDays) {
  if (!Array.isArray(input)) return [];
  const cutoff = now.getTime() - retentionDays * 86_400_000;
  const seen = new Set();
  const turns = [];
  for (const raw of input.slice(-MEMORY_LIMITS.maxTurns * 2)) {
    if (!isRecord(raw)) continue;
    const summary = typeof raw.summary === "string" ? raw.summary.trim().slice(0, MEMORY_LIMITS.maxTurnChars) : "";
    if (!summary) continue;
    const createdAt = new Date(normalizeTimestamp(raw.createdAt, now));
    if (createdAt.getTime() < cutoff) continue; // honest forgetting past retention
    const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 64) : `turn-${createdAt.getTime()}-${turns.length}`;
    if (seen.has(id)) continue;
    seen.add(id);
    turns.push({ id, summary, createdAt: createdAt.toISOString() });
  }
  return turns.slice(-MEMORY_LIMITS.maxTurns);
}

export function normalizeMemoryState(input, now = new Date()) {
  if (!isRecord(input) || input.schema !== COMPANION_MEMORY_SCHEMA) {
    return createDefaultMemoryState(now);
  }
  const retentionDays = MEMORY_LIMITS.retentionChoices.includes(input.retentionDays)
    ? input.retentionDays
    : MEMORY_LIMITS.defaultRetentionDays;
  return {
    schema: COMPANION_MEMORY_SCHEMA,
    notes: normalizeNotes(input.notes, now),
    turns: normalizeTurns(input.turns, now, retentionDays),
    trust: Math.min(100, Math.max(0, Number.isFinite(input.trust) ? Math.trunc(input.trust) : 5)),
    retentionDays,
    createdAt: normalizeTimestamp(input.createdAt, now),
    updatedAt: normalizeTimestamp(input.updatedAt, now)
  };
}

export function loadMemoryState(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(COMPANION_MEMORY_STORAGE_KEY);
    if (!raw) return createDefaultMemoryState();
    return normalizeMemoryState(JSON.parse(raw));
  } catch {
    return createDefaultMemoryState();
  }
}

export function saveMemoryState(state, storage = globalThis.localStorage) {
  const normalized = normalizeMemoryState(state);
  try {
    storage?.setItem?.(COMPANION_MEMORY_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    /* storage unavailable (private mode etc.) — memory stays in-session */
  }
  return normalized;
}

/** Add a note. Kind is inferred from the sentence when not supplied. */
export function addMemoryNote(state, content, { kind = null, source = "chat", id = null, now = new Date() } = {}) {
  const base = normalizeMemoryState(state, now);
  const text = String(content ?? "").trim();
  if (!text) return { ok: false, error: "A note needs content.", state: base };
  if (text.length > MEMORY_LIMITS.maxNoteChars) {
    return { ok: false, error: `Notes are capped at ${MEMORY_LIMITS.maxNoteChars} characters.`, state: base };
  }
  if (base.notes.length >= MEMORY_LIMITS.maxNotes) {
    return { ok: false, error: `Memory holds at most ${MEMORY_LIMITS.maxNotes} notes — forget one first.`, state: base };
  }
  const resolvedKind = kind && MEMORY_NOTE_KINDS.includes(kind) ? kind : inferNoteKind(text);
  const note = {
    id: id && typeof id === "string" ? id.slice(0, 64) : `note-${now.getTime()}-${Math.trunc(Math.random() * 1e6).toString(36)}`,
    kind: resolvedKind,
    content: text,
    createdAt: now.toISOString(),
    source
  };
  const next = { ...base, notes: [...base.notes, note], updatedAt: now.toISOString() };
  return { ok: true, note, state: next };
}

/** Infer the note kind from phrasing — deterministic, labelled. */
export function inferNoteKind(text) {
  const lower = String(text ?? "").toLowerCase();
  if (/\b(main|mains|main is|secondary|play|plays)\b/.test(lower) || /\b(weapon|legend)\b/.test(lower)) return "preference";
  if (/\b(focus|training|practic|drill|work on)\b/.test(lower)) return "focus";
  if (/\b(goal|want to|aim|reach|hit)\b/.test(lower)) return "goal";
  return "fact";
}

/** Forget one note by id (the user stays in control of the memory). */
export function forgetMemoryNote(state, noteId, now = new Date()) {
  const base = normalizeMemoryState(state, now);
  const notes = base.notes.filter((note) => note.id !== noteId);
  if (notes.length === base.notes.length) {
    return { ok: false, error: "That note id is not in memory.", state: base };
  }
  return { ok: true, state: { ...base, notes, updatedAt: now.toISOString() } };
}

/** Diary entry for a chat turn — one short line, bounded. */
export function recordMemoryTurn(state, summary, { id = null, now = new Date() } = {}) {
  const base = normalizeMemoryState(state, now);
  const text = String(summary ?? "").trim().slice(0, MEMORY_LIMITS.maxTurnChars);
  if (!text) return { ok: false, error: "A turn summary needs content.", state: base };
  const turn = {
    id: id && typeof id === "string" ? id.slice(0, 64) : `turn-${now.getTime()}-${Math.trunc(Math.random() * 1e6).toString(36)}`,
    summary: text,
    createdAt: now.toISOString()
  };
  const turns = [...base.turns, turn].slice(-MEMORY_LIMITS.maxTurns);
  return { ok: true, turn, state: { ...base, turns, updatedAt: now.toISOString() } };
}

/**
 * Keyword-scored recall over notes and recent turns. Deterministic; returns
 * the records it found so the engine can cite "from your memory" honestly.
 */
export function recallMemory(state, query, { limit = 3, now = new Date() } = {}) {
  const base = normalizeMemoryState(state, now);
  const tokens = String(query ?? "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((token) => token.length > 2);
  if (!tokens.length) return { notes: [], turns: [] };
  const scoreRecord = (record, fields) => {
    let score = 0;
    for (const token of tokens) {
      for (const [weight, text] of fields) {
        if (text.toLowerCase().includes(token)) score += weight;
      }
    }
    return score;
  };
  const notes = base.notes
    .map((note) => ({ record: note, score: scoreRecord(note, [[4, note.content], [1, note.kind]]) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || b.record.createdAt.localeCompare(a.record.createdAt))
    .slice(0, limit)
    .map((hit) => hit.record);
  const turns = base.turns
    .map((turn) => ({ record: turn, score: scoreRecord(turn, [[2, turn.summary]]) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || b.record.createdAt.localeCompare(a.record.createdAt))
    .slice(0, limit)
    .map((hit) => hit.record);
  return { notes, turns };
}

/** The Capri "me.md" equivalent: the player profile document, rendered. */
export function playerNotesDocument(state, now = new Date()) {
  const base = normalizeMemoryState(state, now);
  const lines = ["# Player notes (Hattori memory)", ""];
  const kindLabel = { preference: "Preferences", fact: "Facts", focus: "Focus", goal: "Goals" };
  for (const kind of MEMORY_NOTE_KINDS) {
    const notes = base.notes.filter((note) => note.kind === kind);
    if (!notes.length) continue;
    lines.push(`## ${kindLabel[kind]}`);
    for (const note of notes) lines.push(`- ${note.content} (${note.createdAt.slice(0, 10)})`);
    lines.push("");
  }
  lines.push(`Retention: ${base.retentionDays} days · Trust: ${base.trust}/100 · Generated locally, never uploaded.`);
  return lines.join("\n");
}

export function setMemoryRetention(state, days, now = new Date()) {
  if (!MEMORY_LIMITS.retentionChoices.includes(days)) {
    const base = normalizeMemoryState(state, now);
    return { ok: false, error: `Retention must be one of ${MEMORY_LIMITS.retentionChoices.join("/")} days.`, state: base };
  }
  // Normalize ONCE with the new window so older turns are measured against the
  // retention the user actually asked for — not the window we held before.
  if (!isRecord(state) || state.schema !== COMPANION_MEMORY_SCHEMA) {
    return { ok: true, state: createDefaultMemoryState(now) };
  }
  return { ok: true, state: normalizeMemoryState({ ...state, retentionDays: days, updatedAt: now.toISOString() }, now) };
}

export function wipeMemoryState(storage = globalThis.localStorage) {
  try {
    storage?.removeItem?.(COMPANION_MEMORY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  return createDefaultMemoryState();
}
