/**
 * Bifrost importers (ADR 0009): read files a player exported from the Bifrost modified
 * client. Files in, nothing executed — SAGE never ships, launches, hooks or plugs into
 * Bifrost. Every importer is fail-closed, bounded in size, validates its schema and
 * stamps the provenance label on what it returns.
 */

export type BifrostImportResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export const MAX_IMPORT_BYTES = 1_000_000;
export const MAX_PROBE_BYTES = 65_536;

export const BIFROST_PROVENANCE = {
  stats: 'third-party client measured (Bifrost), user-provided',
  notes: 'user-recorded, via Bifrost',
  video: 'video-observation (Bifrost-exported), user-provided',
  frameLog: 'community-referenced · low',
} as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

function byteLength(text: string): number {
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      n += 4;
      i++;
    } else n += 3;
  }
  return n;
}

function parseJsonBounded(text: string): BifrostImportResult<unknown> {
  if (typeof text !== 'string' || text.length === 0) return { ok: false, errors: ['file is empty'] };
  if (byteLength(text) > MAX_IMPORT_BYTES) return { ok: false, errors: [`file is larger than ${MAX_IMPORT_BYTES} bytes`] };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (e) {
    return { ok: false, errors: [`not valid JSON: ${(e as Error).message}`] };
  }
}

/* ------------------------------------------------------------------ */
/* 1. Stats JSON                                                       */
/* ------------------------------------------------------------------ */

export interface BifrostDamagePoint {
  /** Seconds into the match. */
  t: number;
  /** Damage percent shown for the player. */
  damage: number;
}

export interface BifrostString {
  t: number;
  hits: number;
  damage: number;
}

export interface BifrostPlayerStats {
  name: string;
  damageCurve: BifrostDamagePoint[];
  strings: BifrostString[];
  attackCount: number | null;
}

export interface BifrostStats {
  format: 'forge.fg-bifrost-stats.v1';
  version: 1;
  matchId: string | null;
  players: BifrostPlayerStats[];
  summary: Record<string, unknown> | null;
  provenance: typeof BIFROST_PROVENANCE.stats;
}

/**
 * Adapter for `replay-stats/<name>.json`: per-player damage curve over match time,
 * strings and the post-match summary. Unknown extra keys are kept only in `summary`.
 */
export function parseBifrostStats(text: string): BifrostImportResult<BifrostStats> {
  const parsed = parseJsonBounded(text);
  if (!parsed.ok) return parsed;
  const root = parsed.value;
  const errors: string[] = [];
  if (!isObj(root)) return { ok: false, errors: ['stats file must be a JSON object'] };
  if (!Array.isArray(root.players) || root.players.length === 0) return { ok: false, errors: ['players must be a non-empty array'] };
  const players: BifrostPlayerStats[] = [];
  root.players.forEach((p, pi) => {
    if (!isObj(p)) {
      errors.push(`players[${pi}] must be an object`);
      return;
    }
    if (!isStr(p.name) || p.name.trim().length === 0) errors.push(`players[${pi}].name must be a non-empty string`);
    const curve: BifrostDamagePoint[] = [];
    if (!Array.isArray(p.damageCurve)) errors.push(`players[${pi}].damageCurve must be an array`);
    else p.damageCurve.forEach((pt, i) => {
      if (!isObj(pt) || !isNum(pt.t) || pt.t < 0 || !isNum(pt.damage) || pt.damage < 0 || pt.damage > 999) {
        errors.push(`players[${pi}].damageCurve[${i}] needs t >= 0 and damage in [0, 999]`);
        return;
      }
      curve.push({ t: pt.t, damage: pt.damage });
    });
    const strings: BifrostString[] = [];
    if (p.strings !== undefined) {
      if (!Array.isArray(p.strings)) errors.push(`players[${pi}].strings must be an array`);
      else p.strings.forEach((s, i) => {
        if (!isObj(s) || !isNum(s.t) || s.t < 0 || !isNum(s.hits) || s.hits < 0 || !isNum(s.damage) || s.damage < 0) {
          errors.push(`players[${pi}].strings[${i}] needs t, hits and damage (non-negative numbers)`);
          return;
        }
        strings.push({ t: s.t, hits: s.hits, damage: s.damage });
      });
    }
    let attackCount: number | null = null;
    if (p.attackCount !== undefined) {
      if (!isNum(p.attackCount) || p.attackCount < 0) errors.push(`players[${pi}].attackCount must be a non-negative number`);
      else attackCount = p.attackCount;
    }
    players.push({ name: isStr(p.name) ? p.name : '', damageCurve: curve, strings, attackCount });
  });
  if (errors.length > 0) return { ok: false, errors };
  const summary = isObj(root.summary) ? { ...root.summary } : null;
  return {
    ok: true,
    value: {
      format: 'forge.fg-bifrost-stats.v1',
      version: 1,
      matchId: isStr(root.matchId) ? root.matchId : null,
      players,
      summary,
      provenance: BIFROST_PROVENANCE.stats,
    },
  };
}

/* ------------------------------------------------------------------ */
/* 2. Notes + index                                                    */
/* ------------------------------------------------------------------ */

export interface BifrostNote {
  t: number;
  text: string;
  tags: string[];
}

export interface BifrostKo {
  t: number;
  player: string | null;
}

export interface BifrostAnnotations {
  format: 'forge.fg-bifrost-annotations.v1';
  version: 1;
  matchId: string | null;
  notes: BifrostNote[];
  kos: BifrostKo[];
  tags: string[];
  provenance: typeof BIFROST_PROVENANCE.notes;
}

/** Adapter for `replay-notes.json` and optional `replay-index.json` (KO timeline, notes, tags). */
export function parseBifrostNotesIndex(notesText: string, indexText: string | null = null): BifrostImportResult<BifrostAnnotations> {
  const parsedNotes = parseJsonBounded(notesText);
  if (!parsedNotes.ok) return parsedNotes;
  const notesRoot = parsedNotes.value;
  const errors: string[] = [];
  if (!isObj(notesRoot)) return { ok: false, errors: ['notes file must be a JSON object'] };
  const notes: BifrostNote[] = [];
  if (notesRoot.notes !== undefined) {
    if (!Array.isArray(notesRoot.notes)) errors.push('notes must be an array');
    else notesRoot.notes.forEach((n, i) => {
      if (!isObj(n) || !isNum(n.t) || n.t < 0 || !isStr(n.text)) {
        errors.push(`notes[${i}] needs t >= 0 and text`);
        return;
      }
      const tags = Array.isArray(n.tags) ? n.tags.filter((tag): tag is string => isStr(tag)) : [];
      notes.push({ t: n.t, text: n.text, tags });
    });
  }
  const kos: BifrostKo[] = [];
  let matchId: string | null = isStr(notesRoot.matchId) ? notesRoot.matchId : null;
  const allTags: string[] = [];
  if (indexText !== null) {
    const parsedIndex = parseJsonBounded(indexText);
    if (!parsedIndex.ok) return parsedIndex;
    const indexRoot = parsedIndex.value;
    if (!isObj(indexRoot)) return { ok: false, errors: ['index file must be a JSON object'] };
    if (matchId === null && isStr(indexRoot.matchId)) matchId = indexRoot.matchId;
    if (indexRoot.kos !== undefined) {
      if (!Array.isArray(indexRoot.kos)) errors.push('index.kos must be an array');
      else indexRoot.kos.forEach((k, i) => {
        if (!isObj(k) || !isNum(k.t) || k.t < 0) {
          errors.push(`index.kos[${i}] needs t >= 0`);
          return;
        }
        kos.push({ t: k.t, player: isStr(k.player) ? k.player : null });
      });
    }
    if (Array.isArray(indexRoot.tags)) for (const tag of indexRoot.tags) if (isStr(tag)) allTags.push(tag);
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      format: 'forge.fg-bifrost-annotations.v1',
      version: 1,
      matchId,
      notes,
      kos,
      tags: allTags,
      provenance: BIFROST_PROVENANCE.notes,
    },
  };
}

/* ------------------------------------------------------------------ */
/* 3. Frame-data log (candidates only)                                 */
/* ------------------------------------------------------------------ */

export type BifrostLogKind = 'move-start' | 'recovery-end' | 'combo';

export interface BifrostFrameLogEntry {
  line: number;
  /** Log timestamp as written in the file (seconds or frame number). */
  time: number;
  kind: BifrostLogKind;
  name: string;
  /** Always false: a frame-data log can nominate candidates, never admit values. */
  admitted: false;
  evidence: 'community-referenced';
  confidence: 'low';
}

export interface BifrostFrameLog {
  format: 'forge.fg-bifrost-framelog.v1';
  version: 1;
  entries: BifrostFrameLogEntry[];
  provenance: typeof BIFROST_PROVENANCE.frameLog;
  note: string;
}

const LOG_KINDS: readonly BifrostLogKind[] = ['move-start', 'recovery-end', 'combo'];

/**
 * Parser for Bifrost's frame-data text log. Line grammar: `<time> <kind> <name>` with
 * kind one of `move-start`, `recovery-end`, `combo`; `#` starts a comment. Every entry
 * comes back as a low-confidence candidate for the player to reproduce in Training
 * Mode — nothing here is admitted as a move value.
 */
export function parseBifrostFrameLog(text: string): BifrostImportResult<BifrostFrameLog> {
  if (typeof text !== 'string' || text.trim().length === 0) return { ok: false, errors: ['log is empty'] };
  if (byteLength(text) > MAX_IMPORT_BYTES) return { ok: false, errors: [`log is larger than ${MAX_IMPORT_BYTES} bytes`] };
  const lines = text.split(/\r?\n/);
  const entries: BifrostFrameLogEntry[] = [];
  const errors: string[] = [];
  lines.forEach((raw, idx) => {
    const line = raw.replace(/#.*$/, '').trim();
    if (line.length === 0) return;
    const parts = line.split(/\s+/);
    if (parts.length < 3) {
      errors.push(`line ${idx + 1}: expected "<time> <kind> <name>"`);
      return;
    }
    const time = Number(parts[0]);
    const kind = parts[1] as BifrostLogKind;
    if (!Number.isFinite(time) || time < 0) errors.push(`line ${idx + 1}: time must be a non-negative number`);
    if (!LOG_KINDS.includes(kind)) errors.push(`line ${idx + 1}: kind must be move-start, recovery-end or combo`);
    entries.push({
      line: idx + 1,
      time,
      kind,
      name: parts.slice(2).join(' '),
      admitted: false,
      evidence: 'community-referenced',
      confidence: 'low',
    });
  });
  if (errors.length > 0) return { ok: false, errors };
  if (entries.length === 0) return { ok: false, errors: ['log has no entries'] };
  return {
    ok: true,
    value: {
      format: 'forge.fg-bifrost-framelog.v1',
      version: 1,
      entries,
      provenance: BIFROST_PROVENANCE.frameLog,
      note: 'Candidates only: reproduce in Training Mode before entering a mechanics record.',
    },
  };
}

/* ------------------------------------------------------------------ */
/* 4. AVI header probe                                                 */
/* ------------------------------------------------------------------ */

export interface AviProbe {
  format: 'forge.fg-avi-probe.v1';
  version: 1;
  kind: 'avi';
  fileBytes: number;
  riffBytes: number;
  microSecPerFrame: number;
  totalFrames: number;
  width: number;
  height: number;
  fps: number | null;
  durationSeconds: number | null;
  provenance: typeof BIFROST_PROVENANCE.video;
}

function fourcc(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!, bytes[offset + 3]!);
}

function u32le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16) | (bytes[offset + 3]! << 24)) >>> 0;
}

/**
 * Read only the header of an AVI file (RIFF/AVI with an `avih` main header) and return
 * its timing and frame dimensions. Nothing is decoded and no frame data is returned.
 */
export function probeAvi(bytes: Uint8Array): BifrostImportResult<AviProbe> {
  if (bytes.length < 64) return { ok: false, errors: ['file is too small to be an AVI header'] };
  const head = bytes.subarray(0, Math.min(bytes.length, MAX_PROBE_BYTES));
  if (fourcc(head, 0) !== 'RIFF') return { ok: false, errors: ['missing RIFF header'] };
  if (fourcc(head, 8) !== 'AVI ') return { ok: false, errors: ['RIFF form is not AVI '] };
  const riffBytes = u32le(head, 4);
  let avih = -1;
  for (let i = 12; i + 8 <= head.length; i++) {
    if (head[i] === 0x61 && fourcc(head, i) === 'avih') {
      const chunkSize = u32le(head, i + 4);
      if (chunkSize < 40 || i + 8 + 40 > head.length) break;
      avih = i + 8;
      break;
    }
  }
  if (avih < 0) return { ok: false, errors: ['no avih main header inside the first 64 KB'] };
  const microSecPerFrame = u32le(head, avih);
  const totalFrames = u32le(head, avih + 16);
  const width = u32le(head, avih + 32);
  const height = u32le(head, avih + 36);
  if (width === 0 || height === 0) return { ok: false, errors: ['avih header has zero width or height'] };
  const fps = microSecPerFrame > 0 ? 1_000_000 / microSecPerFrame : null;
  const durationSeconds = microSecPerFrame > 0 ? (totalFrames * microSecPerFrame) / 1_000_000 : null;
  return {
    ok: true,
    value: {
      format: 'forge.fg-avi-probe.v1',
      version: 1,
      kind: 'avi',
      fileBytes: bytes.length,
      riffBytes,
      microSecPerFrame,
      totalFrames,
      width,
      height,
      fps,
      durationSeconds,
      provenance: BIFROST_PROVENANCE.video,
    },
  };
}
