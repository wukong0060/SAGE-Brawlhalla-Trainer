import {
  LEGEND_STAT_KEYS,
  LEGEND_STAT_LABELS,
  LEGEND_STAT_TOTAL,
  type LegendRecord,
  type LegendStatKey,
  type LegendStats,
} from './types';
import { pickRandomItem } from './random';

/* ------------------------------------------------------------------ */
/* Legend cards, comparisons and rerolls                               */
/* ------------------------------------------------------------------ */

export interface LegendStatRow {
  key: LegendStatKey;
  label: string;
  a: number;
  b: number;
  /** Positive when legend A is higher, negative when B is. */
  diff: number;
}

export interface LegendComparison {
  a: LegendRecord;
  b: LegendRecord;
  rows: LegendStatRow[];
  sharedWeaponIds: string[];
  sameWeaponPair: boolean;
  totalA: number;
  totalB: number;
}

/** Sum of the four base stats (22 for every shipped legend). */
export function legendStatTotal(stats: LegendStats): number {
  return LEGEND_STAT_KEYS.reduce((sum, key) => sum + stats[key], 0);
}

/**
 * Side-by-side base stats of two legends plus any weapon they share. Uses only
 * the roster fields (weapon ids and the four 0–10 stats) — no tier or balance
 * claim is made from it.
 */
export function compareLegends(a: LegendRecord, b: LegendRecord): LegendComparison {
  const rows: LegendStatRow[] = LEGEND_STAT_KEYS.map((key) => ({
    key,
    label: LEGEND_STAT_LABELS[key],
    a: a.stats[key],
    b: b.stats[key],
    diff: a.stats[key] - b.stats[key],
  }));
  const sharedWeaponIds = a.weaponIds.filter((id) => b.weaponIds.includes(id));
  const sameWeaponPair = sharedWeaponIds.length === 2;
  return { a, b, rows, sharedWeaponIds, sameWeaponPair, totalA: legendStatTotal(a.stats), totalB: legendStatTotal(b.stats) };
}

/**
 * Roll a legend for a session. With `weaponId`, only legends carrying that
 * weapon are in the pool. The current legend (`excludeId`) is skipped whenever
 * another candidate exists, so pressing again always changes the pick.
 */
export function pickRandomLegend(
  legends: readonly LegendRecord[],
  options: { weaponId?: string | null; excludeId?: string | null; rng?: () => number } = {},
): LegendRecord | null {
  const weaponId = options.weaponId ?? null;
  const pool = weaponId ? legends.filter((l) => l.weaponIds.includes(weaponId)) : legends;
  return pickRandomItem(pool, options.excludeId ?? null, options.rng);
}

/** File name used when a legend card is saved as a PNG. */
export function legendCardFileName(legend: Pick<LegendRecord, 'id'>): string {
  const safe = legend.id.replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'legend';
  return `sage-forge-legend-${safe}.png`;
}

/** Width and height of the exported legend card PNG, in CSS pixels. */
export const LEGEND_CARD_WIDTH = 1000;
export const LEGEND_CARD_HEIGHT = 600;

/* ------------------------------------------------------------------ */
/* Roster helpers: sorting, weapon usage, daily pick, clipboard text    */
/* ------------------------------------------------------------------ */

/** Readable weapon name from a Forge weapon id (no content import needed). */
const WEAPON_TEXT: Record<string, string> = {
  sword: 'Sword',
  hammer: 'Hammer',
  blasters: 'Blasters',
  'rocket-lance': 'Rocket Lance',
  spear: 'Spear',
  katars: 'Katars',
  axe: 'Axe',
  bow: 'Bow',
  gauntlets: 'Gauntlets',
  scythe: 'Scythe',
  cannon: 'Cannon',
  orb: 'Orb',
  greatsword: 'Greatsword',
  'battle-boots': 'Battle Boots',
  chakram: 'Chakram',
};

export function weaponDisplayName(weaponId: string): string {
  return WEAPON_TEXT[weaponId] ?? weaponId.replace(/(^|-)([a-z])/g, (_, __, c: string) => ` ${c.toUpperCase()}`).trim();
}

export type LegendSortMode = 'roster' | 'name' | 'stats';

export const LEGEND_SORT_MODES: readonly LegendSortMode[] = ['roster', 'name', 'stats'];

export const LEGEND_SORT_LABELS: Record<LegendSortMode, string> = {
  roster: 'Roster order',
  name: 'Name A–Z',
  stats: 'Highest stat total first',
};

/** A sorted copy of the roster. Ties fall back to name, then brawlhalla id. */
export function sortLegends(legends: readonly LegendRecord[], mode: LegendSortMode): LegendRecord[] {
  const byName = (a: LegendRecord, b: LegendRecord) => a.name.localeCompare(b.name, 'en') || a.brawlhallaId - b.brawlhallaId;
  const copy = legends.slice();
  if (mode === 'name') copy.sort(byName);
  else if (mode === 'stats') copy.sort((a, b) => legendStatTotal(b.stats) - legendStatTotal(a.stats) || byName(a, b));
  return copy;
}

export interface WeaponUsage {
  weaponId: string;
  count: number;
}

/** How many legends in the roster carry each weapon, most-used first (then by id). */
export function weaponUsageCounts(legends: readonly LegendRecord[]): WeaponUsage[] {
  const counts = new Map<string, number>();
  for (const legend of legends) {
    for (const id of new Set(legend.weaponIds)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([weaponId, count]) => ({ weaponId, count }))
    .sort((a, b) => b.count - a.count || a.weaponId.localeCompare(b.weaponId));
}

/** Stable number in 0..count-1 from a string (FNV-1a), so the same date picks the same item. */
export function dailyIndex(seed: string, count: number): number {
  if (!Number.isInteger(count) || count <= 1) return 0;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % count;
}

/**
 * The item of the day: deterministic from a date key (YYYY-MM-DD) and an
 * optional salt, so Home can offer "today's legend" and "today's drill"
 * without storing anything. Returns null for an empty list.
 */
export function dailyPick<T>(items: readonly T[], dateKey: string, salt = ''): T | null {
  if (items.length === 0) return null;
  return items[dailyIndex(`${salt}|${dateKey}`, items.length)] ?? null;
}

/** Plain-text summary of a legend card, for the clipboard. */
export function legendCardText(legend: LegendRecord): string {
  const weapons = legend.weaponIds.map(weaponDisplayName).join(' / ');
  const s = legend.stats;
  const total = legendStatTotal(s);
  return [
    `${legend.name} — Brawlhalla legend #${legend.brawlhallaId}`,
    `Weapons: ${weapons}`,
    `Strength ${s.strength} · Dexterity ${s.dexterity} · Defense ${s.defense} · Speed ${s.speed} (total ${total} of ${LEGEND_STAT_TOTAL})`,
    'Base stats from the public Brawlhalla Developer API · SAGE FORGE legend card',
  ].join('\n');
}
