import { describe, expect, it } from 'vitest';
import { DRILLS } from '@sage-forge/content';
import {
  PLAN_SHARE_FORMAT,
  PLAN_SHARE_MAX_DAYS,
  PLAN_SHARE_VERSION,
  buildPlanShare,
  buildPlanShareJson,
  parsePlanShare,
  planShareText,
  weekdayOfKey,
  type PlanShare,
} from '../src/index';
import { NOW, at, baseState } from './helpers';

function sampleShare(): PlanShare {
  return buildPlanShare(baseState(), DRILLS, NOW);
}

function rawShare(over: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...JSON.parse(buildPlanShareJson(sampleShare())), ...over };
}

function errorOf(input: unknown): string {
  const result = parsePlanShare(input, DRILLS);
  expect(result.ok).toBe(false);
  return result.ok ? '' : result.error;
}

describe('buildPlanShare', () => {
  it('builds the Monday–Sunday week of the anchor from the daily plan', () => {
    const share = sampleShare();
    expect(share.format).toBe(PLAN_SHARE_FORMAT);
    expect(share.version).toBe(PLAN_SHARE_VERSION);
    expect(share.weekStart).toBe('2026-12-21');
    expect(share.weekEnd).toBe('2026-12-27');
    expect(share.days).toHaveLength(7);
    expect(share.days.map((d) => d.date)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    for (const day of share.days) {
      expect(day.weekday).toBe(weekdayOfKey(day.date));
      expect(day.focus).toBe('movement');
      expect(day.drillIds).toEqual(['mv-dash-lines', 'mv-soft-landings']);
    }
  });

  it('honours the week start day and anchors inside the week', () => {
    const sundayWeek = buildPlanShare(baseState(), DRILLS, new Date(2026, 11, 27, 12), 0);
    expect(sundayWeek.weekStart).toBe('2026-12-27');
    expect(sundayWeek.weekEnd).toBe('2027-01-02');
    const sameWeek = buildPlanShare(baseState(), DRILLS, at(23));
    expect(sameWeek).toEqual(sampleShare());
  });

  it('holds only structure: no profile, logs or notes travel in the JSON', () => {
    const state = {
      ...baseState(),
      profile: {
        id: 'p1',
        tag: 'SecretTag',
        platform: 'PC',
        region: 'Private region',
        controls: '',
        legendIds: ['bodvar'],
        goal: 'all-rounder' as const,
        weeklySessionTarget: 3,
        createdAt: '2026-12-01T10:00:00.000Z',
        onboardedAt: '2026-12-01T10:00:00.000Z',
      },
    };
    const json = buildPlanShareJson(buildPlanShare(state, DRILLS, NOW));
    expect(json).not.toContain('SecretTag');
    expect(json).not.toContain('Private region');
    expect(Object.keys(JSON.parse(json)).sort()).toEqual(['days', 'format', 'version', 'weekEnd', 'weekStart']);
  });

  it('round-trips through JSON and parsePlanShare', () => {
    const share = sampleShare();
    const parsed = parsePlanShare(buildPlanShareJson(share), DRILLS);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.share).toEqual(share);
    expect(parsed.value.unknownDrillIds).toEqual([]);
    expect(parsed.value.droppedDates).toEqual([]);
    expect(parsed.value.warnings).toEqual([]);
  });
});

describe('parsePlanShare', () => {
  it('skips unknown drill ids, reports them and drops days left empty', () => {
    const raw = rawShare();
    const days = raw.days as Record<string, unknown>[];
    days[0]!.drillIds = ['mv-dash-lines', 'zz-not-a-drill', 'mv-dash-lines'];
    days[1]!.drillIds = ['zz-other-unknown'];
    const parsed = parsePlanShare(raw, DRILLS);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.share.days).toHaveLength(6);
    expect(parsed.value.share.days[0]!.date).toBe('2026-12-21');
    expect(parsed.value.share.days[0]!.drillIds).toEqual(['mv-dash-lines']);
    expect(parsed.value.share.days.some((d) => d.date === '2026-12-22')).toBe(false);
    expect(parsed.value.unknownDrillIds).toEqual(['zz-not-a-drill', 'zz-other-unknown']);
    expect(parsed.value.droppedDates).toEqual(['2026-12-22']);
  });

  it('skips a duplicate date with a warning and sorts days by date', () => {
    const raw = rawShare();
    const days = raw.days as Record<string, unknown>[];
    const reversed = [...days].reverse();
    reversed.push({ ...days[0]! });
    const parsed = parsePlanShare({ ...raw, days: reversed }, DRILLS);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.share.days.map((d) => d.date)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(parsed.value.warnings).toEqual(['Duplicate day 2026-12-21 was skipped.']);
  });

  it('does not modify the object it was given', () => {
    const raw = rawShare();
    const snapshot = JSON.stringify(raw);
    parsePlanShare(raw, DRILLS);
    expect(JSON.stringify(raw)).toBe(snapshot);
  });

  it('rejects files that are not a Forge week plan', () => {
    expect(errorOf('{not json')).toBe('Not valid JSON.');
    expect(errorOf('[]')).toBe('A plan share must be a JSON object.');
    expect(errorOf(rawShare({ format: 'something-else' }))).toBe('Not a SAGE FORGE week-plan file (format mismatch).');
  });

  it('rejects missing, invalid and future versions', () => {
    expect(errorOf(rawShare({ version: undefined }))).toBe('Plan version is missing or invalid.');
    expect(errorOf(rawShare({ version: 1.5 }))).toBe('Plan version is missing or invalid.');
    expect(errorOf(rawShare({ version: 0 }))).toBe('Plan version is missing or invalid.');
    expect(errorOf(rawShare({ version: PLAN_SHARE_VERSION + 1 }))).toBe(
      `Plan version ${PLAN_SHARE_VERSION + 1} was written by a newer Forge. Update the app before importing it.`,
    );
  });

  it('validates the week bounds and the day cap', () => {
    expect(errorOf(rawShare({ weekStart: '21-12-2026' }))).toBe('weekStart must be a date as YYYY-MM-DD.');
    expect(errorOf(rawShare({ weekEnd: '2026-13-01' }))).toBe('weekEnd must be a date as YYYY-MM-DD.');
    expect(errorOf(rawShare({ weekStart: '2026-12-28', weekEnd: '2026-12-27' }))).toBe('weekEnd is before weekStart.');
    expect(errorOf(rawShare({ days: 'nope' }))).toBe('days must be a list.');
    expect(errorOf(rawShare({ days: Array.from({ length: PLAN_SHARE_MAX_DAYS + 1 }, () => ({})) }))).toBe(
      `A plan share can hold at most ${PLAN_SHARE_MAX_DAYS} days.`,
    );
  });

  it('validates each day entry', () => {
    const mutate = (fn: (days: Record<string, unknown>[]) => void) => {
      const raw = rawShare();
      fn(raw.days as Record<string, unknown>[]);
      return errorOf(raw);
    };
    const notObject = rawShare();
    (notObject.days as unknown[])[0] = 'monday';
    expect(errorOf(notObject)).toBe('days[0] is not an object.');
    expect(mutate((days) => (days[0]!.date = '2026-2-1'))).toBe('days[0].date must be a date as YYYY-MM-DD.');
    expect(mutate((days) => (days[0]!.weekday = 7))).toBe('days[0].weekday must be a whole number from 0 to 6.');
    expect(mutate((days) => (days[0]!.weekday = 2))).toBe('days[0].weekday does not match 2026-12-21.');
    expect(mutate((days) => (days[0]!.focus = 'weapons'))).toBe('days[0].focus is not a known area.');
    expect(mutate((days) => (days[0]!.drillIds = 'mv-dash-lines'))).toBe('days[0].drillIds must be a list of at most 20 drill ids.');
    expect(mutate((days) => (days[0]!.drillIds = Array.from({ length: 21 }, () => 'mv-dash-lines')))).toBe(
      'days[0].drillIds must be a list of at most 20 drill ids.',
    );
    expect(mutate((days) => (days[0]!.drillIds = ['']))).toBe('days[0].drillIds[0] must be a drill id of at most 80 characters.');
    expect(mutate((days) => (days[0]!.drillIds = ['x'.repeat(81)]))).toBe(
      'days[0].drillIds[0] must be a drill id of at most 80 characters.',
    );
    expect(mutate((days) => (days[0]!.drillIds = ['mv-dash-lines', 42]))).toBe(
      'days[0].drillIds[1] must be a drill id of at most 80 characters.',
    );
  });
});

describe('planShareText', () => {
  it('writes a plain-text week summary with drill titles, minutes and totals', () => {
    const text = planShareText(sampleShare(), DRILLS);
    const lines = text.split('\n');
    expect(lines[0]).toBe('SAGE FORGE training week — 2026-12-21 to 2026-12-27');
    expect(lines[1]).toBe('Plan only: focus areas and drills, no stats, notes or account.');
    expect(text).toContain('Mon 2026-12-21 — Movement · 11 min\n  - Dash lines (6 min)\n  - Soft landings (5 min)\n');
    expect(text).toContain('Sun 2026-12-27 — Movement · 11 min\n');
    expect(text).toContain('Total: 7 days, 77 planned minutes.');
    expect(lines[lines.length - 1]).toBe('Shared from SAGE FORGE — a local-first practice companion; nothing was uploaded.');
  });

  it('lists ids that are not in the drill library and counts no minutes for them', () => {
    const share: PlanShare = {
      format: PLAN_SHARE_FORMAT,
      version: 1,
      weekStart: '2026-12-21',
      weekEnd: '2026-12-21',
      days: [{ date: '2026-12-21', weekday: 1, focus: 'review', drillIds: ['mv-dash-lines', 'zz-unknown'] }],
    };
    const text = planShareText(share, DRILLS);
    expect(text).toContain('Mon 2026-12-21 — Review habit · 6 min\n  - Dash lines (6 min)\n  - zz-unknown (not in this drill list)\n');
    expect(text).toContain('Total: 1 day, 6 planned minutes.');
  });

  it('says so when a share has no planned days', () => {
    const share: PlanShare = { format: PLAN_SHARE_FORMAT, version: 1, weekStart: '2026-12-21', weekEnd: '2026-12-27', days: [] };
    expect(planShareText(share, DRILLS)).toContain('No planned days in this share.');
  });
});
