import { useMemo, useState } from 'react';
import {
  BUNDLE_FORMAT,
  DIMENSIONS,
  DIMENSION_LABELS,
  MARKER_TAG_LABELS,
  MARKER_TAGS,
  NOTE_TAG_SUGGESTIONS,
  addDays,
  buildNoteBundle,
  classifyReplayFile,
  defaultIdFactory,
  exportDateStamp,
  filterReplayNotes,
  localDateKey,
  markerAtLabel,
  parseMarkerTime,
  parseNoteBundle,
  parseSidecar,
  practiceSuggestions,
  validateReplayNoteDraft,
  type Dimension,
  type MarkerDraft,
  type MarkerTag,
  type ReplayNote,
  type ReplayNoteRange,
} from '@sage-forge/core';
import { DRILLS } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Button, Card, ConfirmButton, EmptyState, Field, FileDrop, FoldCard, Pill } from '../shared/ui';
import { clampText, dateKeyLabel, downloadTextFile, pluralize, shortDateTime } from '../shared/format';
import { HelpLink } from '../shared/helpLink';

type MarkerDraftWithRange = MarkerDraft & { to: string };

const EMPTY_MARKER: MarkerDraftWithRange = { at: '', tag: 'mistake', text: '', to: '' };

function toMarker(m: MarkerDraftWithRange) {
  const endSec = m.to.trim() === '' ? null : parseMarkerTime(m.to);
  return {
    atSec: m.at.trim() === '' ? null : parseMarkerTime(m.at),
    ...(endSec !== null ? { endSec } : {}),
    tag: (MARKER_TAGS as readonly string[]).includes(m.tag) ? (m.tag as MarkerTag) : ('other' as MarkerTag),
    text: m.text.trim(),
  };
}

export function Review({ go }: { go: Go }) {
  const { state, legends, saveReplayNote, deleteReplayNote, exportSidecar, planAddDrill } = useForge();
  const notes = state.replayNotes;
  const [editing, setEditing] = useState<ReplayNote | null>(null);
  const [title, setTitle] = useState('');
  const [replayFileName, setReplayFileName] = useState('');
  const [summary, setSummary] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [markers, setMarkers] = useState<MarkerDraftWithRange[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState<Dimension | 'all'>('all');
  const [rangeFilter, setRangeFilter] = useState<ReplayNoteRange>('all');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const filtered = useMemo(() => filterReplayNotes(notes, { query, tag: tagFilter, range: rangeFilter }, now), [notes, query, tagFilter, rangeFilter, now]);
  const filtersActive = query.trim() !== '' || tagFilter !== 'all' || rangeFilter !== 'all';
  const clearFilters = () => {
    setQuery('');
    setTagFilter('all');
    setRangeFilter('all');
  };

  const reset = () => {
    setEditing(null);
    setTitle('');
    setReplayFileName('');
    setSummary('');
    setNextAction('');
    setTags([]);
    setMarkers([]);
    setShowErrors(false);
  };

  const open = (note: ReplayNote) => {
    setEditing(note);
    setTitle(note.title);
    setReplayFileName(note.replayFileName);
    setSummary(note.summary);
    setNextAction(note.nextAction);
    setTags(note.tags);
    setMarkers(
      note.markers.map((m) => ({
        at: m.atSec === null ? '' : markerAtLabel(m.atSec),
        to: typeof m.endSec === 'number' ? markerAtLabel(m.endSec) : '',
        tag: m.tag,
        text: m.text,
      })),
    );
    setShowErrors(false);
  };

  const errors = validateReplayNoteDraft({ title, summary, nextAction, markers });
  const rangeErrors = markers.flatMap((m, i) => {
    if (m.to.trim() === '') return [];
    const atSec = m.at.trim() === '' ? null : parseMarkerTime(m.at);
    const toSec = parseMarkerTime(m.to);
    if (atSec === null) return [{ field: `markers.${i}.to`, message: `Marker ${i + 1}: add a start time before an end time.` }];
    if (toSec === null) return [{ field: `markers.${i}.to`, message: `Marker ${i + 1}: end time must look like 1:23 or a number of seconds.` }];
    if (toSec < atSec) return [{ field: `markers.${i}.to`, message: `Marker ${i + 1}: end time cannot be before the start time.` }];
    return [];
  });
  const allErrors = [...errors, ...rangeErrors];
  const errorFor = (field: string) => (showErrors ? allErrors.find((e) => e.field === field)?.message : undefined);

  const save = () => {
    if (allErrors.length > 0) {
      setShowErrors(true);
      return;
    }
    const now = new Date().toISOString();
    const note: ReplayNote = {
      id: editing?.id ?? defaultIdFactory('note'),
      title: title.trim(),
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
      legendId: editing?.legendId ?? null,
      mode: editing?.mode ?? 'ranked-1v1',
      outcome: editing?.outcome ?? 'unknown',
      replayFileName: replayFileName.trim().slice(0, 160),
      tags: tags.filter((t): t is ReplayNote['tags'][number] => (DIMENSIONS as readonly string[]).includes(t)),
      summary: summary.trim(),
      markers: markers.map((m) => ({ id: defaultIdFactory('marker'), ...toMarker(m) })),
      nextAction: nextAction.trim(),
      linkedSetId: null,
    };
    saveReplayNote(note);
    reset();
    setNotice('Note saved.');
  };

  const formatInfo = replayFileName.trim() ? classifyReplayFile(replayFileName.trim()) : null;

  /** One or more sidecars, or whole-notes bundles: every valid note is added or replaced by id; everything else is reported. */
  const importFiles = async (files: File[]) => {
    const imported: string[] = [];
    const failed: string[] = [];
    for (const file of files) {
      const text = await file.text();
      let raw: unknown;
      try {
        raw = JSON.parse(text) as unknown;
      } catch {
        failed.push(`${file.name}: Not valid JSON.`);
        continue;
      }
      const isBundle = typeof raw === 'object' && raw !== null && !Array.isArray(raw) && (raw as Record<string, unknown>).format === BUNDLE_FORMAT;
      if (isBundle) {
        const bundle = parseNoteBundle(raw);
        if (!bundle.ok) {
          failed.push(`${file.name}: ${bundle.error}`);
          continue;
        }
        for (const n of bundle.value.notes) saveReplayNote(n);
        imported.push(`${pluralize(bundle.value.notes.length, 'note')} from ${file.name}`);
      } else {
        const parsed = parseSidecar(raw);
        if (!parsed.ok) {
          failed.push(`${file.name}: ${parsed.error}`);
          continue;
        }
        saveReplayNote(parsed.value.note);
        imported.push(`“${parsed.value.note.title}”`);
      }
    }
    setImportErrors(failed);
    if (imported.length > 0) setNotice(`Imported ${imported.join('; ')}. Existing notes were kept.`);
    else setNotice('Nothing was imported.');
  };

  const exportAllNotes = () => {
    const now = new Date();
    const fileName = `sage-forge-replay-notes-${exportDateStamp(now)}.forge.json`;
    downloadTextFile(fileName, JSON.stringify(buildNoteBundle(notes, now), null, 2));
    setNotice(`Exported ${pluralize(notes.length, 'note')} as ${fileName}.`);
  };

  const tagOptions = useMemo(() => DIMENSIONS.map((d) => ({ id: d, label: DIMENSION_LABELS[d] })), []);

  return (
    <div className="bento view-enter">
      <Card
        className="span-7"
        eyebrow="Review"
        title={editing ? 'Edit replay note' : 'New replay note'}
        action={<Pill>Tied to your own replay file</Pill>}
      >
        <div className="stack">
          <p className="small muted">
            Watch the match in Brawlhalla — or record it and open the video in the Replay viewer — then note what happened here with timestamps. The note is tied
            to the video by its file name, and the markers you add here are pinned onto the video’s timeline in the Replay viewer.
          </p>
          <Field label="Title" htmlFor="rv-title" error={errorFor('title')}>
            <input id="rv-title" className="input" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Kept dashing into ledge on recovery" />
          </Field>
          <Field label="Replay file name (optional)" htmlFor="rv-file" hint="The local file this note belongs to. Nothing is uploaded or read from it.">
            <input id="rv-file" className="input" maxLength={160} value={replayFileName} onChange={(e) => setReplayFileName(e.target.value)} placeholder="match-2026-12-24.replay" />
          </Field>
          {formatInfo && (
            <div className="row" style={{ gap: 8 }}>
              <Pill tone={formatInfo.status === 'supported' ? 'good' : 'default'}>{formatInfo.label}</Pill>
              <span className="small muted">{formatInfo.note}</span>
            </div>
          )}
          <Field label="Summary" htmlFor="rv-summary" error={errorFor('summary')}>
            <textarea id="rv-summary" className="input" rows={2} maxLength={400} value={summary} onChange={(e) => setSummary(e.target.value)} />
          </Field>

          <div>
            <div className="row-between" style={{ marginBottom: 8 }}>
              <span className="label">Markers</span>
              <Button variant="ghost" size="sm" onClick={() => setMarkers((m) => [...m, { ...EMPTY_MARKER }])}>
                Add marker
              </Button>
            </div>
            {markers.length === 0 && <div className="small muted">No markers yet. A marker is a timestamp plus what happened there.</div>}
            <div className="stack">
              {markers.map((m, i) => (
                <div key={i} className="stack" style={{ gap: 6 }}>
                  <div className="field-row">
                    <Field label="From" htmlFor={`rv-mk-at-${i}`} error={errorFor(`markers.${i}.at`)} hint="1:23 or seconds">
                      <input id={`rv-mk-at-${i}`} className="input" value={m.at} onChange={(e) => setMarkers((all) => all.map((x, j) => (j === i ? { ...x, at: e.target.value } : x)))} />
                    </Field>
                    <Field label="Until (optional)" htmlFor={`rv-mk-to-${i}`} error={errorFor(`markers.${i}.to`)} hint="Loop range end">
                      <input id={`rv-mk-to-${i}`} className="input" value={m.to} onChange={(e) => setMarkers((all) => all.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))} />
                    </Field>
                    <Field label="Type" htmlFor={`rv-mk-tag-${i}`}>
                      <select
                        id={`rv-mk-tag-${i}`}
                        className="select"
                        value={m.tag}
                        onChange={(e) => setMarkers((all) => all.map((x, j) => (j === i ? { ...x, tag: e.target.value } : x)))}
                      >
                        {MARKER_TAGS.map((t) => (
                          <option key={t} value={t}>
                            {MARKER_TAG_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="What happened" htmlFor={`rv-mk-text-${i}`} error={errorFor(`markers.${i}.text`)}>
                    <div className="row">
                      <input
                        id={`rv-mk-text-${i}`}
                        className="input grow"
                        maxLength={200}
                        value={m.text}
                        onChange={(e) => setMarkers((all) => all.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                      />
                      <Button variant="quiet" size="sm" aria-label={`Remove marker ${i + 1}`} onClick={() => setMarkers((all) => all.filter((_, j) => j !== i))}>
                        Remove
                      </Button>
                    </div>
                  </Field>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="label" style={{ marginBottom: 6 }}>
              Areas this match touched (optional)
            </div>
            <div className="row" role="group" aria-label="Suggested tag chips" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
              <span className="small muted">Suggested:</span>
              {NOTE_TAG_SUGGESTIONS.map((s) => (
                <Button
                  key={s.id}
                  variant={tags.includes(s.dimension) ? 'primary' : 'quiet'}
                  size="sm"
                  aria-pressed={tags.includes(s.dimension)}
                  onClick={() => setTags((cur) => (cur.includes(s.dimension) ? cur.filter((x) => x !== s.dimension) : [...cur, s.dimension]))}
                >
                  {s.label}
                </Button>
              ))}
            </div>
            <div className="row" role="group" aria-label="Areas">
              {tagOptions.map((t) => (
                <Button
                  key={t.id}
                  variant={tags.includes(t.id) ? 'primary' : 'ghost'}
                  size="sm"
                  aria-pressed={tags.includes(t.id)}
                  onClick={() => setTags((cur) => (cur.includes(t.id) ? cur.filter((x) => x !== t.id) : [...cur, t.id]))}
                >
                  {t.label}
                </Button>
              ))}
            </div>
          </div>

          <Field label="One next action" htmlFor="rv-next" hint="Specific and doable in your next session.">
            <input id="rv-next" className="input" maxLength={200} value={nextAction} onChange={(e) => setNextAction(e.target.value)} />
          </Field>

          {showErrors && allErrors.length > 0 && (
            <div className="error-text" role="alert">
              {allErrors.length} {allErrors.length === 1 ? 'field needs' : 'fields need'} attention before saving.
            </div>
          )}
          <div className="row">
            <Button variant="primary" onClick={save}>
              {editing ? 'Save changes' : 'Save note'}
            </Button>
            {editing && (
              <Button variant="quiet" onClick={reset}>
                Cancel
              </Button>
            )}
          </div>
        </div>
      </Card>

      <Card
        className="span-5"
        eyebrow="Your notes"
        title={filtersActive ? `${filtered.length} of ${pluralize(notes.length, 'replay note')}` : pluralize(notes.length, 'replay note')}
      >
        {notice && (
          <div className="banner banner-info" role="status" style={{ marginBottom: 12 }}>
            <div>{notice}</div>
          </div>
        )}
        {notes.length === 0 ? (
          <EmptyState title="No notes yet">Write your first note on the left, or import a .forge.json sidecar exported from another device.</EmptyState>
        ) : (
          <>
            <div className="stack" style={{ gap: 8, marginBottom: 12 }}>
              <Field label="Search notes" htmlFor="rv-search" hint="Matches title, file name, summary, next action and marker text.">
                <input
                  id="rv-search"
                  className="input"
                  type="search"
                  maxLength={80}
                  value={query}
                  placeholder="e.g. spacing, recovery, match-0042"
                  onChange={(e) => setQuery(e.target.value)}
                />
              </Field>
              <div className="field-row">
                <Field label="Area" htmlFor="rv-filter-tag">
                  <select id="rv-filter-tag" className="select" value={tagFilter} onChange={(e) => setTagFilter(e.target.value as Dimension | 'all')}>
                    <option value="all">All areas</option>
                    {DIMENSIONS.map((d) => (
                      <option key={d} value={d}>
                        {DIMENSION_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Last edited" htmlFor="rv-filter-range">
                  <select id="rv-filter-range" className="select" value={rangeFilter} onChange={(e) => setRangeFilter(e.target.value as ReplayNoteRange)}>
                    <option value="all">Any time</option>
                    <option value="30d">Last 30 days</option>
                    <option value="7d">Last 7 days</option>
                  </select>
                </Field>
              </div>
              {filtersActive && (
                <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <span className="small muted" role="status">
                    Showing {filtered.length} of {pluralize(notes.length, 'replay note')}.
                  </span>
                  <Button variant="quiet" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                </div>
              )}
            </div>
            {filtered.length === 0 ? (
              <EmptyState title="No notes match these filters">Try a different word, area or time window.</EmptyState>
            ) : (
              <ul className="list">
            {filtered.map((n) => (
              <li key={n.id} className="item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                <div className="row-between">
                  <span className="item-title">{clampText(n.title, 70)}</span>
                  <span className="small muted">{shortDateTime(n.updatedAt)}</span>
                </div>
                {n.summary && <p className="small" style={{ color: 'var(--text-2)' }}>{clampText(n.summary, 160)}</p>}
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {n.tags.map((t) => (
                    <Pill key={t} tone="accent">
                      {DIMENSION_LABELS[t]}
                    </Pill>
                  ))}
                  {n.markers.map((m) => (
                    <Pill key={m.id}>
                      {m.atSec === null ? '—' : markerAtLabel(m.atSec)} · {MARKER_TAG_LABELS[m.tag]}
                    </Pill>
                  ))}
                  {n.legendId && <Pill>{legends.find((l) => l.id === n.legendId)?.name ?? n.legendId}</Pill>}
                </div>
                {n.nextAction && (
                  <div className="small">
                    <strong style={{ color: 'var(--text-2)' }}>Next action:</strong> {n.nextAction}
                  </div>
                )}
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  <Button variant="ghost" size="sm" onClick={() => open(n)}>
                    Edit
                  </Button>
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => {
                      const out = exportSidecar(n);
                      downloadTextFile(out.fileName, out.text);
                    }}
                  >
                    Export sidecar
                  </Button>
                  <ConfirmButton confirmLabel="Really delete?" onConfirm={() => deleteReplayNote(n.id)}>
                    Delete
                  </ConfirmButton>
                </div>
              </li>
            ))}
              </ul>
            )}
          </>
        )}

        <hr className="divider" style={{ margin: '16px 0' }} />
        <div className="stack" style={{ gap: 8 }}>
          {notes.length > 0 && (
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Button variant="ghost" size="sm" onClick={exportAllNotes}>
                Export all notes (.forge.json)
              </Button>
              <span className="small muted">One file with every note in this list, for moving them to another device.</span>
            </div>
          )}
          <Field
            label="Import .forge.json files"
            htmlFor="rv-import"
            hint="Pick one or more single-note sidecars or a whole-notes bundle. Existing notes are kept; a note with the same id is replaced."
          >
            <FileDrop
              id="rv-import"
              accept=".json,application/json"
              multiple
              title="Drop .forge.json files here"
              hint="Single-note sidecars or a notes bundle — validated before anything is added."
              cta="Choose files"
              onFiles={(files) => void importFiles(files)}
            />
          </Field>
          {importErrors.length > 0 && (
            <div className="error-text" role="alert">
              {importErrors.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <FoldCard
        className="span-12"
        eyebrow="From your notes"
        title="Drill suggestions"
        summary="Drills matched to the next actions and mistakes written in your notes."
        action={<HelpLink go={go} anchor="help-replays" label="How replay notes work" />}
      >
        <SuggestionsList
          state={state}
          now={now}
          onPin={(drillId, title, dateKey) => {
            const res = planAddDrill(drillId, dateKey);
            setPinMsg(res.ok ? `Pinned ${title} to ${dateKeyLabel(dateKey, now)}.` : res.error);
          }}
        />
        {pinMsg && (
          <div className="small muted" role="status" style={{ marginTop: 6 }}>
            {pinMsg}
          </div>
        )}
      </FoldCard>
    </div>
  );
}

function SuggestionsList({
  state,
  now,
  onPin,
}: {
  state: ReturnType<typeof useForge>['state'];
  now: Date;
  onPin: (drillId: string, title: string, dateKey: string) => void;
}) {
  const suggestions = practiceSuggestions(state, DRILLS, now);
  const tomorrow = localDateKey(addDays(now, 1));
  if (suggestions.length === 0) {
    return <EmptyState title="No suggestions yet">Write a next action or a mistake marker in a replay note and matching drills appear here.</EmptyState>;
  }
  return (
    <>
      <ul className="list">
        {suggestions.map((s) => (
          <li key={s.noteId} className="item">
            <div className="item-main">
              <div className="item-title" style={{ fontSize: 14 }}>
                {s.drill.title}
              </div>
              <div className="small muted">
                {s.source === 'mistake-marker' ? 'Mistake marker' : 'Next action'} in “{s.noteTitle}”: {s.text}
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onPin(s.drill.id, s.drill.title, tomorrow)}>
              Add to {dateKeyLabel(tomorrow, now)}
            </Button>
          </li>
        ))}
      </ul>
      <p className="small muted" style={{ marginTop: 6 }}>
        Pinning adds a block to the plan for that day; it never touches what you logged. Remove a pin from the weekly calendar in Tracker.
      </p>
    </>
  );
}
