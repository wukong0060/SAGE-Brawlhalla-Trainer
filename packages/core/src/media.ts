/**
 * Local video validation and clip metadata (ADR 0013, ADR 0014, ADR 0015;
 * Phase 2 of docs/AI_PLATFORM.md). Pure: no DOM, no storage, no network.
 *
 * Files are untrusted data. Every clip goes through the validation ladder:
 * extension hint -> magic bytes -> header probe -> size cap. The bytes decide
 * the format, never the extension alone. Nothing here decodes video frames,
 * uploads bytes or keeps filesystem paths.
 */

import { detectFileSignature, extensionMismatch, fileExtensionOf, type FileSignatureSpec } from './fileSignatures';
import { probeHeader, probeMp4Tail, type HeaderProbe } from './headerProbes';

/** Bytes read from the start of a file for signature and header probing. */
export const MEDIA_HEAD_BYTES = 1_000_000;
/** Bytes read from the end of a file, used when an MP4 moov box sits after the media data. */
export const MEDIA_TAIL_BYTES = 2_000_000;
/** Declared media size cap (4 GiB); larger files are refused before any player is created. */
export const MAX_MEDIA_BYTES = 4 * 1024 * 1024 * 1024;
/** Extensions the registry lists as `viewer` in a default build; callers pass the live registry list. */
export const DEFAULT_PLAYABLE_EXTENSIONS: readonly string[] = ['mp4', 'webm', 'mkv', 'mov'];

export const MEDIA_CLIP_MAX_ROWS = 200;

export interface MediaValidationInput {
  fileName: string;
  sizeBytes: number;
  /** Leading bytes of the file (at least the signature and, where present, the header). */
  headBytes: Uint8Array;
  /** Optional trailing window, used only when the leading probe cannot find an MP4 moov box. */
  tailBytes?: Uint8Array | null;
  /** Signature table from `@sage-forge/content` (`file-signatures.json`). */
  signatures: readonly FileSignatureSpec[];
  /** Extensions whose registry level is `viewer` or higher (currently mp4, webm, mkv, mov). */
  playableExtensions: readonly string[];
  maxBytes?: number;
}

/** Facts read from the file's header bytes by a validated clip. All of it is `verified-data`. */
export interface ValidatedMedia {
  fileName: string;
  extension: string;
  signatureId: string;
  formatLabel: string;
  container: string;
  sizeBytes: number;
  probe: HeaderProbe;
  extMismatch: string | null;
  warnings: string[];
}

export type MediaValidationStage = 'extension' | 'signature' | 'probe' | 'size';

export type MediaValidation =
  | { ok: true; media: ValidatedMedia }
  | { ok: false; stage: MediaValidationStage; errors: string[] };

/** Base name only: no folders, no control characters, bounded length. */
export function sanitizeBaseFileName(input: string): string {
  const raw = typeof input === 'string' ? input : '';
  const base = (raw.split(/[\\/]/).pop() ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 200);
  return base.length > 0 ? base : 'video';
}

function limitLabel(bytes: number): string {
  const gib = bytes / (1024 * 1024 * 1024);
  if (gib >= 1) return `${Math.round(gib * 10) / 10} GB`;
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${Math.max(0, Math.round(bytes))} bytes`;
}

/**
 * Run the ADR 0014 validation ladder for a local video clip.
 * Extension is only a hint; magic bytes choose the container; a header probe
 * must succeed; the size cap is checked last. Any failed step refuses with
 * readable reasons and changes nothing.
 */
export function validateMedia(input: MediaValidationInput): MediaValidation {
  const fileName = sanitizeBaseFileName(input.fileName);
  const extension = fileExtensionOf(fileName);
  const playable = input.playableExtensions.map((e) => e.toLowerCase());

  if (!extension) {
    return {
      ok: false,
      stage: 'extension',
      errors: ['That file has no extension, so Forge cannot treat it as a video. Use an MP4 or WebM file (MOV or MKV only if your player supports its codec).'],
    };
  }
  if (!playable.includes(extension)) {
    return {
      ok: false,
      stage: 'extension',
      errors: [`.${extension} is not a video format My Gameplay opens here (${playable.map((e) => `.${e}`).join(', ')}). Nothing was saved.`],
    };
  }

  const signature = detectFileSignature(input.headBytes, input.signatures);
  if (!signature) {
    return {
      ok: false,
      stage: 'signature',
      errors: ['The first bytes do not match a supported video container (MP4/MOV or WebM/MKV). Nothing was saved.'],
    };
  }
  if (signature.family !== 'video') {
    return { ok: false, stage: 'signature', errors: [`The bytes identify this as ${signature.label}, not a video. Nothing was saved.`] };
  }
  if (!signature.ext.some((e) => playable.includes(e.toLowerCase()))) {
    return {
      ok: false,
      stage: 'signature',
      errors: [`The bytes identify this as ${signature.label} (.${signature.ext.join(', .')}), which My Gameplay does not open. Nothing was saved.`],
    };
  }

  const mismatch = extensionMismatch(signature, fileName);
  let probe = probeHeader(signature.id, input.headBytes);
  if ((!probe || !probe.ok) && signature.id === 'mp4' && input.tailBytes && input.tailBytes.length > 0) {
    probe = probeMp4Tail(input.tailBytes);
  }
  if (!probe) {
    return { ok: false, stage: 'probe', errors: [`No header probe exists for ${signature.label}, so the file cannot be validated here. Nothing was saved.`] };
  }
  if (!probe.ok) {
    const detail = probe.errors.slice(0, 3).join('; ');
    return { ok: false, stage: 'probe', errors: [`The header probe could not read this video: ${detail}. Nothing was saved.`] };
  }

  const max = input.maxBytes ?? MAX_MEDIA_BYTES;
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes < 0) {
    return { ok: false, stage: 'size', errors: ['The file size could not be read. Nothing was saved.'] };
  }
  if (input.sizeBytes > max) {
    return { ok: false, stage: 'size', errors: [`This file is larger than the ${limitLabel(max)} media limit. Nothing was saved.`] };
  }

  const warnings = mismatch ? [mismatch] : [];
  return {
    ok: true,
    media: {
      fileName,
      extension,
      signatureId: signature.id,
      formatLabel: signature.label,
      container: signature.container,
      sizeBytes: input.sizeBytes,
      probe: probe.probe,
      extMismatch: mismatch,
      warnings,
    },
  };
}

/** Saved properties of one imported clip. A base name and technical facts only — no video bytes, no path. */
export interface MediaClip {
  id: string;
  fileName: string;
  formatLabel: string;
  signatureId: string;
  container: string;
  extension: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  codec: string | null;
  fps: number | null;
  probeNotes: string[];
  extMismatch: string | null;
  importedAt: string;
  lastOpenedAt: string | null;
}

/** Clip metadata from a validated file. `id` comes from the caller's id factory. */
export function mediaClipFromValidation(id: string, media: ValidatedMedia, now: Date): MediaClip {
  return {
    id,
    fileName: media.fileName,
    formatLabel: media.formatLabel,
    signatureId: media.signatureId,
    container: media.container,
    extension: media.extension,
    sizeBytes: media.sizeBytes,
    width: media.probe.width,
    height: media.probe.height,
    durationSeconds: media.probe.durationSeconds,
    codec: media.probe.codec,
    fps: media.probe.fps,
    probeNotes: media.probe.notes.slice(0, 8),
    extMismatch: media.extMismatch,
    importedAt: now.toISOString(),
    lastOpenedAt: now.toISOString(),
  };
}

/** Update a stored clip's header facts after re-opening the same file; keeps its id and import date. */
export function refreshMediaClip(existing: MediaClip, media: ValidatedMedia, now: Date): MediaClip {
  return {
    ...existing,
    fileName: media.fileName,
    formatLabel: media.formatLabel,
    signatureId: media.signatureId,
    container: media.container,
    extension: media.extension,
    sizeBytes: media.sizeBytes,
    width: media.probe.width ?? existing.width,
    height: media.probe.height ?? existing.height,
    durationSeconds: media.probe.durationSeconds ?? existing.durationSeconds,
    codec: media.probe.codec ?? existing.codec,
    fps: media.probe.fps ?? existing.fps,
    probeNotes: media.probe.notes.slice(0, 8),
    extMismatch: media.extMismatch,
    lastOpenedAt: now.toISOString(),
  };
}

/** True when a stored clip names the same base name and byte size as a picked file. */
export function mediaClipMatchesFile(clip: Pick<MediaClip, 'fileName' | 'sizeBytes'>, fileName: string, sizeBytes: number): boolean {
  return clip.fileName === sanitizeBaseFileName(fileName) && clip.sizeBytes === sizeBytes;
}

/** The stored clip for a picked file (base name + size), or null when it was never imported. */
export function findMediaClipForFile(clips: readonly MediaClip[], fileName: string, sizeBytes: number): MediaClip | null {
  return clips.find((c) => mediaClipMatchesFile(c, fileName, sizeBytes)) ?? null;
}

function boundedText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return clean.length > 0 && clean.length <= max ? clean : null;
}

function boundedNumber(value: unknown, min: number, max: number, integer = false): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) return null;
  if (integer && !Number.isInteger(value)) return null;
  return value;
}

function validIsoDate(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 40) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : value;
}

/**
 * Sanitise one stored clip row. Returns null when required identity fields are
 * missing or damaged (the caller reports the drop like other repairs).
 */
export function sanitizeMediaClip(raw: unknown): MediaClip | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const id = boundedText(row.id, 80);
  const rawName = typeof row.fileName === 'string' ? row.fileName.replace(/[\u0000-\u001f\u007f]/g, '').trim() : '';
  const fileName = rawName.length > 0 ? sanitizeBaseFileName(rawName) : null;
  const signatureId = row.signatureId === 'mp4' || row.signatureId === 'webm' ? row.signatureId : null;
  const importedAt = validIsoDate(row.importedAt);
  const sizeBytes = boundedNumber(row.sizeBytes, 0, Number.MAX_SAFE_INTEGER, true);
  if (!id || !fileName || !signatureId || !importedAt || sizeBytes === null) return null;

  const fallbackLabel = signatureId === 'mp4' ? 'MP4 / MOV video' : 'WebM / Matroska video';
  const fallbackContainer = signatureId === 'mp4' ? 'ISO-BMFF' : 'Matroska / EBML';
  const notes = Array.isArray(row.probeNotes)
    ? row.probeNotes
        .map((n) => boundedText(n, 200))
        .filter((n): n is string => n !== null)
        .slice(0, 8)
    : [];

  return {
    id,
    fileName,
    formatLabel: boundedText(row.formatLabel, 80) ?? fallbackLabel,
    signatureId,
    container: boundedText(row.container, 40) ?? fallbackContainer,
    extension: boundedText(row.extension, 8) ?? fileExtensionOf(fileName) ?? '',
    sizeBytes,
    width: boundedNumber(row.width, 1, 20000, true),
    height: boundedNumber(row.height, 1, 20000, true),
    durationSeconds: boundedNumber(row.durationSeconds, 0.001, 7 * 24 * 3600),
    codec: boundedText(row.codec, 80),
    fps: boundedNumber(row.fps, 0.1, 240),
    probeNotes: notes,
    extMismatch: boundedText(row.extMismatch, 400),
    importedAt,
    lastOpenedAt: validIsoDate(row.lastOpenedAt),
  };
}

/** Sanitise a stored clip list, keeping the newest first and at most `MEDIA_CLIP_MAX_ROWS` rows. */
export function sanitizeMediaClips(raw: readonly unknown[]): MediaClip[] {
  const out: MediaClip[] = [];
  for (const row of raw) {
    const clip = sanitizeMediaClip(row);
    if (clip && !out.some((c) => c.id === clip.id)) out.push(clip);
  }
  out.sort((a, b) => (b.lastOpenedAt ?? b.importedAt).localeCompare(a.lastOpenedAt ?? a.importedAt));
  return out.slice(0, MEDIA_CLIP_MAX_ROWS);
}
