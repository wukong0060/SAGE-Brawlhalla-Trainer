import { describe, expect, it } from 'vitest';
import {
  BRAWLHALLA_API_BASE,
  BRAWLHALLA_LEGENDS_URL,
  apiWeaponToId,
  buildPlayerStatsUrl,
  capSyncs,
  latestSync,
  mergeLegendRoster,
  parseBrawlhallaId,
  parsePlayerStats,
  parseStaticLegends,
  eloTrend,
  ratingDelta,
  ratingSeries,
  sanitizeRosterCache,
  topLegendStats,
  type BrawlhallaSnapshot,
  type BrawlhallaSync,
  type LegendRecord,
  type RosterCache,
} from '../src/index';

/** Synthetic payload shaped like the documented v1 ranked example. Not a real player. */
const RAW_RANKED = {
  brawlhalla_id: 1000001,
  name: 'Fixture Player',
  games: 120,
  wins: 66,
  rating: 1685,
  peak_rating: 1712,
  tier: 'Platinum',
  region: 'EU',
  region_ranks: [{ region: 'EU', rank: 4200 }],
  global_rank: 0,
  legends: [
    { legend_id: 35, games: 80, wins: 46, rating: 1701, peak_rating: 1722, tier: 'Platinum' },
    { legend_id: 11, games: 40, wins: 20, rating: 1650, peak_rating: 1660, tier: 'Gold 5' },
    { legend_id: 99, games: 0, wins: 0, rating: 750, peak_rating: 750, tier: 'Tin 1' },
  ],
};

const RAW_ALL = {
  brawlhalla_id: 1000001,
  name: 'Fixture Player',
  games: 900,
  wins: 500,
  xp: 123456,
  level: 42,
  legends: [{ legend_id: 35, games: 700, wins: 400 }],
};

function snap(id: number, at: string, mode: 'ranked_1v1' | 'all', rating: number | null): BrawlhallaSync {
  const snapshot: BrawlhallaSnapshot = {
    brawlhallaId: id,
    name: 'Fixture Player',
    mode,
    games: 10,
    wins: 5,
    rating,
    peakRating: rating,
    tier: rating ? 'Gold 3' : null,
    region: 'EU',
    globalRank: null,
    level: null,
    legends: [],
  };
  return { id: `s-${at}-${mode}`, at, snapshot };
}

describe('Brawlhalla URL building', () => {
  it('accepts positive integer ids only', () => {
    expect(parseBrawlhallaId('1234567')).toBe(1234567);
    expect(parseBrawlhallaId('  42 ')).toBe(42);
    expect(parseBrawlhallaId('0')).toBeNull();
    expect(parseBrawlhallaId('-5')).toBeNull();
    expect(parseBrawlhallaId('12a')).toBeNull();
    expect(parseBrawlhallaId('')).toBeNull();
    expect(parseBrawlhallaId('99999999999999')).toBeNull();
  });

  it('builds the documented v1 player stats URL', () => {
    expect(buildPlayerStatsUrl(1234567, 'ranked_1v1')).toBe(`${BRAWLHALLA_API_BASE}/player/stats?brawlhalla_id=1234567&mode=ranked_1v1`);
    expect(buildPlayerStatsUrl(42, 'all')).toBe(`${BRAWLHALLA_API_BASE}/player/stats?brawlhalla_id=42&mode=all`);
    expect(() => buildPlayerStatsUrl(0, 'all')).toThrow();
    expect(() => buildPlayerStatsUrl(5, 'nonsense' as never)).toThrow();
  });
});

describe('parsePlayerStats', () => {
  it('normalises a ranked payload', () => {
    const out = parsePlayerStats(RAW_RANKED, 'ranked_1v1');
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value).toMatchObject({
      brawlhallaId: 1000001,
      name: 'Fixture Player',
      mode: 'ranked_1v1',
      games: 120,
      wins: 66,
      rating: 1685,
      peakRating: 1712,
      tier: 'Platinum',
      region: 'EU',
      globalRank: null,
    });
    expect(out.value.legends).toHaveLength(3);
    expect(out.value.legends[0]).toEqual({ legendId: 35, games: 80, wins: 46, rating: 1701, peakRating: 1722, tier: 'Platinum' });
  });

  it('normalises an all-modes payload that has no rating', () => {
    const out = parsePlayerStats(RAW_ALL, 'all');
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value.rating).toBeNull();
    expect(out.value.peakRating).toBeNull();
    expect(out.value.tier).toBeNull();
    expect(out.value.globalRank).toBeNull();
    expect(out.value.games).toBe(900);
    expect(out.value.legends[0]).toMatchObject({ legendId: 35, games: 700, wins: 400, rating: null });
  });

  it('rejects payloads that are not a player object', () => {
    expect(parsePlayerStats(null, 'ranked_1v1').ok).toBe(false);
    expect(parsePlayerStats('Player not found', 'ranked_1v1').ok).toBe(false);
    expect(parsePlayerStats({}, 'ranked_1v1').ok).toBe(false);
    expect(parsePlayerStats({ brawlhalla_id: 'abc', name: 'X' }, 'ranked_1v1').ok).toBe(false);
    expect(parsePlayerStats({ brawlhalla_id: 5 }, 'ranked_1v1').ok).toBe(false);
  });

  it('tolerates junk fields and control characters', () => {
    const out = parsePlayerStats(
      { brawlhalla_id: 77, name: '  Bad\u0000Name  ', games: -3, wins: 'many', rating: 0, tier: 42, legends: 'nope', region_ranks: [1, 2] },
      'ranked_1v1',
    );
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.value.name).toBe('BadName');
    expect(out.value.games).toBe(0);
    expect(out.value.wins).toBe(0);
    expect(out.value.rating).toBeNull();
    expect(out.value.tier).toBeNull();
    expect(out.value.legends).toEqual([]);
  });

  it('drops malformed legend rows but keeps valid ones', () => {
    const out = parsePlayerStats(
      { brawlhalla_id: 77, name: 'X', legends: [null, { legend_id: -1 }, { legend_id: 3, games: 5, wins: 2 }, ['nope']] },
      'ranked_1v1',
    );
    expect(out.ok).toBe(true);
    if (out.ok) expect(out.value.legends).toEqual([{ legendId: 3, games: 5, wins: 2, rating: null, peakRating: null, tier: null }]);
  });
});

describe('snapshot comparison', () => {
  const syncs: BrawlhallaSync[] = [
    snap(1, '2026-12-01T10:00:00.000Z', 'ranked_1v1', 1610),
    snap(1, '2026-12-03T10:00:00.000Z', 'all', null),
    snap(1, '2026-12-10T10:00:00.000Z', 'ranked_1v1', 1690),
    snap(1, '2026-12-05T10:00:00.000Z', 'ranked_1v1', 1655),
    snap(2, '2026-12-11T10:00:00.000Z', 'ranked_1v1', 2000),
  ];

  it('filters by player and mode, oldest first', () => {
    expect(syncsForIds(syncs, 1, 'ranked_1v1')).toEqual(['2026-12-01T10:00:00.000Z', '2026-12-05T10:00:00.000Z', '2026-12-10T10:00:00.000Z']);
    expect(latestSync(syncs, 1, 'ranked_1v1')?.at).toBe('2026-12-10T10:00:00.000Z');
    expect(latestSync(syncs, 9, 'ranked_1v1')).toBeNull();
  });

  it('builds a rating series without null ratings', () => {
    const series = ratingSeries(syncs, 1, 'ranked_1v1');
    expect(series.map((p) => p.rating)).toEqual([1610, 1655, 1690]);
    expect(ratingSeries(syncs, 1, 'all')).toEqual([]);
  });

  it('computes the delta from the first to the latest snapshot', () => {
    expect(ratingDelta(syncs, 1, 'ranked_1v1')).toEqual({ from: 1610, to: 1690, delta: 80, since: '2026-12-01T10:00:00.000Z' });
    expect(ratingDelta(syncs, 1, 'all')).toBeNull();
    expect(ratingDelta(syncs.slice(0, 1), 1, 'ranked_1v1')).toBeNull();
  });

  it('marks every sync-to-sync move as a gain, drop or flat for the Elo line graph', () => {
    const trend = eloTrend(syncs, 1, 'ranked_1v1');
    expect(trend).not.toBeNull();
    if (trend) {
      // Oldest first: 1610 → 1655 (+45 up) → 1690 (+35 up)
      expect(trend.points.map((p) => p.rating)).toEqual([1610, 1655, 1690]);
      expect(trend.points.map((p) => p.change)).toEqual([null, 45, 35]);
      expect(trend.points.map((p) => p.direction)).toEqual([null, 'up', 'up']);
      expect(trend).toMatchObject({ from: 1610, to: 1690, delta: 80, gains: 2, drops: 0 });
    }
    const mixed: BrawlhallaSync[] = [
      snap(3, '2026-12-01T10:00:00.000Z', 'ranked_1v1', 1500),
      snap(3, '2026-12-02T10:00:00.000Z', 'ranked_1v1', 1462),
      snap(3, '2026-12-03T10:00:00.000Z', 'ranked_1v1', 1462),
      snap(3, '2026-12-04T10:00:00.000Z', 'ranked_1v1', 1510),
    ];
    const t2 = eloTrend(mixed, 3, 'ranked_1v1');
    expect(t2?.points.map((p) => p.change)).toEqual([null, -38, 0, 48]);
    expect(t2?.points.map((p) => p.direction)).toEqual([null, 'down', 'flat', 'up']);
    expect(t2).toMatchObject({ delta: 10, gains: 1, drops: 1 });
    // Needs two rated snapshots in the same mode for the same player; unrated 'all' snapshots are ignored.
    expect(eloTrend(syncs.slice(0, 1), 1, 'ranked_1v1')).toBeNull();
    expect(eloTrend(syncs, 1, 'all')).toBeNull();
    expect(eloTrend(syncs, 9, 'ranked_1v1')).toBeNull();
  });

  it('scopes the Elo trend to the last 7 or 30 days and keeps the latest earlier sync as the baseline', () => {
    const now = new Date('2026-12-20T10:00:00.000Z');
    const history: BrawlhallaSync[] = [
      snap(5, '2026-10-01T10:00:00.000Z', 'ranked_1v1', 1480),
      snap(5, '2026-11-01T10:00:00.000Z', 'ranked_1v1', 1500),
      snap(5, '2026-12-01T10:00:00.000Z', 'ranked_1v1', 1550),
      snap(5, '2026-12-10T10:00:00.000Z', 'ranked_1v1', 1600),
      snap(5, '2026-12-15T10:00:00.000Z', 'ranked_1v1', 1580),
      snap(5, '2026-12-18T10:00:00.000Z', 'ranked_1v1', 1620),
      snap(5, '2026-12-20T10:00:00.000Z', 'ranked_1v1', 1650),
    ];
    const all = eloTrend(history, 5, 'ranked_1v1');
    expect(all?.points).toHaveLength(7);
    expect(all).toMatchObject({ from: 1480, to: 1650, delta: 170, gains: 5, drops: 1 });
    expect(eloTrend(history, 5, 'ranked_1v1', { now, range: 'all' })).toEqual(all);

    // 30 days back = 20 Nov: 1 Nov is kept as the baseline, 1 Oct drops off.
    const month = eloTrend(history, 5, 'ranked_1v1', { now, range: 30 });
    expect(month?.points.map((p) => p.rating)).toEqual([1500, 1550, 1600, 1580, 1620, 1650]);
    expect(month).toMatchObject({ from: 1500, to: 1650, delta: 150, gains: 4, drops: 1 });

    // 7 days back = 13 Dec: 10 Dec is the baseline; the 15 Dec, 18 Dec and 20 Dec syncs are in range.
    const week = eloTrend(history, 5, 'ranked_1v1', { now, range: 7 });
    expect(week?.points.map((p) => p.rating)).toEqual([1600, 1580, 1620, 1650]);
    expect(week?.points.map((p) => p.change)).toEqual([null, -20, 40, 30]);
    expect(week).toMatchObject({ from: 1600, to: 1650, delta: 50, gains: 2, drops: 1 });

    // A sync exactly on the cutoff counts as in range.
    const edge = eloTrend(history, 5, 'ranked_1v1', { now: new Date('2026-12-22T10:00:00.000Z'), range: 7 });
    expect(edge?.points.map((p) => p.rating)).toEqual([1600, 1580, 1620, 1650]);

    // No sync inside the window, or a single sync with no earlier baseline, draws nothing.
    expect(eloTrend(history, 5, 'ranked_1v1', { now: new Date('2027-02-01T10:00:00.000Z'), range: 7 })).toBeNull();
    const fresh: BrawlhallaSync[] = [snap(6, '2026-12-19T10:00:00.000Z', 'ranked_1v1', 1600)];
    expect(eloTrend(fresh, 6, 'ranked_1v1', { now, range: 7 })).toBeNull();
    fresh.push(snap(6, '2026-12-20T10:00:00.000Z', 'ranked_1v1', 1620));
    expect(eloTrend(fresh, 6, 'ranked_1v1', { now, range: 7 })).toMatchObject({ from: 1600, to: 1620, delta: 20, gains: 1, drops: 0 });
  });

  it('lists played legends by games, dropping unplayed ones', () => {
    const parsed = parsePlayerStats(RAW_RANKED, 'ranked_1v1');
    if (!parsed.ok) throw new Error('fixture should parse');
    const lines = topLegendStats(parsed.value, 5);
    expect(lines.map((l) => l.legendId)).toEqual([35, 11]);
    expect(lines[0]!.winRate).toBeCloseTo(46 / 80, 6);
    expect(topLegendStats(parsed.value, 1)).toHaveLength(1);
  });

  it('keeps only the newest snapshots when capping', () => {
    const capped = capSyncs(syncs, 2);
    expect(capped.map((s) => s.at)).toEqual(['2026-12-10T10:00:00.000Z', '2026-12-11T10:00:00.000Z']);
    expect(capSyncs(syncs, 10)).toHaveLength(5);
  });
});

/** Synthetic payload shaped like GET /v1/static/legends (not real patch data). */
const RAW_LEGENDS = {
  legends: [
    { legend_id: 2, legend_name: 'RANDOM', bio_name: '', weapon_one: '', weapon_two: '', strength: 0, dexterity: 0, defense: 0, speed: 0 },
    { legend_id: 3, legend_name: 'BÖDVAR', bio_name: 'Bödvar', bot_name: 'Bötvar', weapon_one: 'Hammer', weapon_two: 'Sword', strength: 7, dexterity: 6, defense: 5, speed: 4 },
    { legend_id: 25, legend_name: 'DIANA', bio_name: 'Diana', weapon_one: 'Bow', weapon_two: 'Pistol', strength: 5, dexterity: 8, defense: 4, speed: 5 },
    { legend_id: 48, legend_name: 'FAIT', bio_name: 'Fait', weapon_one: 'Scythe', weapon_two: 'Orb', strength: 5, dexterity: 5, defense: 5, speed: 7 },
    // Broken rows the parser must skip:
    { legend_id: 900, bio_name: 'Bad Stats', weapon_one: 'Sword', weapon_two: 'Axe', strength: 99, dexterity: 5, defense: 5, speed: 7 },
    { legend_id: 901, bio_name: 'One Weapon', weapon_one: 'Sword', weapon_two: '', strength: 5, dexterity: 5, defense: 5, speed: 7 },
    { legend_id: 3, bio_name: 'Duplicate Id', weapon_one: 'Sword', weapon_two: 'Axe', strength: 5, dexterity: 5, defense: 5, speed: 7 },
  ],
};

function bundledLegend(over: Partial<LegendRecord> = {}): LegendRecord {
  return {
    id: 'bodvar',
    name: 'Bödvar',
    brawlhallaId: 3,
    weaponIds: ['hammer', 'sword'],
    stats: { strength: 6, dexterity: 6, defense: 5, speed: 5 },
    provenance: {
      origin: 'bundled',
      status: 'verified',
      patchScope: 'snapshot',
      evidence: 'GET https://api.brawlhalla.com/v1/static/legends',
      confidence: 'high',
      limitations: 'bundled',
      retrievedAt: '2026-12-24',
      iconSource: { url: 'https://cms.brawlhalla.com/c/uploads/2021/07/bodvar.png', page: 'https://cms.brawlhalla.com/legends/', retrievedAt: '2026-12-24' },
    },
    ...over,
  };
}

describe('live legend roster', () => {
  it('points at the static legends endpoint', () => {
    expect(BRAWLHALLA_LEGENDS_URL).toBe('https://api.brawlhalla.com/v1/static/legends');
  });

  it('maps API weapon keys to in-game names', () => {
    expect(apiWeaponToId('Pistol')).toBe('blasters');
    expect(apiWeaponToId('Fists')).toBe('gauntlets');
    expect(apiWeaponToId('Katar')).toBe('katars');
    expect(apiWeaponToId('RocketLance')).toBe('rocket-lance');
    expect(apiWeaponToId('Scythe')).toBe('scythe');
    expect(apiWeaponToId('Battle Boots')).toBe('battle-boots'); // future weapons get a slug
  });

  it('parses the static legend list, dropping RANDOM, invalid stats, short weapon pairs and duplicates', () => {
    const parsed = parseStaticLegends(RAW_LEGENDS, '2026-12-24T12:00:00.000Z');
    if (!parsed.ok) throw new Error('fixture should parse');
    expect(parsed.value.map((l) => [l.brawlhallaId, l.id, l.weaponIds.join('+')])).toEqual([
      [3, 'bodvar', 'hammer+sword'],
      [25, 'diana', 'bow+blasters'],
      [48, 'fait', 'scythe+orb'],
    ]);
    expect(parsed.value[0]!.stats).toEqual({ strength: 7, dexterity: 6, defense: 5, speed: 4 });
  });

  it('rejects a payload that is not a legend list', () => {
    expect(parseStaticLegends(null).ok).toBe(false);
    expect(parseStaticLegends({ legends: [] }).ok).toBe(false);
    expect(parseStaticLegends({ legends: [{ legend_id: 2, bio_name: '', weapon_one: '', weapon_two: '' }] }).ok).toBe(false);
  });

  it('round-trips the roster cache through sanitising and rejects damaged caches', () => {
    const parsed = parseStaticLegends(RAW_LEGENDS);
    if (!parsed.ok) throw new Error('fixture should parse');
    const cache: RosterCache = { fetchedAt: '2026-12-24T12:00:00.000Z', legends: parsed.value };
    expect(sanitizeRosterCache(cache)).toEqual(cache);
    expect(sanitizeRosterCache({ fetchedAt: 'not a date', legends: parsed.value })).toBeNull();
    expect(sanitizeRosterCache({ fetchedAt: cache.fetchedAt, legends: [] })).toBeNull();
    expect(sanitizeRosterCache({ fetchedAt: cache.fetchedAt, legends: [{ brawlhallaId: 3, id: 'bodvar', name: 'Bödvar', weaponIds: ['sword'], stats: parsed.value[0]!.stats }] })).toBeNull();
  });

  it('leaves the bundled roster untouched without a cache', () => {
    const bundled = [bundledLegend()];
    const merged = mergeLegendRoster(bundled, null);
    expect(merged).toEqual(bundled);
    expect(merged[0]).not.toBe(bundled[0]); // copies, not the same object
  });

  it('applies refreshed stats, weapons and new legends from the live cache', () => {
    const parsed = parseStaticLegends(RAW_LEGENDS);
    if (!parsed.ok) throw new Error('fixture should parse');
    const cache: RosterCache = { fetchedAt: '2027-02-01T09:30:00.000Z', legends: parsed.value };
    const bundled = [bundledLegend(), bundledLegend({ id: 'diana', name: 'Diana', brawlhallaId: 25, weaponIds: ['sword', 'bow'], stats: { strength: 4, dexterity: 7, defense: 4, speed: 6 } })];
    const merged = mergeLegendRoster(bundled, cache);

    // Existing legend: live values win (simulating a balance patch).
    const bodvar = merged.find((l) => l.id === 'bodvar')!;
    expect(bodvar.stats).toEqual({ strength: 7, dexterity: 6, defense: 5, speed: 4 });
    expect(bodvar.provenance.retrievedAt).toBe('2027-02-01');
    expect(bodvar.provenance.evidence).toContain(BRAWLHALLA_LEGENDS_URL);
    expect(bodvar.provenance.origin).toMatch(/live refresh/);
    // Bundled portrait source is kept for known legends.
    expect(bodvar.provenance.iconSource?.url).toContain('bodvar.png');

    // Weapon pair corrected by the live roster (Diana: Bow + Blasters).
    expect(merged.find((l) => l.id === 'diana')!.weaponIds).toEqual(['bow', 'blasters']);

    // Legend added to the game after this build: appended, with verified provenance and no picture.
    const fait = merged.find((l) => l.id === 'fait')!;
    expect(fait.name).toBe('Fait');
    expect(fait.stats).toEqual({ strength: 5, dexterity: 5, defense: 5, speed: 7 });
    expect(fait.provenance.status).toBe('verified');
    expect(fait.provenance.iconSource).toBeUndefined();
    expect(merged).toHaveLength(3);
  });

  it('keeps bundled legends that are missing from the live cache', () => {
    const live = parseStaticLegends({ legends: [RAW_LEGENDS.legends[1]!] });
    if (!live.ok) throw new Error('fixture should parse');
    const cache: RosterCache = { fetchedAt: '2027-02-01T09:30:00.000Z', legends: live.value };
    const merged = mergeLegendRoster([bundledLegend(), bundledLegend({ id: 'fait', name: 'Fait', brawlhallaId: 48 })], cache);
    expect(merged.map((l) => l.id)).toEqual(['bodvar', 'fait']);
    expect(merged.find((l) => l.id === 'fait')!.stats).toEqual({ strength: 6, dexterity: 6, defense: 5, speed: 5 });
  });
});

function syncsForIds(syncs: BrawlhallaSync[], id: number, mode: 'ranked_1v1' | 'all'): string[] {
  return syncs
    .filter((s) => s.snapshot.brawlhallaId === id && s.snapshot.mode === mode)
    .map((s) => s.at)
    .sort();
}
