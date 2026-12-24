/**
 * Brawlhalla tracker: leaderboard URLs and parsing, player lookups by
 * Brawlhalla ID, and the power rankings derived from a fetched leaderboard.
 * Pure functions only — URL building, defensive parsing and read-only
 * analytics. The network calls live in apps/web/src/state/brawlhallaClient.ts
 * and only run when the player presses a button in Tracker.
 *
 * Endpoints (public Developer API v1, no key, CORS `*`, docs at dev.brawlhalla.com):
 *   GET https://api.brawlhalla.com/v1/leaderboard/ranked
 *         ?game_mode=<1v1|2v2|3v3|solo_2v2>&region=<REGION>&page=<n>&max_results=<1..50>
 *   GET https://api.brawlhalla.com/v1/player/stats?brawlhalla_id=<id>&mode=<all|ranked_1v1|ranked_3v3>
 * Version 1.0 of the API (May 2026) has no player search by name: a player is
 * looked up by their numeric Brawlhalla ID. Shapes were checked against the
 * live API on 2026-12-24 and are covered by synthetic fixtures. Parsers ignore
 * unknown fields and skip rows that lack an id and a name, so an API change
 * degrades to "fewer rows" instead of a crash.
 */
import { BRAWLHALLA_API_BASE, parseBrawlhallaId, topLegendStats, type Parsed } from './brawlhalla';
import type { BrawlhallaSnapshot } from './types';

export const TRACKER_BRACKETS = ['1v1', '2v2', '3v3', 'solo_2v2'] as const;
export type TrackerBracket = (typeof TRACKER_BRACKETS)[number];

export const TRACKER_BRACKET_LABELS: Record<TrackerBracket, string> = {
  '1v1': '1v1 ladder',
  '2v2': '2v2 ladder',
  '3v3': '3v3 ladder',
  'solo_2v2': 'Solo 2v2 ladder',
};

export function isTrackerBracket(value: unknown): value is TrackerBracket {
  return typeof value === 'string' && (TRACKER_BRACKETS as readonly string[]).includes(value);
}

/** Regions the ranked leaderboard accepts (from the live API's own 400 message). */
export const TRACKER_REGIONS = ['ALL', 'US-E', 'US-W', 'EU', 'SEA', 'BRZ', 'AUS', 'JPN', 'SA', 'ME'] as const;
export type TrackerRegion = (typeof TRACKER_REGIONS)[number];

export const TRACKER_REGION_LABELS: Record<TrackerRegion, string> = {
  ALL: 'All regions',
  'US-E': 'US-East',
  'US-W': 'US-West',
  EU: 'Europe',
  SEA: 'Southeast Asia',
  BRZ: 'Brazil',
  AUS: 'Australia',
  JPN: 'Japan',
  SA: 'South America',
  ME: 'Middle East',
};

export function isTrackerRegion(value: unknown): value is TrackerRegion {
  return typeof value === 'string' && (TRACKER_REGIONS as readonly string[]).includes(value);
}

export const TRACKER_QUERY_MIN = 2;
export const TRACKER_QUERY_MAX = 32;
/** The API returns at most 50 rows per page. */
export const LEADERBOARD_PAGE_SIZE = 50;
/** Pages fetched per ladder: 2 × 50 = the top 100 rows by rank. */
export const LEADERBOARD_PAGES = 2;
/** Leaderboard snapshots keep the top of the ladder: the first 100 rows by rank. */
export const LEADERBOARD_MAX_ENTRIES = 100;
/** How many other players can be tracked side by side. */
export const TRACKED_PLAYERS_MAX = 12;

export interface LeaderboardEntry {
  /** Ladder rank as reported by the API. */
  rank: number;
  brawlhallaId: number;
  name: string;
  /** Partner's name on a 2v2 team row; null on 1v1 rows. */
  partnerName: string | null;
  rating: number;
  peakRating: number;
  tier: string | null;
  wins: number;
  losses: number;
  region: string | null;
  /** The ladder rows do not carry a legend; kept so older cached rows still parse. */
  legendId: number | null;
}

/** One cached leaderboard per bracket; `id` is the bracket so refetches replace the old rows. */
export interface LeaderboardSnapshot {
  id: TrackerBracket;
  bracket: TrackerBracket;
  /** Region (or ALL) the rows were fetched for; older snapshots predate this field. */
  region?: TrackerRegion;
  fetchedAt: string;
  entries: LeaderboardEntry[];
}

/** Another player the user chose to keep an eye on. Stats are fetched only on request. */
export interface TrackedPlayer {
  id: string;
  brawlhallaId: number;
  name: string;
  addedAt: string;
  /** Latest ranked 1v1 stats fetched for this player; null until the first successful lookup. */
  snapshot: BrawlhallaSnapshot | null;
  snapshotAt: string | null;
}

/* ------------------------------------------------------------------ */
/* Small readers (defensive: the API is not ours)                      */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function positiveInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value > 0 ? value : null;
}

function nonNegInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0 ? value : 0;
}

function optionalText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
  return clean === '' ? null : clean;
}

/* ------------------------------------------------------------------ */
/* Player lookup by Brawlhalla ID                                      */
/* ------------------------------------------------------------------ */

/**
 * Returns a readable problem with a player ID typed by hand, or null when it
 * is usable. The v1 API has no name search — it looks players up by their
 * numeric Brawlhalla ID.
 */
export function validatePlayerLookup(input: string): string | null {
  if (input.trim() === '') return 'Enter a Brawlhalla ID (digits only).';
  if (parseBrawlhallaId(input) === null) return 'A Brawlhalla ID is a whole number — digits only, no letters or spaces.';
  return null;
}

/* ------------------------------------------------------------------ */
/* Leaderboards                                                        */
/* ------------------------------------------------------------------ */

/**
 * Build a ranked leaderboard URL. game_mode is one of 1v1 / 2v2 / 3v3 /
 * solo_2v2, region one of TRACKER_REGIONS, page starts at 1 and max_results
 * is capped at 50 by the API.
 */
export function buildLeaderboardUrl(
  bracket: TrackerBracket,
  region: TrackerRegion = 'ALL',
  page = 1,
  maxResults = LEADERBOARD_PAGE_SIZE,
): string {
  if (!isTrackerBracket(bracket)) throw new Error(`Unsupported bracket: ${String(bracket)}`);
  if (!isTrackerRegion(region)) throw new Error(`Unsupported region: ${String(region)}`);
  const p = Number.isFinite(page) ? Math.max(1, Math.min(1000, Math.trunc(page))) : 1;
  const m = Number.isFinite(maxResults) ? Math.max(1, Math.min(LEADERBOARD_PAGE_SIZE, Math.trunc(maxResults))) : LEADERBOARD_PAGE_SIZE;
  return `${BRAWLHALLA_API_BASE}/leaderboard/ranked?game_mode=${bracket}&region=${encodeURIComponent(region)}&page=${p}&max_results=${m}`;
}

/** The page URLs that together cover the top 100 of one ladder (2 pages of 50). */
export function buildLeaderboardPageUrls(bracket: TrackerBracket, region: TrackerRegion = 'ALL'): string[] {
  const urls: string[] = [];
  for (let page = 1; page <= LEADERBOARD_PAGES; page += 1) urls.push(buildLeaderboardUrl(bracket, region, page, LEADERBOARD_PAGE_SIZE));
  return urls;
}

/**
 * Validate and normalise a raw /v1/leaderboard/ranked answer:
 *   { rankings: [{ players: [{ id, username }, ...], rank, rating, best_rating,
 *                  wins, losses, region, tier }], total_pages }
 * A row is skipped when it has no first player with an id and a name. The
 * docs warn that rating, best_rating, wins and losses can be null, so a null
 * rating counts as 0 (and is ignored by the rating analytics). Rows of all
 * game modes share one shape; a 2v2/3v3 row lists each team-mate in
 * `players`, and the second name is kept as the partner. Sorted by rank and
 * capped at the top 100.
 */
export function parseLeaderboard(raw: unknown): Parsed<LeaderboardEntry[]> {
  if (!isRecord(raw) || !Array.isArray(raw.rankings)) {
    return { ok: false, error: 'The leaderboard answer had no rankings list.' };
  }
  const seen = new Set<string>();
  const out: LeaderboardEntry[] = [];
  raw.rankings.forEach((row, index) => {
    if (!isRecord(row) || !Array.isArray(row.players)) return;
    const first = row.players[0];
    if (!isRecord(first)) return;
    const brawlhallaId = positiveInt(first.id);
    const name = optionalText(first.username, 48);
    if (brawlhallaId === null || name === null) return;
    const second = row.players[1];
    const partnerRaw = isRecord(second) ? optionalText(second.username, 48) : null;
    const partnerName = partnerRaw && partnerRaw !== name ? partnerRaw : null;
    const key = `${brawlhallaId}|${partnerName ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    const rank = positiveInt(row.rank) ?? index + 1;
    const rating = nonNegInt(row.rating);
    const peakRating = Math.max(nonNegInt(row.best_rating), rating);
    out.push({
      rank,
      brawlhallaId,
      name,
      partnerName,
      rating,
      peakRating,
      tier: optionalText(row.tier, 32),
      wins: nonNegInt(row.wins),
      losses: nonNegInt(row.losses),
      region: optionalText(row.region, 16),
      legendId: null,
    });
  });
  out.sort((a, b) => a.rank - b.rank || b.rating - a.rating || a.brawlhallaId - b.brawlhallaId);
  return { ok: true, value: out.slice(0, LEADERBOARD_MAX_ENTRIES) };
}

/** Flatten parsed pages (page 1 = ranks 1–50, page 2 = ranks 51–100) into one sorted top 100. */
export function mergeLeaderboardPages(pages: readonly (readonly LeaderboardEntry[])[]): LeaderboardEntry[] {
  const seen = new Set<string>();
  const out: LeaderboardEntry[] = [];
  for (const page of pages) {
    for (const e of page) {
      const key = `${e.rank}|${e.brawlhallaId}|${e.partnerName ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(e);
    }
  }
  out.sort((a, b) => a.rank - b.rank || b.rating - a.rating || a.brawlhallaId - b.brawlhallaId);
  return out.slice(0, LEADERBOARD_MAX_ENTRIES);
}

/** The cached snapshot for a bracket, if one has ever been fetched. */
export function snapshotFor(snapshots: readonly LeaderboardSnapshot[], bracket: TrackerBracket): LeaderboardSnapshot | null {
  return snapshots.find((s) => s && s.bracket === bracket) ?? null;
}

export function entryGames(entry: Pick<LeaderboardEntry, 'wins' | 'losses'>): number {
  return Math.max(0, entry.wins) + Math.max(0, entry.losses);
}

export function entryWinRate(entry: Pick<LeaderboardEntry, 'wins' | 'losses'>): number | null {
  const games = entryGames(entry);
  return games > 0 ? entry.wins / games : null;
}

/** Region label used everywhere in the tracker ("Unknown" when the API left it out). */
export function entryRegion(entry: Pick<LeaderboardEntry, 'region'>): string {
  return entry.region ?? 'Unknown';
}

export interface LeaderboardFilters {
  region: string | null;
  query: string;
  minGames: number;
}

export const NO_LEADERBOARD_FILTERS: LeaderboardFilters = { region: null, query: '', minGames: 0 };

export function filterLeaderboard(entries: readonly LeaderboardEntry[], filters: LeaderboardFilters): LeaderboardEntry[] {
  const q = filters.query.trim().toLowerCase();
  return entries.filter((e) => {
    if (filters.region && entryRegion(e) !== filters.region) return false;
    if (filters.minGames > 0 && entryGames(e) < filters.minGames) return false;
    if (q) {
      const hay = `${e.name} ${e.partnerName ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface RegionSummary {
  region: string;
  count: number;
  topRating: number;
}

/** Regions present in the rows, biggest first, then by top rating. */
export function leaderboardRegions(entries: readonly LeaderboardEntry[]): RegionSummary[] {
  const map = new Map<string, RegionSummary>();
  for (const e of entries) {
    const region = entryRegion(e);
    const row = map.get(region);
    if (row) {
      row.count += 1;
      row.topRating = Math.max(row.topRating, e.rating);
    } else {
      map.set(region, { region, count: 1, topRating: e.rating });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.topRating - a.topRating || a.region.localeCompare(b.region));
}

export interface WinRateLine {
  entry: LeaderboardEntry;
  games: number;
  winRate: number;
}

/**
 * Best win rates among players with at least `minGames` games in the rows.
 * Ties go to the higher rating, then the better rank.
 */
export function bestWinRates(entries: readonly LeaderboardEntry[], minGames = 20, limit = 8): WinRateLine[] {
  const lines: WinRateLine[] = [];
  for (const entry of entries) {
    const games = entryGames(entry);
    const winRate = entryWinRate(entry);
    if (games >= Math.max(1, minGames) && winRate !== null) lines.push({ entry, games, winRate });
  }
  lines.sort((a, b) => b.winRate - a.winRate || b.entry.rating - a.entry.rating || a.entry.rank - b.entry.rank);
  return lines.slice(0, Math.max(0, limit));
}

/** The highest-ranked player of each region present in the rows ("regional kings"). */
export function regionalLeaders(entries: readonly LeaderboardEntry[], limit = 8): LeaderboardEntry[] {
  const sorted = [...entries].sort((a, b) => a.rank - b.rank || b.rating - a.rating);
  const seen = new Set<string>();
  const leaders: LeaderboardEntry[] = [];
  for (const e of sorted) {
    const region = entryRegion(e);
    if (seen.has(region)) continue;
    seen.add(region);
    leaders.push(e);
    if (leaders.length >= Math.max(0, limit)) break;
  }
  return leaders;
}

export interface LegendMainCount {
  legendId: number;
  count: number;
}

/** Which legends the rows (normally the top 100 of 1v1) main most, via the API's `legend_id`. */
export function legendMainCounts(entries: readonly LeaderboardEntry[], limit = 6): LegendMainCount[] {
  const counts = new Map<number, number>();
  for (const e of entries) {
    if (e.legendId === null) continue;
    counts.set(e.legendId, (counts.get(e.legendId) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([legendId, count]) => ({ legendId, count }))
    .sort((a, b) => b.count - a.count || a.legendId - b.legendId)
    .slice(0, Math.max(0, limit));
}

/**
 * Which legends the tracked players main, from their last saved ranked
 * snapshot: each player's most-played legend counts once. Ladder rows from the
 * API do not carry a legend, so this board is built from the players you follow.
 */
export function trackedLegendMains(players: readonly TrackedPlayer[], limit = 6): LegendMainCount[] {
  const counts = new Map<number, number>();
  for (const p of players) {
    if (!p.snapshot) continue;
    const top = topLegendStats(p.snapshot, 1)[0];
    if (!top) continue;
    counts.set(top.legendId, (counts.get(top.legendId) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([legendId, count]) => ({ legendId, count }))
    .sort((a, b) => b.count - a.count || a.legendId - b.legendId)
    .slice(0, Math.max(0, limit));
}

function csvCell(value: string | number | null): string {
  const text = value === null ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The cached rows as CSV text (one row per ladder entry), for spreadsheets. */
export function leaderboardCsv(entries: readonly LeaderboardEntry[]): string {
  const header = ['rank', 'player', 'partner', 'rating', 'best_rating', 'tier', 'wins', 'losses', 'region', 'brawlhalla_id'];
  const lines = [header.join(',')];
  for (const e of entries) {
    lines.push(
      [e.rank, e.name, e.partnerName, e.rating, e.peakRating, e.tier, e.wins, e.losses, e.region, e.brawlhallaId].map(csvCell).join(','),
    );
  }
  return lines.join('\n');
}

export interface LeaderboardSummary {
  count: number;
  topRating: number;
  averageRating: number;
  totalGames: number;
}

export function summariseLeaderboard(entries: readonly LeaderboardEntry[]): LeaderboardSummary {
  if (entries.length === 0) return { count: 0, topRating: 0, averageRating: 0, totalGames: 0 };
  let topRating = 0;
  let ratingSum = 0;
  let totalGames = 0;
  for (const e of entries) {
    topRating = Math.max(topRating, e.rating);
    ratingSum += e.rating;
    totalGames += entryGames(e);
  }
  return {
    count: entries.length,
    topRating,
    averageRating: Math.round(ratingSum / entries.length),
    totalGames,
  };
}

export interface LadderPosition {
  /** Rows rated above the given rating. */
  above: number;
  /** Rows rated below it. */
  below: number;
  /** Rows compared against. */
  of: number;
  /** Share of those rows rated below, 0–100. Only about the fetched rows, never the whole player base. */
  percentile: number;
  /** 1-based place the rating would take among the fetched rows. */
  estimatedRank: number;
}

/** Where a rating sits among the fetched rows (e.g. the top 100 of a bracket). */
export function ladderPosition(entries: readonly LeaderboardEntry[], rating: number | null | undefined): LadderPosition | null {
  if (typeof rating !== 'number' || !Number.isFinite(rating) || rating <= 0) return null;
  const rated = entries.filter((e) => e.rating > 0);
  if (rated.length === 0) return null;
  let above = 0;
  let below = 0;
  for (const e of rated) {
    if (e.rating > rating) above += 1;
    else if (e.rating < rating) below += 1;
  }
  return {
    above,
    below,
    of: rated.length,
    percentile: Math.round((below / rated.length) * 100),
    estimatedRank: above + 1,
  };
}

/* ------------------------------------------------------------------ */
/* Tracked players                                                     */
/* ------------------------------------------------------------------ */

export interface TrackedComparison {
  /** Positive when the tracked player is rated above you, negative when below; null when either side is unknown. */
  difference: number | null;
  trackedRating: number | null;
  myRating: number | null;
}

export function compareTracked(player: TrackedPlayer | Pick<TrackedPlayer, 'snapshot'>, myRating: number | null): TrackedComparison {
  const snap = player.snapshot;
  const theirs = snap && typeof snap.rating === 'number' && snap.rating > 0 ? snap.rating : null;
  const mine = typeof myRating === 'number' && myRating > 0 ? myRating : null;
  return { difference: theirs !== null && mine !== null ? theirs - mine : null, trackedRating: theirs, myRating: mine };
}
