import { sanitizeRosterCache } from './brawlhalla';
import { sanitizeMediaClips } from './media';
import { isValidDateKey } from './calendar';
import {
  createEmptyState,
  DEFAULT_THEME,
  isFontSize,
  isThemeId,
  SCHEMA_VERSION,
  type FontSize,
  type PersistedState,
  type PreRankedChecklistItem,
  type Settings,
} from './types';

const CHECKLIST_ITEM_KEYS: readonly PreRankedChecklistItem[] = ['warmup', 'stopping-rule', 'water'];
const SHORTCUT_KEY_RE = /^[^\s]{1,12}$/;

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
  | { ok: true; state: PersistedState; migrated: boolean; repaired: boolean; warning: string | null; repairs: string[] }
  | { ok: false; code: 'newer-version' | 'invalid'; error: string };

/** Repair notes kept to a readable length for the data repair log viewer (R65). */
const MAX_REPAIR_NOTES = 40;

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
  const repairs: string[] = [];
  const note = (text: string) => {
    repaired = true;
    if (repairs.length < MAX_REPAIR_NOTES) repairs.push(text);
  };

  state.profile = isRecord(working.profile) ? (working.profile as unknown as PersistedState['profile']) : null;

  // reminders, events, goals, the tracker caches and the planning additions were added after schema 3
  // without a bump: a missing list takes the empty default silently (like a missing theme), while a value
  // that is present but not a list counts as damage.
  const arrayKeys = [
    'assessments',
    'sessions',
    'rankedSessions',
    'rankedSets',
    'replayNotes',
    'mediaClips',
    'botAttempts',
    'reminders',
    'events',
    'goals',
    'favouriteLegends',
    'trackedPlayers',
    'leaderboardSnapshots',
    'statsSyncs',
    'planPins',
    'planSkips',
    'sessionTemplates',
    'scrims',
    'seasonArchives',
    'preRankedChecklists',
  ] as const;
  for (const key of arrayKeys) {
    const value = working[key];
    if (Array.isArray(value)) {
      // Keep only object rows; anything else is damage.
      const rows = value.filter(isRecord) as unknown as PersistedState[typeof key];
      if (rows.length !== value.length) note(`${key}: ${value.length - rows.length} invalid ${value.length - rows.length === 1 ? 'entry was' : 'entries were'} removed.`);
      state[key] = rows as never;
    } else {
      if (value !== undefined) note(`${key}: the saved value was not a list and was reset to empty.`);
      state[key] = [] as never;
    }
  }

  if (Array.isArray(working.mediaClips)) {
    const clips = sanitizeMediaClips(state.mediaClips);
    const dropped = state.mediaClips.length - clips.length;
    if (dropped > 0) {
      repaired = true;
      const text = `mediaClips: ${dropped} invalid clip ${dropped === 1 ? 'row was' : 'rows were'} removed.`;
      if (repairs.length < MAX_REPAIR_NOTES) repairs.push(text);
    }
    state.mediaClips = clips;
  }

  // restDays and toursSeen are lists of strings; keep only valid rows.
  const rawRestDays = working.restDays;
  if (rawRestDays !== undefined && !Array.isArray(rawRestDays)) note('restDays: the saved value was not a list and was reset to empty.');
  if (Array.isArray(rawRestDays)) {
    const keys = rawRestDays.filter((d): d is string => typeof d === 'string' && isValidDateKey(d));
    if (keys.length !== rawRestDays.length) note(`restDays: ${rawRestDays.length - keys.length} invalid date ${rawRestDays.length - keys.length === 1 ? 'entry was' : 'entries were'} removed.`);
    state.restDays = [...new Set(keys)].sort();
  }
  const rawToursSeen = working.toursSeen;
  if (rawToursSeen !== undefined && !Array.isArray(rawToursSeen)) note('toursSeen: the saved value was not a list and was reset to empty.');
  if (Array.isArray(rawToursSeen)) {
    const ids = rawToursSeen.filter((t): t is string => typeof t === 'string' && t.length > 0 && t.length <= 40);
    if (ids.length !== rawToursSeen.length) note(`toursSeen: ${rawToursSeen.length - ids.length} invalid ${rawToursSeen.length - ids.length === 1 ? 'entry was' : 'entries were'} removed.`);
    state.toursSeen = [...new Set(ids)];
  }
  if (typeof working.weeklyReviewSeen === 'string' && isValidDateKey(working.weeklyReviewSeen)) state.weeklyReviewSeen = working.weeklyReviewSeen;
  else if (working.weeklyReviewSeen !== undefined && working.weeklyReviewSeen !== null) note('weeklyReviewSeen: invalid date was reset to none.');
  if (typeof working.seenWhatsNew === 'string' && working.seenWhatsNew.length <= 40) state.seenWhatsNew = working.seenWhatsNew;
  else if (working.seenWhatsNew !== undefined && working.seenWhatsNew !== null) note('seenWhatsNew: invalid value was reset to none.');

  if (working.rosterCache !== undefined && working.rosterCache !== null) {
    const cache = sanitizeRosterCache(working.rosterCache);
    if (cache) state.rosterCache = cache;
    else note('rosterCache: damaged legend cache was dropped; the bundled roster is used.');
  }

  const settings = working.settings;
  const rawBrawlhallaId = isRecord(settings) ? settings.brawlhallaId : null;
  const rawTheme = isRecord(settings) ? settings.theme : undefined;
  // A missing theme (data saved before themes existed) quietly takes the default; a wrong value counts as damage.
  if (rawTheme !== undefined && !isThemeId(rawTheme)) note('settings.theme: unknown theme was reset to Midnight.');
  const rawFontSize = isRecord(settings) ? settings.fontSize : undefined;
  if (rawFontSize !== undefined && !isFontSize(rawFontSize)) note('settings.fontSize: unknown text size was reset to Comfortable.');
  const rawEventThemes = isRecord(settings) ? settings.eventThemes : undefined;
  // A missing flag (data saved before seasonal themes existed) quietly takes the default (on); a wrong value counts as damage.
  if (rawEventThemes !== undefined && typeof rawEventThemes !== 'boolean') note('settings.eventThemes: invalid value was reset to on.');
  const eventThemes = typeof rawEventThemes === 'boolean' ? rawEventThemes : true;
  const rawShortcuts = isRecord(settings) ? settings.shortcuts : undefined;
  const shortcuts: Record<string, string> = {};
  if (isRecord(rawShortcuts)) {
    let dropped = 0;
    for (const [id, key] of Object.entries(rawShortcuts)) {
      if (typeof key === 'string' && SHORTCUT_KEY_RE.test(key) && /^[a-z0-9?]+$/i.test(key) && id.length > 0 && id.length <= 24) shortcuts[id] = key;
      else dropped += 1;
    }
    if (dropped > 0) note(`settings.shortcuts: ${dropped} invalid ${dropped === 1 ? 'binding was' : 'bindings were'} removed.`);
  } else if (rawShortcuts !== undefined) {
    note('settings.shortcuts: the saved value was not an object and was reset to defaults.');
  }
  const fontSize: FontSize = isFontSize(rawFontSize) ? rawFontSize : 'comfortable';
  const nextSettings: Settings = {
    reduceMotion: isRecord(settings) && settings.reduceMotion === true,
    brawlhallaId: typeof rawBrawlhallaId === 'number' && Number.isInteger(rawBrawlhallaId) && rawBrawlhallaId > 0 ? rawBrawlhallaId : null,
    theme: isThemeId(rawTheme) ? rawTheme : DEFAULT_THEME,
    fontSize,
    plainLanguage: isRecord(settings) && settings.plainLanguage === true,
    largeTargets: isRecord(settings) && settings.largeTargets === true,
    chime: isRecord(settings) && settings.chime === true,
    eventThemes,
    shortcuts,
  };
  state.settings = nextSettings;
  if (!isRecord(settings)) note('settings: the saved value was missing or damaged and was reset to defaults.');

  state.updatedAt = typeof working.updatedAt === 'string' ? working.updatedAt : now.toISOString();
  state.schemaVersion = SCHEMA_VERSION;

  const migrated = version !== SCHEMA_VERSION;
  return {
    ok: true,
    state,
    migrated,
    repaired,
    warning: repaired ? 'Some stored data was missing or damaged and those parts were reset to defaults.' : null,
    repairs,
  };
}

export type LoadStatus = 'fresh' | 'loaded' | 'migrated' | 'repaired';

export type LoadOutcome =
  | { ok: true; state: PersistedState; status: LoadStatus; warning: string | null; repairs: string[] }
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
    return { ok: true, state: createEmptyState(now), status: 'fresh', warning: null, repairs: [] };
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
  return { ok: true, state: result.state, status, warning: result.warning, repairs: result.repairs };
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
  'my-clips',
  'bot-attempts',
  'reminders',
  'events',
  'goals',
  'tracker',
  'scrims',
  'season-archives',
] as const;

export type ClearableSection = (typeof CLEAR_SECTIONS)[number];

export const CLEAR_SECTION_LABELS: Record<ClearableSection, string> = {
  training: 'Training sessions, drill results & plan adjustments',
  assessments: 'Check-ins (self-assessments)',
  ranked: 'Ranked sessions & sets',
  'replay-notes': 'Replay notes',
  'my-clips': 'My Gameplay clip list (metadata only)',
  'bot-attempts': 'Bot-gate attempts',
  reminders: 'Reminders',
  events: 'Event debriefs',
  goals: 'Goals & targets',
  tracker: 'Tracked players & ladder cache',
  scrims: 'Crew / scrim log',
  'season-archives': 'Season archives',
};

/** Empties one section and leaves the profile, settings and every other section untouched. */
export function clearSection(state: PersistedState, section: ClearableSection): PersistedState {
  switch (section) {
    case 'training':
      return { ...state, sessions: [], planPins: [], planSkips: [], restDays: [], sessionTemplates: [] };
    case 'assessments':
      return { ...state, assessments: [] };
    case 'ranked':
      return { ...state, rankedSessions: [], rankedSets: [], preRankedChecklists: [] };
    case 'replay-notes':
      return { ...state, replayNotes: [] };
    case 'my-clips':
      return { ...state, mediaClips: [] };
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
    case 'scrims':
      return { ...state, scrims: [] };
    case 'season-archives':
      return { ...state, seasonArchives: [] };
  }
}
