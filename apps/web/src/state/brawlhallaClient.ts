/**
 * The only place in the app that talks to the network: explicit, user-triggered
 * calls to the public Brawlhalla Developer API v1 (no key required, CORS `*`).
 * Nothing here runs until the player presses a button — Sync, Refresh legends,
 * Look up player, Track/Refresh a player, or Fetch leaderboard in Tracker.
 *
 * Endpoints checked against the live API on 2026-12-24:
 *   GET /v1/static/legends
 *   GET /v1/player/stats?brawlhalla_id=<id>&mode=<all|ranked_1v1|ranked_3v3>
 *   GET /v1/leaderboard/ranked?game_mode=<...>&region=<...>&page=<n>&max_results=<1..50>
 * The v1 API has no player search by name; players are looked up by ID.
 */
import {
  BRAWLHALLA_LEGENDS_URL,
  buildLeaderboardPageUrls,
  buildPlayerStatsUrl,
  mergeLeaderboardPages,
  parseLeaderboard,
  parsePlayerStats,
  parseStaticLegends,
  type BrawlhallaMode,
  type BrawlhallaSnapshot,
  type LeaderboardEntry,
  type LiveLegend,
  type TrackerBracket,
  type TrackerRegion,
} from '@sage-forge/core';

export type StatsFetchResult = { ok: true; snapshot: BrawlhallaSnapshot } | { ok: false; error: string };
export type LegendsFetchResult = { ok: true; legends: LiveLegend[] } | { ok: false; error: string };
export type LeaderboardFetchResult = { ok: true; entries: LeaderboardEntry[]; pages: number } | { ok: false; error: string };
export type PlayerLookupResult =
  | { ok: true; ranked: BrawlhallaSnapshot; all: BrawlhallaSnapshot | null; note: string | null }
  | { ok: false; error: string };

const TIMEOUT_MS = 12_000;
export const PLAYER_ID_NOT_FOUND =
  'The Brawlhalla API has no player with that ID, or no stats for them right now. Check the number in-game under Settings → Account.';

type JsonResult = { ok: true; raw: unknown; status: number } | { ok: false; error: string; status: number | null };

async function getJson(url: string, fetchImpl: typeof fetch): Promise<JsonResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetchImpl(url, { method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal });
  } catch (error) {
    clearTimeout(timer);
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { ok: false, status: null, error: 'The Brawlhalla API did not answer in time. Try again in a moment.' };
    }
    return { ok: false, status: null, error: 'Could not reach the Brawlhalla API. Check your connection and try again.' };
  }
  let raw: unknown = null;
  let parseFailed = false;
  try {
    raw = (await response.json()) as unknown;
  } catch {
    parseFailed = true;
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 429) {
    return { ok: false, status: 429, error: 'The Brawlhalla API rate limit was reached. Wait a few minutes before trying again.' };
  }
  if (!response.ok) {
    return { ok: false, status: response.status, error: `The Brawlhalla API answered with an error (HTTP ${response.status}).` };
  }
  if (parseFailed) return { ok: false, status: response.status, error: 'The Brawlhalla API returned something that was not JSON.' };
  return { ok: true, raw, status: response.status };
}

export async function fetchBrawlhallaStats(
  brawlhallaId: number,
  mode: BrawlhallaMode,
  fetchImpl: typeof fetch = fetch,
): Promise<StatsFetchResult> {
  const result = await getJson(buildPlayerStatsUrl(brawlhallaId, mode), fetchImpl);
  if (!result.ok) {
    // The live API answers HTTP 500 "Internal Service Error" for an unknown ID, and 404 when a player has no stats.
    if (result.status === 404 || result.status === 500) return { ok: false, error: PLAYER_ID_NOT_FOUND };
    return { ok: false, error: result.error };
  }
  const parsed = parsePlayerStats(result.raw, mode);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (parsed.value.brawlhallaId !== brawlhallaId) {
    return { ok: false, error: 'The API answered for a different player ID; nothing was saved.' };
  }
  return { ok: true, snapshot: parsed.value };
}

/**
 * Look up one player by Brawlhalla ID: ranked 1v1 stats plus the lifetime
 * (`mode=all`) record for level and total games. Both calls run in parallel;
 * the lifetime answer is optional — a ranked answer alone is a success.
 */
export async function lookupBrawlhallaPlayer(brawlhallaId: number, fetchImpl: typeof fetch = fetch): Promise<PlayerLookupResult> {
  const [ranked, all] = await Promise.all([
    fetchBrawlhallaStats(brawlhallaId, 'ranked_1v1', fetchImpl),
    fetchBrawlhallaStats(brawlhallaId, 'all', fetchImpl),
  ]);
  if (!ranked.ok) {
    // A brand-new player may have an account (mode=all) but no ranked record yet.
    if (all.ok) return { ok: true, ranked: all.snapshot, all: all.snapshot, note: 'No ranked 1v1 record yet — showing the lifetime stats instead.' };
    return { ok: false, error: ranked.error };
  }
  return { ok: true, ranked: ranked.snapshot, all: all.ok ? all.snapshot : null, note: null };
}

/**
 * Fetch the static legend list (names, weapon pairs, base stats). Used by
 * "Refresh legends" so balance patches update stats and weapons; the portraits
 * are bundled because the API has no image fields.
 */
export async function fetchLiveLegends(fetchImpl: typeof fetch = fetch): Promise<LegendsFetchResult> {
  const result = await getJson(BRAWLHALLA_LEGENDS_URL, fetchImpl);
  if (!result.ok) return { ok: false, error: result.error };
  const parsed = parseStaticLegends(result.raw);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  return { ok: true, legends: parsed.value };
}

/**
 * Top 100 of a ladder: two pages of 50 from /v1/leaderboard/ranked. If page 2
 * fails but page 1 arrived, the top 50 is still returned. User-triggered.
 */
export async function fetchBrawlhallaLeaderboard(
  bracket: TrackerBracket,
  region: TrackerRegion = 'ALL',
  fetchImpl: typeof fetch = fetch,
): Promise<LeaderboardFetchResult> {
  const urls = buildLeaderboardPageUrls(bracket, region);
  const answers = await Promise.all(urls.map((url) => getJson(url, fetchImpl)));
  const pages: LeaderboardEntry[][] = [];
  let error: string | null = null;
  let answered = 0;
  answers.forEach((answer) => {
    if (!answer.ok) {
      if (error === null) error = answer.error;
      return;
    }
    const parsed = parseLeaderboard(answer.raw);
    if (!parsed.ok) {
      if (error === null) error = parsed.error;
      return;
    }
    answered += 1;
    pages.push(parsed.value);
  });
  if (answered === 0) return { ok: false, error: error ?? 'The leaderboard could not be read.' };
  return { ok: true, entries: mergeLeaderboardPages(pages), pages: answered };
}
