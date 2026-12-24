import { useState } from 'react';

/** What the banner needs: a tier id that has a bundled banner, a name and a colour. */
export interface RankBannerTier {
  id: string;
  name: string;
  color: string;
}

/**
 * Intrinsic pixel size of each bundled rank banner PNG (real in-game ranked
 * banners, taken from the Brawlhalla Wiki). Banners are tall, not square, and
 * each tier has its own aspect ratio, so the component asks for the height and
 * derives the width from this table.
 */
export const RANK_BANNER_SIZE: Record<string, readonly [width: number, height: number]> = {
  unranked: [184, 236],
  tin: [190, 246],
  bronze: [190, 246],
  silver: [190, 231],
  gold: [190, 252],
  platinum: [190, 271],
  diamond: [190, 326],
  valhallan: [182, 330],
};

/** Pseudo-tier used when there is no ranked rating yet. */
export const UNRANKED_TIER = { id: 'unranked', name: 'Unranked', color: 'var(--muted)' } as const;

/**
 * URL of a bundled rank banner. Vite's base is './', so this works in the web
 * build and in the Tauri asset bundle alike.
 */
export function rankBadgeSrc(tierId: string): string {
  return `${import.meta.env.BASE_URL}ranks/${tierId}.png`;
}

/**
 * Real in-game ranked banner artwork, sized by height. Falls back to the tier
 * initial in the tier colour if the file is missing. Decorative: the tier name
 * is always written next to it.
 */
export function RankBadge({ tier, height = 96 }: { tier: RankBannerTier; height?: number }) {
  const [failed, setFailed] = useState(false);
  const [iw, ih] = RANK_BANNER_SIZE[tier.id] ?? [190, 250];
  const width = Math.round((height * iw) / ih);
  if (failed) {
    return (
      <span
        className="rank-badge rank-badge-fallback"
        style={{ width, height, fontSize: Math.round(height * 0.34), color: tier.color, borderColor: tier.color }}
        aria-hidden="true"
      >
        {tier.name.slice(0, 1)}
      </span>
    );
  }
  return (
    <img
      className="rank-badge"
      src={rankBadgeSrc(tier.id)}
      width={width}
      height={height}
      alt=""
      draggable={false}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

/**
 * Provenance note shown wherever rank banners appear. The API has no image
 * fields, so the artwork is bundled from the community wiki that hosts the
 * in-game assets, and it remains Blue Mammoth Games' property.
 */
export const RANK_BADGE_NOTE =
  'Rank banners are the in-game ranked banner artwork, taken from the Brawlhalla Wiki (Fandom); the Brawlhalla API has no image fields. Brawlhalla art © Blue Mammoth Games.';
