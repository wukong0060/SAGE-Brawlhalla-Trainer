import { sanitizeRosterCache } from './brawlhalla';
import { createEmptyState, DEFAULT_THEME, isThemeId, SCHEMA_VERSION, type PersistedState } from './types';

/** The single key used in the key-value store. Never changes; schemaVersion lives inside the JSON. */
export const STORAGE_KEY = 'sage-forge.state';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Migrations keyed by the schema version they produce.
 * To add v2: bump SCHEMA_VERSION in types.ts and add `2: (raw) => ({ ...raw, ... })` here.
 * Each step receives the raw object at version n-1 and returns the object at version n.
 */
type MigrationStep = (raw: Record<string, unknown>) => Record<string, unknown>;

const MIGRATIONS: Record<number, MigrationStep> = {
  // 1 is the first version; nothing to migrate.
  // 2 adds optional Brawlhalla stats sync (statsSyncs list + settings.brawlhallaId).
  2: (raw) => ({ ...raw, statsSyncs: Array.isArray(raw.statsSyncs) ? raw.statsSyncs : [] }),
  // 3 adds the optional live legend roster cache fetched from the Brawlhalla API.
  3: (raw) => ({ ...raw, rosterCache: raw.rosterCache ?? null }),
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export type MigrateResult =
  | { ok: true; state: PersistedState; migrated: boolean; repaired: boolean; warning: string | null }
  | { ok: false; code: 'newer-version' | 'invalid'; error: string };

/**
 * Validate, migrate and normalise a raw stored object into a PersistedState.
 * Refuses (never downgrades) data written by a newer schema.
 */
export function migrateState(raw: unknown, now: Date): MigrateResult {
  if (!isRecord(raw)) {
    return { ok: false, code: 'invalid', error: 'Stored data is not an object.' };
  }
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, code: 'invalid', error: 'Stored data has no valid schemaVersion.' };
  }
  if (version > SCHEMA_VERSION) {
    return {
      ok: false,
      code: 'newer-version',
      error: `This data was saved by a newer version of Forge (schema ${version}; this app reads up to ${SCHEMA_VERSION}). Update the app; your data has not been touched.`,
    };
  }

  let working: Record<string, unknown> = { ...raw };
  for (let target = version + 1; target <= SCHEMA_VERSION; target += 1) {
    const step = MIGRATIONS[target];
    if (step) working = step(working);
  }

  const state = createEmptyState(now);
  let repaired = false;

  state.profile = isRecord(working.profile) ? (working.profile as unknown as PersistedState['profile']) : null;

  // reminders, events, goals and the tracker caches were added after schema 3 without a bump: a missing
  // list takes the empty default silently (like a missing theme), while a value that is present but not a
  // list counts as damage.
  const arrayKeys = [
    'assessments',
    'sessions',
    'rankedSessions',
    'rankedSets',
    'replayNotes',
    'botAttempts',
    'reminders',
    'events',
    'goals',
    'favouriteLegends',
    'trackedPlayers',
    'leaderboardSnapshots',
    'statsSyncs',
  ] as const;
  for (const key of arrayKeys) {
    const value = working[key];
    if (Array.isArray(value)) {
      // Keep only object rows; anything else is damage.
      const rows = value.filter(isRecord) as unknown as PersistedState[typeof key];
      if (rows.length !== value.length) repaired = true;
      state[key] = rows as never;
    } else {
      if (value !== undefined) repaired = true;
      state[key] = [] as never;
    }
  }

  if (working.rosterCache !== undefined && working.rosterCache !== null) {
    const cache = sanitizeRosterCache(working.rosterCache);
    if (cache) state.rosterCache = cache;
    else repaired = true;
  }

  const settings = working.settings;
  const rawBrawlhallaId = isRecord(settings) ? settings.brawlhallaId : null;
  const rawTheme = isRecord(settings) ? settings.theme : undefined;
  // A missing theme (data saved before themes existed) quietly takes the default; a wrong value counts as damage.
  if (rawTheme !== undefined && !isThemeId(rawTheme)) repaired = true;
  state.settings = {
    reduceMotion: isRecord(settings) && settings.reduceMotion === true,
    brawlhallaId: typeof rawBrawlhallaId === 'number' && Number.isInteger(rawBrawlhallaId) && rawBrawlhallaId > 0 ? rawBrawlhallaId : null,
    theme: isThemeId(rawTheme) ? rawTheme : DEFAULT_THEME,
  };
  if (!isRecord(settings)) repaired = true;

  state.updatedAt = typeof working.updatedAt === 'string' ? working.updatedAt : now.toISOString();
  state.schemaVersion = SCHEMA_VERSION;

  const migrated = version !== SCHEMA_VERSION;
  return {
    ok: true,
    state,
    migrated,
    repaired,
    warning: repaired ? 'Some stored data was missing or damaged and those parts were reset to defaults.' : null,
  };
}

export type LoadStatus = 'fresh' | 'loaded' | 'migrated' | 'repaired';

export type LoadOutcome =
  | { ok: true; state: PersistedState; status: LoadStatus; warning: string | null }
  | { ok: false; code: 'newer-version' | 'invalid'; error: string };

/**
 * Load state from a key-value store.
 * Never writes. On failure the caller must not call saveState, so newer data is not overwritten.
 */
export function loadState(store: KeyValueStore, now: Date): LoadOutcome {
  let text: string | null;
  try {
    text = store.getItem(STORAGE_KEY);
  } catch {
    return { ok: false, code: 'invalid', error: 'Storage could not be read.' };
  }
  if (text === null || text === '') {
    return { ok: true, state: createEmptyState(now), status: 'fresh', warning: null };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, code: 'invalid', error: 'Stored data is not valid JSON.' };
  }
  const result = migrateState(parsed, now);
  if (!result.ok) return result;
  const status: LoadStatus = result.repaired ? 'repaired' : result.migrated ? 'migrated' : 'loaded';
  return { ok: true, state: result.state, status, warning: result.warning };
}

/** Persist state. Returns false when storage is unavailable or full. */
export function saveState(store: KeyValueStore, state: PersistedState): boolean {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify({ ...state, schemaVersion: SCHEMA_VERSION }));
    return true;
  } catch {
    return false;
  }
}

/** In-memory store, used by tests and as a last-resort fallback when browser storage is blocked. */
export function createMemoryStore(initial: Record<string, string> = {}): KeyValueStore & { dump(): Record<string, string> } {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
    dump: () => Object.fromEntries(data.entries()),
  };
}

/* ------------------------------------------------------------------ */
/* How much space the saved state takes                                */
/* ------------------------------------------------------------------ */

function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

/** UTF-8 bytes of the JSON text `saveState` writes for this state. */
export function storageBytes(state: PersistedState): number {
  return utf8ByteLength(JSON.stringify({ ...state, schemaVersion: SCHEMA_VERSION }));
}

/* ------------------------------------------------------------------ */
/* Clearing one section at a time (the player must confirm in the UI)  */
/* ------------------------------------------------------------------ */

export const CLEAR_SECTIONS = [
  'training',
  'assessments',
  'ranked',
  'replay-notes',
  'bot-attempts',
  'reminders',
  'events',
  'goals',
  'tracker',
] as const;

export type ClearableSection = (typeof CLEAR_SECTIONS)[number];

export const CLEAR_SECTION_LABELS: Record<ClearableSection, string> = {
  training: 'Training sessions & drill results',
  assessments: 'Check-ins (self-assessments)',
  ranked: 'Ranked sessions & sets',
  'replay-notes': 'Replay notes',
  'bot-attempts': 'Bot-gate attempts',
  reminders: 'Reminders',
  events: 'Event debriefs',
  goals: 'Goals & targets',
  tracker: 'Tracked players & ladder cache',
};

/** Empties one section and leaves the profile, settings and every other section untouched. */
export function clearSection(state: PersistedState, section: ClearableSection): PersistedState {
  switch (section) {
    case 'training':
      return { ...state, sessions: [] };
    case 'assessments':
      return { ...state, assessments: [] };
    case 'ranked':
      return { ...state, rankedSessions: [], rankedSets: [] };
    case 'replay-notes':
      return { ...state, replayNotes: [] };
    case 'bot-attempts':
      return { ...state, botAttempts: [] };
    case 'reminders':
      return { ...state, reminders: [] };
    case 'events':
      return { ...state, events: [] };
    case 'goals':
      return { ...state, goals: [] };
    case 'tracker':
      return { ...state, trackedPlayers: [], leaderboardSnapshots: [] };
  }
}
