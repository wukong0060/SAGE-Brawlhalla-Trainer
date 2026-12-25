import { canonicalJson } from './ids';
import { migrateState } from './storage';
import { APP_NAME, APP_VERSION, SCHEMA_VERSION, type PersistedState } from './types';

export const BACKUP_FORMAT = 'sage-forge-backup';
export const BACKUP_VERSION = 1;

export interface BackupEnvelope {
  format: typeof BACKUP_FORMAT;
  backupVersion: number;
  schemaVersion: number;
  app: { name: string; version: string };
  exportedAt: string;
  /** Integrity check (not a security signature): detects edits and truncation. */
  checksum: string;
  state: PersistedState;
}

/** 32-bit FNV-1a over UTF-16 code units, as 8 hex characters. */
export function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Checksum over the canonical JSON of a state object: "<fnv1a>-<length>". */
export function stateChecksum(state: unknown): string {
  const canonical = canonicalJson(state);
  return `${fnv1a(canonical)}-${canonical.length}`;
}

export function createBackup(state: PersistedState, now: Date, appVersion: string = APP_VERSION): BackupEnvelope {
  return {
    format: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,
    schemaVersion: state.schemaVersion ?? SCHEMA_VERSION,
    app: { name: APP_NAME, version: appVersion },
    exportedAt: now.toISOString(),
    checksum: stateChecksum(state),
    state,
  };
}

export function backupToText(envelope: BackupEnvelope): string {
  return JSON.stringify(envelope, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export type VerifyResult = { ok: true; envelope: BackupEnvelope } | { ok: false; error: string };

export function verifyBackup(value: unknown): VerifyResult {
  if (!isRecord(value)) return { ok: false, error: 'Backup must be a JSON object.' };
  if (value.format !== BACKUP_FORMAT) return { ok: false, error: 'This is not a SAGE FORGE backup file.' };
  if (typeof value.backupVersion !== 'number' || value.backupVersion > BACKUP_VERSION) {
    return { ok: false, error: 'This backup was written by a newer version of Forge. Update the app first.' };
  }
  if (typeof value.checksum !== 'string' || !isRecord(value.state)) {
    return { ok: false, error: 'Backup is missing its checksum or state.' };
  }
  const actual = stateChecksum(value.state);
  if (actual !== value.checksum) {
    return { ok: false, error: 'Checksum mismatch: the backup file was modified or truncated.' };
  }
  return { ok: true, envelope: value as unknown as BackupEnvelope };
}

export type RestoreResult =
  | { ok: true; state: PersistedState; migrated: boolean; warning: string | null }
  | { ok: false; error: string };

type ParsedBackup =
  | { ok: true; envelope: BackupEnvelope; state: PersistedState; migrated: boolean; warning: string | null }
  | { ok: false; error: string };

function parseBackup(text: string, now: Date): ParsedBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, error: 'Backup file is not valid JSON.' };
  }
  const verified = verifyBackup(parsed);
  if (!verified.ok) return verified;
  const migrated = migrateState(verified.envelope.state, now);
  if (!migrated.ok) return { ok: false, error: migrated.error };
  return { ok: true, envelope: verified.envelope, state: migrated.state, migrated: migrated.migrated, warning: migrated.warning };
}

/**
 * Parse, verify and migrate a backup text.
 * Restoring replaces the current state, so callers should confirm with the user first.
 */
export function restoreFromText(text: string, now: Date): RestoreResult {
  const parsed = parseBackup(text, now);
  if (!parsed.ok) return parsed;
  return { ok: true, state: parsed.state, migrated: parsed.migrated, warning: parsed.warning };
}

/** Counts of everything a backup file would bring back, taken from the migrated state. */
export interface BackupCounts {
  sessions: number;
  drillResults: number;
  assessments: number;
  rankedSessions: number;
  rankedSets: number;
  replayNotes: number;
  mediaClips: number;
  botAttempts: number;
  reminders: number;
  events: number;
  goals: number;
  trackedPlayers: number;
  statsSyncs: number;
}

export interface BackupSummary {
  /** Export timestamp recorded in the file, or null if it is missing. */
  exportedAt: string | null;
  appVersion: string | null;
  backupVersion: number;
  /** Checksum recorded in the file ("<fnv1a>-<length>"), shown so a person can match it by eye. */
  checksum: string | null;
  /** Schema version the file was written in, before any migration. */
  schemaVersion: number;
  /** True when restoring will migrate an older schema to the current one. */
  migrated: boolean;
  /** Repair notice raised while migrating the backup state, if any. */
  warning: string | null;
  counts: BackupCounts;
}

export type BackupPreview = { ok: true; summary: BackupSummary } | { ok: false; error: string };

/**
 * Verify, migrate and count a backup text without applying it.
 * Shows the same errors restoreFromText would raise, so a preview that succeeds is safe to offer for restore.
 */
export function previewBackup(text: string, now: Date): BackupPreview {
  const parsed = parseBackup(text, now);
  if (!parsed.ok) return parsed;
  const { envelope, state } = parsed;
  return {
    ok: true,
    summary: {
      exportedAt: typeof envelope.exportedAt === 'string' ? envelope.exportedAt : null,
      appVersion: typeof envelope.app?.version === 'string' ? envelope.app.version : null,
      backupVersion: envelope.backupVersion,
      checksum: typeof envelope.checksum === 'string' ? envelope.checksum : null,
      schemaVersion: typeof envelope.schemaVersion === 'number' ? envelope.schemaVersion : state.schemaVersion,
      migrated: parsed.migrated,
      warning: parsed.warning,
      counts: {
        sessions: state.sessions.length,
        drillResults: state.sessions.reduce((n, s) => n + s.results.length, 0),
        assessments: state.assessments.length,
        rankedSessions: state.rankedSessions.length,
        rankedSets: state.rankedSets.length,
        replayNotes: state.replayNotes.length,
        mediaClips: state.mediaClips.length,
        botAttempts: state.botAttempts.length,
        reminders: state.reminders.length,
        events: state.events.length,
        goals: state.goals.length,
        trackedPlayers: state.trackedPlayers.length,
        statsSyncs: state.statsSyncs.length,
      },
    },
  };
}

export function backupFileName(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `sage-forge-backup-${y}-${m}-${d}.json`;
}
