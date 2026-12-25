import { useState } from 'react';
import {
  LEGEND_STAT_KEYS,
  LEGEND_STAT_LABELS,
  LEGEND_STAT_MAX,
  type LegendRecord,
  type LegendStatKey,
  type LegendStats,
} from '@sage-forge/core';
import { getWeapon } from '@sage-forge/content';
import { useForge } from '../state/store';
import { Button, OptionButton } from './ui';
import { IconRefresh } from './icons';
import { pluralize, shortDateTime } from './format';
import { WeaponList } from './weapon';

const STAT_SHORT: Record<LegendStatKey, string> = {
  strength: 'STR',
  dexterity: 'DEX',
  defense: 'DEF',
  speed: 'SPD',
};

/**
 * URL of a bundled legend portrait. Vite's base is './', so this resolves
 * correctly in the web build and in the Tauri asset bundle alike.
 */
export function legendPortraitSrc(id: string): string {
  return `${import.meta.env.BASE_URL}legends/${id}.png`;
}

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return name.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[words.length - 1]![0]!).toUpperCase();
}

/**
 * Official legend portrait (bundled PNG, ~260 px, shown small). It sits next
 * to the legend's name, so alt is empty. Falls back to initials if the file
 * is missing rather than showing a broken image.
 */
export function LegendPortrait({
  legend,
  size = 44,
  className = '',
}: {
  legend: Pick<LegendRecord, 'id' | 'name'>;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span
        className={`legend-portrait legend-portrait-fallback ${className}`}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
        aria-hidden="true"
      >
        {initials(legend.name)}
      </span>
    );
  }
  return (
    <img
      className={`legend-portrait ${className}`}
      src={legendPortraitSrc(legend.id)}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

/** Plain-text stat summary, e.g. "STR 6 · DEX 6 · DEF 5 · SPD 5". */
export function legendStatLine(stats: LegendStats): string {
  return LEGEND_STAT_KEYS.map((key) => `${STAT_SHORT[key]} ${stats[key]}`).join(' · ');
}

export function LegendStatLine({ stats }: { stats: LegendStats }) {
  return <span className="legend-stat-line mono">{legendStatLine(stats)}</span>;
}

/**
 * The four base stats as 10-pip bars (the in-game 0–10 scale). Each row has a
 * short label, the pips and the number; screen readers get the full wording.
 */
export function LegendStatBars({ stats, label }: { stats: LegendStats; label?: string }) {
  return (
    <div className="legend-stats" role="group" aria-label={label ?? 'Base stats, 0 to 10'}>
      {LEGEND_STAT_KEYS.map((key) => {
        const value = Math.max(0, Math.min(LEGEND_STAT_MAX, stats[key]));
        return (
          <div key={key} className="legend-stat" title={`${LEGEND_STAT_LABELS[key]} ${stats[key]} / ${LEGEND_STAT_MAX}`}>
            <span className="legend-stat-label" aria-hidden="true">
              {STAT_SHORT[key]}
            </span>
            <span className="legend-stat-pips" aria-hidden="true">
              {Array.from({ length: LEGEND_STAT_MAX }, (_, i) => (
                <i key={i} data-on={i < value} />
              ))}
            </span>
            <span className="legend-stat-value mono">{stats[key]}</span>
            <span className="sr-only">{`${LEGEND_STAT_LABELS[key]} ${stats[key]} of ${LEGEND_STAT_MAX}`}</span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Legend search: case- and accent-insensitive, so "bodvar" finds "Bödvar".
 * Matches every word typed against the name, weapon names, stat summary and id.
 */
export function legendMatchesQuery(legend: LegendRecord, query: string): boolean {
  const fold = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const parts = fold(query).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return true;
  const weapons = legend.weaponIds.map((id) => getWeapon(id)?.name ?? id).join(' ');
  const stats = LEGEND_STAT_KEYS.map((key) => `${LEGEND_STAT_LABELS[key]} ${legend.stats[key]} ${STAT_SHORT[key]} ${legend.stats[key]}`).join(' ');
  const hay = fold(`${legend.name} ${weapons} ${stats} ${legend.brawlhallaId}`);
  return parts.every((part) => hay.includes(part));
}

/** Where the roster, stats and weapons in use came from. */
export function rosterStatusText(fetchedAt: string | null): string {
  if (fetchedAt) {
    return `Roster refreshed from the Brawlhalla API on ${shortDateTime(fetchedAt)}. Stats and weapon pairs follow balance patches whenever you refresh.`;
  }
  return 'Using the roster snapshot bundled with this build (retrieved 24 Dec 2026). Refresh to pull the latest names, weapon pairs and base stats from the Brawlhalla API.';
}

/** The API has no image fields, so portraits stay as shipped with the build. */
export const PORTRAIT_NOTE =
  'Portraits are official Brawlhalla artwork from cms.brawlhalla.com/legends, bundled with the app (© Blue Mammoth Games); the API has no image fields, so they do not update from a refresh.';

/**
 * Explicit, user-triggered refresh of the static legend list. Balance patches
 * change stats and weapon pairs; pressing this pulls the current values and
 * saves them on this device (new legends appear without a new build).
 */
export function RefreshLegendsButton() {
  const { refreshLegends } = useForge();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const run = async () => {
    setBusy(true);
    setStatus(null);
    const result = await refreshLegends();
    setBusy(false);
    if (result.ok) {
      const diff = result.diff;
      if (!diff.compared) {
        setStatus({ tone: 'ok', text: `Roster updated from the API: ${result.count} legends. This is the first refresh, so there is no earlier live roster to compare.` });
      } else if (!diff.hasChanges) {
        setStatus({ tone: 'ok', text: `Roster updated from the API: ${result.count} legends. Compared with the previous refresh: no names, weapons or base stats changed.` });
      } else {
        const bits: string[] = [];
        if (diff.added.length > 0) bits.push(`added ${diff.added.join(', ')}`);
        if (diff.removed.length > 0) bits.push(`removed ${diff.removed.join(', ')}`);
        if (diff.changed.length > 0) {
          const shown = diff.changed.slice(0, 5).map((c) => `${c.name}: ${c.summary}`);
          bits.push(`${pluralize(diff.changed.length, 'legend')} changed — ${shown.join('; ')}${diff.changed.length > 5 ? `; +${diff.changed.length - 5} more` : ''}`);
        }
        setStatus({ tone: 'ok', text: `Roster updated from the API: ${result.count} legends. Changes since the last refresh: ${bits.join(' · ')}.` });
      }
    } else {
      setStatus({ tone: 'error', text: `${result.error} The roster already on this device was kept.` });
    }
  };

  return (
    <div className="refresh-legends">
      <Button variant="ghost" size="sm" onClick={() => void run()} disabled={busy}>
        <IconRefresh size={15} />
        {busy ? 'Refreshing…' : 'Refresh legends'}
      </Button>
      {status && (
        <span className={status.tone === 'error' ? 'small error-text' : 'small muted'} role={status.tone === 'error' ? 'alert' : 'status'}>
          {status.text}
        </span>
      )}
    </div>
  );
}

/** Legend picker option: portrait, name, both weapons and the stat summary. */
export function LegendOption({
  legend,
  pressed,
  disabled,
  onClick,
}: {
  legend: LegendRecord;
  pressed: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <OptionButton
      pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      media={<LegendPortrait legend={legend} size={48} />}
      title={legend.name}
      sub={
        <>
          <WeaponList ids={legend.weaponIds} size={18} />
          <LegendStatLine stats={legend.stats} />
        </>
      }
    />
  );
}
