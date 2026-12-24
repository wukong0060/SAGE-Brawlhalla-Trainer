import { useState } from 'react';
import {
  LEGEND_STAT_MAX,
  LEGEND_STAT_TOTAL,
  compareLegends,
  legendCardFileName,
  legendStatTotal,
  type LegendRecord,
} from '@sage-forge/core';
import { getWeapon } from '@sage-forge/content';
import { Button, Field, Pill } from './ui';
import { LegendPortrait, LegendStatBars } from './legend';
import { WeaponList } from './weapon';
import { renderLegendCardPng } from './legendCard';
import { downloadBlob } from './format';

/**
 * Game-style legend card: the official portrait at display size, weapon PNG
 * icons, the four base stats, a "Save card as PNG" export, and a side-by-side
 * stat comparison with another legend from the roster.
 */
export function LegendShowcase({ legend, legends, onClose }: { legend: LegendRecord; legends: readonly LegendRecord[]; onClose: () => void }) {
  const [compareId, setCompareId] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const other = legend.id !== compareId ? legends.find((l) => l.id === compareId) : undefined;
  const cmp = other ? compareLegends(legend, other) : null;
  const total = legendStatTotal(legend.stats);

  const savePng = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const blob = await renderLegendCardPng(legend);
      const fileName = legendCardFileName(legend);
      downloadBlob(fileName, blob);
      setStatus({ tone: 'ok', text: `Saved ${fileName} to your downloads folder.` });
    } catch (error) {
      setStatus({ tone: 'error', text: error instanceof Error ? error.message : 'The card image could not be created.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="legend-showcase" aria-label={`${legend.name} legend card`}>
      <div className="legend-showcase-face">
        <div className="legend-showcase-art">
          <LegendPortrait legend={legend} size={168} />
        </div>
        <div className="legend-showcase-main">
          <div className="legend-showcase-title">
            <h3>{legend.name}</h3>
            <span className="small muted mono" title={`Brawlhalla API legend id ${legend.brawlhallaId}`}>
              #{legend.brawlhallaId}
            </span>
          </div>
          <div className="legend-showcase-weapons">
            <WeaponList ids={legend.weaponIds} size={30} />
          </div>
          <LegendStatBars stats={legend.stats} label={`${legend.name} base stats`} />
          <div className="row legend-showcase-actions">
            <Button variant="primary" size="sm" className="legend-save-png" onClick={() => void savePng()} disabled={saving}>
              {saving ? 'Drawing…' : 'Save card as PNG'}
            </Button>
            <Button variant="quiet" size="sm" className="legend-showcase-close" onClick={onClose}>
              Close card
            </Button>
            <Pill tone={total === LEGEND_STAT_TOTAL ? 'default' : 'danger'} title="Strength + Dexterity + Defense + Speed">
              {total} / {LEGEND_STAT_TOTAL} total
            </Pill>
          </div>
          {status && (
            <p className={status.tone === 'error' ? 'small error-text' : 'small muted'} role={status.tone === 'error' ? 'alert' : 'status'}>
              {status.text}
            </p>
          )}
        </div>
      </div>

      <div className="legend-showcase-compare">
        <Field label="Compare with another legend" htmlFor="legend-compare">
          <select id="legend-compare" className="select" value={other ? compareId : ''} onChange={(e) => setCompareId(e.target.value)}>
            <option value="">Pick a legend…</option>
            {legends
              .filter((l) => l.id !== legend.id)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
          </select>
        </Field>
        {cmp && other ? (
          <>
            <ul className="legend-compare-rows" aria-label={`${legend.name} compared with ${other.name}`}>
              {cmp.rows.map((row) => (
                <li key={row.key} className="legend-compare-row">
                  <span className="legend-compare-label">{row.label.slice(0, 3).toUpperCase()}</span>
                  <span className="legend-compare-vals mono">
                    {legend.name} {row.a} · {other.name} {row.b}
                  </span>
                  <Pill tone={row.diff > 0 ? 'good' : row.diff < 0 ? 'danger' : 'default'}>
                    {row.diff === 0 ? 'level' : `${row.diff > 0 ? '+' : '−'}${Math.abs(row.diff)}`}
                  </Pill>
                </li>
              ))}
            </ul>
            <p className="small muted" style={{ marginTop: 8 }}>
              {cmp.sharedWeaponIds.length > 0
                ? `Shared weapon: ${cmp.sharedWeaponIds.map((id) => getWeapon(id)?.name ?? id).join(' and ')}.`
                : `No shared weapon: ${legend.name} plays ${legend.weaponIds.map((id) => getWeapon(id)?.name ?? id).join(' / ')}; ${other.name} plays ${other.weaponIds.map((id) => getWeapon(id)?.name ?? id).join(' / ')}.`}{' '}
              Base stats run 0–${LEGEND_STAT_MAX} and are roster facts, not a tier list.
            </p>
          </>
        ) : (
          <p className="small muted">
            Pick a second legend to see the four base stats side by side and whether the two share a weapon. The PNG card always shows {legend.name} alone.
          </p>
        )}
      </div>
    </section>
  );
}
