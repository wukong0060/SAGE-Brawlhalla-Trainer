import { useMemo, useState } from 'react';
import { DIMENSION_LABELS, pickRandomLegend, type LibraryEntry } from '@sage-forge/core';
import { CONTENT_PATCH_SCOPE, CONTENT_VERSION, DRILLS, LIBRARY, WEAPONS, searchContent, statusLabel, type ContentSearchResult } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Button, Card, Field, FoldCard, FoldGroup, Pill } from '../shared/ui';
import { clampText, pluralize } from '../shared/format';
import { ProvenanceBadge } from '../shared/provenance';
import { HelpLink } from '../shared/helpLink';
import { LegendPortrait, LegendStatBars, RefreshLegendsButton, legendMatchesQuery, rosterStatusText } from '../shared/legend';
import { WEAPON_ICON_NOTE, WeaponList } from '../shared/weapon';
import { LegendShowcase } from '../shared/LegendShowcase';
import { FileTypesCard } from '../shared/fileTypes';
import { GuideDirectoryCard } from '../shared/guideDirectory';

const CATEGORY_LABELS: Record<LibraryEntry['category'], string> = {
  mechanics: 'Mechanics',
  movement: 'Movement',
  recovery: 'Recovery',
  ranked: 'Ranked',
  review: 'Review',
  mental: 'Mental game',
  tournament: 'Tournament',
  sources: 'Sources & method',
};

export function Library({ go }: { go: Go }) {
  const { legends, rosterFetchedAt } = useForge();
  const [category, setCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [allQuery, setAllQuery] = useState('');
  const allResults = useMemo(() => searchContent(allQuery, 20), [allQuery]);
  const [legendQuery, setLegendQuery] = useState('');
  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LIBRARY.filter((e) => (category === 'all' || e.category === category) && (q === '' || `${e.title} ${e.question} ${e.whatWeKnow}`.toLowerCase().includes(q)));
  }, [category, query]);
  const legendList = useMemo(() => legends.filter((l) => legendMatchesQuery(l, legendQuery)), [legends, legendQuery]);
  const [selectedLegendId, setSelectedLegendId] = useState<string | null>(null);
  const [rollWeapon, setRollWeapon] = useState('');
  const [rollNote, setRollNote] = useState<string | null>(null);
  const selectedLegend = selectedLegendId ? (legends.find((l) => l.id === selectedLegendId) ?? null) : null;

  const openResult = (r: ContentSearchResult) => {
    if (r.kind === 'guide') {
      go('help', r.sectionId ? `${r.id}-${r.sectionId}` : `${r.id}-title`);
    } else if (r.kind === 'library') {
      setCategory('all');
      setQuery(r.title);
      setAllQuery('');
    } else if (r.kind === 'directory') {
      document.getElementById('lib-directory')?.scrollIntoView({ block: 'start', behavior: 'auto' });
    } else {
      document.getElementById('lib-filetypes')?.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  };

  const rollLegend = () => {
    const weaponId = rollWeapon || null;
    const pick = pickRandomLegend(legends, { weaponId, excludeId: selectedLegendId });
    if (!pick) {
      setRollNote(weaponId ? `No legend in the roster carries ${WEAPONS.find((w) => w.id === weaponId)?.name ?? weaponId}.` : 'The roster is empty.');
      return;
    }
    setSelectedLegendId(pick.id);
    setRollNote(`Rolled ${pick.name}${weaponId ? ` from the ${WEAPONS.find((w) => w.id === weaponId)?.name ?? weaponId} pool` : ''} — press again for another.`);
  };

  return (
    <div className="bento view-enter">
      <Card className="span-12" eyebrow="Library" title="What we know, and how sure we are" action={<HelpLink go={go} anchor="help-views" label="About the Library" />}>
        <p className="muted" style={{ maxWidth: '72ch' }}>
          Content version {CONTENT_VERSION}. {CONTENT_PATCH_SCOPE} Every entry states what is authored training design, what is community knowledge, and what
          has not been verified against frame data or a specific patch.
        </p>
        <div className="field-row" style={{ marginTop: 14 }}>
          <Field label="Category" htmlFor="lib-cat">
            <select id="lib-cat" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All categories</option>
              {(Object.keys(CATEGORY_LABELS) as LibraryEntry['category'][]).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Search" htmlFor="lib-q">
            <input id="lib-q" className="input" value={query} maxLength={60} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. recovery, stopping rule" />
          </Field>
        </div>
        <div className="row" style={{ marginTop: 10, gap: 6, flexWrap: 'wrap' }}>
          <Pill className="pill-long">Authored — written for Forge</Pill>
          <Pill className="pill-long">Community — widely shared practice, not verified here</Pill>
          <Pill className="pill-long">Verified — checked against a named source (legend roster, weapons and base stats: Brawlhalla API)</Pill>
        </div>
        <div style={{ marginTop: 14, maxWidth: 560 }}>
          <Field label="Search everything" htmlFor="lib-all-q" hint="Articles, practice guides, directory links and file types in one list. Runs on this device only.">
            <input
              id="lib-all-q"
              className="input"
              type="search"
              value={allQuery}
              maxLength={60}
              autoComplete="off"
              placeholder="e.g. stopping rule, warm-up, mp4, spacing"
              onChange={(e) => setAllQuery(e.target.value)}
            />
          </Field>
        </div>
        {allQuery.trim() !== '' && (
          <div className="lib-search-results" role="region" aria-label="Search results across the Library, guides, directory and file types">
            <p className="small muted" style={{ marginBottom: 4 }}>
              {allResults.length === 0 ? `No matches for “${allQuery.trim()}”.` : `${allResults.length} ${pluralize(allResults.length, 'result')} for “${allQuery.trim()}”`}
            </p>
            {allResults.length > 0 && (
              <ul className="list">
                {allResults.map((r) => (
                  <li key={`${r.kind}-${r.id}`} className="item">
                    <div className="item-main">
                      <div className="item-title" style={{ fontSize: 14 }}>
                        {r.title}
                      </div>
                      <div className="small muted">{r.subtitle}</div>
                      <div className="small" style={{ color: 'var(--text-2)' }}>
                        {clampText(r.detail, 160)}
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => openResult(r)}>
                      {r.kind === 'guide' ? 'Open in Help' : r.kind === 'library' ? 'Show article' : r.kind === 'directory' ? 'Guide directory' : 'File types'}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      {entries.length > 0 ? (
        <FoldGroup
          key={`${category}:${query.trim().toLowerCase()}`}
          eyebrow="Articles"
          title={
            category === 'all' && query.trim() === ''
              ? `${pluralize(entries.length, 'article')} to read`
              : `${pluralize(entries.length, 'article')} match this filter`
          }
          summary="Short answers on mechanics, movement, recovery, ranked, review, mental game and tournaments — each labelled with what is and is not verified."
          defaultOpen={category !== 'all' || query.trim() !== ''}
        >
          {entries.map((entry) => (
            <FoldCard
              key={entry.id}
              className="span-6"
              eyebrow={CATEGORY_LABELS[entry.category]}
              title={entry.title}
              summary={entry.question}
              action={<ProvenanceBadge provenance={entry.provenance} />}
            >
              <p style={{ color: 'var(--text-2)' }}>
                <strong style={{ color: 'var(--text)' }}>{entry.question}</strong>
              </p>
              <p className="small" style={{ color: 'var(--text-2)', marginTop: 8 }}>
                {entry.whatWeKnow}
              </p>
              <div className="banner banner-info" role="note" style={{ marginTop: 10 }}>
                <div>
                  <strong>Not verified:</strong> {entry.whatIsUnverified}
                </div>
              </div>
              <p className="small muted" style={{ marginTop: 10 }}>
                {entry.provenance.origin}
                {entry.provenance.patchScope ? ` · ${entry.provenance.patchScope}` : ''}
              </p>
              {entry.relatedDrillIds.length > 0 && (
                <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>
                  {entry.relatedDrillIds.map((id) => {
                    const drill = DRILLS.find((d) => d.id === id);
                    if (!drill) return null;
                    return (
                      <Button key={id} variant="ghost" size="sm" onClick={() => go('train', id)}>
                        Try it in Train: {drill.title} · {DIMENSION_LABELS[drill.dimension]}
                      </Button>
                    );
                  })}
                </div>
              )}
            </FoldCard>
          ))}
        </FoldGroup>
      ) : (
        <Card className="span-12">
          <div className="empty">
            <strong>Nothing matches that filter</strong>
            Try another category or clear the search.
          </div>
        </Card>
      )}

      <FoldCard
        className="span-12"
        eyebrow="Roster"
        title={`${pluralize(legends.length, 'legend')} · ${pluralize(WEAPONS.length, 'weapon')}`}
        summary="Verified names, weapon pairs and base stats from the Brawlhalla API — search the roster, open a legend or roll one for today."
        action={<Pill tone={rosterFetchedAt ? 'good' : 'default'}>{rosterFetchedAt ? 'Refreshed from API' : 'Bundled snapshot'}</Pill>}
      >
        <p className="small muted" style={{ marginBottom: 6, maxWidth: '80ch' }}>
          Every legend’s name, numeric id, weapon pair and base stats (strength, dexterity, defense, speed on the in-game 0–10 scale, always adding up to 22) come
          from the Brawlhalla Developer API static legend list, and stay current: refresh pulls the latest values after a balance patch. Treat the roster as tags
          to identify legends by, not as a tier list.
        </p>
        <p className="small muted" style={{ marginBottom: 10, maxWidth: '80ch' }}>
          {rosterStatusText(rosterFetchedAt)} The portraits are the official artwork from cms.brawlhalla.com/legends, bundled with the app. {WEAPON_ICON_NOTE}
        </p>
        <div style={{ marginBottom: 12 }}>
          <RefreshLegendsButton />
        </div>
        <div className="field-row" style={{ marginBottom: 12 }}>
          <Field label="Find a legend" htmlFor="lib-legend-q" hint={`${legendList.length} of ${legends.length} shown · search by name, weapon or stat (e.g. “speed 8”)`}>
            <input
              id="lib-legend-q"
              className="input"
              value={legendQuery}
              maxLength={30}
              autoComplete="off"
              placeholder="e.g. Mordex, scythe, speed 8"
              onChange={(e) => setLegendQuery(e.target.value)}
            />
          </Field>
        </div>
        <div className="legend-tools">
          <Button variant="ghost" size="sm" className="legend-random" onClick={rollLegend}>
            Roll a legend
          </Button>
          <select
            id="legend-random-weapon"
            className="select legend-random-weapon"
            aria-label="Weapon pool for the roll"
            value={rollWeapon}
            onChange={(e) => setRollWeapon(e.target.value)}
          >
            <option value="">Any weapon</option>
            {WEAPONS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <span className="small muted" role="status">
            {rollNote ?? 'Open any legend for its card, save it as a PNG, or roll a random one for today’s session.'}
          </span>
        </div>
        {selectedLegend && <LegendShowcase key={selectedLegend.id} legend={selectedLegend} legends={legends} onClose={() => setSelectedLegendId(null)} />}
        {legendList.length === 0 ? (
          <div className="empty">
            <strong>No legend matches “{legendQuery.trim()}”</strong>
            Try a legend name, a weapon, or a stat such as “speed 8”.
          </div>
        ) : (
          <ul className="legend-grid" aria-label="Legends">
            {legendList.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  className={`legend-card legend-card-btn ${selectedLegendId === l.id ? 'is-selected' : ''}`}
                  aria-pressed={selectedLegendId === l.id}
                  onClick={() => setSelectedLegendId(selectedLegendId === l.id ? null : l.id)}
                >
                  <LegendPortrait legend={l} size={72} />
                  <div className="legend-card-body">
                    <div className="legend-card-head">
                      <strong>{l.name}</strong>
                      <span className="small muted mono" title={`Brawlhalla API legend id ${l.brawlhallaId}`}>
                        #{l.brawlhallaId}
                      </span>
                    </div>
                    <div className="small muted" style={{ marginTop: 2 }}>
                      <WeaponList ids={l.weaponIds} size={18} />
                    </div>
                    <LegendStatBars stats={l.stats} label={`${l.name} base stats`} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        {legends[0] && (
          <p className="small muted" style={{ marginTop: 10 }}>
            Roster provenance: {legends[0].provenance.origin}. Status: {statusLabel(legends[0].provenance.status)}. Limitations:{' '}
            {legends[0].provenance.limitations}
          </p>
        )}
      </FoldCard>

      <div id="lib-directory" style={{ scrollMarginTop: 20 }} className="span-12">
        <GuideDirectoryCard />
      </div>

      <div id="lib-filetypes" style={{ scrollMarginTop: 20 }} className="span-12">
        <FileTypesCard />
      </div>
    </div>
  );
}
