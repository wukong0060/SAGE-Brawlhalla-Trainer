/**
 * Optional Brawlhalla stats sync (public Developer API v1, no key required).
 *
 * Pure functions only: URL building, response normalisation and comparison of saved snapshots.
 * The actual network call lives in the app (apps/web/src/state/brawlhallaClient.ts) so the core
 * stays testable without a network.
 *
 * Docs: https://dev.brawlhalla.com/v1/endpoints/player/getplayerstats/
 * Verified Dec 2026: GET https://api.brawlhalla.com/v1/player/stats?brawlhalla_id=<id>&mode=ranked_1v1
 * answers without an API key and sends `access-control-allow-origin: *`.
 */
import {
  LEGEND_STAT_MAX,
  type BrawlhallaLegendStat,
  type BrawlhallaMode,
  type BrawlhallaSnapshot,
  type BrawlhallaSync,
  type LegendRecord,
  type LegendStats,
  type LiveLegend,
  type RosterCache,
} from './types';

export const BRAWLHALLA_API_BASE = 'https://api.brawlhalla.com/v1';
/** Public static legend list: names, weapon pairs and base stats. No key, CORS `*`. */
export const BRAWLHALLA_LEGENDS_URL = `${BRAWLHALLA_API_BASE}/static/legends`;
export const BRAWLHALLA_MODES: readonly BrawlhallaMode[] = ['ranked_1v1', 'all'];
export const BRAWLHALLA_DOCS_URL = 'https://dev.brawlhalla.com/';
export const BRAWLHALLA_ATTRIBUTION =
  'Stats from the public Brawlhalla Developer API. Forge is not affiliated with or endorsed by Blue Mammoth Games or Ubisoft.';

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function int(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) ? value : null;
}

function nonNegInt(value: unknown): number {
  const n = int(value);
  return n !== null && n >= 0 ? n : 0;
}

function optionalRating(value: unknown): number | null {
  const n = int(value);
  return n !== null && n > 0 ? n : null;
}

function optionalText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
  return clean === '' ? null : clean;
}

/** Accepts what a player would paste ("1234567", " 1234567 ") and returns a positive integer id, or null. */
export function parseBrawlhallaId(input: string): number | null {
  const clean = input.trim();
  if (!/^\d{1,10}$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function buildPlayerStatsUrl(brawlhallaId: number, mode: BrawlhallaMode): string {
  if (!Number.isInteger(brawlhallaId) || brawlhallaId <= 0) throw new Error('brawlhallaId must be a positive integer.');
  if (!BRAWLHALLA_MODES.includes(mode)) throw new Error(`Unsupported mode: ${String(mode)}`);
  return `${BRAWLHALLA_API_BASE}/player/stats?brawlhalla_id=${brawlhallaId}&mode=${encodeURIComponent(mode)}`;
}

function parseLegendStat(raw: unknown): BrawlhallaLegendStat | null {
  if (!isRecord(raw)) return null;
  const legendId = int(raw.legend_id);
  if (legendId === null || legendId < 0) return null;
  return {
    legendId,
    games: nonNegInt(raw.games),
    wins: nonNegInt(raw.wins),
    rating: optionalRating(raw.rating),
    peakRating: optionalRating(raw.peak_rating),
    tier: optionalText(raw.tier, 32),
  };
}

/**
 * Validate and normalise a raw /v1/player/stats response.
 * Unknown fields are ignored; missing identity fields make the payload invalid.
 */
export function parsePlayerStats(raw: unknown, mode: BrawlhallaMode): Parsed<BrawlhallaSnapshot> {
  if (!isRecord(raw)) return { ok: false, error: 'The API did not return a player object.' };
  const brawlhallaId = int(raw.brawlhalla_id);
  if (brawlhallaId === null || brawlhallaId <= 0) return { ok: false, error: 'The API response has no valid brawlhalla_id.' };
  const name = optionalText(raw.name, 48);
  if (name === null) return { ok: false, error: 'The API response has no player name.' };
  const legendsRaw = Array.isArray(raw.legends) ? raw.legends : [];
  const legends = legendsRaw.map(parseLegendStat).filter((l): l is BrawlhallaLegendStat => l !== null);
  return {
    ok: true,
    value: {
      brawlhallaId,
      name,
      mode,
      games: nonNegInt(raw.games),
      wins: nonNegInt(raw.wins),
      rating: optionalRating(raw.rating),
      peakRating: optionalRating(raw.peak_rating),
      tier: optionalText(raw.tier, 32),
      region: optionalText(raw.region, 16),
      globalRank: optionalRating(raw.global_rank),
      level: optionalRating(raw.level),
      legends,
    },
  };
}

/** Snapshots for one player + mode, oldest first. Other players' snapshots are ignored. */
export function syncsFor(syncs: readonly BrawlhallaSync[], brawlhallaId: number, mode: BrawlhallaMode): BrawlhallaSync[] {
  return syncs
    .filter((s) => s.snapshot.brawlhallaId === brawlhallaId && s.snapshot.mode === mode)
    .slice()
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

export function latestSync(syncs: readonly BrawlhallaSync[], brawlhallaId: number, mode: BrawlhallaMode): BrawlhallaSync | null {
  const mine = syncsFor(syncs, brawlhallaId, mode);
  return mine.length > 0 ? mine[mine.length - 1]! : null;
}

export interface RatingPoint {
  at: string;
  rating: number;
  wins: number;
  games: number;
}

/** Rating over time for the trend chart. Snapshots without a rating (e.g. mode=all) are skipped. */
export function ratingSeries(syncs: readonly BrawlhallaSync[], brawlhallaId: number, mode: BrawlhallaMode): RatingPoint[] {
  return syncsFor(syncs, brawlhallaId, mode)
    .filter((s) => s.snapshot.rating !== null)
    .map((s) => ({ at: s.at, rating: s.snapshot.rating as number, wins: s.snapshot.wins, games: s.snapshot.games }));
}

export interface RatingDelta {
  from: number;
  to: number;
  delta: number;
  since: string;
}

/** Change in rating between the first and the latest snapshot that has a rating. */
export function ratingDelta(syncs: readonly BrawlhallaSync[], brawlhallaId: number, mode: BrawlhallaMode): RatingDelta | null {
  const series = ratingSeries(syncs, brawlhallaId, mode);
  if (series.length < 2) return null;
  const first = series[0]!;
  const last = series[series.length - 1]!;
  return { from: first.rating, to: last.rating, delta: last.rating - first.rating, since: first.at };
}

export type EloDirection = 'up' | 'down' | 'flat';

export interface EloPoint extends RatingPoint {
  /** Rating change since the previous sync, or null for the first point. */
  change: number | null;
  /** 'up' when the rating rose since the previous sync, 'down' when it fell, 'flat' on no change. */
  direction: EloDirection | null;
}

export interface EloTrend {
  points: EloPoint[];
  from: number;
  to: number;
  delta: number;
  /** Number of sync-to-sync moves that gained rating / lost rating. */
  gains: number;
  drops: number;
}

/** Graph window: the last 7 days, the last 30 days, or every saved sync. */
export type EloTrendRange = 7 | 30 | 'all';

export interface EloTrendWindow {
  now: Date;
  range: EloTrendRange;
}

const DAY_MS = 86_400_000;

/**
 * Sync-to-sync Elo trend used by the line graph: each point after the first carries
 * the change since the previous one (positive = gain, negative = drop, zero = flat).
 * Returns null until there are at least two snapshots with a rating.
 *
 * With a `window` of 7 or 30 days, only syncs inside the window are counted, plus the
 * latest earlier sync as the starting baseline so the window's first move still reads
 * as a gain or drop. 'all' (or no window) uses every saved sync.
 */
export function eloTrend(
  syncs: readonly BrawlhallaSync[],
  brawlhallaId: number,
  mode: BrawlhallaMode,
  window?: EloTrendWindow,
): EloTrend | null {
  let series = ratingSeries(syncs, brawlhallaId, mode);
  if (window && window.range !== 'all') {
    const cutoff = window.now.getTime() - window.range * DAY_MS;
    const firstInRange = series.findIndex((p) => {
      const t = Date.parse(p.at);
      return Number.isFinite(t) && t >= cutoff;
    });
    if (firstInRange === -1) return null;
    series = series.slice(Math.max(0, firstInRange - 1));
  }
  if (series.length < 2) return null;
  let gains = 0;
  let drops = 0;
  const points: EloPoint[] = series.map((p, i) => {
    if (i === 0) return { ...p, change: null, direction: null };
    const change = p.rating - series[i - 1]!.rating;
    const direction: EloDirection = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
    if (direction === 'up') gains += 1;
    else if (direction === 'down') drops += 1;
    return { ...p, change, direction };
  });
  const first = series[0]!;
  const last = series[series.length - 1]!;
  return { points, from: first.rating, to: last.rating, delta: last.rating - first.rating, gains, drops };
}

export interface LegendLine {
  legendId: number;
  games: number;
  wins: number;
  winRate: number | null;
  rating: number | null;
  tier: string | null;
}

/** Legends actually played, most games first. Unplayed legends (0 games) are dropped. */
export function topLegendStats(snapshot: BrawlhallaSnapshot, limit = 6): LegendLine[] {
  return snapshot.legends
    .filter((l) => l.games > 0)
    .slice()
    .sort((a, b) => b.games - a.games || b.wins - a.wins || a.legendId - b.legendId)
    .slice(0, Math.max(0, limit))
    .map((l) => ({
      legendId: l.legendId,
      games: l.games,
      wins: l.wins,
      winRate: l.games > 0 ? l.wins / l.games : null,
      rating: l.rating,
      tier: l.tier,
    }));
}

/** Keep the newest `max` snapshots. */
export function capSyncs<T extends { at: string }>(syncs: readonly T[], max: number): T[] {
  if (syncs.length <= max) return syncs.slice();
  return syncs.slice().sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).slice(syncs.length - max);
}

/* ------------------------------------------------------------------ */
/* Live legend roster (GET /v1/static/legends)                         */
/* ------------------------------------------------------------------ */

/**
 * API weapon keys → Forge weapon ids + in-game display names.
 * The API uses internal keys (Pistol, Fists, Katar, RocketLance); the game
 * shows Blasters, Gauntlets, Katars and Rocket Lance.
 */
const API_WEAPONS: Record<string, { id: string; name: string }> = {
  sword: { id: 'sword', name: 'Sword' },
  hammer: { id: 'hammer', name: 'Hammer' },
  pistol: { id: 'blasters', name: 'Blasters' },
  rocketlance: { id: 'rocket-lance', name: 'Rocket Lance' },
  spear: { id: 'spear', name: 'Spear' },
  katar: { id: 'katars', name: 'Katars' },
  axe: { id: 'axe', name: 'Axe' },
  bow: { id: 'bow', name: 'Bow' },
  fists: { id: 'gauntlets', name: 'Gauntlets' },
  scythe: { id: 'scythe', name: 'Scythe' },
  cannon: { id: 'cannon', name: 'Cannon' },
  orb: { id: 'orb', name: 'Orb' },
};

function slugifyName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Map an API weapon name to Forge's weapon id. Unknown (future) weapons get a slug id. */
export function apiWeaponToId(raw: string): string {
  const key = raw.replace(/[^a-z0-9]/gi, '').toLowerCase();
  const known = API_WEAPONS[key];
  if (known) return known.id;
  return slugifyName(raw) || key || 'unknown-weapon';
}

function validStat(value: unknown): number | null {
  const n = int(value);
  return n !== null && n >= 0 && n <= LEGEND_STAT_MAX ? n : null;
}

function parseStats(raw: Record<string, unknown>): LegendStats | null {
  const strength = validStat(raw.strength);
  const dexterity = validStat(raw.dexterity);
  const defense = validStat(raw.defense);
  const speed = validStat(raw.speed);
  if (strength === null || dexterity === null || defense === null || speed === null) return null;
  return { strength, dexterity, defense, speed };
}

/**
 * Validate and normalise a raw /v1/static/legends response.
 * Entries without two distinct weapons (e.g. RANDOM) or with unusable stats
 * are skipped; duplicate ids are collapsed to the first occurrence.
 */
export function parseStaticLegends(raw: unknown, _fetchedAt?: string): Parsed<LiveLegend[]> {
  if (!isRecord(raw) || !Array.isArray(raw.legends)) {
    return { ok: false, error: 'The API did not return a legend list.' };
  }
  const out: LiveLegend[] = [];
  const seenIds = new Set<number>();
  const seenSlugs = new Set<string>();
  for (const item of raw.legends) {
    if (!isRecord(item)) continue;
    const brawlhallaId = int(item.legend_id);
    const name = optionalText(item.bio_name, 48);
    const weaponOne = optionalText(item.weapon_one, 32);
    const weaponTwo = optionalText(item.weapon_two, 32);
    if (brawlhallaId === null || brawlhallaId <= 0 || name === null || weaponOne === null || weaponTwo === null) continue;
    const stats = parseStats(item);
    if (!stats) continue;
    const weaponIds = [apiWeaponToId(weaponOne), apiWeaponToId(weaponTwo)];
    if (weaponIds[0] === weaponIds[1]) continue;
    const id = slugifyName(name);
    if (!id || seenIds.has(brawlhallaId) || seenSlugs.has(id)) continue;
    seenIds.add(brawlhallaId);
    seenSlugs.add(id);
    out.push({ brawlhallaId, id, name, weaponIds, stats });
  }
  if (out.length === 0) return { ok: false, error: 'The API legend list contained no usable legends.' };
  return { ok: true, value: out };
}

/** Validate a persisted roster cache; returns null when it is missing or damaged. */
export function sanitizeRosterCache(raw: unknown): RosterCache | null {
  if (!isRecord(raw) || typeof raw.fetchedAt !== 'string' || Number.isNaN(Date.parse(raw.fetchedAt)) || !Array.isArray(raw.legends)) return null;
  const legends: LiveLegend[] = [];
  const seenIds = new Set<number>();
  for (const item of raw.legends) {
    if (!isRecord(item)) continue;
    const brawlhallaId = int(item.brawlhallaId);
    const id = optionalText(item.id, 64);
    const name = optionalText(item.name, 48);
    const stats = isRecord(item.stats) ? parseStats(item.stats) : null;
    const weaponIds = Array.isArray(item.weaponIds) ? item.weaponIds.filter((w): w is string => typeof w === 'string' && w.length > 0 && w.length <= 40).slice(0, 2) : [];
    if (brawlhallaId === null || brawlhallaId <= 0 || id === null || name === null || stats === null) continue;
    if (weaponIds.length !== 2 || weaponIds[0] === weaponIds[1] || seenIds.has(brawlhallaId)) continue;
    seenIds.add(brawlhallaId);
    legends.push({ brawlhallaId, id, name, weaponIds: [weaponIds[0]!, weaponIds[1]!], stats });
  }
  return legends.length > 0 ? { fetchedAt: raw.fetchedAt, legends } : null;
}

function refreshedProvenance(base: LegendRecord['provenance'] | null, fetchedAt: string): LegendRecord['provenance'] {
  return {
    origin: 'Brawlhalla Developer API v1 — static legend roster (live refresh)',
    status: 'verified',
    patchScope: `API roster snapshot retrieved ${fetchedAt.slice(0, 10)}.`,
    evidence: `GET ${BRAWLHALLA_LEGENDS_URL} on ${fetchedAt.slice(0, 10)}: legend_id, bio_name, weapon pair and base stats (strength/dexterity/defense/speed) taken verbatim; weapon keys mapped to in-game names.`,
    confidence: 'high',
    limitations: 'Covers identity, weapon pair and base stats only. Stats are the API values at the time of the refresh and can change again with the next balance patch.',
    retrievedAt: fetchedAt.slice(0, 10),
    ...(base?.iconSource ? { iconSource: base.iconSource } : {}),
  };
}

/**
 * Merge the bundled roster with the last live refresh from the API.
 *
 * - Without a cache, the bundled roster is returned unchanged (copies).
 * - With a cache, every legend present in both takes the live name, weapon
 *   pair and stats, and its provenance points at the refresh date.
 * - Legends that exist only in the live list (added to the game after this
 *   build shipped) are appended, so a patch update adds them without a new build.
 * - Bundled legends missing from the live list are kept (never silently dropped).
 */
export function mergeLegendRoster(bundled: readonly LegendRecord[], cache: RosterCache | null): LegendRecord[] {
  const copy = (l: LegendRecord): LegendRecord => ({ ...l, weaponIds: [...l.weaponIds], stats: { ...l.stats } });
  if (!cache || cache.legends.length === 0) return bundled.map(copy);

  const live = cache.legends;
  const byBrawlhallaId = new Map(live.map((l) => [l.brawlhallaId, l]));
  const bySlug = new Map(live.map((l) => [l.id, l]));
  const used = new Set<number>();

  const merged = bundled.map((legend) => {
    const fresh = byBrawlhallaId.get(legend.brawlhallaId) ?? bySlug.get(legend.id);
    if (!fresh) return copy(legend);
    used.add(fresh.brawlhallaId);
    return {
      ...copy(legend),
      id: fresh.id,
      name: fresh.name,
      brawlhallaId: fresh.brawlhallaId,
      weaponIds: [...fresh.weaponIds],
      stats: { ...fresh.stats },
      provenance: refreshedProvenance(legend.provenance, cache.fetchedAt),
    };
  });

  for (const fresh of live) {
    if (used.has(fresh.brawlhallaId)) continue;
    if (merged.some((l) => l.id === fresh.id || l.brawlhallaId === fresh.brawlhallaId)) continue;
    merged.push({
      id: fresh.id,
      name: fresh.name,
      brawlhallaId: fresh.brawlhallaId,
      weaponIds: [...fresh.weaponIds],
      stats: { ...fresh.stats },
      provenance: refreshedProvenance(null, cache.fetchedAt),
    });
  }
  return merged;
}

/* ------------------------------------------------------------------ */
/* Roster refresh diff notice (R56)                                    */
/* ------------------------------------------------------------------ */

export interface RosterChange {
  name: string;
  /** Field names that differ, e.g. "stats.strength" or "weaponIds". */
  fields: string[];
  summary: string;
}

export interface RosterDiff {
  /** False when there was no earlier live roster to compare with (first refresh). */
  compared: boolean;
  added: string[];
  removed: string[];
  changed: RosterChange[];
  hasChanges: boolean;
}

/**
 * Compare the previous and the newly fetched live roster locally (R56). No
 * request is made here; the caller passes the roster cache before and after a
 * refresh the player already pressed. Null previous = first refresh, nothing
 * to diff against.
 */
export function diffRoster(previous: readonly LiveLegend[] | null, next: readonly LiveLegend[]): RosterDiff {
  if (previous === null) return { compared: false, added: [], removed: [], changed: [], hasChanges: false };
  const prevById = new Map(previous.map((l) => [l.brawlhallaId, l]));
  const nextById = new Map(next.map((l) => [l.brawlhallaId, l]));
  const added = next.filter((l) => !prevById.has(l.brawlhallaId)).map((l) => l.name);
  const removed = previous.filter((l) => !nextById.has(l.brawlhallaId)).map((l) => l.name);
  const changed: RosterChange[] = [];
  for (const legend of next) {
    const before = prevById.get(legend.brawlhallaId);
    if (!before) continue;
    const fields: string[] = [];
    const parts: string[] = [];
    if (before.name !== legend.name) {
      fields.push('name');
      parts.push(`name ${before.name} → ${legend.name}`);
    }
    if (before.weaponIds.join(',') !== legend.weaponIds.join(',')) {
      fields.push('weaponIds');
      parts.push(`weapons ${before.weaponIds.join('+')} → ${legend.weaponIds.join('+')}`);
    }
    for (const stat of ['strength', 'dexterity', 'defense', 'speed'] as const) {
      if (before.stats[stat] !== legend.stats[stat]) {
        fields.push(`stats.${stat}`);
        parts.push(`${stat} ${before.stats[stat]} → ${legend.stats[stat]}`);
      }
    }
    if (fields.length > 0) changed.push({ name: legend.name, fields, summary: parts.join('; ') });
  }
  return { compared: true, added, removed, changed, hasChanges: added.length + removed.length + changed.length > 0 };
}
