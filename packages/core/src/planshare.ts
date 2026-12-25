import { dateFromKey, isValidDateKey, weekKeys, weekdayOfKey, WEEKDAY_SHORT } from './calendar';
import { generateDailyPlan } from './plan';
import { DIMENSION_LABELS, isDimension, type Dimension, type Drill, type PersistedState } from './types';

/**
 * Week-plan sharing (R39 JSON file, R100 text summary).
 *
 * A plan share holds only a week's structure: for each day, the focus area and the ids
 * of the drills the daily plan suggests. No profile, logs, notes, ratings or other
 * personal data are included. The text summary is plain text for pasting into a chat;
 * the JSON file is validated on import and unknown drill ids are skipped.
 */
export const PLAN_SHARE_FORMAT = 'sage-forge-week-plan';
export const PLAN_SHARE_VERSION = 1;
export const PLAN_SHARE_MAX_DAYS = 31;
const MAX_DRILL_ID_LENGTH = 80;
const MAX_DRILL_IDS_PER_DAY = 20;

export interface PlanShareDay {
  /** Local date key YYYY-MM-DD. */
  date: string;
  /** 0 = Sunday … 6 = Saturday (matches Date.getDay()). */
  weekday: number;
  focus: Dimension;
  drillIds: string[];
}

export interface PlanShare {
  format: typeof PLAN_SHARE_FORMAT;
  version: 1;
  /** First and last local date keys of the shared week (Monday and Sunday for the default week). */
  weekStart: string;
  weekEnd: string;
  days: PlanShareDay[];
}

/** Build the share for the week containing `anchor` from the daily plan generator. */
export function buildPlanShare(state: PersistedState, drills: readonly Drill[], anchor: Date, weekStartsOn = 1): PlanShare {
  const keys = weekKeys(anchor, weekStartsOn);
  const days: PlanShareDay[] = [];
  for (const key of keys) {
    const date = dateFromKey(key);
    if (!date) continue;
    const plan = generateDailyPlan(state, drills, date);
    if (plan.items.length === 0) continue;
    const drillIds: string[] = [];
    for (const item of plan.items) if (!drillIds.includes(item.drillId)) drillIds.push(item.drillId);
    days.push({ date: key, weekday: weekdayOfKey(key), focus: plan.focus, drillIds });
  }
  const first = keys[0] ?? (days[0]?.date ?? '');
  const last = keys[6] ?? (days[days.length - 1]?.date ?? first);
  return { format: PLAN_SHARE_FORMAT, version: PLAN_SHARE_VERSION, weekStart: first, weekEnd: last, days };
}

export function buildPlanShareJson(share: PlanShare): string {
  return JSON.stringify(share, null, 2);
}

export interface ParsedPlanShare {
  share: PlanShare;
  /** Drill ids in the file that this content bundle does not know; they were skipped. */
  unknownDrillIds: string[];
  /** Dates whose drills were all unknown (or empty), so the day was left out. */
  droppedDates: string[];
  /** Non-fatal remarks about the file. */
  warnings: string[];
}

export type PlanShareParseResult = { ok: true; value: ParsedPlanShare } | { ok: false; error: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Validate a shared week plan against the local drill library. Drill ids the library
 * does not know are skipped and reported; a day with no known drills left is dropped.
 * The player's own plan and saved state are never touched.
 */
export function parsePlanShare(input: string | unknown, drills: readonly Drill[]): PlanShareParseResult {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input) as unknown;
    } catch {
      return { ok: false, error: 'Not valid JSON.' };
    }
  }
  if (!isRecord(raw)) return { ok: false, error: 'A plan share must be a JSON object.' };
  if (raw.format !== PLAN_SHARE_FORMAT) return { ok: false, error: 'Not a SAGE FORGE week-plan file (format mismatch).' };
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 1) {
    return { ok: false, error: 'Plan version is missing or invalid.' };
  }
  if (raw.version > PLAN_SHARE_VERSION) {
    return { ok: false, error: `Plan version ${raw.version} was written by a newer Forge. Update the app before importing it.` };
  }
  if (typeof raw.weekStart !== 'string' || !isValidDateKey(raw.weekStart)) return { ok: false, error: 'weekStart must be a date as YYYY-MM-DD.' };
  if (typeof raw.weekEnd !== 'string' || !isValidDateKey(raw.weekEnd)) return { ok: false, error: 'weekEnd must be a date as YYYY-MM-DD.' };
  if (raw.weekEnd < raw.weekStart) return { ok: false, error: 'weekEnd is before weekStart.' };
  if (!Array.isArray(raw.days)) return { ok: false, error: 'days must be a list.' };
  if (raw.days.length > PLAN_SHARE_MAX_DAYS) return { ok: false, error: `A plan share can hold at most ${PLAN_SHARE_MAX_DAYS} days.` };

  const known = new Set(drills.map((d) => d.id));
  const unknownDrillIds: string[] = [];
  const droppedDates: string[] = [];
  const warnings: string[] = [];
  const seenDates = new Set<string>();
  const days: PlanShareDay[] = [];

  for (let i = 0; i < raw.days.length; i += 1) {
    const entry = raw.days[i];
    if (!isRecord(entry)) return { ok: false, error: `days[${i}] is not an object.` };
    if (typeof entry.date !== 'string' || !isValidDateKey(entry.date)) return { ok: false, error: `days[${i}].date must be a date as YYYY-MM-DD.` };
    if (typeof entry.weekday !== 'number' || !Number.isInteger(entry.weekday) || entry.weekday < 0 || entry.weekday > 6) {
      return { ok: false, error: `days[${i}].weekday must be a whole number from 0 to 6.` };
    }
    if (entry.weekday !== weekdayOfKey(entry.date)) {
      return { ok: false, error: `days[${i}].weekday does not match ${entry.date}.` };
    }
    if (!isDimension(entry.focus)) return { ok: false, error: `days[${i}].focus is not a known area.` };
    if (!Array.isArray(entry.drillIds) || entry.drillIds.length > MAX_DRILL_IDS_PER_DAY) {
      return { ok: false, error: `days[${i}].drillIds must be a list of at most ${MAX_DRILL_IDS_PER_DAY} drill ids.` };
    }
    const drillIds: string[] = [];
    for (let j = 0; j < entry.drillIds.length; j += 1) {
      const id = entry.drillIds[j];
      if (typeof id !== 'string' || id.length === 0 || id.length > MAX_DRILL_ID_LENGTH) {
        return { ok: false, error: `days[${i}].drillIds[${j}] must be a drill id of at most ${MAX_DRILL_ID_LENGTH} characters.` };
      }
      if (drillIds.includes(id)) continue;
      if (!known.has(id)) {
        if (!unknownDrillIds.includes(id)) unknownDrillIds.push(id);
        continue;
      }
      drillIds.push(id);
    }
    if (seenDates.has(entry.date)) {
      warnings.push(`Duplicate day ${entry.date} was skipped.`);
      continue;
    }
    seenDates.add(entry.date);
    if (drillIds.length === 0) {
      droppedDates.push(entry.date);
      continue;
    }
    days.push({ date: entry.date, weekday: entry.weekday, focus: entry.focus, drillIds });
  }

  days.sort((a, b) => a.date.localeCompare(b.date));
  return {
    ok: true,
    value: {
      share: {
        format: PLAN_SHARE_FORMAT,
        version: PLAN_SHARE_VERSION,
        weekStart: raw.weekStart,
        weekEnd: raw.weekEnd,
        days,
      },
      unknownDrillIds,
      droppedDates,
      warnings,
    },
  };
}

/**
 * Plain-text summary of a shared week for pasting into a chat (R100). Uses drill titles
 * and minutes from the given drill library; ids that are not in it are listed by id.
 * Contains no stats, notes or other personal data.
 */
export function planShareText(share: PlanShare, drills: readonly Drill[]): string {
  const byId = new Map(drills.map((d) => [d.id, d]));
  const out: string[] = [];
  out.push(`SAGE FORGE training week — ${share.weekStart} to ${share.weekEnd}`);
  out.push('Plan only: focus areas and drills, no stats, notes or account.');
  out.push('');
  let totalMinutes = 0;
  for (const day of share.days) {
    let dayMinutes = 0;
    const lines: string[] = [];
    for (const id of day.drillIds) {
      const drill = byId.get(id);
      if (drill) {
        dayMinutes += drill.minutes;
        lines.push(`  - ${drill.title} (${drill.minutes} min)`);
      } else {
        lines.push(`  - ${id} (not in this drill list)`);
      }
    }
    totalMinutes += dayMinutes;
    out.push(`${WEEKDAY_SHORT[day.weekday]} ${day.date} — ${DIMENSION_LABELS[day.focus]} · ${dayMinutes} min`);
    out.push(...lines);
    out.push('');
  }
  if (share.days.length === 0) {
    out.push('No planned days in this share.');
  } else {
    out.push(`Total: ${share.days.length} ${share.days.length === 1 ? 'day' : 'days'}, ${totalMinutes} planned minutes.`);
  }
  out.push('Shared from SAGE FORGE — a local-first practice companion; nothing was uploaded.');
  return out.join('\n');
}
