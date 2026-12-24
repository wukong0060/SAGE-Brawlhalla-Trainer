import { describe, expect, it } from 'vitest';
import { ELO_RANK_TIERS, RANK_TIERS, rankForRating, rankProgress, tierIdFromApiName } from '../src/index';

describe('ranked tiers', () => {
  it('lists the six Elo tiers in ascending order with the agreed cutoffs', () => {
    expect(ELO_RANK_TIERS.map((t) => [t.name, t.floor])).toEqual([
      ['Tin', 0],
      ['Bronze', 910],
      ['Silver', 1130],
      ['Gold', 1390],
      ['Platinum', 1680],
      ['Diamond', 2000],
    ]);
    // Valhallan is a leaderboard position, not an Elo floor.
    const valhallan = RANK_TIERS.find((t) => t.id === 'valhallan')!;
    expect(valhallan.floor).toBeNull();
  });

  it('maps a rating to its tier at and around each cutoff', () => {
    expect(rankForRating(-50).id).toBe('tin');
    expect(rankForRating(909).id).toBe('tin');
    expect(rankForRating(910).id).toBe('bronze');
    expect(rankForRating(1129).id).toBe('bronze');
    expect(rankForRating(1130).id).toBe('silver');
    expect(rankForRating(1389).id).toBe('silver');
    expect(rankForRating(1390).id).toBe('gold');
    expect(rankForRating(1679).id).toBe('gold');
    expect(rankForRating(1680).id).toBe('platinum');
    expect(rankForRating(1999).id).toBe('platinum');
    expect(rankForRating(2000).id).toBe('diamond');
    expect(rankForRating(9500).id).toBe('diamond');
  });

  it('says how far the next tier is and how full the current band is', () => {
    const silver = rankProgress(1250); // Silver 1130–1389, Gold at 1390
    expect(silver.current.id).toBe('silver');
    expect(silver.next?.id).toBe('gold');
    expect(silver.nextFloor).toBe(1390);
    expect(silver.pointsToNext).toBe(140);
    expect(silver.progress).toBeCloseTo((1250 - 1130) / (1390 - 1130), 5);

    const atCutoff = rankProgress(1390);
    expect(atCutoff.current.id).toBe('gold');
    expect(atCutoff.next?.id).toBe('platinum');
    expect(atCutoff.pointsToNext).toBe(290);
    expect(atCutoff.progress).toBe(0);

    const top = rankProgress(2150);
    expect(top.current.id).toBe('diamond');
    expect(top.next).toBeNull();
    expect(top.pointsToNext).toBeNull();
    expect(top.progress).toBe(1);
  });

  it('never reports negative Elo to the next tier', () => {
    for (let rating = 0; rating <= 2400; rating += 37) {
      const p = rankProgress(rating);
      if (p.pointsToNext !== null) {
        expect(p.pointsToNext, String(rating)).toBeGreaterThanOrEqual(0);
        expect(p.pointsToNext, String(rating)).toBe(p.nextFloor! - rating);
      }
      expect(p.progress).toBeGreaterThanOrEqual(0);
      expect(p.progress).toBeLessThanOrEqual(1);
    }
  });

  it('recognises the API tier strings', () => {
    expect(tierIdFromApiName('Gold')).toBe('gold');
    expect(tierIdFromApiName(' DIAMOND ')).toBe('diamond');
    expect(tierIdFromApiName('Valhallan')).toBe('valhallan');
    expect(tierIdFromApiName('Gold 5')).toBeNull(); // division strings are not tier names
    expect(tierIdFromApiName(null)).toBeNull();
  });
});
