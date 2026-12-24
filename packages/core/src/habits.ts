import { startOfWeek } from './calendar';
import { allResults, localKey } from './drills';
import { addDays, localDateKey, round1 } from './ids';
import {
  type Dimension,
  type Drill,
  type MarkerTag,
  type PersistedState,
} from './types';

/* ------------------------------------------------------------------ */
/* Time-of-day patterns (register R45)                                 */
/* ------------------------------------------------------------------ */

export type TimeBucketId = 'morning' | 'afternoon' | 'evening' | 'night';

export interface TimeBucketDef {
  id: TimeBucketId;
  label: string;
  /** Local clock range, 24-hour. Night wraps past midnight. */
  hours: string;
  from: number;
  to: number;
}

export const TIME_BUCKETS: readonly TimeBucketDef[] = [
  { id: 'morning', label: 'Morning', hours: '05:00–11:59', from: 5, to: 12 },
  { id: 'afternoon', label: 'Afternoon', hours: '12:00–16:59', from: 12, to: 17 },
  { id: 'evening', label: 'Evening', hours: '17:00–21:59', from: 17, to: 22 },
  { id: 'night', label: 'Night', hours: '22:00–04:59', from: 22, to: 5 },
];

/** Bucket for a local clock hour (0–23). */
export function timeBucketOf(hour: number): TimeBucketId {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

export interface TimeBucketSummary {
  id: TimeBucketId;
  label: string;
  hours: string;
  drills: number;
  rankedSets: number;
  wins: number;
  /** wins / rankedSets for the sets logged in this bucket; null when none were logged. */
  winRate: number | null;
}

/**
 * When logged drills and ranked sets happened, grouped by the local clock time
 * on this device. Self-logged times only: nothing here observes when the
 * player was online, and a difference between buckets is a pattern in the
 * log, not proof that one time of day plays better.
 */
export function timeOfDayPatterns(state: PersistedState): TimeBucketSummary[] {
  const counts = new Map<TimeBucketId, { drills: number; rankedSets: number; wins: number }>();
  for (const bucket of TIME_BUCKETS) counts.set(bucket.id, { drills: 0, rankedSets: 0, wins: 0 });

  for (const r of allResults(state.sessions)) {
    const bucket = timeBucketOf(new Date(r.at).getHours());
    counts.get(bucket)!.drills += 1;
  }
  for (const set of state.rankedSets) {
    const bucket = timeBucketOf(new Date(set.playedAt).getHours());
    const row = counts.get(bucket)!;
    row.rankedSets += 1;
    if (set.result === 'win') row.wins += 1;
  }

  return TIME_BUCKETS.map((bucket) => {
    const row = counts.get(bucket.id)!;
    return {
      id: bucket.id,
      label: bucket.label,
      hours: bucket.hours,
      drills: row.drills,
      rankedSets: row.rankedSets,
      wins: row.wins,
      winRate: row.rankedSets > 0 ? row.wins / row.rankedSets : null,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Practice-to-ranked hint (register R46)                              */
/* ------------------------------------------------------------------ */

export interface PracticeOutcomeHint {
  /** Number of Monday–Sunday weeks with any practice or ranked activity that were compared. */
  weeksCompared: number;
  /** Weeks with at least one logged drill result. */
  practiceWeeks: number;
  /** Weeks with ranked sets logged and no drill results. */
  otherWeeks: number;
  /** Average ranked sets per week in practice weeks. */
  withPractice: number;
  /** Average ranked sets per week in ranked-only weeks. */
  withoutPractice: number;
  /** withPractice − withoutPractice, rounded to one decimal. */
  deltaSets: number;
}

/**
 * Compare how many ranked sets were logged in Monday–Sunday weeks that also
 * had drill results against weeks that had ranked sets only. Returns null
 * until there are at least two weeks of each kind inside the window.
 *
 * This is a hint from the player's own log, not evidence of cause: more or
 * fewer sets in a week can have any number of reasons.
 */
export function practiceOutcomeHint(state: PersistedState, now: Date, weeks = 8): PracticeOutcomeHint | null {
  const windowStarts = new Set<string>();
  for (let i = 0; i < weeks; i += 1) {
    windowStarts.add(localDateKey(startOfWeek(addDays(now, -7 * i))));
  }
  const weekOf = (iso: string): string | null => {
    const start = localDateKey(startOfWeek(new Date(iso)));
    return windowStarts.has(start) ? start : null;
  };

  const drillsByWeek = new Map<string, number>();
  const setsByWeek = new Map<string, number>();
  for (const r of allResults(state.sessions)) {
    const week = weekOf(r.at);
    if (week) drillsByWeek.set(week, (drillsByWeek.get(week) ?? 0) + 1);
  }
  for (const set of state.rankedSets) {
    const week = weekOf(set.playedAt);
    if (week) setsByWeek.set(week, (setsByWeek.get(week) ?? 0) + 1);
  }

  let practiceWeeks = 0;
  let otherWeeks = 0;
  let practiceSets = 0;
  let otherSets = 0;
  for (const week of windowStarts) {
    const drills = drillsByWeek.get(week) ?? 0;
    const sets = setsByWeek.get(week) ?? 0;
    if (drills > 0) {
      practiceWeeks += 1;
      practiceSets += sets;
    } else if (sets > 0) {
      otherWeeks += 1;
      otherSets += sets;
    }
  }
  if (practiceWeeks < 2 || otherWeeks < 2) return null;

  const withPractice = round1(practiceSets / practiceWeeks);
  const withoutPractice = round1(otherSets / otherWeeks);
  return {
    weeksCompared: practiceWeeks + otherWeeks,
    practiceWeeks,
    otherWeeks,
    withPractice,
    withoutPractice,
    deltaSets: round1(withPractice - withoutPractice),
  };
}

/* ------------------------------------------------------------------ */
/* Review notes → next-block drill suggestions                         */
/* ------------------------------------------------------------------ */

export type SuggestionSource = 'next-action' | 'mistake-marker';

export interface PracticeSuggestion {
  noteId: string;
  noteTitle: string;
  /** The player's own next action or mistake marker text. */
  text: string;
  source: SuggestionSource;
  dimension: Dimension;
  drill: Drill;
}

const MAX_SUGGESTIONS = 3;
const SUGGESTION_WINDOW_DAYS = 30;

const MARKER_DIMENSION: Partial<Record<MarkerTag, Dimension>> = {
  recovery: 'recovery',
  neutral: 'neutral',
  decision: 'composure',
};

/**
 * Turn recent replay notes into drill suggestions — the review-to-train loop
 * as a suggestion only. The area comes from the note's own tags (or a
 * recovery / neutral / decision marker when the note has no tags), the text is
 * the player's next action or a "mistake" marker they wrote, and the drill is
 * the first tier-1 drill for that area (lower tiers first). Nothing is logged
 * or opened until the player presses the suggestion's button.
 */
export function practiceSuggestions(state: PersistedState, drills: readonly Drill[], now: Date): PracticeSuggestion[] {
  const sinceKey = localDateKey(addDays(now, -SUGGESTION_WINDOW_DAYS));
  const ordered = [...state.replayNotes]
    .filter((note) => localKey(note.updatedAt) >= sinceKey)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const out: PracticeSuggestion[] = [];
  const usedDrills = new Set<string>();
  for (const note of ordered) {
    const dimension: Dimension | null =
      note.tags[0] ?? note.markers.map((m) => MARKER_DIMENSION[m.tag]).find((d) => d !== undefined) ?? null;
    if (!dimension) continue;

    const nextAction = note.nextAction.trim();
    const mistake = note.markers.find((m) => m.tag === 'mistake' && m.text.trim() !== '');
    let text: string;
    let source: SuggestionSource;
    if (nextAction) {
      text = nextAction;
      source = 'next-action';
    } else if (mistake) {
      text = mistake.text.trim();
      source = 'mistake-marker';
    } else {
      continue;
    }

    const pool = drills.filter((d) => d.dimension === dimension);
    const drill = pool.find((d) => d.tier === 1) ?? pool.find((d) => d.tier === 2) ?? pool[0];
    if (!drill || usedDrills.has(drill.id)) continue;

    usedDrills.add(drill.id);
    out.push({ noteId: note.id, noteTitle: note.title, text, source, dimension, drill });
    if (out.length >= MAX_SUGGESTIONS) break;
  }
  return out;
}
