import { isDimension, type Dimension, type MarkerTag, type PlayMode, type ReplayMarker, type ReplayNote } from './types';

/* ------------------------------------------------------------------ */
/* Replay file classification                                          */
/* ------------------------------------------------------------------ */

export type ReplayFormatStatus = 'supported' | 'metadata-only' | 'unknown';

export interface ReplayFormatInfo {
  id: string;
  label: string;
  extension: string;
  status: ReplayFormatStatus;
  /** What Forge can and cannot do with this format today. */
  note: string;
}

/**
 * Formats Forge knows about.
 *
 * - `brawlhalla-replay`: the game's binary .replay file. Its layout is community-reverse-engineered,
 *   tied to game patches, and is NOT decoded by this remake. Forge indexes the file by name and
 *   attaches user-written review notes and markers; it makes no claims about file contents.
 * - `forge-sidecar`: Forge's own versioned JSON (.forge.json) that carries a review note,
 *   markers and the replay file name it refers to. This is fully parsed and validated.
 */
export const REPLAY_FORMATS: readonly ReplayFormatInfo[] = [
  {
    id: 'forge-sidecar',
    label: 'Forge review sidecar (.forge.json)',
    extension: '.forge.json',
    status: 'supported',
    note: 'Versioned JSON written by Forge: note, markers, legend and the replay file name it belongs to.',
  },
  {
    id: 'brawlhalla-replay',
    label: 'Brawlhalla replay (.bhreplay / .replay)',
    extension: '.bhreplay',
    status: 'metadata-only',
    note: 'Indexed by file name only: binary event decoding is not implemented, and the format changes between patches. To watch a match in the Replay viewer, record or export it as MP4 or WebM.',
  },
];

const UNKNOWN_FORMAT: ReplayFormatInfo = {
  id: 'unknown',
  label: 'Unrecognised file',
  extension: '',
  status: 'unknown',
  note: 'Not a replay or sidecar Forge recognises. You can still attach a written note to it.',
};

/** Strip any directory part and control characters, keep a safe display/file name. */
export function sanitizeReplayFileName(input: string): string {
  const base = input.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return cleaned.slice(0, 160);
}

export function classifyReplayFile(fileName: string): ReplayFormatInfo {
  const name = sanitizeReplayFileName(fileName).toLowerCase();
  if (name.endsWith('.forge.json')) return REPLAY_FORMATS[0]!;
  if (name.endsWith('.replay') || name.endsWith('.bhreplay')) return REPLAY_FORMATS[1]!;
  return UNKNOWN_FORMAT;
}

export function isReplayFileName(fileName: string): boolean {
  return classifyReplayFile(fileName).status !== 'unknown';
}

/* ------------------------------------------------------------------ */
/* Markers                                                             */
/* ------------------------------------------------------------------ */

export const MARKER_TAGS: readonly MarkerTag[] = ['decision', 'recovery', 'neutral', 'mistake', 'win', 'other'];

/** "mm:ss" label for a marker time, or "—" when the user did not give one. */
export function markerAtLabel(atSec: number | null): string {
  if (atSec === null || !Number.isFinite(atSec) || atSec < 0) return '—';
  const total = Math.floor(atSec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Accepts "m:ss", "h:mm:ss" or plain seconds; returns seconds or null if it is not a time. */
export function parseMarkerTime(input: string): number | null {
  const text = input.trim();
  if (text === '') return null;
  if (/^\d+$/.test(text)) return Number(text);
  const parts = text.split(':');
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  if (parts.length === 2) return nums[0]! * 60 + nums[1]!;
  return nums[0]! * 3600 + nums[1]! * 60 + nums[2]!;
}

/** "m:ss" clock style used by range labels: 42 → "0:42". */
export function markerClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** "0:42–0:51" for a ranged marker (R21), "0:42" for a point, "—" when no time is set. */
export function markerRangeLabel(marker: Pick<ReplayMarker, 'atSec' | 'endSec'>): string {
  const { atSec, endSec } = marker;
  if (atSec === null || !Number.isFinite(atSec) || atSec < 0) return '—';
  if (typeof endSec === 'number' && Number.isFinite(endSec) && endSec >= atSec) {
    return `${markerClock(atSec)}–${markerClock(endSec)}`;
  }
  return markerClock(atSec);
}

/** True when a marker carries a usable end time at or after its start. */
export function hasMarkerRange(marker: Pick<ReplayMarker, 'atSec' | 'endSec'>): boolean {
  return (
    typeof marker.atSec === 'number' &&
    Number.isFinite(marker.atSec) &&
    marker.atSec >= 0 &&
    typeof marker.endSec === 'number' &&
    Number.isFinite(marker.endSec) &&
    marker.endSec >= marker.atSec
  );
}

export function sortedMarkers(markers: readonly ReplayMarker[]): ReplayMarker[] {
  return [...markers].sort((a, b) => {
    if (a.atSec === null && b.atSec === null) return 0;
    if (a.atSec === null) return 1;
    if (b.atSec === null) return -1;
    return a.atSec - b.atSec;
  });
}

/* ------------------------------------------------------------------ */
/* Forge sidecar (.forge.json)                                         */
/* ------------------------------------------------------------------ */

export const SIDECAR_FORMAT = 'sage-forge-replay-sidecar';
/** v2 adds the optional marker end time (R21). Readers accept v1 and v2; new files are written as v2. */
export const SIDECAR_VERSION = 2;

export interface ReplaySidecar {
  format: typeof SIDECAR_FORMAT;
  version: number;
  exportedAt: string;
  note: ReplayNote;
}

export function buildSidecar(note: ReplayNote, now: Date): ReplaySidecar {
  return { format: SIDECAR_FORMAT, version: SIDECAR_VERSION, exportedAt: now.toISOString(), note };
}

function slug(text: string): string {
  const s = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return s || 'replay-note';
}

/** "2026-12-24-<slug>.forge.json" — a sidecar named next to its replay file. */
export function sidecarFileName(note: ReplayNote, now: Date): string {
  const day = now.toISOString().slice(0, 10);
  return `${day}-${slug(note.title)}.forge.json`;
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const PLAY_MODES: readonly PlayMode[] = ['ranked-1v1', 'ranked-2v2', 'casual', 'custom', 'tournament'];
const OUTCOMES = ['win', 'loss', 'unknown'] as const;

function parseMarker(raw: unknown, index: number): Parsed<ReplayMarker> {
  if (!isRecord(raw)) return { ok: false, error: `markers[${index}] is not an object` };
  const { id, atSec, endSec, tag, text } = raw;
  if (typeof id !== 'string' || id === '') return { ok: false, error: `markers[${index}].id is missing` };
  if (atSec !== null && (typeof atSec !== 'number' || !Number.isFinite(atSec) || atSec < 0)) {
    return { ok: false, error: `markers[${index}].atSec must be a non-negative number or null` };
  }
  if (typeof tag !== 'string' || !(MARKER_TAGS as readonly string[]).includes(tag)) {
    return { ok: false, error: `markers[${index}].tag is not a known tag` };
  }
  if (typeof text !== 'string') return { ok: false, error: `markers[${index}].text must be a string` };
  // endSec is optional (sidecar v2+). When present it needs a start time and must not come before it.
  let end: number | null | undefined;
  if (endSec !== undefined && endSec !== null) {
    if (typeof endSec !== 'number' || !Number.isFinite(endSec) || endSec < 0) {
      return { ok: false, error: `markers[${index}].endSec must be a non-negative number or null` };
    }
    if (atSec === null) return { ok: false, error: `markers[${index}].endSec needs an atSec start time` };
    if (endSec < (atSec as number)) return { ok: false, error: `markers[${index}].endSec must not be before atSec` };
    end = endSec;
  }
  const value: ReplayMarker = { id, atSec: atSec as number | null, tag: tag as MarkerTag, text };
  if (end !== undefined) value.endSec = end;
  return { ok: true, value };
}

function parseNote(raw: unknown): Parsed<ReplayNote> {
  if (!isRecord(raw)) return { ok: false, error: 'note is missing' };
  const strings = ['id', 'title', 'createdAt', 'updatedAt', 'replayFileName', 'summary', 'nextAction'] as const;
  for (const key of strings) {
    if (typeof raw[key] !== 'string') return { ok: false, error: `note.${key} must be a string` };
  }
  if (raw.legendId !== null && typeof raw.legendId !== 'string') return { ok: false, error: 'note.legendId must be a string or null' };
  if (raw.linkedSetId !== null && typeof raw.linkedSetId !== 'string') return { ok: false, error: 'note.linkedSetId must be a string or null' };
  if (typeof raw.mode !== 'string' || !PLAY_MODES.includes(raw.mode as PlayMode)) return { ok: false, error: 'note.mode is not a known play mode' };
  if (typeof raw.outcome !== 'string' || !(OUTCOMES as readonly string[]).includes(raw.outcome)) {
    return { ok: false, error: 'note.outcome must be win, loss or unknown' };
  }
  if (!Array.isArray(raw.tags) || !raw.tags.every(isDimension)) return { ok: false, error: 'note.tags must be a list of dimensions' };
  if (!Array.isArray(raw.markers)) return { ok: false, error: 'note.markers must be a list' };
  const markers: ReplayMarker[] = [];
  for (let i = 0; i < raw.markers.length; i += 1) {
    const parsed = parseMarker(raw.markers[i], i);
    if (!parsed.ok) return parsed;
    markers.push(parsed.value);
  }
  return {
    ok: true,
    value: {
      id: raw.id as string,
      title: raw.title as string,
      createdAt: raw.createdAt as string,
      updatedAt: raw.updatedAt as string,
      legendId: raw.legendId as string | null,
      mode: raw.mode as PlayMode,
      outcome: raw.outcome as ReplayNote['outcome'],
      replayFileName: raw.replayFileName as string,
      tags: [...(raw.tags as ReplayNote['tags'])],
      summary: raw.summary as string,
      markers,
      nextAction: raw.nextAction as string,
      linkedSetId: raw.linkedSetId as string | null,
    },
  };
}

/** Parse and validate a sidecar from text or an already-parsed object. */
export function parseSidecar(input: string | unknown): Parsed<ReplaySidecar> {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input) as unknown;
    } catch {
      return { ok: false, error: 'Not valid JSON.' };
    }
  }
  if (!isRecord(raw)) return { ok: false, error: 'Sidecar must be a JSON object.' };
  if (raw.format !== SIDECAR_FORMAT) return { ok: false, error: 'Not a SAGE FORGE replay sidecar (format mismatch).' };
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 1) {
    return { ok: false, error: 'Sidecar version is missing or invalid.' };
  }
  if (raw.version > SIDECAR_VERSION) {
    return { ok: false, error: `Sidecar version ${raw.version} was written by a newer Forge. Update the app before importing it.` };
  }
  if (typeof raw.exportedAt !== 'string') return { ok: false, error: 'Sidecar exportedAt is missing.' };
  const note = parseNote(raw.note);
  if (!note.ok) return { ok: false, error: `Invalid note: ${note.error}` };
  return {
    ok: true,
    value: { format: SIDECAR_FORMAT, version: raw.version, exportedAt: raw.exportedAt, note: note.value },
  };
}

/* ------------------------------------------------------------------ */
/* All-notes bundle (R25: move every note in one file)                 */
/* ------------------------------------------------------------------ */

export const BUNDLE_FORMAT = 'sage-forge-replay-notes';
/** v2 carries the optional marker end time (R21) in its notes. Readers accept v1 and v2. */
export const BUNDLE_VERSION = 2;
export const BUNDLE_MAX_NOTES = 2000;

/**
 * One `.forge.json` file holding the whole replay-note collection. Written by Forge
 * for moving notes between devices; import keeps existing notes and adds or replaces
 * by note id, with the same format/version checks as a single sidecar.
 */
export interface ReplayNoteBundle {
  format: typeof BUNDLE_FORMAT;
  version: number;
  exportedAt: string;
  notes: ReplayNote[];
}

export function buildNoteBundle(notes: readonly ReplayNote[], now: Date): ReplayNoteBundle {
  return { format: BUNDLE_FORMAT, version: BUNDLE_VERSION, exportedAt: now.toISOString(), notes: notes.map((n) => ({ ...n, tags: [...n.tags], markers: n.markers.map((m) => ({ ...m })) })) };
}

/** Parse and validate a whole-notes bundle from text or an already-parsed object. */
export function parseNoteBundle(input: string | unknown): Parsed<ReplayNoteBundle> {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input) as unknown;
    } catch {
      return { ok: false, error: 'Not valid JSON.' };
    }
  }
  if (!isRecord(raw)) return { ok: false, error: 'Note bundle must be a JSON object.' };
  if (raw.format !== BUNDLE_FORMAT) return { ok: false, error: 'Not a SAGE FORGE replay-notes bundle (format mismatch).' };
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 1) {
    return { ok: false, error: 'Bundle version is missing or invalid.' };
  }
  if (raw.version > BUNDLE_VERSION) {
    return { ok: false, error: `Bundle version ${raw.version} was written by a newer Forge. Update the app before importing it.` };
  }
  if (typeof raw.exportedAt !== 'string') return { ok: false, error: 'Bundle exportedAt is missing.' };
  if (!Array.isArray(raw.notes)) return { ok: false, error: 'Bundle notes must be a list.' };
  if (raw.notes.length > BUNDLE_MAX_NOTES) return { ok: false, error: `Bundle holds more than ${BUNDLE_MAX_NOTES} notes; split it into smaller files.` };
  const notes: ReplayNote[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.notes.length; i += 1) {
    const note = parseNote(raw.notes[i]);
    if (!note.ok) return { ok: false, error: `Invalid note at notes[${i}]: ${note.error}` };
    if (seen.has(note.value.id)) return { ok: false, error: `Invalid note at notes[${i}]: duplicate note id "${note.value.id}"` };
    seen.add(note.value.id);
    notes.push(note.value);
  }
  return {
    ok: true,
    value: { format: BUNDLE_FORMAT, version: raw.version, exportedAt: raw.exportedAt, notes },
  };
}

/* ------------------------------------------------------------------ */
/* Finding a note in a long list                                       */
/* ------------------------------------------------------------------ */

/** Recency window for replay notes, measured from `now` against the note's last edit. */
export type ReplayNoteRange = 'all' | '7d' | '30d';

export interface ReplayNoteFilter {
  /** Free text; every word must match the title, file name, summary, next action or a marker. */
  query?: string;
  /** Only notes carrying this area tag. */
  tag?: Dimension | 'all';
  range?: ReplayNoteRange;
}

const NOTE_RANGE_DAYS: Record<Exclude<ReplayNoteRange, 'all'>, number> = { '7d': 7, '30d': 30 };

function noteHaystack(note: ReplayNote): string {
  return [note.title, note.replayFileName, note.summary, note.nextAction, ...note.markers.map((m) => m.text)].join('\n').toLowerCase();
}

/**
 * Notes matching every word of the query and, when chosen, the area tag and recency window.
 * Order is kept. `.bhreplay` / `.replay` files are matched by name only, as everywhere else.
 */
export function filterReplayNotes(notes: readonly ReplayNote[], filter: ReplayNoteFilter, now: Date): ReplayNote[] {
  const words = (filter.query ?? '').toLowerCase().split(/\s+/).filter((w) => w !== '');
  const tag = filter.tag && filter.tag !== 'all' ? filter.tag : null;
  const range = filter.range && filter.range !== 'all' ? filter.range : null;
  const cutoff = range ? now.getTime() - NOTE_RANGE_DAYS[range] * 86_400_000 : null;
  return notes.filter((note) => {
    if (tag && !note.tags.includes(tag)) return false;
    if (cutoff !== null) {
      const edited = Date.parse(note.updatedAt);
      if (!Number.isFinite(edited) || edited < cutoff) return false;
    }
    if (words.length > 0) {
      const haystack = noteHaystack(note);
      if (!words.every((w) => haystack.includes(w))) return false;
    }
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* Suggested tag chips (R22)                                           */
/* ------------------------------------------------------------------ */

export interface NoteTagSuggestion {
  /** Chip label shown beside the tag field. */
  id: 'recovery' | 'neutral' | 'edge-guard' | 'mindset';
  label: string;
  /** The stored area tag the chip toggles. */
  dimension: Dimension;
}

/** Suggested tag chips for replay notes; they only set the existing `tags` (dimensions). */
export const NOTE_TAG_SUGGESTIONS: readonly NoteTagSuggestion[] = [
  { id: 'recovery', label: 'Recovery', dimension: 'recovery' },
  { id: 'neutral', label: 'Neutral', dimension: 'neutral' },
  { id: 'edge-guard', label: 'Edge-guard', dimension: 'recovery' },
  { id: 'mindset', label: 'Mindset', dimension: 'composure' },
];

/* ------------------------------------------------------------------ */
/* Compare a review with the previous review of the same file (R30)    */
/* ------------------------------------------------------------------ */

/**
 * The most recently updated other note for the same replay file name, matched
 * locally by sanitised file name only. Returns null when there is none.
 */
export function previousNoteForFile(notes: readonly ReplayNote[], current: Pick<ReplayNote, 'id' | 'replayFileName'>, updatedAt: string): ReplayNote | null {
  const name = sanitizeReplayFileName(current.replayFileName).toLowerCase();
  if (name === '') return null;
  const matches = notes
    .filter((n) => n.id !== current.id && sanitizeReplayFileName(n.replayFileName).toLowerCase() === name && n.updatedAt <= updatedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return matches[0] ?? null;
}

/** What changed between the previous note on the same file and the current one. */
export interface NoteComparison {
  previous: ReplayNote;
  summaryChanged: boolean;
  nextActionChanged: boolean;
  tagsAdded: Dimension[];
  tagsRemoved: Dimension[];
  /** Markers in the current note whose text does not appear in the previous note. */
  markersAdded: ReplayMarker[];
  /** Markers in the previous note whose text does not appear in the current note. */
  markersRemoved: ReplayMarker[];
}

/** Side-by-side facts for comparing two reviews of the same replay file. Local notes only. */
export function compareNotes(previous: ReplayNote, current: ReplayNote): NoteComparison {
  const prevTexts = new Set(previous.markers.map((m) => m.text.trim().toLowerCase()).filter((t) => t !== ''));
  const curTexts = new Set(current.markers.map((m) => m.text.trim().toLowerCase()).filter((t) => t !== ''));
  return {
    previous,
    summaryChanged: previous.summary.trim() !== current.summary.trim(),
    nextActionChanged: previous.nextAction.trim() !== current.nextAction.trim(),
    tagsAdded: current.tags.filter((t) => !previous.tags.includes(t)),
    tagsRemoved: previous.tags.filter((t) => !current.tags.includes(t)),
    markersAdded: current.markers.filter((m) => m.text.trim() !== '' && !prevTexts.has(m.text.trim().toLowerCase())),
    markersRemoved: previous.markers.filter((m) => m.text.trim() !== '' && !curTexts.has(m.text.trim().toLowerCase())),
  };
}

/** Injective range of the marker selected for looping, if it has one: {from, to} in seconds. */
export function markerLoopRange(marker: Pick<ReplayMarker, 'atSec' | 'endSec'>): { from: number; to: number } | null {
  if (!hasMarkerRange(marker)) return null;
  return { from: marker.atSec as number, to: marker.endSec as number };
}
