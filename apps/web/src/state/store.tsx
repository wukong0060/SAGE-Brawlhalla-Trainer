import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  APP_VERSION,
  DEFAULT_STOPPING_RULE,
  MAX_STATS_SYNCS,
  MEDIA_CLIP_MAX_ROWS,
  addDrillToWeek,
  appendDrillResult,
  archiveSeason as archiveSeasonState,
  buildAllExports,
  buildDrillResult,
  buildEventDebrief,
  buildReminder,
  buildScrim,
  buildSessionTemplate,
  buildSidecar,
  buildTrainingGoal,
  capSyncs,
  backupFileName,
  backupToText,
  clearSection as clearSectionState,
  createBackup,
  createEmptyState,
  createMemoryStore,
  defaultIdFactory,
  diffRoster,
  dismissWhatsNew as dismissWhatsNewState,
  isFontSize,
  isReminderDoneOn,
  isThemeId,
  latestAssessment,
  loadState,
  localDateKey,
  markTourSeen,
  markWeeklyReviewSeen,
  mergeLegendRoster,
  openRankedSession,
  removePlanPin,
  removePlanSkip,
  restoreFromText,
  sanitizeArchetypeTags,
  sanitizeStoppingRule,
  saveState,
  scoreAssessment,
  setChecklistItem,
  setRestDay,
  skipPlanDrill,
  TRACKED_PLAYERS_MAX,
  type AssessmentAnswers,
  type BrawlhallaMode,
  type BrawlhallaSync,
  type ClearableSection,
  type Drill,
  type DrillOutcome,
  type DrillResult,
  type EndReason,
  type EventDraft,
  type ExportFile,
  type FontSize,
  type Goal,
  type KeyValueStore,
  type LeaderboardSnapshot,
  type LegendRecord,
  type MediaClip,
  type PersistedState,
  type PlanPinRepeat,
  type PlayMode,
  type PreRankedChecklistItem,
  type Profile,
  type ProfileDraft,
  type RankedSession,
  type RankedSet,
  type ReminderInput,
  type ReplayNote,
  type RosterDiff,
  type ScrimDraft,
  type StoppingRule,
  type ThemeId,
  type TrackedPlayer,
  type TrackerBracket,
  type TrackerRegion,
  type TrainingGoalDraft,
} from '@sage-forge/core';
import { DRILLS, LEGENDS, minutesByDrill } from '@sage-forge/content';
import { fetchBrawlhallaLeaderboard, fetchBrawlhallaStats, fetchLiveLegends } from './brawlhallaClient';

/* ------------------------------------------------------------------ */
/* Browser storage adapter                                             */
/* ------------------------------------------------------------------ */

interface StoreBoot {
  store: KeyValueStore;
  persistent: boolean;
}

function bootStore(): StoreBoot {
  try {
    const ls = window.localStorage;
    const probe = '__sage_forge_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return { store: ls, persistent: true };
  } catch {
    // Storage blocked (private mode, locked-down webview): run in memory and say so in Settings.
    return { store: createMemoryStore(), persistent: false };
  }
}

/* ------------------------------------------------------------------ */
/* Context value                                                       */
/* ------------------------------------------------------------------ */

export interface RankedSetInput {
  result: 'win' | 'loss';
  legendId: string | null;
  opponentLegendId: string | null;
  opponentTag: string;
  scoreLine: string;
  tilt: number;
  note: string;
  /** Player-described opponent tags (R14); optional. */
  archetype?: readonly string[];
}

export interface ForgeStore {
  state: PersistedState;
  phase: 'ready' | 'blocked';
  persistent: boolean;
  /** Error that blocked loading (newer schema / unreadable data). */
  loadError: string | null;
  /** Non-fatal warning from loading (e.g. repaired data). */
  bootWarning: string | null;
  /** What the last load repaired, for the data repair log (R65); session-only. */
  bootRepairs: readonly string[];
  /** True when the last write to storage failed. */
  saveFailed: boolean;
  update: (mutator: (state: PersistedState, now: Date) => PersistedState) => void;
  completeOnboarding: (draft: ProfileDraft) => void;
  updateProfile: (patch: Partial<Pick<Profile, 'tag' | 'platform' | 'region' | 'controls' | 'legendIds' | 'goal' | 'weeklySessionTarget'>>) => void;
  saveAssessment: (answers: AssessmentAnswers) => void;
  logDrill: (drill: Drill, outcome: DrillOutcome, note: string) => DrillResult;
  startRankedSession: (mode: PlayMode, intention: string, rule: StoppingRule) => string;
  logRankedSet: (sessionId: string, input: RankedSetInput) => void;
  endRankedSession: (sessionId: string, reason: EndReason) => void;
  saveReplayNote: (note: ReplayNote) => void;
  deleteReplayNote: (id: string) => void;
  /** Store a clip's base name and header facts (metadata only, never the file). */
  saveMediaClip: (clip: MediaClip) => void;
  removeMediaClip: (id: string) => void;
  logBotAttempt: (tierId: string, passed: boolean, note: string) => void;
  /** Add an in-app reminder (shown in the weekly calendar; no system notification is ever sent). */
  addReminder: (input: ReminderInput) => { ok: true; id: string } | { ok: false; error: string };
  /** Tick a reminder off for today, or clear today's tick. Counts for today's local date only. */
  toggleReminder: (id: string) => void;
  deleteReminder: (id: string) => void;
  /** Save a tournament / event debrief. */
  addEvent: (draft: EventDraft) => { ok: true; id: string } | { ok: false; error: string };
  deleteEvent: (id: string) => void;
  /** Add a goal / target the player set for themselves. Forge only measures it. */
  addTrainingGoal: (draft: TrainingGoalDraft) => { ok: true; id: string } | { ok: false; error: string };
  deleteTrainingGoal: (id: string) => void;
  /** Keep another player in Tracker (id + name only; makes no network request). */
  trackPlayer: (brawlhallaId: number, name: string) => { ok: true; already: boolean; id: string } | { ok: false; error: string };
  /** Explicit user-triggered lookup: fetch ranked 1v1 stats for a tracked player and save them. */
  refreshTrackedPlayer: (id: string) => Promise<{ ok: true; at: string } | { ok: false; error: string }>;
  removeTrackedPlayer: (id: string) => void;
  /** Explicit user-triggered lookup: fetch a bracket's leaderboard (top 100 of a region) and cache it. */
  fetchLeaderboard: (bracket: TrackerBracket, region?: TrackerRegion) => Promise<{ ok: true; count: number; fetchedAt: string; region: TrackerRegion } | { ok: false; error: string }>;
  clearLeaderboard: (bracket: TrackerBracket) => void;
  setReduceMotion: (value: boolean) => void;
  /** Colour theme (dark Midnight by default, Noir, Arena, light Blueprint paper or high-contrast). */
  setTheme: (value: ThemeId) => void;
  setFontSize: (value: FontSize) => void;
  setPlainLanguage: (value: boolean) => void;
  setLargeTargets: (value: boolean) => void;
  setChime: (value: boolean) => void;
  setEventThemes: (value: boolean) => void;
  setShortcut: (id: string, key: string) => void;
  resetShortcuts: () => void;
  /** Remember (or forget) the player's Brawlhalla id. Does not make a network request. */
  setBrawlhallaId: (id: number | null) => void;
  /** Explicit user-triggered lookup. The only network call in the app. */
  syncBrawlhalla: (id: number, mode: BrawlhallaMode) => Promise<{ ok: true; at: string } | { ok: false; error: string }>;
  clearStatsSyncs: () => void;
  /** Bundled legend roster merged with the last live refresh from the API. */
  legends: readonly LegendRecord[];
  /** When the legend roster was last fetched from the API; null = bundled snapshot only. */
  rosterFetchedAt: string | null;
  /** Explicit user-triggered fetch of the static legend list (stats + weapons). */
  refreshLegends: () => Promise<{ ok: true; count: number; fetchedAt: string; diff: RosterDiff } | { ok: false; error: string }>;
  exportBackup: () => { fileName: string; text: string };
  /** Every export at once (R63), built from local state on the player's press. */
  exportEverything: () => ExportFile[];
  /** Plan edits (R23, R33, R35, R38). Nothing changes unless the player presses the control. */
  planAddDrill: (drillId: string, date: string, repeat?: PlanPinRepeat) => { ok: true } | { ok: false; error: string };
  planRemovePin: (pinId: string) => void;
  planSkipDrill: (date: string, drillId: string, movedTo: string | null) => { ok: true } | { ok: false; error: string };
  planRemoveSkip: (skipId: string) => void;
  planSetRestDay: (date: string, rest: boolean) => { ok: true } | { ok: false; error: string };
  /** Session templates (R03). */
  saveSessionTemplate: (input: { name: string; drillIds: readonly string[] }) => { ok: true; id: string } | { ok: false; error: string };
  deleteSessionTemplate: (id: string) => void;
  /** Crew / scrim log (R19), typed in by the player. */
  addScrim: (draft: ScrimDraft) => { ok: true; id: string } | { ok: false; error: string };
  deleteScrim: (id: string) => void;
  /** Pre-ranked checklist (R12). */
  setChecklistItem: (date: string, item: PreRankedChecklistItem, value: boolean) => void;
  /** Season rollover archive (R17). */
  archiveSeason: (label: string) => { ok: true; label: string } | { ok: false; error: string };
  markTourSeen: (tourId: string) => void;
  markWeeklyReviewSeen: (weekKey: string) => void;
  dismissWhatsNew: () => void;
  exportSidecar: (note: ReplayNote) => { fileName: string; text: string };
  restoreBackup: (text: string) => { ok: true; warning: string | null } | { ok: false; error: string };
  /** Empty one section; profile, settings and every other section are kept. */
  clearSection: (section: ClearableSection) => void;
  resetAllData: () => void;
}

const ForgeContext = createContext<ForgeStore | null>(null);

export function ForgeProvider({ children }: { children: ReactNode }) {
  const [boot] = useState<StoreBoot>(() => bootStore());
  const [outcome] = useState(() => loadState(boot.store, new Date()));
  const [state, setState] = useState<PersistedState>(() => (outcome.ok ? outcome.state : createEmptyState(new Date())));
  const [phase, setPhase] = useState<'ready' | 'blocked'>(outcome.ok ? 'ready' : 'blocked');
  const [saveFailed, setSaveFailed] = useState(false);
  const skipNextSave = useRef(true);

  /* Persist every change after the initial load. */
  useEffect(() => {
    if (phase !== 'ready') return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    const ok = saveState(boot.store, state);
    setSaveFailed(!ok);
  }, [state, phase, boot.store]);

  const update = useCallback((mutator: (current: PersistedState, now: Date) => PersistedState) => {
    setState((current) => {
      const now = new Date();
      const next = mutator(current, now);
      return next === current ? current : { ...next, updatedAt: now.toISOString() };
    });
  }, []);

  const completeOnboarding = useCallback(
    (draft: ProfileDraft) => {
      update((current, now) => {
        const iso = now.toISOString();
        const profile: Profile = {
          id: defaultIdFactory('profile'),
          tag: draft.tag.trim(),
          platform: draft.platform,
          region: draft.region.trim(),
          controls: draft.controls.trim(),
          legendIds: draft.legendIds.slice(0, 3),
          goal: (draft.goal || 'all-rounder') as Goal,
          weeklySessionTarget: draft.weeklySessionTarget,
          createdAt: current.profile?.createdAt ?? iso,
          onboardedAt: iso,
        };
        return { ...current, profile };
      });
    },
    [update],
  );

  const updateProfile = useCallback(
    (patch: Partial<Pick<Profile, 'tag' | 'platform' | 'region' | 'controls' | 'legendIds' | 'goal' | 'weeklySessionTarget'>>) => {
      update((current) => (current.profile ? { ...current, profile: { ...current.profile, ...patch } } : current));
    },
    [update],
  );

  const saveAssessment = useCallback(
    (answers: AssessmentAnswers) => {
      update((current, now) => {
        const assessment = scoreAssessment(answers, { id: defaultIdFactory('assessment'), now });
        return { ...current, assessments: [...current.assessments, assessment] };
      });
    },
    [update],
  );

  const logDrill = useCallback(
    (drill: Drill, outcome: DrillOutcome, note: string): DrillResult => {
      const now = new Date();
      const result = buildDrillResult({ id: defaultIdFactory('result'), drill, outcome, note, at: now });
      update((current) => {
        const focus = latestAssessment(current.assessments)?.priority ?? null;
        const sessions = appendDrillResult(current.sessions, {
          id: defaultIdFactory('session'),
          at: now,
          planDate: localDateKey(now),
          focus,
          result,
        });
        return { ...current, sessions };
      });
      return result;
    },
    [update],
  );

  const startRankedSession = useCallback(
    (mode: PlayMode, intention: string, rule: StoppingRule): string => {
      const id = defaultIdFactory('ranked');
      update((current, now) => {
        if (openRankedSession(current.rankedSessions)) return current;
        const session: RankedSession = {
          id,
          startedAt: now.toISOString(),
          endedAt: null,
          mode,
          intention: intention.trim().slice(0, 160),
          rule: sanitizeStoppingRule(rule),
          endedReason: null,
        };
        return { ...current, rankedSessions: [...current.rankedSessions, session] };
      });
      return id;
    },
    [update],
  );

  const logRankedSet = useCallback(
    (sessionId: string, input: RankedSetInput) => {
      update((current, now) => {
        const tags = sanitizeArchetypeTags(input.archetype ?? []);
        const set: RankedSet = {
          id: defaultIdFactory('set'),
          sessionId,
          playedAt: now.toISOString(),
          result: input.result,
          legendId: input.legendId,
          opponentLegendId: input.opponentLegendId,
          opponentTag: input.opponentTag.trim(),
          scoreLine: input.scoreLine.trim(),
          tilt: input.tilt,
          note: input.note.trim(),
          ...(tags.length > 0 ? { archetype: tags } : {}),
        };
        return { ...current, rankedSets: [...current.rankedSets, set] };
      });
    },
    [update],
  );

  const endRankedSession = useCallback(
    (sessionId: string, reason: EndReason) => {
      update((current, now) => ({
        ...current,
        rankedSessions: current.rankedSessions.map((session) =>
          session.id === sessionId && session.endedAt === null ? { ...session, endedAt: now.toISOString(), endedReason: reason } : session,
        ),
      }));
    },
    [update],
  );

  const saveReplayNote = useCallback(
    (note: ReplayNote) => {
      update((current, now) => {
        const stamped: ReplayNote = { ...note, updatedAt: now.toISOString() };
        const exists = current.replayNotes.some((n) => n.id === note.id);
        return {
          ...current,
          replayNotes: exists ? current.replayNotes.map((n) => (n.id === note.id ? stamped : n)) : [stamped, ...current.replayNotes],
        };
      });
    },
    [update],
  );

  const deleteReplayNote = useCallback(
    (id: string) => {
      update((current) => ({ ...current, replayNotes: current.replayNotes.filter((n) => n.id !== id) }));
    },
    [update],
  );

  const saveMediaClip = useCallback(
    (clip: MediaClip) => {
      update((current) => {
        const rest = current.mediaClips.filter((c) => c.id !== clip.id);
        return { ...current, mediaClips: [clip, ...rest].slice(0, MEDIA_CLIP_MAX_ROWS) };
      });
    },
    [update],
  );

  const removeMediaClip = useCallback(
    (id: string) => {
      update((current) => ({ ...current, mediaClips: current.mediaClips.filter((c) => c.id !== id) }));
    },
    [update],
  );

  const logBotAttempt = useCallback(
    (tierId: string, passed: boolean, note: string) => {
      update((current, now) => ({
        ...current,
        botAttempts: [...current.botAttempts, { id: defaultIdFactory('bot'), tierId, at: now.toISOString(), passed, note: note.trim() }],
      }));
    },
    [update],
  );

  const addReminder = useCallback(
    (input: ReminderInput): { ok: true; id: string } | { ok: false; error: string } => {
      const now = new Date();
      const built = buildReminder(input, defaultIdFactory('reminder'), now);
      if (!built.ok) return built;
      update((current) => ({ ...current, reminders: [...current.reminders, built.reminder] }));
      return { ok: true, id: built.reminder.id };
    },
    [update],
  );

  const toggleReminder = useCallback(
    (id: string) => {
      const today = localDateKey(new Date());
      update((current) => ({
        ...current,
        reminders: current.reminders.map((r) =>
          r.id === id ? { ...r, doneAt: isReminderDoneOn(r, today) ? null : new Date().toISOString() } : r,
        ),
      }));
    },
    [update],
  );

  const deleteReminder = useCallback(
    (id: string) => {
      update((current) => ({ ...current, reminders: current.reminders.filter((r) => r.id !== id) }));
    },
    [update],
  );

  const addEvent = useCallback(
    (draft: EventDraft): { ok: true; id: string } | { ok: false; error: string } => {
      const built = buildEventDebrief(draft, defaultIdFactory('event'), new Date());
      if (!built.ok) return built;
      update((current) => ({ ...current, events: [built.event, ...current.events] }));
      return { ok: true, id: built.event.id };
    },
    [update],
  );

  const deleteEvent = useCallback(
    (id: string) => {
      update((current) => ({ ...current, events: current.events.filter((e) => e.id !== id) }));
    },
    [update],
  );

  const addTrainingGoal = useCallback(
    (draft: TrainingGoalDraft): { ok: true; id: string } | { ok: false; error: string } => {
      const now = new Date();
      const id = defaultIdFactory('goal');
      let built;
      try {
        built = buildTrainingGoal(draft, { id, now });
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : 'That goal could not be saved.' };
      }
      update((current) => ({ ...current, goals: [...current.goals, built] }));
      return { ok: true, id: built.id };
    },
    [update],
  );

  const deleteTrainingGoal = useCallback(
    (id: string) => {
      update((current) => ({ ...current, goals: current.goals.filter((g) => g.id !== id) }));
    },
    [update],
  );

  const trackedPlayers = state.trackedPlayers;

  const trackPlayer = useCallback(
    (brawlhallaId: number, name: string): { ok: true; already: boolean; id: string } | { ok: false; error: string } => {
      const cleanName = name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 48);
      if (!Number.isInteger(brawlhallaId) || brawlhallaId <= 0) return { ok: false, error: 'That player id is not valid.' };
      if (cleanName === '') return { ok: false, error: 'That player has no name to show.' };
      const existing = trackedPlayers.find((p) => p.brawlhallaId === brawlhallaId);
      if (existing) return { ok: true, already: true, id: existing.id };
      if (trackedPlayers.length >= TRACKED_PLAYERS_MAX) {
        return { ok: false, error: `You can track up to ${TRACKED_PLAYERS_MAX} players. Remove one before adding another.` };
      }
      const id = defaultIdFactory('tracked');
      update((current, now) => {
        if (current.trackedPlayers.some((p) => p.brawlhallaId === brawlhallaId) || current.trackedPlayers.length >= TRACKED_PLAYERS_MAX) return current;
        const player: TrackedPlayer = { id, brawlhallaId, name: cleanName, addedAt: now.toISOString(), snapshot: null, snapshotAt: null };
        return { ...current, trackedPlayers: [...current.trackedPlayers, player] };
      });
      return { ok: true, already: false, id };
    },
    [trackedPlayers, update],
  );

  const refreshTrackedPlayer = useCallback(
    async (id: string): Promise<{ ok: true; at: string } | { ok: false; error: string }> => {
      const player = trackedPlayers.find((p) => p.id === id);
      if (!player) return { ok: false, error: 'That player is no longer in your list.' };
      const result = await fetchBrawlhallaStats(player.brawlhallaId, 'ranked_1v1');
      if (!result.ok) return result;
      const at = new Date().toISOString();
      const snapshot = result.snapshot;
      update((current) => ({
        ...current,
        trackedPlayers: current.trackedPlayers.map((p) =>
          p.id === id ? { ...p, name: snapshot.name || p.name, snapshot, snapshotAt: at } : p,
        ),
      }));
      return { ok: true, at };
    },
    [trackedPlayers, update],
  );

  const removeTrackedPlayer = useCallback(
    (id: string) => {
      update((current) => ({ ...current, trackedPlayers: current.trackedPlayers.filter((p) => p.id !== id) }));
    },
    [update],
  );

  const fetchLeaderboard = useCallback(
    async (bracket: TrackerBracket, region: TrackerRegion = 'ALL'): Promise<{ ok: true; count: number; fetchedAt: string; region: TrackerRegion } | { ok: false; error: string }> => {
      const result = await fetchBrawlhallaLeaderboard(bracket, region);
      if (!result.ok) return result;
      const fetchedAt = new Date().toISOString();
      const snapshot: LeaderboardSnapshot = { id: bracket, bracket, region, fetchedAt, entries: result.entries };
      update((current) => ({
        ...current,
        leaderboardSnapshots: [...current.leaderboardSnapshots.filter((s) => s.bracket !== bracket), snapshot],
      }));
      return { ok: true, count: result.entries.length, fetchedAt, region };
    },
    [update],
  );

  const clearLeaderboard = useCallback(
    (bracket: TrackerBracket) => {
      update((current) => ({ ...current, leaderboardSnapshots: current.leaderboardSnapshots.filter((s) => s.bracket !== bracket) }));
    },
    [update],
  );

  const setReduceMotion = useCallback(
    (value: boolean) => {
      update((current) => ({ ...current, settings: { ...current.settings, reduceMotion: value } }));
    },
    [update],
  );

  const setTheme = useCallback(
    (value: ThemeId) => {
      if (!isThemeId(value)) return;
      update((current) => ({ ...current, settings: { ...current.settings, theme: value } }));
    },
    [update],
  );

  const setFontSize = useCallback(
    (value: FontSize) => {
      if (!isFontSize(value)) return;
      update((current) => ({ ...current, settings: { ...current.settings, fontSize: value } }));
    },
    [update],
  );

  const setPlainLanguage = useCallback(
    (value: boolean) => {
      update((current) => ({ ...current, settings: { ...current.settings, plainLanguage: value } }));
    },
    [update],
  );

  const setLargeTargets = useCallback(
    (value: boolean) => {
      update((current) => ({ ...current, settings: { ...current.settings, largeTargets: value } }));
    },
    [update],
  );

  const setChime = useCallback(
    (value: boolean) => {
      update((current) => ({ ...current, settings: { ...current.settings, chime: value } }));
    },
    [update],
  );

  const setEventThemes = useCallback(
    (value: boolean) => {
      update((current) => ({ ...current, settings: { ...current.settings, eventThemes: value } }));
    },
    [update],
  );

  const setShortcut = useCallback(
    (id: string, key: string) => {
      const clean = key.trim().slice(0, 1);
      if (!/^[a-z0-9?]$/i.test(clean)) return;
      update((current) => ({ ...current, settings: { ...current.settings, shortcuts: { ...current.settings.shortcuts, [id]: clean } } }));
    },
    [update],
  );

  const resetShortcuts = useCallback(() => {
    update((current) => ({ ...current, settings: { ...current.settings, shortcuts: {} } }));
  }, [update]);

  const setBrawlhallaId = useCallback(
    (id: number | null) => {
      update((current) => ({ ...current, settings: { ...current.settings, brawlhallaId: id } }));
    },
    [update],
  );

  const syncBrawlhalla = useCallback(
    async (id: number, mode: BrawlhallaMode): Promise<{ ok: true; at: string } | { ok: false; error: string }> => {
      const result = await fetchBrawlhallaStats(id, mode);
      if (!result.ok) return result;
      const at = new Date().toISOString();
      const entry: BrawlhallaSync = { id: defaultIdFactory('sync'), at, snapshot: result.snapshot };
      update((current) => ({
        ...current,
        statsSyncs: capSyncs([...current.statsSyncs, entry], MAX_STATS_SYNCS),
        settings: { ...current.settings, brawlhallaId: id },
      }));
      return { ok: true, at };
    },
    [update],
  );

  const clearStatsSyncs = useCallback(() => {
    update((current) => ({ ...current, statsSyncs: [] }));
  }, [update]);

  /* Live legend roster: bundled snapshot overlaid with the last API refresh. */
  const legends = useMemo(() => mergeLegendRoster(LEGENDS, state.rosterCache), [state.rosterCache]);
  const rosterFetchedAt = state.rosterCache?.fetchedAt ?? null;

  const stateRef = useRef(state);
  stateRef.current = state;

  const refreshLegends = useCallback(async (): Promise<{ ok: true; count: number; fetchedAt: string; diff: RosterDiff } | { ok: false; error: string }> => {
    const result = await fetchLiveLegends();
    if (!result.ok) return result;
    const fetchedAt = new Date().toISOString();
    // Compare with the cached roster (if any) before replacing it (R56); nothing is fetched here.
    const diff = diffRoster(stateRef.current.rosterCache?.legends ?? null, result.legends);
    update((current) => ({ ...current, rosterCache: { fetchedAt, legends: result.legends } }));
    return { ok: true, count: result.legends.length, fetchedAt, diff };
  }, [update]);

  const exportBackup = useCallback(() => {
    const now = new Date();
    return { fileName: backupFileName(now), text: backupToText(createBackup(state, now, APP_VERSION)) };
  }, [state]);

  const exportSidecar = useCallback((note: ReplayNote) => {
    const now = new Date();
    const slug =
      note.title
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'replay-note';
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return { fileName: `${day}-${slug}.forge.json`, text: JSON.stringify(buildSidecar(note, now), null, 2) };
  }, []);

  const exportEverything = useCallback(() => {
    const now = new Date();
    return buildAllExports(state, DRILLS, now, { minutesByDrill: minutesByDrill() });
  }, [state]);

  const planAddDrill = useCallback(
    (drillId: string, date: string, repeat: PlanPinRepeat = 'none'): { ok: true } | { ok: false; error: string } => {
      const now = new Date();
      const edited = addDrillToWeek(stateRef.current, DRILLS, { drillId, date, repeat, id: defaultIdFactory('pin'), now });
      if (!edited.ok) return edited;
      update(() => edited.state);
      return { ok: true };
    },
    [update],
  );

  const planRemovePin = useCallback(
    (pinId: string) => {
      update((current) => removePlanPin(current, pinId));
    },
    [update],
  );

  const planSkipDrill = useCallback(
    (date: string, drillId: string, movedTo: string | null): { ok: true } | { ok: false; error: string } => {
      const now = new Date();
      const edited = skipPlanDrill(stateRef.current, { date, drillId, movedTo, id: defaultIdFactory('skip'), now });
      if (!edited.ok) return edited;
      update(() => edited.state);
      return { ok: true };
    },
    [update],
  );

  const planRemoveSkip = useCallback(
    (skipId: string) => {
      update((current) => removePlanSkip(current, skipId));
    },
    [update],
  );

  const planSetRestDay = useCallback(
    (date: string, rest: boolean): { ok: true } | { ok: false; error: string } => {
      const edited = setRestDay(stateRef.current, date, rest);
      if (!edited.ok) return edited;
      update(() => edited.state);
      return { ok: true };
    },
    [update],
  );

  const saveSessionTemplate = useCallback(
    (input: { name: string; drillIds: readonly string[] }): { ok: true; id: string } | { ok: false; error: string } => {
      const now = new Date();
      const built = buildSessionTemplate(input, DRILLS, defaultIdFactory('template'), now);
      if (!built.ok) return built;
      update((current) => ({ ...current, sessionTemplates: [...current.sessionTemplates, built.template] }));
      return { ok: true, id: built.template.id };
    },
    [update],
  );

  const deleteSessionTemplate = useCallback(
    (id: string) => {
      update((current) => ({ ...current, sessionTemplates: current.sessionTemplates.filter((t) => t.id !== id) }));
    },
    [update],
  );

  const addScrim = useCallback(
    (draft: ScrimDraft): { ok: true; id: string } | { ok: false; error: string } => {
      const built = buildScrim(draft, defaultIdFactory('scrim'), new Date());
      if (!built.ok) return built;
      update((current) => ({ ...current, scrims: [built.scrim, ...current.scrims] }));
      return { ok: true, id: built.scrim.id };
    },
    [update],
  );

  const deleteScrim = useCallback(
    (id: string) => {
      update((current) => ({ ...current, scrims: current.scrims.filter((s) => s.id !== id) }));
    },
    [update],
  );

  const setChecklist = useCallback(
    (date: string, item: PreRankedChecklistItem, value: boolean) => {
      update((current) => setChecklistItem(current, date, item, value));
    },
    [update],
  );

  const archiveSeason = useCallback(
    (label: string): { ok: true; label: string } | { ok: false; error: string } => {
      const archived = archiveSeasonState(stateRef.current, label, new Date(), defaultIdFactory('season'));
      if (!archived.ok) return archived;
      update(() => archived.state);
      return { ok: true, label: archived.archive.label };
    },
    [update],
  );

  const markTour = useCallback(
    (tourId: string) => {
      update((current) => markTourSeen(current, tourId));
    },
    [update],
  );

  const markWeeklyReview = useCallback(
    (weekKey: string) => {
      update((current) => markWeeklyReviewSeen(current, weekKey));
    },
    [update],
  );

  const dismissWhatsNew = useCallback(() => {
    update((current) => dismissWhatsNewState(current, APP_VERSION));
  }, [update]);

  const restoreBackup = useCallback((text: string) => {
    const result = restoreFromText(text, new Date());
    if (!result.ok) return { ok: false as const, error: result.error };
    skipNextSave.current = false;
    setState(result.state);
    return { ok: true as const, warning: result.warning };
  }, []);

  const clearSection = useCallback(
    (section: ClearableSection) => {
      update((current) => clearSectionState(current, section));
    },
    [update],
  );

  const resetAllData = useCallback(() => {
    skipNextSave.current = false;
    setState(createEmptyState(new Date()));
  }, []);

  const value = useMemo<ForgeStore>(
    () => ({
      state,
      phase,
      persistent: boot.persistent,
      loadError: outcome.ok ? null : outcome.error,
      bootWarning: outcome.ok ? outcome.warning : null,
      bootRepairs: outcome.ok ? outcome.repairs : [],
      saveFailed,
      update,
      completeOnboarding,
      updateProfile,
      saveAssessment,
      logDrill,
      startRankedSession,
      logRankedSet,
      endRankedSession,
      saveReplayNote,
      deleteReplayNote,
      saveMediaClip,
      removeMediaClip,
      logBotAttempt,
      addReminder,
      toggleReminder,
      deleteReminder,
      addEvent,
      deleteEvent,
      addTrainingGoal,
      deleteTrainingGoal,
      trackPlayer,
      refreshTrackedPlayer,
      removeTrackedPlayer,
      fetchLeaderboard,
      clearLeaderboard,
      setReduceMotion,
      setTheme,
      setFontSize,
      setPlainLanguage,
      setLargeTargets,
      setChime,
      setEventThemes,
      setShortcut,
      resetShortcuts,
      setBrawlhallaId,
      syncBrawlhalla,
      clearStatsSyncs,
      legends,
      rosterFetchedAt,
      refreshLegends,
      exportBackup,
      exportEverything,
      planAddDrill,
      planRemovePin,
      planSkipDrill,
      planRemoveSkip,
      planSetRestDay,
      saveSessionTemplate,
      deleteSessionTemplate,
      addScrim,
      deleteScrim,
      setChecklistItem: setChecklist,
      archiveSeason,
      markTourSeen: markTour,
      markWeeklyReviewSeen: markWeeklyReview,
      dismissWhatsNew,
      exportSidecar,
      restoreBackup,
      clearSection,
      resetAllData,
    }),
    [
      state,
      phase,
      boot.persistent,
      outcome,
      saveFailed,
      update,
      completeOnboarding,
      updateProfile,
      saveAssessment,
      logDrill,
      startRankedSession,
      logRankedSet,
      endRankedSession,
      saveReplayNote,
      deleteReplayNote,
      saveMediaClip,
      removeMediaClip,
      logBotAttempt,
      addReminder,
      toggleReminder,
      deleteReminder,
      addEvent,
      deleteEvent,
      addTrainingGoal,
      deleteTrainingGoal,
      trackPlayer,
      refreshTrackedPlayer,
      removeTrackedPlayer,
      fetchLeaderboard,
      clearLeaderboard,
      setReduceMotion,
      setTheme,
      setFontSize,
      setPlainLanguage,
      setLargeTargets,
      setChime,
      setEventThemes,
      setShortcut,
      resetShortcuts,
      setBrawlhallaId,
      syncBrawlhalla,
      clearStatsSyncs,
      legends,
      rosterFetchedAt,
      refreshLegends,
      exportBackup,
      exportEverything,
      planAddDrill,
      planRemovePin,
      planSkipDrill,
      planRemoveSkip,
      planSetRestDay,
      saveSessionTemplate,
      deleteSessionTemplate,
      addScrim,
      deleteScrim,
      setChecklist,
      archiveSeason,
      markTour,
      markWeeklyReview,
      dismissWhatsNew,
      exportSidecar,
      restoreBackup,
      clearSection,
      resetAllData,
    ],
  );

  return <ForgeContext.Provider value={value}>{children}</ForgeContext.Provider>;
}

export function useForge(): ForgeStore {
  const value = useContext(ForgeContext);
  if (!value) throw new Error('useForge must be used inside <ForgeProvider>.');
  return value;
}

export { DEFAULT_STOPPING_RULE };
