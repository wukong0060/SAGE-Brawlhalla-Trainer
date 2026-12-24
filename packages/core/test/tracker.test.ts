import { describe, expect, it } from 'vitest';
import {
  LEADERBOARD_MAX_ENTRIES,
  bestWinRates,
  buildLeaderboardPageUrls,
  buildLeaderboardUrl,
  compareTracked,
  entryWinRate,
  filterLeaderboard,
  isTrackerBracket,
  isTrackerRegion,
  ladderPosition,
  leaderboardCsv,
  leaderboardRegions,
  legendMainCounts,
  mergeLeaderboardPages,
  parseLeaderboard,
  regionalLeaders,
  snapshotFor,
  summariseLeaderboard,
  trackedLegendMains,
  validatePlayerLookup,
  type LeaderboardEntry,
  type LeaderboardSnapshot,
  type TrackedPlayer,
} from '../src/index';
import { NOW } from './helpers';

function row(over: Partial<LeaderboardEntry> & { rank: number; brawlhallaId: number; name: string; rating: number }): LeaderboardEntry {
  return {
    partnerName: null,
    peakRating: over.rating,
    tier: 'Diamond',
    wins: 30,
    losses: 20,
    region: 'US-E',
    legendId: null,
    ...over,
  };
}

const ENTRIES: LeaderboardEntry[] = [
  row({ rank: 1, brawlhallaId: 1, name: 'Alpha', rating: 2900, peakRating: 2950, wins: 90, losses: 10, region: 'US-E', legendId: 35 }),
  row({ rank: 2, brawlhallaId: 2, name: 'Bravo', rating: 2800, wins: 60, losses: 20, region: 'EU', legendId: 35 }),
  row({ rank: 3, brawlhallaId: 3, name: 'Charlie', rating: 2700, wins: 11, losses: 1, region: 'US-E', legendId: 3 }),
  row({ rank: 4, brawlhallaId: 4, name: 'Delta', rating: 2600, wins: 25, losses: 25, region: 'BR', legendId: 3 }),
  row({ rank: 5, brawlhallaId: 5, name: 'Echo', rating: 2500, wins: 5, losses: 15, region: 'EU', legendId: null }),
];

describe('tracker URLs and lookup input', () => {
  it('checks a Brawlhalla ID before a lookup', () => {
    expect(validatePlayerLookup('33116656')).toBeNull();
    expect(validatePlayerLookup(' 42 ')).toBeNull();
    expect(validatePlayerLookup('')).toMatch(/digits only/);
    expect(validatePlayerLookup('abc')).toMatch(/whole number/);
    expect(validatePlayerLookup('12 34')).toMatch(/whole number/);
    expect(validatePlayerLookup('0')).toMatch(/whole number/);
  });

  it('builds ranked leaderboard URLs on the public API base', () => {
    expect(buildLeaderboardUrl('1v1')).toBe('https://api.brawlhalla.com/v1/leaderboard/ranked?game_mode=1v1&region=ALL&page=1&max_results=50');
    expect(buildLeaderboardUrl('2v2', 'EU', 2, 10)).toBe(
      'https://api.brawlhalla.com/v1/leaderboard/ranked?game_mode=2v2&region=EU&page=2&max_results=10',
    );
    // Page is clamped to 1..1000 and max_results to 1..50 (the API's own limit).
    expect(buildLeaderboardUrl('solo_2v2', 'US-E', 0, 500)).toBe(
      'https://api.brawlhalla.com/v1/leaderboard/ranked?game_mode=solo_2v2&region=US-E&page=1&max_results=50',
    );
    expect(buildLeaderboardPageUrls('3v3', 'BRZ')).toEqual([
      'https://api.brawlhalla.com/v1/leaderboard/ranked?game_mode=3v3&region=BRZ&page=1&max_results=50',
      'https://api.brawlhalla.com/v1/leaderboard/ranked?game_mode=3v3&region=BRZ&page=2&max_results=50',
    ]);
    expect(() => buildLeaderboardUrl('ranked' as never)).toThrow(/Unsupported bracket/);
    expect(() => buildLeaderboardUrl('1v1', 'MARS' as never)).toThrow(/Unsupported region/);
    expect(isTrackerBracket('3v3')).toBe(true);
    expect(isTrackerBracket('solo_2v2')).toBe(true);
    expect(isTrackerBracket('ranked')).toBe(false);
    expect(isTrackerRegion('US-E')).toBe(true);
    expect(isTrackerRegion('ME')).toBe(true);
    expect(isTrackerRegion('BR')).toBe(false);
  });
});

describe('leaderboard parsing', () => {
  it('reads rankings rows, sorts by rank and fills neutral defaults', () => {
    const parsed = parseLeaderboard({
      rankings: [
        { rank: 2, players: [{ id: 22, username: 'Second' }], rating: 2700, best_rating: 2750, tier: 'Diamond', wins: 40, losses: 20, region: 'EU' },
        { rank: 1, players: [{ id: 11, username: 'First' }], rating: 2850, best_rating: 2800, wins: 55, losses: 5 },
        { rank: 3, players: [{ id: 33, username: 'Null rating' }], rating: null, best_rating: null, wins: null, losses: null },
        { rank: 4, players: [{ username: 'No id' }], rating: 2500 },
        { rank: 5, players: [] },
        'garbage',
        { players: 'nope' },
      ],
      total_pages: 7962,
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value).toHaveLength(3);
    const [first, second, third] = parsed.value;
    expect(first).toMatchObject({ rank: 1, brawlhallaId: 11, name: 'First', rating: 2850, peakRating: 2850, wins: 55, losses: 5 });
    // Missing optional fields take neutral values instead of undefined.
    expect(first!.tier).toBeNull();
    expect(first!.region).toBeNull();
    expect(first!.legendId).toBeNull();
    expect(first!.partnerName).toBeNull();
    expect(second).toMatchObject({ rank: 2, legendId: null, tier: 'Diamond', region: 'EU', peakRating: 2750 });
    // The docs warn that rating / wins / losses can arrive as null.
    expect(third).toMatchObject({ rank: 3, rating: 0, peakRating: 0, wins: 0, losses: 0 });
  });

  it('reads team rows: the first player leads and the second becomes the partner', () => {
    const parsed = parseLeaderboard({
      rankings: [
        {
          rank: 1,
          players: [
            { id: 501, username: 'Lead' },
            { id: 502, username: 'Wing' },
          ],
          rating: 2600,
          best_rating: 2610,
          tier: 'Diamond',
          wins: 33,
          losses: 7,
          region: 'SEA',
        },
        {
          rank: 2,
          players: [
            { id: 501, username: 'Lead' },
            { id: 503, username: 'Other' },
          ],
          rating: 2550,
        },
        { rank: 3, players: [{ id: 501, username: 'Lead' }, { id: 504, username: 'Lead' }], rating: 2500 },
        { rank: 4, players: [{ id: 601, username: 'Solo' }, { id: 602, username: 'Mate' }, { id: 603, username: 'Third' }], rating: 2400 },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    // The same player with a different partner is a different team row.
    expect(parsed.value[0]).toMatchObject({ brawlhallaId: 501, name: 'Lead', partnerName: 'Wing', rating: 2600, region: 'SEA' });
    expect(parsed.value[1]).toMatchObject({ brawlhallaId: 501, partnerName: 'Other' });
    expect(parsed.value[2]).toMatchObject({ brawlhallaId: 501, partnerName: null });
    expect(parsed.value[3]).toMatchObject({ brawlhallaId: 601, name: 'Solo', partnerName: 'Mate' });
    expect(parsed.value).toHaveLength(4);
  });

  it('rejects answers without a rankings list and keeps at most the top 100', () => {
    expect(parseLeaderboard({ rankings: [] }).ok).toBe(true);
    expect(parseLeaderboard([]).ok).toBe(false);
    expect(parseLeaderboard({ error: 'nope' }).ok).toBe(false);
    expect(parseLeaderboard(null).ok).toBe(false);
    const many = Array.from({ length: 150 }, (_, i) => ({
      rank: 150 - i,
      players: [{ id: 1000 + (150 - i), username: `P${150 - i}` }],
      rating: 2000 + i,
    }));
    const parsed = parseLeaderboard({ rankings: many });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value).toHaveLength(LEADERBOARD_MAX_ENTRIES);
    expect(parsed.value[0]!.rank).toBe(1);
    expect(parsed.value[99]!.rank).toBe(100);
  });

  it('merges pages into one sorted top 100 without duplicates', () => {
    const p1 = [row({ rank: 2, brawlhallaId: 2, name: 'Two', rating: 2800 }), row({ rank: 1, brawlhallaId: 1, name: 'One', rating: 2900 })];
    const p2 = [row({ rank: 1, brawlhallaId: 1, name: 'One', rating: 2900 }), row({ rank: 51, brawlhallaId: 51, name: 'Fifty-one', rating: 2300 })];
    const merged = mergeLeaderboardPages([p1, p2]);
    expect(merged.map((e) => e.rank)).toEqual([1, 2, 51]);
    expect(mergeLeaderboardPages([])).toEqual([]);
  });
});

describe('leaderboard filters and power rankings', () => {
  it('filters by region, name fragment and minimum games', () => {
    expect(filterLeaderboard(ENTRIES, { region: null, query: '', minGames: 0 })).toHaveLength(5);
    expect(filterLeaderboard(ENTRIES, { region: 'EU', query: '', minGames: 0 }).map((e) => e.name)).toEqual(['Bravo', 'Echo']);
    expect(filterLeaderboard(ENTRIES, { region: null, query: 'CHAR', minGames: 0 }).map((e) => e.name)).toEqual(['Charlie']);
    // Alpha (100 games) and Bravo (80) pass the bar; Delta's 50 games also pass it; Echo's 20 do not.
    expect(filterLeaderboard(ENTRIES, { region: null, query: '', minGames: 40 }).map((e) => e.name)).toEqual(['Alpha', 'Bravo', 'Delta']);
    expect(filterLeaderboard(ENTRIES, { region: null, query: '', minGames: 55 }).map((e) => e.name)).toEqual(['Alpha', 'Bravo']);
  });

  it('summarises regions, overall numbers, win rates, regional leaders and legend mains', () => {
    expect(leaderboardRegions(ENTRIES)).toEqual([
      { region: 'US-E', count: 2, topRating: 2900 },
      { region: 'EU', count: 2, topRating: 2800 },
      { region: 'BR', count: 1, topRating: 2600 },
    ]);
    expect(summariseLeaderboard(ENTRIES)).toEqual({ count: 5, topRating: 2900, averageRating: 2700, totalGames: 262 });
    expect(summariseLeaderboard([])).toEqual({ count: 0, topRating: 0, averageRating: 0, totalGames: 0 });

    // Charlie (12 games) is excluded by the 20-game minimum; Alpha's 90% beats Bravo's 75%.
    const rates = bestWinRates(ENTRIES, 20, 3);
    expect(rates.map((r) => r.entry.name)).toEqual(['Alpha', 'Bravo', 'Delta']);
    expect(rates[0]!.winRate).toBeCloseTo(0.9);
    expect(bestWinRates(ENTRIES, 10, 1)[0]!.entry.name).toBe('Charlie');
    expect(entryWinRate({ wins: 0, losses: 0 })).toBeNull();

    expect(regionalLeaders(ENTRIES).map((e) => `${e.region}:${e.name}`)).toEqual(['US-E:Alpha', 'EU:Bravo', 'BR:Delta']);

    // Two top-5 players main legend 35 and two main legend 3; Echo has no legend reported.
    expect(legendMainCounts(ENTRIES)).toEqual([
      { legendId: 3, count: 2 },
      { legendId: 35, count: 2 },
    ]);
    // Equal counts break ties by legend id, and the limit keeps the first row only.
    expect(legendMainCounts(ENTRIES, 1)).toEqual([{ legendId: 3, count: 2 }]);
  });

  it('counts tracked players’ main legends from their saved snapshots', () => {
    const make = (id: string, legends: { legendId: number; games: number; wins: number }[] | null): TrackedPlayer => ({
      id,
      brawlhallaId: Number(id.replace(/\D/g, '')) || 1,
      name: `Player ${id}`,
      addedAt: NOW.toISOString(),
      snapshotAt: NOW.toISOString(),
      snapshot: legends
        ? {
            brawlhallaId: 1,
            name: `Player ${id}`,
            mode: 'ranked_1v1',
            games: 10,
            wins: 6,
            rating: 1500,
            peakRating: 1500,
            tier: 'Gold',
            region: 'US-E',
            globalRank: null,
            level: null,
            legends: legends.map((l) => ({ ...l, rating: 1500, peakRating: 1500, tier: 'Gold' })),
          }
        : null,
    });
    const players: TrackedPlayer[] = [
      make('t1', [
        { legendId: 35, games: 40, wins: 25 },
        { legendId: 3, games: 5, wins: 1 },
      ]),
      make('t2', [
        { legendId: 3, games: 80, wins: 50 },
        { legendId: 35, games: 2, wins: 2 },
      ]),
      make('t3', [{ legendId: 3, games: 9, wins: 5 }]),
      make('t4', null),
      make('t5', []),
    ];
    expect(trackedLegendMains(players)).toEqual([
      { legendId: 3, count: 2 },
      { legendId: 35, count: 1 },
    ]);
    expect(trackedLegendMains(players, 1)).toEqual([{ legendId: 3, count: 2 }]);
    expect(trackedLegendMains([])).toEqual([]);
  });

  it('writes the cached rows as CSV with escaped names', () => {
    const csv = leaderboardCsv([row({ rank: 1, brawlhallaId: 9, name: 'Comma, "Quote"', rating: 2100, partnerName: 'Wing' })]);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('rank,player,partner,rating,best_rating,tier,wins,losses,region,brawlhalla_id');
    expect(lines[1]).toBe('1,"Comma, ""Quote""",Wing,2100,2100,Diamond,30,20,US-E,9');
    expect(leaderboardCsv([]).split('\n')).toHaveLength(1);
  });

  it('places your rating among the fetched rows and compares tracked players with you', () => {
    expect(ladderPosition(ENTRIES, 2650)).toEqual({ above: 3, below: 2, of: 5, percentile: 40, estimatedRank: 4 });
    expect(ladderPosition(ENTRIES, 3000)).toMatchObject({ above: 0, estimatedRank: 1, percentile: 100 });
    expect(ladderPosition(ENTRIES, 1000)).toMatchObject({ above: 5, estimatedRank: 6, percentile: 0 });
    expect(ladderPosition(ENTRIES, null)).toBeNull();
    expect(ladderPosition([], 2000)).toBeNull();

    const tracked: TrackedPlayer = {
      id: 't1',
      brawlhallaId: 2,
      name: 'Bravo',
      addedAt: NOW.toISOString(),
      snapshotAt: NOW.toISOString(),
      snapshot: {
        brawlhallaId: 2,
        name: 'Bravo',
        mode: 'ranked_1v1',
        games: 80,
        wins: 60,
        rating: 2800,
        peakRating: 2820,
        tier: 'Diamond',
        region: 'EU',
        globalRank: 2,
        level: null,
        legends: [],
      },
    };
    expect(compareTracked(tracked, 2700)).toEqual({ difference: 100, trackedRating: 2800, myRating: 2700 });
    expect(compareTracked({ snapshot: null }, 2700)).toEqual({ difference: null, trackedRating: null, myRating: 2700 });
    expect(compareTracked(tracked, null)).toEqual({ difference: null, trackedRating: 2800, myRating: null });
  });

  it('finds the cached snapshot for a bracket', () => {
    const snap: LeaderboardSnapshot = { id: '1v1', bracket: '1v1', fetchedAt: NOW.toISOString(), entries: ENTRIES };
    expect(snapshotFor([snap], '1v1')).toBe(snap);
    expect(snapshotFor([snap], '2v2')).toBeNull();
  });
});
