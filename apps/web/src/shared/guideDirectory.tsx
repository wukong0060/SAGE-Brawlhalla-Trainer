import { useMemo, useState } from 'react';
import type { GuideDirectoryEntry } from '@sage-forge/core';
import {
  GUIDE_DIRECTORY,
  GUIDE_DIRECTORY_LEVEL_LABELS,
  GUIDE_DIRECTORY_POLICY,
  GUIDE_DIRECTORY_SOURCE_LABELS,
  GUIDE_DIRECTORY_TOPICS,
  GUIDE_FRAGILITY_LABELS,
  guideDirectoryTopicLabel,
  statusLabel,
} from '@sage-forge/content';
import { Field, FoldCard, Pill, buttonClass } from './ui';
import { ProvenanceBadge } from './provenance';

const FRAGILITY_TONE: Record<GuideDirectoryEntry['patchFragility'], 'good' | 'info' | 'danger'> = {
  low: 'good',
  medium: 'info',
  high: 'danger',
};

function levelOptions(): GuideDirectoryEntry['level'][] {
  return Object.keys(GUIDE_DIRECTORY_LEVEL_LABELS) as GuideDirectoryEntry['level'][];
}

/**
 * Reference list of public community resources (guides, videos, wikis, threads).
 * Links only: nothing is fetched, embedded or verified, and every link opens in a
 * new tab only when the player presses it.
 */
export function GuideDirectoryCard() {
  const [topic, setTopic] = useState<string>('all');
  const [level, setLevel] = useState<string>('all');
  const [query, setQuery] = useState('');
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GUIDE_DIRECTORY.filter((e) => {
      if (topic !== 'all' && !e.topics.includes(topic as GuideDirectoryEntry['topics'][number])) return false;
      if (level !== 'all' && e.level !== level) return false;
      if (q === '') return true;
      const haystack = [
        e.title,
        e.creator,
        e.note,
        GUIDE_DIRECTORY_SOURCE_LABELS[e.source],
        GUIDE_DIRECTORY_LEVEL_LABELS[e.level],
        ...e.topics.map(guideDirectoryTopicLabel),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [topic, level, query]);

  const fragilityCounts = useMemo(() => {
    const counts: Record<GuideDirectoryEntry['patchFragility'], number> = { low: 0, medium: 0, high: 0 };
    for (const e of GUIDE_DIRECTORY) counts[e.patchFragility] += 1;
    return counts;
  }, []);

  const checked = GUIDE_DIRECTORY_POLICY.retrievedAt?.slice(0, 10) ?? '';

  return (
    <FoldCard
      className="span-12"
      eyebrow="Guide directory · Links only"
      title={`${GUIDE_DIRECTORY.length} community resources to read elsewhere`}
      summary="Public guides, videos, wikis, threads and tournament pages. Links only: nothing is fetched or embedded until you press a link."
      action={<ProvenanceBadge provenance={GUIDE_DIRECTORY_POLICY} />}
    >
      <p className="small muted" style={{ maxWidth: '86ch', marginBottom: 8 }}>
        Public guides, videos, wikis, threads and tournament pages collected in research sweeps and last checked on {checked}. Forge does not host, embed,
        endorse or verify them, and fetches nothing until you press a link: opening one leaves Forge and loads the page in a new tab. Community guides are
        opinion and age with patches — the patch-fragility tag shows how fast to expect drift, and anything you read is worth testing in your own game.
      </p>
      <p className="small muted" style={{ maxWidth: '86ch', marginBottom: 10 }}>
        Kept out of the list on purpose: weapon-specific combo guides, tier lists, cheat or boost guides, paid coaching listings, short-form clips, stats
        aggregators and guides that mark themselves outdated.
      </p>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 12 }} aria-label="Patch fragility">
        {(Object.keys(GUIDE_FRAGILITY_LABELS) as GuideDirectoryEntry['patchFragility'][]).map((f) => (
          <Pill key={f} tone={FRAGILITY_TONE[f]} className="pill-long">
            {GUIDE_FRAGILITY_LABELS[f]} · {fragilityCounts[f]}
          </Pill>
        ))}
      </div>
      <div className="field-row" style={{ marginBottom: 12 }}>
        <Field label="Topic" htmlFor="lib-dir-topic">
          <select id="lib-dir-topic" className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="all">All topics ({GUIDE_DIRECTORY.length})</option>
            {GUIDE_DIRECTORY_TOPICS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} ({GUIDE_DIRECTORY.filter((e) => e.topics.includes(t.id)).length})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Level" htmlFor="lib-dir-level">
          <select id="lib-dir-level" className="input" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="all">All levels</option>
            {levelOptions().map((l) => (
              <option key={l} value={l}>
                {GUIDE_DIRECTORY_LEVEL_LABELS[l]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Filter the list" htmlFor="lib-dir-q">
          <input
            id="lib-dir-q"
            className="input"
            value={query}
            maxLength={60}
            autoComplete="off"
            placeholder="e.g. spacing, dodge, wiki"
            onChange={(e) => setQuery(e.target.value)}
          />
        </Field>
      </div>
      {list.length === 0 ? (
        <div className="empty">
          <strong>No link matches that filter</strong>
          Try another topic or level, or clear the filter text.
        </div>
      ) : (
        <ul className="list" aria-label="Community guide directory">
          {list.map((e) => (
            <li key={e.id} className="item">
              <div className="item-main">
                <div className="item-title" style={{ fontSize: 14 }}>
                  {e.title}
                </div>
                <div className="small muted">
                  {e.creator} · {GUIDE_DIRECTORY_SOURCE_LABELS[e.source]} · {GUIDE_DIRECTORY_LEVEL_LABELS[e.level]}
                </div>
                <div className="small" style={{ color: 'var(--text-2)' }}>
                  {e.note}
                </div>
                <div className="row" style={{ marginTop: 6, gap: 6, flexWrap: 'wrap' }}>
                  <Pill tone={FRAGILITY_TONE[e.patchFragility]}>{GUIDE_FRAGILITY_LABELS[e.patchFragility]}</Pill>
                  {e.topics.map((t) => (
                    <Pill key={t}>{guideDirectoryTopicLabel(t)}</Pill>
                  ))}
                  <span className="small muted" style={{ alignSelf: 'center' }}>
                    Link checked {e.lastChecked}
                  </span>
                </div>
              </div>
              <a className={buttonClass('ghost', 'sm')} href={e.url} target="_blank" rel="noopener noreferrer" aria-label={`Open link in a new tab: ${e.title}`}>
                Open link ↗
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="small muted" style={{ marginTop: 10 }}>
        {list.length === GUIDE_DIRECTORY.length ? `All ${GUIDE_DIRECTORY.length} links shown.` : `${list.length} of ${GUIDE_DIRECTORY.length} links shown.`} Provenance:{' '}
        {GUIDE_DIRECTORY_POLICY.origin}. Status: {statusLabel(GUIDE_DIRECTORY_POLICY.status)}. {GUIDE_DIRECTORY_POLICY.limitations}
      </p>
    </FoldCard>
  );
}
