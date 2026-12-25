/**
 * Core domain types for SAGE FORGE.
 * Pure data shapes only: no DOM, no Node, no OS imports.
 */
import type { LeaderboardSnapshot, TrackedPlayer } from './tracker';
import type { MediaClip } from './media';

export const APP_NAME = 'SAGE FORGE';
export const APP_VERSION = '3.0.0-remake.21';

/** Bump when the shape of PersistedState changes; add a migration in storage.ts. */
export const SCHEMA_VERSION = 3;

/* ------------------------------------------------------------------ */
/* Dimensions                                                          */
/* ------------------------------------------------------------------ */

export const DIMENSIONS = ['movement', 'recovery', 'neutral', 'composure', 'review', 'consistency'] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export const DIMENSION_LABELS: Record<Dimension, string> = {
  movement: 'Movement',
  recovery: 'Recovery & stage',
  neutral: 'Neutral & spacing',
  composure: 'Ranked composure',
  review: 'Review habit',
  consistency: 'Consistency',
};

export const DIMENSION_BLURB: Record<Dimension, string> = {
  movement: 'Moving deliberately: dash rhythm, fast-falls, platforms and stage position.',
  recovery: 'Returning to the stage from offstage without panicking.',
  neutral: 'Keeping a comfortable gap, noticing whiffs and choosing when to act.',
  composure: 'Stopping rules, intentions and decision quality under ranked pressure.',
  review: 'Turning a match into three specific notes and one next action.',
  consistency: 'Showing up for short blocks on the days you planned to.',
};

/**
 * How much each dimension counts when two scores are close.
 * Recovery and movement are weighted slightly higher because they gate every other skill.
 */
export const DIMENSION_WEIGHT: Record<Dimension, number> = {
  movement: 1.1,
  recovery: 1.15,
  neutral: 1.05,
  composure: 1.0,
  review: 0.95,
  consistency: 0.9,
};

export function isDimension(value: unknown): value is Dimension {
  return typeof value === 'string' && (DIMENSIONS as readonly string[]).includes(value);
}

/* ------------------------------------------------------------------ */
/* Content shapes (data lives in @sage-forge/content)                  */
/* ------------------------------------------------------------------ */

export type ConfidenceLevel = 'low' | 'medium' | 'high';
export type ContentStatus = 'authored' | 'community' | 'verified' | 'deprecated';

/** Every claim or piece of content carries its provenance. */
/** Where an official artwork asset was taken from (official site, not the API). */
export interface ArtSource {
  url: string;
  page: string;
  retrievedAt: string;
}

export interface Provenance {
  origin: string;
  status: ContentStatus;
  patchScope: string;
  evidence: string;
  confidence: ConfidenceLevel;
  limitations: string;
  retrievedAt: string | null;
  /** Present when the row ships official artwork (legend portraits). */
  iconSource?: ArtSource;
}

export type DrillScoring = 'reps' | 'self-rating' | 'pass-fail';
export type DrillTier = 1 | 2 | 3;

export interface Drill {
  id: string;
  title: string;
  dimension: Dimension;
  tier: DrillTier;
  minutes: number;
  summary: string;
  steps: string[];
  successCriteria: string;
  scoring: DrillScoring;
  targetReps: number | null;
  provenance: Provenance;
  /** Set on drill variants (R01): a shorter warm-up or short version of another drill. */
  variant?: 'warm-up' | 'short';
}

export interface WeaponRecord {
  id: string;
  name: string;
  provenance: Provenance;
  /** Present when the app bundles the official in-game weapon icon for this id. */
  iconSource?: ArtSource;
}

/* ------------------------------------------------------------------ */
/* File-type capability registry (data in @sage-forge/content)         */
/* ------------------------------------------------------------------ */

export type FileCategory =
  | 'replay'
  | 'video'
  | 'audio'
  | 'reports'
  | 'ml'
  | 'curriculum'
  | 'database'
  | 'tooling'
  | 'ui'
  | 'security'
  | 'network'
  | 'simulation';

/**
 * What Forge actually does with a file type. "catalogued" is the honest
 * default: the extension is listed in the reference only — Forge never opens,
 * parses, runs or writes such a file.
 */
export type FileSupport =
  /** Forge reads and writes it (only Forge's own JSON backup format). */
  | 'import-export'
  /** Forge writes it as a download; it is never imported back. */
  | 'export'
  /**
   * Forge plays it in the Replay viewer with the app's built-in media player,
   * on-device only. The container is recognised; the codec must also be
   * supported by that player or the viewer shows an explicit error.
   */
  | 'viewer'
  /** Forge stores the file name in a replay note; it never opens the file. */
  | 'filename-only'
  /** Recognised in the reference only; never opened, run, stored or written. */
  | 'catalogued'
  /** Refused by design: executables, scripts, model pickles, keys, packet captures. */
  | 'blocked';

export interface FileTypeRecord {
  /** Lower-case extension without the dot, e.g. "bhreplay". */
  ext: string;
  label: string;
  category: FileCategory;
  support: FileSupport;
  /** One or two sentences: what Forge does with it, or why it refuses it. */
  note: string;
  provenance: Provenance;
}

export interface FileTypeCategory {
  id: FileCategory;
  label: string;
}

/**
 * A legend's base stats as the Brawlhalla API reports them (strength, dexterity,
 * defense, speed). Each is an integer on the in-game 0–10 scale; the four
 * always add up to 22.
 */
export interface LegendStats {
  strength: number;
  dexterity: number;
  defense: number;
  speed: number;
}

export type LegendStatKey = keyof LegendStats;

export const LEGEND_STAT_KEYS: readonly LegendStatKey[] = ['strength', 'dexterity', 'defense', 'speed'];

export const LEGEND_STAT_LABELS: Record<LegendStatKey, string> = {
  strength: 'Strength',
  dexterity: 'Dexterity',
  defense: 'Defense',
  speed: 'Speed',
};

/** Highest value a single base stat can show on the in-game scale. */
export const LEGEND_STAT_MAX = 10;

/** Expected sum of a legend's four base stats. */
export const LEGEND_STAT_TOTAL = 22;

export interface LegendRecord {
  id: string;
  name: string;
  /** Numeric id used by the Brawlhalla API (legend_id). Stable across patches. */
  brawlhallaId: number;
  /** The legend's two weapons, in the order the API lists them (weapon_one, weapon_two). */
  weaponIds: string[];
  /** Base stats from the Brawlhalla API static legend list. */
  stats: LegendStats;
  provenance: Provenance;
}

export interface BotTier {
  id: string;
  name: string;
  order: number;
  summary: string;
  criteria: string[];
  passesRequired: number;
  drillIds: string[];
  provenance: Provenance;
}

export interface LibraryEntry {
  id: string;
  title: string;
  category: 'mechanics' | 'movement' | 'recovery' | 'ranked' | 'review' | 'mental' | 'tournament' | 'sources';
  question: string;
  whatWeKnow: string;
  whatIsUnverified: string;
  relatedDrillIds: string[];
  provenance: Provenance;
}

export interface ContentBundle {
  version: string;
  patchScope: string;
  drills: Drill[];
  weapons: WeaponRecord[];
  legends: LegendRecord[];
  botTiers: BotTier[];
  library: LibraryEntry[];
  guides: HelpGuide[];
  guideDirectory: GuideDirectoryEntry[];
}

/* ------------------------------------------------------------------ */
/* Player state                                                        */
/* ------------------------------------------------------------------ */

export type Goal = 'all-rounder' | 'ranked-climb' | 'tournament' | 'fundamentals';

export const GOAL_LABELS: Record<Goal, string> = {
  'all-rounder': 'All-rounder development',
  'ranked-climb': 'Climb ranked steadily',
  tournament: 'Tournament readiness',
  fundamentals: 'Rebuild fundamentals',
};

export interface Profile {
  id: string;
  /** In-game tag. Shown only inside this app; never sent anywhere. */
  tag: string;
  platform: string;
  /** Free text, optional. Kept local. */
  region: string;
  controls: string;
  /** Legend ids from the content bundle. Empty means "not chosen yet". */
  legendIds: string[];
  goal: Goal;
  weeklySessionTarget: number;
  createdAt: string;
  onboardedAt: string;
}

export type AssessmentAnswers = Record<string, number>;

export interface Assessment {
  id: string;
  takenAt: string;
  answers: AssessmentAnswers;
  scores: Record<Dimension, number>;
  priority: Dimension;
  runnerUp: Dimension;
  order: Dimension[];
  focusNote: string;
}

export interface DrillResult {
  id: string;
  drillId: string;
  dimension: Dimension;
  at: string;
  reps: number | null;
  /** Self-rated execution quality, 1–5. */
  quality: number;
  criteriaMet: boolean | null;
  score: number;
  passed: boolean;
  note: string;
}

export interface TrainingSession {
  id: string;
  startedAt: string;
  /** null while the session is still open. */
  closedAt: string | null;
  /** Local date key (YYYY-MM-DD) of the plan this session belongs to. */
  planDate: string | null;
  focus: Dimension | null;
  results: DrillResult[];
}

export type SetResult = 'win' | 'loss';
export type PlayMode = 'ranked-1v1' | 'ranked-2v2' | 'casual' | 'custom' | 'tournament';

export const PLAY_MODE_LABELS: Record<PlayMode, string> = {
  'ranked-1v1': 'Ranked 1v1',
  'ranked-2v2': 'Ranked 2v2',
  casual: 'Casual',
  custom: 'Custom lobby',
  tournament: 'Tournament set',
};

export interface StoppingRule {
  maxSets: number;
  maxConsecutiveLosses: number;
  maxMinutes: number;
}

export type EndReason = 'manual' | 'loss-streak' | 'max-sets' | 'max-minutes';

export interface RankedSession {
  id: string;
  startedAt: string;
  endedAt: string | null;
  mode: PlayMode;
  intention: string;
  rule: StoppingRule;
  endedReason: EndReason | null;
}

export interface RankedSet {
  id: string;
  sessionId: string;
  playedAt: string;
  result: SetResult;
  legendId: string | null;
  opponentLegendId: string | null;
  opponentTag: string;
  scoreLine: string;
  /** Self-rated focus/calm at the time, 1–5. */
  tilt: number;
  note: string;
  /** Player-described opponent tags (R14), e.g. "aggressive". Absent or null = none. */
  archetype?: string[] | null;
}

export type MarkerTag = 'decision' | 'recovery' | 'neutral' | 'mistake' | 'win' | 'other';

export const MARKER_TAG_LABELS: Record<MarkerTag, string> = {
  decision: 'Decision',
  recovery: 'Recovery',
  neutral: 'Neutral',
  mistake: 'Mistake',
  win: 'What worked',
  other: 'Other',
};

export interface ReplayMarker {
  id: string;
  /** Seconds into the replay, when the user knows it. null = unspecified. */
  atSec: number | null;
  /** Optional end of a marked range (R21); null or absent = a single point. Never before atSec. */
  endSec?: number | null;
  tag: MarkerTag;
  text: string;
}

export interface ReplayNote {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  legendId: string | null;
  mode: PlayMode;
  outcome: SetResult | 'unknown';
  /** File name (or path reference) of the local replay this note belongs to. */
  replayFileName: string;
  tags: Dimension[];
  summary: string;
  markers: ReplayMarker[];
  nextAction: string;
  linkedSetId: string | null;
}

export interface BotAttempt {
  id: string;
  tierId: string;
  at: string;
  passed: boolean;
  note: string;
}

/* ------------------------------------------------------------------ */
/* Planning around the generated plan (R23, R33, R35, R38)             */
/* ------------------------------------------------------------------ */

/** Repeat rule for a pinned plan drill. 'mwf' = Monday, Wednesday and Friday from `date` onward. */
export type PlanPinRepeat = 'none' | 'mwf';

export interface PlanPin {
  id: string;
  /** Local date key YYYY-MM-DD the drill is pinned to (first day for 'mwf'). */
  date: string;
  drillId: string;
  repeat: PlanPinRepeat;
  createdAt: string;
}

/** A planned drill the player skipped on `date`, optionally moved to another date. */
export interface PlanSkip {
  id: string;
  date: string;
  drillId: string;
  /** Local date key it was moved to, or null when it was just skipped. */
  movedTo: string | null;
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/* Session templates (R03)                                             */
/* ------------------------------------------------------------------ */

export interface SessionTemplate {
  id: string;
  name: string;
  drillIds: string[];
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/* Crew / scrim log (R19)                                              */
/* ------------------------------------------------------------------ */

export interface Scrim {
  id: string;
  /** ISO timestamp of the session. */
  at: string;
  opponent: string;
  /** Free-text score, e.g. "2-1". */
  score: string;
  note: string;
}

/* ------------------------------------------------------------------ */
/* Season rollover archive (R17)                                       */
/* ------------------------------------------------------------------ */

export interface SeasonArchive {
  id: string;
  label: string;
  archivedAt: string;
  rankedSets: number;
  wins: number;
  losses: number;
  /** Latest synced ranked 1v1 rating at archive time, or null when nothing was synced. */
  lastRating: number | null;
}

/* ------------------------------------------------------------------ */
/* Pre-ranked checklist (R12)                                          */
/* ------------------------------------------------------------------ */

export const PRE_RANKED_CHECKLIST_ITEMS = ['warmup', 'stopping-rule', 'water'] as const;
export type PreRankedChecklistItem = (typeof PRE_RANKED_CHECKLIST_ITEMS)[number];
export const PRE_RANKED_CHECKLIST_LABELS: Record<PreRankedChecklistItem, string> = {
  warmup: 'Warm-up done',
  'stopping-rule': 'Stopping rule set',
  water: 'Water within reach',
};

export interface PreRankedChecklist {
  /** Local date key YYYY-MM-DD. */
  date: string;
  items: Record<PreRankedChecklistItem, boolean>;
}

/* ------------------------------------------------------------------ */
/* Weekly calendar: in-app reminders (never system notifications)      */
/* ------------------------------------------------------------------ */

/** 'weekly' repeats on the same weekday from `date` onward. */
export type ReminderRepeat = 'none' | 'weekly';

export const REMINDER_REPEAT_LABELS: Record<ReminderRepeat, string> = {
  none: 'Just this day',
  weekly: 'Every week on this day',
};

/**
 * A reminder the player wrote for themselves. It is shown inside Forge (Home,
 * Progress and Help) when its day arrives; Forge never sends notifications and
 * never runs in the background.
 */
export interface Reminder {
  id: string;
  /** Local date key YYYY-MM-DD — the day it is due, and the first day for weekly reminders. */
  date: string;
  /** Local 24-hour time, HH:MM. */
  time: string;
  label: string;
  repeat: ReminderRepeat;
  /** ISO timestamp when ticked off; ticking counts for that local day only. null = not done. */
  doneAt: string | null;
  /** Optional drill this reminder is tied to (R36); opening the reminder opens that drill. */
  drillId?: string | null;
}

/* ------------------------------------------------------------------ */
/* Tournament / event debriefs                                         */
/* ------------------------------------------------------------------ */

export const EVENT_GAMES = ['brawlhalla-1v1', 'brawlhalla-2v2', 'brawlhalla-crew', 'other'] as const;
export type EventGame = (typeof EVENT_GAMES)[number];

export const EVENT_GAME_LABELS: Record<EventGame, string> = {
  'brawlhalla-1v1': 'Brawlhalla 1v1 bracket',
  'brawlhalla-2v2': 'Brawlhalla 2v2 bracket',
  'brawlhalla-crew': 'Brawlhalla crew battle',
  other: 'Other event',
};

/** One event the player took part in, written up afterwards as a debrief. */
export interface EventDebrief {
  id: string;
  name: string;
  /** Local date key YYYY-MM-DD of the event. */
  date: string;
  game: EventGame;
  /** Free text, e.g. "Double elimination, BO3". */
  format: string;
  /** Free text, e.g. "2nd of 16" or "Top 8". */
  placement: string;
  wins: number;
  losses: number;
  wentWell: string;
  toFix: string;
  nextAction: string;
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/* Goals & targets                                                      */
/* ------------------------------------------------------------------ */

export const TRAINING_GOAL_METRICS = [
  'sessions-week',
  'minutes-week',
  'drills-week',
  'ranked-sets-week',
  'reviews-week',
  'dimension',
  'elo',
] as const;
export type TrainingGoalMetric = (typeof TRAINING_GOAL_METRICS)[number];

export const TRAINING_GOAL_METRIC_LABELS: Record<TrainingGoalMetric, string> = {
  'sessions-week': 'Practice sessions this week',
  'minutes-week': 'Practice minutes this week',
  'drills-week': 'Logged drills this week',
  'ranked-sets-week': 'Ranked sets this week',
  'reviews-week': 'Replay notes this week',
  dimension: 'Check-in score in one area',
  elo: 'Ranked rating to reach',
};

/** True for the five metrics that count what happened in the current Monday–Sunday week. */
export const WEEKLY_GOAL_METRICS: readonly TrainingGoalMetric[] = [
  'sessions-week',
  'minutes-week',
  'drills-week',
  'ranked-sets-week',
  'reviews-week',
];

/**
 * A target the player set for themselves. Weekly goals reset every Monday;
 * `dimension` reads the latest check-in and `elo` reads the latest synced
 * rating. Forge only measures — it never changes the plan because of a goal.
 */
export interface TrainingGoal {
  id: string;
  metric: TrainingGoalMetric;
  target: number;
  /** Only set for the `dimension` metric. */
  dimension: Dimension | null;
  /** Optional local date key YYYY-MM-DD by which the goal should be reached. */
  deadline: string | null;
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/* Help guides (content lives in @sage-forge/content)                  */
/* ------------------------------------------------------------------ */

/** A readable block inside a guide section. Kept as data so guides are testable content. */
export type GuideBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered?: boolean; items: string[] }
  | { kind: 'steps'; items: string[] }
  | { kind: 'callout'; tone: 'tip' | 'note' | 'important'; title: string; text: string }
  | { kind: 'table'; columns: string[]; rows: string[][] };

export interface GuideSection {
  id: string;
  heading: string;
  /** Optional one-line introduction to the section. */
  lead?: string;
  blocks: GuideBlock[];
  /** Drills this section links to with a "Try it in Train" button (R54). */
  drillIds?: string[];
}

/** A long-form guide shown in Help. Community guides are not verified here. */
export interface HelpGuide {
  id: string;
  title: string;
  summary: string;
  /** Rough reading time in minutes. */
  minutes: number;
  /** Where the text came from, in one line. */
  source: string;
  provenance: Provenance;
  sections: GuideSection[];
}

/* ------------------------------------------------------------------ */
/* Guide directory — reference links to public resources (content)     */
/* ------------------------------------------------------------------ */

export type GuideDirectorySource =
  | 'official-wiki'
  | 'community-wiki'
  | 'official-site'
  | 'steam-guide'
  | 'forum-thread'
  | 'reddit-thread'
  | 'youtube-video'
  | 'youtube-playlist'
  | 'article'
  | 'community'
  | 'reference'
  | 'vod'
  | 'tournament';

export type GuideDirectoryTopic =
  | 'fundamentals'
  | 'movement'
  | 'neutral'
  | 'defence'
  | 'advantage'
  | 'training-method'
  | 'review'
  | 'settings'
  | 'terminology'
  | 'teams'
  | 'community'
  | 'tournament'
  | 'reference';

export type GuideDirectoryLevel = 'beginner' | 'intermediate' | 'advanced' | 'all-levels';

/** How fast the resource is expected to age with patches: Forge's estimate, not a guarantee. */
export type GuideFragility = 'low' | 'medium' | 'high';

/**
 * One entry in the community guide directory: a link, who made it, what kind
 * of resource it is and how patch-fragile it is expected to be. Reference
 * links only — never bundled lessons, and nothing is fetched until the player
 * presses the link.
 */
export interface GuideDirectoryEntry {
  id: string;
  title: string;
  creator: string;
  source: GuideDirectorySource;
  url: string;
  /** Present on Steam guides: the numeric id in the URL. */
  steamId?: string;
  level: GuideDirectoryLevel;
  topics: GuideDirectoryTopic[];
  patchFragility: GuideFragility;
  /** ISO date (YYYY-MM-DD) the link was last checked. */
  lastChecked: string;
  /** One honest line: what the resource is, and what it is not. */
  note: string;
  provenance: Provenance;
}

/* ------------------------------------------------------------------ */
/* Brawlhalla stats sync (optional; see brawlhalla.ts)                 */
/* ------------------------------------------------------------------ */

export type BrawlhallaMode = 'ranked_1v1' | 'all';

export const BRAWLHALLA_MODE_LABELS: Record<BrawlhallaMode, string> = {
  ranked_1v1: 'Ranked 1v1',
  all: 'All modes',
};

export interface BrawlhallaLegendStat {
  legendId: number;
  games: number;
  wins: number;
  rating: number | null;
  peakRating: number | null;
  tier: string | null;
}

/** A normalised snapshot returned by GET /v1/player/stats. Nothing here is edited by hand. */
export interface BrawlhallaSnapshot {
  brawlhallaId: number;
  name: string;
  mode: BrawlhallaMode;
  games: number;
  wins: number;
  rating: number | null;
  peakRating: number | null;
  tier: string | null;
  region: string | null;
  globalRank: number | null;
  /** Account level; only present in `mode=all` answers (null otherwise). */
  level: number | null;
  legends: BrawlhallaLegendStat[];
}

/** One saved snapshot. Several are kept so Progress can draw a rating trend. */
export interface BrawlhallaSync {
  id: string;
  at: string;
  snapshot: BrawlhallaSnapshot;
}

/** How many snapshots are kept; older ones are dropped from the front. */
export const MAX_STATS_SYNCS = 200;

/* ------------------------------------------------------------------ */
/* Live legend roster (GET /v1/static/legends)                         */
/* ------------------------------------------------------------------ */

/**
 * One legend row as returned by the Brawlhalla static legend endpoint,
 * normalised to Forge's ids. Refreshed at the player's request so balance
 * patches change stats/weapons without shipping a new app build.
 */
export interface LiveLegend {
  brawlhallaId: number;
  id: string;
  name: string;
  weaponIds: string[];
  stats: LegendStats;
}

/** Last roster fetched from the API. Null until the player refreshes. */
export interface RosterCache {
  fetchedAt: string;
  legends: LiveLegend[];
}

/** Selectable colour themes. Midnight (dark) is the default; Arena is the sharp, game-like one; paper is the light one; contrast is high-contrast (R72). */
export const THEME_IDS = ['midnight', 'noir', 'arena', 'paper', 'contrast'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const DEFAULT_THEME: ThemeId = 'midnight';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

export const FONT_SIZES = ['compact', 'comfortable', 'large'] as const;
export type FontSize = (typeof FONT_SIZES)[number];
export const FONT_SIZE_LABELS: Record<FontSize, string> = {
  compact: 'Compact',
  comfortable: 'Comfortable',
  large: 'Large',
};

export function isFontSize(value: unknown): value is FontSize {
  return typeof value === 'string' && (FONT_SIZES as readonly string[]).includes(value);
}

export interface Settings {
  /** Overrides the OS preference when true, and is always honoured by the UI. */
  reduceMotion: boolean;
  /** Player's Brawlhalla numeric id for optional stats sync. null = not connected. */
  brawlhallaId: number | null;
  /** Colour theme chosen in Settings → Appearance. Stored locally with the rest of the state. */
  theme: ThemeId;
  /** Base text size chosen in Settings → Appearance (R71). */
  fontSize: FontSize;
  /** Plain-language mode for technical labels (R78). */
  plainLanguage: boolean;
  /** Larger click targets on the phone tab bar (R80). */
  largeTargets: boolean;
  /** Optional synthesised chime for timers and due reminders while the app is open (R07, R40). Off by default. */
  chime: boolean;
  /** Shifts the accent colour for the Forge calendar's seasonal/holiday windows. On by default; Contrast and Paper keep their palettes. */
  eventThemes: boolean;
  /** Keyboard shortcut overrides keyed by shortcut id (R90); an absent id uses its default key. */
  shortcuts: Record<string, string>;
}

/** Everything that gets persisted. Stored locally; exported through backup.ts. */
/** A legend the player starred in the Library (`id` is the legend slug). */
export interface FavouriteLegend {
  id: string;
  at: string;
}

export interface PersistedState {
  schemaVersion: number;
  profile: Profile | null;
  assessments: Assessment[];
  sessions: TrainingSession[];
  rankedSessions: RankedSession[];
  rankedSets: RankedSet[];
  replayNotes: ReplayNote[];
  /** Metadata for local videos imported in My Gameplay (base name + technical facts only; never the file). */
  mediaClips: MediaClip[];
  botAttempts: BotAttempt[];
  /** Player-written reminders shown in the in-app weekly calendar. */
  reminders: Reminder[];
  /** Tournament / event debriefs written after an event. */
  events: EventDebrief[];
  /** Targets the player set for themselves (weekly counts, an area score, a rating). */
  goals: TrainingGoal[];
  /** Legends starred in the Library, shown first-class with a favourites filter. */
  favouriteLegends: FavouriteLegend[];
  /** Other players looked up in Tracker and kept for quick comparison (max 12). */
  trackedPlayers: TrackedPlayer[];
  /** Last leaderboard fetched per bracket (top 100 rows), or none yet. */
  leaderboardSnapshots: LeaderboardSnapshot[];
  statsSyncs: BrawlhallaSync[];
  /** Last legend roster fetched from the Brawlhalla API; null = use the bundled roster. */
  rosterCache: RosterCache | null;
  /** Drills pinned to a day (or rotating Mon/Wed/Fri) on top of the generated plan. */
  planPins: PlanPin[];
  /** Planned drills skipped or moved to another day. */
  planSkips: PlanSkip[];
  /** Local date keys marked as rest days; the generated plan is empty on them. */
  restDays: string[];
  /** User-defined drill sets that can be loaded in Train. */
  sessionTemplates: SessionTemplate[];
  /** Crew / scrim results typed in by the player. */
  scrims: Scrim[];
  /** Local season rollover archives. */
  seasonArchives: SeasonArchive[];
  /** Pre-ranked checklists ticked on a local day. */
  preRankedChecklists: PreRankedChecklist[];
  /** Local date key of the last week for which the weekly review prompt was dismissed. */
  weeklyReviewSeen: string | null;
  /** Ids of dismissible view tours already seen (R96) and the first-sessions walkthrough (R10). */
  toursSeen: string[];
  /** App version whose "What's new" card was dismissed (R92). */
  seenWhatsNew: string | null;
  settings: Settings;
  updatedAt: string;
}

export function createEmptyState(now: Date): PersistedState {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: null,
    assessments: [],
    sessions: [],
    rankedSessions: [],
    rankedSets: [],
    replayNotes: [],
    mediaClips: [],
    botAttempts: [],
    reminders: [],
    events: [],
    goals: [],
    favouriteLegends: [],
    trackedPlayers: [],
    leaderboardSnapshots: [],
    statsSyncs: [],
    rosterCache: null,
    planPins: [],
    planSkips: [],
    restDays: [],
    sessionTemplates: [],
    scrims: [],
    seasonArchives: [],
    preRankedChecklists: [],
    weeklyReviewSeen: null,
    toursSeen: [],
    seenWhatsNew: null,
    settings: {
      reduceMotion: false,
      brawlhallaId: null,
      theme: DEFAULT_THEME,
      fontSize: 'comfortable',
      plainLanguage: false,
      largeTargets: false,
      chime: false,
      eventThemes: true,
      shortcuts: {},
    },
    updatedAt: now.toISOString(),
  };
}
