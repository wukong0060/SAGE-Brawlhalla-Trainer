import { describe, expect, it } from 'vitest';
import {
  LEGEND_CARD_HEIGHT,
  LEGEND_CARD_WIDTH,
  LEGEND_STAT_TOTAL,
  compareLegends,
  legendCardFileName,
  legendStatTotal,
  pickRandomLegend,
  pickRandomItem,
  type LegendRecord,
} from '../src/index';

function legend(id: string, name: string, weapons: string[], stats: [number, number, number, number]): LegendRecord {
  return {
    id,
    name,
    brawlhallaId: 1,
    weaponIds: weapons,
    stats: { strength: stats[0], dexterity: stats[1], defense: stats[2], speed: stats[3] },
    provenance: { origin: 'test', status: 'verified', patchScope: 'test', evidence: 'test', confidence: 'high', limitations: 'test', retrievedAt: null },
  };
}

const BODVAR = legend('bodvar', 'Bödvar', ['hammer', 'sword'], [6, 6, 5, 5]);
const MOREX = legend('mordex', 'Mordex', ['scythe', 'gauntlets'], [8, 7, 4, 3]);
const DIANA = legend('diana', 'Diana', ['bow', 'sword'], [6, 8, 4, 4]);
const ROSTER = [BODVAR, MOREX, DIANA];

describe('legend comparison', () => {
  it('adds the four base stats', () => {
    expect(legendStatTotal(BODVAR.stats)).toBe(LEGEND_STAT_TOTAL);
    expect(legendStatTotal(MOREX.stats)).toBe(LEGEND_STAT_TOTAL);
    expect(legendStatTotal({ strength: 0, dexterity: 0, defense: 0, speed: 0 })).toBe(0);
  });

  it('compares stats row by row and names shared weapons', () => {
    const cmp = compareLegends(BODVAR, MOREX);
    expect(cmp.rows.map((r) => `${r.key}:${r.a}/${r.b}:${r.diff}`)).toEqual([
      'strength:6/8:-2',
      'dexterity:6/7:-1',
      'defense:5/4:1',
      'speed:5/3:2',
    ]);
    expect(cmp.rows[0]!.label).toBe('Strength');
    expect(cmp.sharedWeaponIds).toEqual([]);
    expect(cmp.sameWeaponPair).toBe(false);
    expect(cmp.totalA).toBe(22);
    expect(cmp.totalB).toBe(22);

    const shared = compareLegends(BODVAR, DIANA);
    expect(shared.sharedWeaponIds).toEqual(['sword']);
    expect(shared.sameWeaponPair).toBe(false);

    // A legend compared with itself shares both weapons.
    const self = compareLegends(MOREX, MOREX);
    expect(self.sharedWeaponIds).toEqual(['scythe', 'gauntlets']);
    expect(self.sameWeaponPair).toBe(true);
    expect(self.rows.every((r) => r.diff === 0)).toBe(true);
  });
});

describe('random picks', () => {
  it('is deterministic with an injected rng and stays inside the list', () => {
    expect(pickRandomItem(ROSTER, null, () => 0)).toBe(BODVAR);
    expect(pickRandomItem(ROSTER, null, () => 0.5)).toBe(MOREX);
    expect(pickRandomItem(ROSTER, null, () => 0.9999999)).toBe(DIANA);
    expect(pickRandomItem([], null, () => 0.5)).toBeNull();
    // Out-of-range or broken rng values are clamped instead of returning undefined.
    expect(pickRandomItem(ROSTER, null, () => 1)).toBe(DIANA);
    expect(pickRandomItem(ROSTER, null, () => Number.NaN)).toBe(BODVAR);
    expect(pickRandomItem(ROSTER, null, () => -3)).toBe(BODVAR);
  });

  it('never repeats the excluded legend while another candidate exists', () => {
    expect(pickRandomItem(ROSTER, 'bodvar', () => 0)).toBe(MOREX);
    expect(pickRandomItem(ROSTER, 'mordex', () => 0.99)).toBe(DIANA);
    // A single-item pool still returns that item.
    expect(pickRandomItem([BODVAR], 'bodvar', () => 0.3)).toBe(BODVAR);
    // An unknown excludeId is ignored.
    expect(pickRandomItem(ROSTER, 'nobody', () => 0)).toBe(BODVAR);
  });

  it('filters the legend pool by weapon before rolling', () => {
    expect(pickRandomLegend(ROSTER, { weaponId: 'sword', rng: () => 0 })).toBe(BODVAR);
    expect(pickRandomLegend(ROSTER, { weaponId: 'sword', rng: () => 0.99 })).toBe(DIANA);
    expect(pickRandomLegend(ROSTER, { weaponId: 'sword', excludeId: 'bodvar', rng: () => 0 })).toBe(DIANA);
    expect(pickRandomLegend(ROSTER, { weaponId: 'scythe', rng: () => 0.4 })).toBe(MOREX);
    expect(pickRandomLegend(ROSTER, { weaponId: 'cannon', rng: () => 0.4 })).toBeNull();
  });

  it('builds a safe PNG file name and sensible card dimensions', () => {
    expect(legendCardFileName({ id: 'queen-nai' })).toBe('sage-forge-legend-queen-nai.png');
    expect(legendCardFileName({ id: 'Wu Shang!' })).toBe('sage-forge-legend-wushang.png');
    expect(legendCardFileName({ id: '...' })).toBe('sage-forge-legend-legend.png');
    expect(LEGEND_CARD_WIDTH).toBe(1000);
    expect(LEGEND_CARD_HEIGHT).toBe(600);
  });
});
