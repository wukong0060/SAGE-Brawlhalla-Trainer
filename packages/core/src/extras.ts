import { latestSync } from './brawlhalla';
import { isValidDateKey } from './calendar';
import { sanitizeArchetypeTags } from './ranked';
import {
  PRE_RANKED_CHECKLIST_ITEMS,
  type Drill,
  type PersistedState,
  type PreRankedChecklist,
  type PreRankedChecklistItem,
  type Scrim,
  type SeasonArchive,
  type SessionTemplate,
} from './types';

/* ------------------------------------------------------------------ */
/* Session templates (R03)                                             */
/* ------------------------------------------------------------------ */

export const TEMPLATE_NAME_MAX = 60;
export const TEMPLATE_MAX_DRILLS = 12;
export const TEMPLATE_LIMIT = 20;

export type TemplateResult = { ok: true; template: SessionTemplate } | { ok: false; error: string };

/** Validate and build a user-defined session template. Drill ids must exist in the drill list. */
export function buildSessionTemplate(
  input: { name: string; drillIds: readonly string[] },
  drills: readonly Drill[],
  id: string,
  now: Date,
): TemplateResult {
  const name = input.name
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  if (name.length === 0) return { ok: false, error: 'Give the template a short name.' };
  if (name.length > TEMPLATE_NAME_MAX) return { ok: false, error: `Keep the name under ${TEMPLATE_NAME_MAX} characters.` };
  const known = new Set(drills.map((d) => d.id));
  const drillIds: string[] = [];
  for (const raw of input.drillIds) {
    if (!known.has(raw)) return { ok: false, error: 'A drill in this template is not in the drill list.' };
    if (!drillIds.includes(raw)) drillIds.push(raw);
    if (drillIds.length > TEMPLATE_MAX_DRILLS) return { ok: false, error: `A template holds at most ${TEMPLATE_MAX_DRILLS} drills.` };
  }
  if (drillIds.length === 0) return { ok: false, error: 'Pick at least one drill for the template.' };
  return { ok: true, template: { id, name, drillIds, createdAt: now.toISOString() } };
}

/* ------------------------------------------------------------------ */
/* Crew / scrim log (R19)                                              */
/* ------------------------------------------------------------------ */

export const SCRIM_OPPONENT_MAX = 48;
export const SCRIM_SCORE_MAX = 24;
export const SCRIM_NOTE_MAX = 200;

export type ScrimDraft = { opponent: string; score: string; note: string };

export type ScrimResult = { ok: true; scrim: Scrim } | { ok: false; error: string };

/** Validate a crew / scrim entry typed in by the player. Nothing is looked up or verified. */
export function buildScrim(draft: ScrimDraft, id: string, now: Date): ScrimResult {
  const clean = (value: string) =>
    value
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim();
  const opponent = clean(draft.opponent).slice(0, SCRIM_OPPONENT_MAX);
  const score = clean(draft.score).slice(0, SCRIM_SCORE_MAX);
  const note = clean(draft.note).slice(0, SCRIM_NOTE_MAX);
  if (opponent === '') return { ok: false, error: 'Write who you played (a name or label you recognise).' };
  if (score === '') return { ok: false, error: 'Write the score, e.g. 2-1, or a dash if it was not kept.' };
  return { ok: true, scrim: { id, at: now.toISOString(), opponent, score, note } };
}

/* ------------------------------------------------------------------ */
/* Pre-ranked checklist (R12)                                          */
/* ------------------------------------------------------------------ */

export type ChecklistState = Record<PreRankedChecklistItem, boolean>;

export function checklistForDate(state: PersistedState, date: string): ChecklistState {
  const row = state.preRankedChecklists.find((c) => c.date === date);
  const out = {} as ChecklistState;
  for (const item of PRE_RANKED_CHECKLIST_ITEMS) out[item] = row?.items[item] === true;
  return out;
}

export function setChecklistItem(state: PersistedState, date: string, item: PreRankedChecklistItem, value: boolean): PersistedState {
  if (!isValidDateKey(date)) return state;
  const existing = state.preRankedChecklists.find((c) => c.date === date);
  const items: ChecklistState = { ...checklistForDate(state, date), [item]: value };
  const row: PreRankedChecklist = { date, items };
  return {
    ...state,
    preRankedChecklists: existing
      ? state.preRankedChecklists.map((c) => (c.date === date ? row : c))
      : [...state.preRankedChecklists, row],
  };
}

export function checklistComplete(items: ChecklistState): boolean {
  return PRE_RANKED_CHECKLIST_ITEMS.every((item) => items[item]);
}

/* ------------------------------------------------------------------ */
/* Season rollover archive (R17)                                       */
/* ------------------------------------------------------------------ */

export const SEASON_LABEL_MAX = 60;

export type SeasonArchiveResult = { ok: true; archive: SeasonArchive; state: PersistedState } | { ok: false; error: string };

/**
 * Archive the current season's totals locally before a new season starts. The
 * ranked logs are kept as they are; the archive only records the numbers at
 * rollover time. It is part of saved state and therefore of backups.
 */
export function archiveSeason(state: PersistedState, label: string, now: Date, id: string): SeasonArchiveResult {
  // eslint-disable-next-line no-control-regex
  const clean = label.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, SEASON_LABEL_MAX);
  const fallback = `Season archived ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const wins = state.rankedSets.filter((s) => s.result === 'win').length;
  const losses = state.rankedSets.length - wins;
  const brawlhallaId = state.settings.brawlhallaId;
  const sync = brawlhallaId ? latestSync(state.statsSyncs, brawlhallaId, 'ranked_1v1') : null;
  const archive: SeasonArchive = {
    id,
    label: clean === '' ? fallback : clean,
    archivedAt: now.toISOString(),
    rankedSets: state.rankedSets.length,
    wins,
    losses,
    lastRating: sync?.snapshot.rating ?? null,
  };
  return { ok: true, archive, state: { ...state, seasonArchives: [archive, ...state.seasonArchives] } };
}

/* ------------------------------------------------------------------ */
/* Dismissals remembered in state (R37, R92, R96, R10)                 */
/* ------------------------------------------------------------------ */

export function markTourSeen(state: PersistedState, tourId: string): PersistedState {
  if (state.toursSeen.includes(tourId)) return state;
  return { ...state, toursSeen: [...state.toursSeen, tourId] };
}

export function markWeeklyReviewSeen(state: PersistedState, weekKey: string): PersistedState {
  return { ...state, weeklyReviewSeen: weekKey };
}

export function dismissWhatsNew(state: PersistedState, version: string): PersistedState {
  return { ...state, seenWhatsNew: version };
}

/** Optional opponent tags draft → stored tags, re-exported here so the store has one entry point. */
export { sanitizeArchetypeTags };
