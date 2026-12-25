import { useMemo, useState } from 'react';
import type { FileSupport } from '@sage-forge/core';
import {
  FILE_SUPPORTS,
  FILE_SUPPORT_LABELS,
  FILE_TYPES,
  FILE_TYPE_CATEGORIES,
  FILE_TYPE_POLICY,
  fileTypeCounts,
  statusLabel,
} from '@sage-forge/content';
import { Field, FoldCard, Pill } from './ui';

const SUPPORT_TONE: Record<FileSupport, 'good' | 'accent' | 'info' | 'default' | 'danger'> = {
  'import-export': 'good',
  export: 'good',
  viewer: 'accent',
  'filename-only': 'info',
  catalogued: 'default',
  blocked: 'danger',
};

/**
 * Reference card for the file-type capability registry. It exists so the
 * boundary is explicit: "catalogued" formats are recognised in name only,
 * and blocked formats are refused by design.
 */
export function FileTypesCard() {
  const [category, setCategory] = useState<string>('all');
  const counts = useMemo(() => fileTypeCounts(), []);
  const list = useMemo(() => {
    const order = new Map(FILE_TYPE_CATEGORIES.map((c, i) => [c.id, i]));
    return FILE_TYPES.filter((t) => category === 'all' || t.category === category).sort(
      (a, b) => (order.get(a.category) ?? 0) - (order.get(b.category) ?? 0) || a.ext.localeCompare(b.ext),
    );
  }, [category]);

  return (
    <FoldCard
      className="span-12"
      eyebrow="File types"
      title={`${FILE_TYPES.length} extensions · what Forge does with each`}
      summary="Reference only: which formats Forge reads, exports or plays, and which are never opened."
    >
      <p className="small muted" style={{ maxWidth: '86ch', marginBottom: 8 }}>
        A file type is only called supported if Forge actually reads, writes or plays it. Everything else is listed so the boundary is explicit:{' '}
        {counts['import-export']} import/export (Forge’s own JSON backup), {counts.export} export-only downloads (Markdown report, CSV logs, JSON Lines event
        log), {counts.viewer} video formats the Replay viewer plays on-device (codec permitting), {counts['filename-only']} name-only references in replay notes,{' '}
        {counts.blocked} refused by design, and {counts.catalogued} catalogued — recognised in this reference, never opened, parsed, run or written.
      </p>
      <p className="small muted" style={{ maxWidth: '86ch', marginBottom: 10 }}>
        {FILE_TYPE_POLICY.limitations}
      </p>
      <div className="file-type-key" aria-label="Support levels">
        {FILE_SUPPORTS.map((s) => (
          <Pill key={s} tone={SUPPORT_TONE[s]}>
            {FILE_SUPPORT_LABELS[s]} · {counts[s]}
          </Pill>
        ))}
      </div>
      <div className="field-row" style={{ marginBottom: 12 }}>
        <Field label="Category" htmlFor="lib-filecat">
          <select id="lib-filecat" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories ({FILE_TYPES.length})</option>
            {FILE_TYPE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label} ({FILE_TYPES.filter((t) => t.category === c.id).length})
              </option>
            ))}
          </select>
        </Field>
      </div>
      <ul className="file-type-grid" aria-label="File types">
        {list.map((t) => (
          <li key={t.ext} className={`file-type-row${t.support === 'blocked' ? ' is-blocked' : ''}`}>
            <div className="file-type-head">
              <span className="file-type-ext mono">.{t.ext}</span>
              <span className="file-type-label">{t.label}</span>
            </div>
            <Pill tone={SUPPORT_TONE[t.support]}>{FILE_SUPPORT_LABELS[t.support]}</Pill>
            <p className="small muted file-type-note">{t.note}</p>
          </li>
        ))}
      </ul>
      <p className="small muted" style={{ marginTop: 10 }}>
        Registry policy: {FILE_TYPE_POLICY.origin}. Status: {statusLabel(FILE_TYPE_POLICY.status)}. Scope: {FILE_TYPE_POLICY.patchScope}. The registry is
        reference only: it grants no new import or playback capability.
      </p>
    </FoldCard>
  );
}
