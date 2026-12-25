import { describe, expect, it } from 'vitest';
import {
  BUNDLE_FORMAT,
  BUNDLE_MAX_NOTES,
  BUNDLE_VERSION,
  SIDECAR_FORMAT,
  SIDECAR_VERSION,
  buildNoteBundle,
  buildSidecar,
  classifyReplayFile,
  isReplayFileName,
  filterReplayNotes,
  markerAtLabel,
  parseMarkerTime,
  parseNoteBundle,
  parseSidecar,
  sanitizeReplayFileName,
  sidecarFileName,
  sortedMarkers,
  type ReplayNote,
} from '../src/index';
import { at } from './helpers';

const note: ReplayNote = {
  id: 'n1',
  title: 'Ranked loss —  Spacing, 2nd stock!',
  createdAt: at(24, 12).toISOString(),
  updatedAt: at(24, 12).toISOString(),
  legendId: 'bodvar',
  mode: 'ranked-1v1',
  outcome: 'loss',
  replayFileName: 'match-0042.replay',
  tags: ['neutral', 'review'],
  summary: 'Kept drifting toward the edge.',
  markers: [
    { id: 'm1', atSec: 83, tag: 'neutral', text: 'Gap collapsed here' },
    { id: 'm2', atSec: null, tag: 'mistake', text: 'Dodged early' },
  ],
  nextAction: 'Try nt-mirror-gap',
  linkedSetId: null,
};

describe('replay file classification', () => {
  it('knows .forge.json sidecars are supported and .replay files are metadata-only', () => {
    expect(classifyReplayFile('2026-12-24-note.forge.json')).toMatchObject({ id: 'forge-sidecar', status: 'supported' });
    expect(classifyReplayFile('match-0042.replay')).toMatchObject({ id: 'brawlhalla-replay', status: 'metadata-only' });
    expect(classifyReplayFile('match-0042.REPLAY').id).toBe('brawlhalla-replay');
    // The .bhreplay extension from the file-type list is the same metadata-only format.
    expect(classifyReplayFile('match-0042.bhreplay')).toMatchObject({ id: 'brawlhalla-replay', status: 'metadata-only' });
    expect(classifyReplayFile('C:\\Replays\\MATCH.BHREPLAY').id).toBe('brawlhalla-replay');
    expect(classifyReplayFile('clip.mp4')).toMatchObject({ id: 'unknown', status: 'unknown' });
    expect(classifyReplayFile('notes.txt')).toMatchObject({ id: 'unknown', status: 'unknown' });
    expect(classifyReplayFile('')).toMatchObject({ id: 'unknown' });
  });

  it('never claims to parse the binary replay format', () => {
    const format = classifyReplayFile('x.replay');
    expect(format.status).not.toBe('supported');
    expect(format.note.toLowerCase()).toContain('not implemented');
  });

  it('strips directories and control characters from file names', () => {
    expect(sanitizeReplayFileName('C:\\Users\\me\\Replays\\match 12.replay')).toBe('match 12.replay');
    expect(sanitizeReplayFileName('/home/me/match.replay')).toBe('match.replay');
    expect(sanitizeReplayFileName('bad\u0000name\u001f.replay')).toBe('badname.replay');
    expect(sanitizeReplayFileName('   spaced.replay   ')).toBe('spaced.replay');
    expect(sanitizeReplayFileName('a'.repeat(300)).length).toBe(160);
  });

  it('recognises replay-ish names', () => {
    expect(isReplayFileName('a.replay')).toBe(true);
    expect(isReplayFileName('a.bhreplay')).toBe(true);
    expect(isReplayFileName('a.forge.json')).toBe(true);
    expect(isReplayFileName('a.json')).toBe(false);
  });
});

describe('markers', () => {
  it('parses and formats marker times', () => {
    expect(parseMarkerTime('1:23')).toBe(83);
    expect(parseMarkerTime('83')).toBe(83);
    expect(parseMarkerTime('1:02:03')).toBe(3723);
    expect(parseMarkerTime(' 0:05 ')).toBe(5);
    expect(parseMarkerTime('')).toBeNull();
    expect(parseMarkerTime('abc')).toBeNull();
    expect(parseMarkerTime('1:2:3:4')).toBeNull();
    expect(parseMarkerTime('-5')).toBeNull();
    expect(markerAtLabel(83)).toBe('01:23');
    expect(markerAtLabel(3723)).toBe('62:03');
    expect(markerAtLabel(null)).toBe('—');
    expect(markerAtLabel(-1)).toBe('—');
  });

  it('sorts timed markers first, untimed last, keeping order otherwise', () => {
    const markers = [
      { id: 'c', atSec: null, tag: 'other' as const, text: 'c' },
      { id: 'b', atSec: 120, tag: 'other' as const, text: 'b' },
      { id: 'a', atSec: 30, tag: 'other' as const, text: 'a' },
      { id: 'd', atSec: null, tag: 'other' as const, text: 'd' },
    ];
    expect(sortedMarkers(markers).map((m) => m.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('forge sidecar', () => {
  it('round-trips a note', () => {
    const sidecar = buildSidecar(note, at(24, 13));
    expect(sidecar).toMatchObject({ format: SIDECAR_FORMAT, version: SIDECAR_VERSION });
    const parsed = parseSidecar(JSON.stringify(sidecar));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.note).toEqual(note);
  });

  it('accepts an already-parsed object', () => {
    const parsed = parseSidecar(buildSidecar(note, at(24, 13)));
    expect(parsed.ok).toBe(true);
  });

  it('names the sidecar from the date and a slug of the title', () => {
    expect(sidecarFileName(note, at(24))).toBe('2026-12-24-ranked-loss-spacing-2nd-stock.forge.json');
    expect(sidecarFileName({ ...note, title: '!!!' }, at(24))).toBe('2026-12-24-replay-note.forge.json');
  });

  it('rejects junk, wrong formats and newer versions with clear errors', () => {
    const bad = [
      ['not json', /not valid json/i],
      ['[]', /json object/i],
      [JSON.stringify({ format: 'other', version: 1, note }), /format mismatch/i],
      [JSON.stringify({ format: SIDECAR_FORMAT, version: 99, exportedAt: '', note }), /newer forges?|newer version|update the app/i],
      [JSON.stringify({ format: SIDECAR_FORMAT, version: 0, exportedAt: '', note }), /version is missing or invalid/i],
      [JSON.stringify({ format: SIDECAR_FORMAT, version: 1, note }), /exportedAt/i],
      [JSON.stringify({ format: SIDECAR_FORMAT, version: 1, exportedAt: 'x', note: null }), /note is missing/i],
    ] as const;
    for (const [text, pattern] of bad) {
      const parsed = parseSidecar(text);
      expect(parsed.ok).toBe(false);
      if (!parsed.ok) expect(parsed.error).toMatch(pattern);
    }
  });

  it('validates note fields and markers', () => {
    const base = buildSidecar(note, at(24, 13));
    const mutate = (fn: (n: Record<string, unknown>) => void) => {
      const clone = JSON.parse(JSON.stringify(base)) as { note: Record<string, unknown> };
      fn(clone.note);
      return parseSidecar(clone);
    };

    const cases: Array<[string, (n: Record<string, unknown>) => void]> = [
      ['title', (n) => { n.title = 5; }],
      ['mode', (n) => { n.mode = 'ranked-9v9'; }],
      ['outcome', (n) => { n.outcome = 'draw'; }],
      ['tags', (n) => { n.tags = ['movement', 'weapons']; }],
      ['markers', (n) => { n.markers = 'none'; }],
      ['marker id', (n) => { n.markers = [{ atSec: 1, tag: 'win', text: 'x' }]; }],
      ['marker time', (n) => { n.markers = [{ id: 'm', atSec: -4, tag: 'win', text: 'x' }]; }],
      ['marker tag', (n) => { n.markers = [{ id: 'm', atSec: 4, tag: 'combo', text: 'x' }]; }],
      ['marker text', (n) => { n.markers = [{ id: 'm', atSec: 4, tag: 'win', text: 7 }]; }],
    ];
    for (const [field, mutateNote] of cases) {
      const result = mutate(mutateNote);
      expect(result.ok, `expected ${field} to be rejected`).toBe(false);
    }
  });

  it('accepts unknown extra fields without dropping the core ones', () => {
    const sidecar = buildSidecar(note, at(24, 13)) as unknown as Record<string, unknown>;
    const parsed = parseSidecar(JSON.stringify({ ...sidecar, extra: true, note: { ...note, futureField: 1 } }));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.note.markers).toHaveLength(2);
  });
});

describe('replay note search and filters', () => {
  const older: ReplayNote = {
    ...note,
    id: 'n2',
    title: 'Recovery habits',
    updatedAt: at(20, 12).toISOString(),
    tags: ['recovery'],
    replayFileName: 'match-0031.mp4',
    summary: 'Wall hugs on the way back.',
    markers: [],
    nextAction: '',
  };
  const oldest: ReplayNote = {
    ...note,
    id: 'n3',
    title: 'Neutral warm-up',
    updatedAt: at(1, 10).toISOString(),
    tags: ['neutral'],
    replayFileName: 'match-0001.replay',
    summary: '',
    markers: [],
    nextAction: '',
  };
  const notes = [note, older, oldest];
  const now = at(31, 12);

  it('matches every query word across title, file name, summary, next action and markers', () => {
    expect(filterReplayNotes(notes, { query: 'spacing' }, now).map((n) => n.id)).toEqual(['n1']);
    expect(filterReplayNotes(notes, { query: 'dodged  EDGE' }, now).map((n) => n.id)).toEqual(['n1']);
    expect(filterReplayNotes(notes, { query: 'match-0031' }, now).map((n) => n.id)).toEqual(['n2']);
    expect(filterReplayNotes(notes, { query: 'nt-mirror-gap' }, now).map((n) => n.id)).toEqual(['n1']);
    expect(filterReplayNotes(notes, { query: 'recovery wall' }, now).map((n) => n.id)).toEqual(['n2']);
    expect(filterReplayNotes(notes, { query: 'recovery nothing' }, now)).toEqual([]);
    expect(filterReplayNotes(notes, { query: '   ' }, now).map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
  });

  it('narrows by area tag and recency window, alone and together', () => {
    expect(filterReplayNotes(notes, { tag: 'neutral' }, now).map((n) => n.id)).toEqual(['n1', 'n3']);
    expect(filterReplayNotes(notes, { tag: 'review' }, now).map((n) => n.id)).toEqual(['n1']);
    expect(filterReplayNotes(notes, { tag: 'composure' }, now)).toEqual([]);
    expect(filterReplayNotes(notes, { range: '7d' }, now).map((n) => n.id)).toEqual(['n1']);
    expect(filterReplayNotes(notes, { range: '30d' }, now).map((n) => n.id)).toEqual(['n1', 'n2']);
    expect(filterReplayNotes(notes, { tag: 'neutral', range: '7d' }, now).map((n) => n.id)).toEqual(['n1']);
    expect(filterReplayNotes(notes, { tag: 'neutral', range: '30d', query: 'warm' }, now)).toEqual([]);
    expect(filterReplayNotes(notes, { tag: 'all', range: 'all' }, now).map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
  });

  it('keeps order, leaves the input list alone and skips an unreadable date inside a window', () => {
    const copy = [...notes];
    expect(filterReplayNotes(notes, { query: 'match' }, now).map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
    expect(notes).toEqual(copy);
    const broken: ReplayNote = { ...note, id: 'n4', updatedAt: 'not a date' };
    expect(filterReplayNotes([broken], { range: '30d' }, now)).toEqual([]);
    expect(filterReplayNotes([broken], { range: 'all' }, now).map((n) => n.id)).toEqual(['n4']);
  });
});

describe('replay-notes bundle', () => {
  const second: ReplayNote = { ...note, id: 'n2', title: 'Ranked win', markers: [{ id: 'm3', atSec: 12, tag: 'win', text: 'Clean edge guard' }] };

  it('wraps every note in one versioned file and parses back unchanged', () => {
    const bundle = buildNoteBundle([note, second], at(24, 12));
    expect(bundle.format).toBe(BUNDLE_FORMAT);
    expect(bundle.version).toBe(BUNDLE_VERSION);
    expect(bundle.exportedAt).toBe(at(24, 12).toISOString());
    expect(bundle.notes).toHaveLength(2);
    // The bundle clones notes, so editing it later cannot touch the live list.
    bundle.notes[0]!.markers[0]!.text = 'changed';
    expect(note.markers[0]!.text).toBe('Gap collapsed here');

    const parsed = parseNoteBundle(JSON.stringify(buildNoteBundle([note, second], at(24, 12))));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.notes).toEqual([note, second]);
    expect(parsed.value.exportedAt).toBe(at(24, 12).toISOString());
  });

  it('accepts an empty collection', () => {
    const parsed = parseNoteBundle(buildNoteBundle([], at(24, 12)));
    expect(parsed).toMatchObject({ ok: true, value: { notes: [] } });
  });

  it('rejects malformed files and wrong format or version', () => {
    const good = { ...buildNoteBundle([note], at(24, 12)) } as Record<string, unknown>;
    expect(parseNoteBundle('{oops')).toEqual({ ok: false, error: 'Not valid JSON.' });
    expect(parseNoteBundle('[]')).toEqual({ ok: false, error: 'Note bundle must be a JSON object.' });
    expect(parseNoteBundle({ ...good, format: 'other' })).toEqual({ ok: false, error: 'Not a SAGE FORGE replay-notes bundle (format mismatch).' });
    expect(parseNoteBundle({ ...good, version: '1' })).toEqual({ ok: false, error: 'Bundle version is missing or invalid.' });
    expect(parseNoteBundle({ ...good, version: 1.5 })).toEqual({ ok: false, error: 'Bundle version is missing or invalid.' });
    expect(parseNoteBundle({ ...good, version: BUNDLE_VERSION + 1 })).toEqual({
      ok: false,
      error: `Bundle version ${BUNDLE_VERSION + 1} was written by a newer Forge. Update the app before importing it.`,
    });
    expect(parseNoteBundle({ ...good, exportedAt: 5 })).toEqual({ ok: false, error: 'Bundle exportedAt is missing.' });
    expect(parseNoteBundle({ ...good, notes: {} })).toEqual({ ok: false, error: 'Bundle notes must be a list.' });
  });

  it('refuses bundles over the note cap before validating notes', () => {
    const good = buildNoteBundle([], at(24, 12));
    const tooMany = { ...good, notes: Array.from({ length: BUNDLE_MAX_NOTES + 1 }, () => null) };
    expect(parseNoteBundle(tooMany)).toEqual({ ok: false, error: `Bundle holds more than ${BUNDLE_MAX_NOTES} notes; split it into smaller files.` });
  });

  it('reports the index of an invalid note and refuses duplicate ids', () => {
    const good = buildNoteBundle([note, second], at(24, 12));
    const badSecond = { ...good, notes: [note, { ...second, title: 7 }] };
    expect(parseNoteBundle(badSecond)).toEqual({ ok: false, error: 'Invalid note at notes[1]: note.title must be a string' });
    const duplicated = { ...good, notes: [note, { ...second, id: note.id }] };
    expect(parseNoteBundle(duplicated)).toEqual({ ok: false, error: 'Invalid note at notes[1]: duplicate note id "n1"' });
  });
});
