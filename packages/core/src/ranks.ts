/**
 * Brawlhalla ranked tiers and the "distance to the next rank" calculation.
 *
 * The Developer API reports a player's `rating` and `tier` string but not the
 * tier cutoffs, so the cutoffs below are community-maintained values that agree
 * across the Brawlhalla Wiki and several rank guides (checked Dec 2026). They
 * are labelled community knowledge wherever they are shown, and can change
 * when Blue Mammoth revises ranked. Valhallan is NOT an Elo cutoff: it is a
 * regional leaderboard position (Diamond + 100 seasonal wins + top players in
 * the region), so it has no floor here.
 */

export type RankTierId = 'tin' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'valhallan';

export interface RankTier {
  id: RankTierId;
  name: string;
  /** Lowest rating that shows this tier. Null = not an Elo cutoff (Valhallan). */
  floor: number | null;
  /** Badge colour used for the tier and its progress bar. */
  color: string;
}

/** Ascending order. Floors are the Tier 1 entry points except Tin (ladder starts at 200). */
export const RANK_TIERS: readonly RankTier[] = [
  { id: 'tin', name: 'Tin', floor: 0, color: '#9aa0a6' },
  { id: 'bronze', name: 'Bronze', floor: 910, color: '#c47a4a' },
  { id: 'silver', name: 'Silver', floor: 1130, color: '#c9d1dc' },
  { id: 'gold', name: 'Gold', floor: 1390, color: '#e9a23b' },
  { id: 'platinum', name: 'Platinum', floor: 1680, color: '#57d1c9' },
  { id: 'diamond', name: 'Diamond', floor: 2000, color: '#6fa8ff' },
  { id: 'valhallan', name: 'Valhallan', floor: null, color: '#b388ff' },
];

/** Elo-based tiers only (everything except Valhallan), ascending. */
export const ELO_RANK_TIERS: readonly RankTier[] = RANK_TIERS.filter((t) => t.floor !== null);

export const RANK_THRESHOLDS_NOTE =
  'Rank cutoffs are community-maintained values (Brawlhalla Wiki and rank guides, checked Dec 2026), not part of the Brawlhalla API. Valhallan is a regional leaderboard position, not an Elo cutoff.';

export function getRankTier(id: RankTierId): RankTier {
  return RANK_TIERS.find((t) => t.id === id) ?? RANK_TIERS[0]!;
}

/** Tier shown for a rating (negative ratings are treated as Tin). */
export function rankForRating(rating: number): RankTier {
  let current = ELO_RANK_TIERS[0]!;
  for (const tier of ELO_RANK_TIERS) {
    if (rating >= (tier.floor as number)) current = tier;
  }
  return current;
}

/** Maps the API's tier string (e.g. "Gold", "DIAMOND") to a tier id, or null. */
export function tierIdFromApiName(value: string | null | undefined): RankTierId | null {
  if (!value) return null;
  const key = value.trim().toLowerCase();
  const found = RANK_TIERS.find((t) => t.id === key);
  return found ? found.id : null;
}

export interface RankProgress {
  current: RankTier;
  /** Next tier up, or null at Diamond (the top Elo tier). */
  next: RankTier | null;
  /** Rating needed for the next tier, or null when there is none. */
  nextFloor: number | null;
  /** Elo still needed for the next tier (never below 0), or null at the top. */
  pointsToNext: number | null;
  /** 0–1 progress through the current tier band (1 when at the top tier). */
  progress: number;
}

/**
 * "How far to the next rank": current tier, next tier and the Elo still needed.
 * At Diamond there is no Elo tier above it; Valhallan is a leaderboard position.
 */
export function rankProgress(rating: number): RankProgress {
  const current = rankForRating(rating);
  const index = ELO_RANK_TIERS.findIndex((t) => t.id === current.id);
  const next = index >= 0 && index + 1 < ELO_RANK_TIERS.length ? ELO_RANK_TIERS[index + 1]! : null;
  if (!next || next.floor === null) {
    return { current, next: null, nextFloor: null, pointsToNext: null, progress: 1 };
  }
  const floor = current.floor as number;
  const span = next.floor - floor;
  const progress = span > 0 ? Math.max(0, Math.min(1, (rating - floor) / span)) : 1;
  return { current, next, nextFloor: next.floor, pointsToNext: Math.max(0, next.floor - rating), progress };
}
