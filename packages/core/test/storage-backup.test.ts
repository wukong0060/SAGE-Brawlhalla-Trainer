import { describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT,
  CLEAR_SECTIONS,
  CLEAR_SECTION_LABELS,
  STORAGE_KEY,
  backupFileName,
  backupToText,
  clearSection,
  createBackup,
  createEmptyState,
  createMemoryStore,
  fnv1a,
  loadState,
  migrateState,
  previewBackup,
  restoreFromText,
  saveState,
  stateChecksum,
  storageBytes,
  verifyBackup,
  type ClearableSection,
  type PersistedState,
} from '../src/index';
import { NOW, at, baseState, result, withResults } from './helpers';

function sampleState(): PersistedState {
  return {
    ...withResults(baseState(), [result({ id: 'r1', drillId: 'mv-dash-lines', dimension: 'movement', at: at(23), quality: 4 })]),
    profile: {
      id: 'p1',
      tag: 'TestPlayer',
      platform: 'PC',
      region: '',
      controls: 'keyboard',
      legendIds: ['bodvar', 'hattori'],
      goal: 'all-rounder',
      weeklySessionTarget: 3,
      createdAt: at(1).toISOString(),
      onboardedAt: at(1).toISOString(),
    },
    rosterCache: null,
    settings: { reduceMotion: true, brawlhallaId: null, theme: 'noir', fontSize: 'comfortable', plainLanguage: false, largeTargets: false, chime: false, eventThemes: true, shortcuts: {} },
    updatedAt: at(23).toISOString(),
  };
}

describe('storage', () => {
  it('returns a fresh state when nothing is stored', () => {
    const outcome = loadState(createMemoryStore(), NOW);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.status).toBe('fresh');
      expect(outcome.state.profile).toBeNull();
      expect(outcome.state.sessions).toEqual([]);
    }
  });

  it('saves and loads a state unchanged', () => {
    const store = createMemoryStore();
    const state = sampleState();
    expect(saveState(store, state)).toBe(true);
    const outcome = loadState(store, NOW);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.status).toBe('loaded');
      expect(outcome.warning).toBeNull();
      expect(outcome.state).toEqual(state);
    }
    expect(Object.keys(store.dump())).toEqual([STORAGE_KEY]);
  });

  it('refuses data written by a newer schema and does not touch it', () => {
    const raw = JSON.stringify({ schemaVersion: 99, sessions: [{ id: 'future' }] });
    const store = createMemoryStore({ [STORAGE_KEY]: raw });
    const outcome = loadState(store, NOW);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.code).toBe('newer-version');
      expect(outcome.error).toContain('schema 99');
    }
    expect(store.getItem(STORAGE_KEY)).toBe(raw);
  });

  it('rejects invalid JSON and data without a schema version', () => {
    const broken = loadState(createMemoryStore({ [STORAGE_KEY]: '{not json' }), NOW);
    expect(broken).toMatchObject({ ok: false, code: 'invalid' });
    const unversioned = loadState(createMemoryStore({ [STORAGE_KEY]: '{"sessions":[]}' }), NOW);
    expect(unversioned).toMatchObject({ ok: false, code: 'invalid' });
    expect(migrateState('nope', NOW)).toMatchObject({ ok: false, code: 'invalid' });
  });

  it('repairs damaged fields and reports it', () => {
    const raw = JSON.stringify({ schemaVersion: 1, sessions: 'oops', replayNotes: [1, { id: 'n1' }], settings: { reduceMotion: true } });
    const outcome = loadState(createMemoryStore({ [STORAGE_KEY]: raw }), NOW);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.status).toBe('repaired');
      expect(outcome.warning).toMatch(/reset to defaults/i);
      expect(outcome.state.sessions).toEqual([]);
      expect(outcome.state.replayNotes).toEqual([{ id: 'n1' }]);
      expect(outcome.state.settings.reduceMotion).toBe(true);
      expect(outcome.state.schemaVersion).toBe(3);
      expect(outcome.state.statsSyncs).toEqual([]);
      expect(outcome.state.rosterCache).toBeNull();
      expect(outcome.state.settings.brawlhallaId).toBeNull();
    }
  });

  it('fills defaults for missing optional collections without flagging damage', () => {
    const outcome = migrateState({ schemaVersion: 1, settings: { reduceMotion: false } }, NOW);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.repaired).toBe(false);
      // v1 data migrates to the current schema (v2 added stats sync, v3 the live roster cache).
      expect(outcome.migrated).toBe(true);
      expect(outcome.state.schemaVersion).toBe(3);
      expect(outcome.state.statsSyncs).toEqual([]);
      expect(outcome.state.rosterCache).toBeNull();
      expect(outcome.state.settings).toEqual({
        reduceMotion: false,
        brawlhallaId: null,
        theme: 'midnight',
        fontSize: 'comfortable',
        plainLanguage: false,
        largeTargets: false,
        chime: false,
        eventThemes: true,
        shortcuts: {},
      });
      expect(outcome.state.sessions).toEqual([]);
      expect(outcome.state.rankedSets).toEqual([]);
      expect(outcome.state.updatedAt).toBe(NOW.toISOString());
    }
  });

  it('keeps a known theme, defaults one that is missing and repairs an unknown one', () => {
    const kept = migrateState({ schemaVersion: 3, settings: { reduceMotion: false, brawlhallaId: null, theme: 'paper' } }, NOW);
    expect(kept).toMatchObject({ ok: true, repaired: false });
    if (kept.ok) expect(kept.state.settings.theme).toBe('paper');
    // A saved theme survives a backup round trip.
    const backup = backupToText(createBackup({ ...baseState(), settings: { reduceMotion: false, brawlhallaId: null, theme: 'noir', fontSize: 'comfortable', plainLanguage: false, largeTargets: false, chime: false, eventThemes: true, shortcuts: {} } }, NOW));
    const restored = restoreFromText(backup, NOW);
    expect(restored.ok).toBe(true);
    if (restored.ok) expect(restored.state.settings.theme).toBe('noir');
    // Data saved before themes existed simply gets the dark default without being called damaged.
    const legacy = migrateState({ schemaVersion: 3, settings: { reduceMotion: true, brawlhallaId: 5 } }, NOW);
    expect(legacy).toMatchObject({ ok: true, repaired: false });
    if (legacy.ok) expect(legacy.state.settings.theme).toBe('midnight');
    // An unknown theme value is treated as damage and reset to the default.
    const bad = migrateState({ schemaVersion: 3, settings: { reduceMotion: false, brawlhallaId: null, theme: 'neon' } }, NOW);
    expect(bad).toMatchObject({ ok: true, repaired: true });
    if (bad.ok) expect(bad.state.settings.theme).toBe('midnight');
  });

  it('defaults a missing event-theme switch to on, repairs a wrong value and keeps a saved off choice', () => {
    const legacy = migrateState({ schemaVersion: 3, settings: { reduceMotion: false, brawlhallaId: null } }, NOW);
    expect(legacy).toMatchObject({ ok: true, repaired: false });
    if (legacy.ok) expect(legacy.state.settings.eventThemes).toBe(true);

    const bad = migrateState({ schemaVersion: 3, settings: { reduceMotion: false, brawlhallaId: null, eventThemes: 'sometimes' } }, NOW);
    expect(bad).toMatchObject({ ok: true, repaired: true });
    if (bad.ok) {
      expect(bad.state.settings.eventThemes).toBe(true);
      expect(bad.repairs).toContain('settings.eventThemes: invalid value was reset to on.');
    }

    const off = migrateState({ schemaVersion: 3, settings: { reduceMotion: false, brawlhallaId: null, eventThemes: false } }, NOW);
    expect(off).toMatchObject({ ok: true, repaired: false });
    if (!off.ok) return;
    expect(off.state.settings.eventThemes).toBe(false);
    const backup = backupToText(createBackup({ ...baseState(), settings: off.state.settings }, NOW));
    const restored = restoreFromText(backup, NOW);
    expect(restored.ok).toBe(true);
    if (restored.ok) expect(restored.state.settings.eventThemes).toBe(false);
  });

  it('keeps valid saved clips, repairs damaged rows and defaults a missing clip list', () => {
    const good = {
      id: 'clip1',
      fileName: 'C:\\Videos\\match.mp4',
      formatLabel: 'MP4 / MOV video',
      signatureId: 'mp4',
      container: 'ISO-BMFF',
      extension: 'mp4',
      sizeBytes: 2048,
      width: 1280,
      height: 720,
      durationSeconds: 10,
      codec: null,
      fps: null,
      probeNotes: [],
      extMismatch: null,
      importedAt: NOW.toISOString(),
      lastOpenedAt: null,
    };
    const repaired = migrateState({ schemaVersion: 3, settings: { reduceMotion: false, brawlhallaId: null }, mediaClips: [good, { id: 'broken' }, 'nope'] }, NOW);
    expect(repaired).toMatchObject({ ok: true, repaired: true });
    if (repaired.ok) {
      expect(repaired.state.mediaClips.length).toBe(1);
      expect(repaired.state.mediaClips[0]).toMatchObject({ id: 'clip1', fileName: 'match.mp4', sizeBytes: 2048 });
      expect(repaired.repairs.join(' ')).toContain('mediaClips');
    }

    const missing = migrateState({ schemaVersion: 3, settings: { reduceMotion: false, brawlhallaId: null } }, NOW);
    expect(missing).toMatchObject({ ok: true, repaired: false });
    if (missing.ok) expect(missing.state.mediaClips).toEqual([]);

    const notList = migrateState({ schemaVersion: 3, settings: { reduceMotion: false, brawlhallaId: null }, mediaClips: 'oops' }, NOW);
    expect(notList).toMatchObject({ ok: true, repaired: true });
    if (notList.ok) expect(notList.state.mediaClips).toEqual([]);
  });

  it('keeps a valid roster cache through v2 → v3 and drops a damaged one', () => {
    const cache = {
      fetchedAt: '2026-12-24T12:00:00.000Z',
      legends: [{ brawlhallaId: 3, id: 'bodvar', name: 'Bödvar', weaponIds: ['hammer', 'sword'], stats: { strength: 7, dexterity: 6, defense: 5, speed: 4 } }],
    };
    const good = migrateState({ schemaVersion: 2, settings: { reduceMotion: false, brawlhallaId: 123 }, rosterCache: cache }, NOW);
    expect(good.ok).toBe(true);
    if (good.ok) {
      expect(good.migrated).toBe(true);
      expect(good.repaired).toBe(false);
      expect(good.state.rosterCache).toEqual(cache);
    }
    const bad = migrateState(
      { schemaVersion: 2, settings: { reduceMotion: false, brawlhallaId: null }, rosterCache: { fetchedAt: 'nope', legends: [{ brawlhallaId: 3, stats: { strength: 99 } }] } },
      NOW,
    );
    expect(bad.ok).toBe(true);
    if (bad.ok) {
      expect(bad.repaired).toBe(true);
      expect(bad.state.rosterCache).toBeNull();
    }
  });

  it('reports save failures instead of throwing', () => {
    const failing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    };
    expect(saveState(failing, createEmptyState(NOW))).toBe(false);
  });
});

describe('backup', () => {
  it('hashes deterministically and independent of key order', () => {
    expect(fnv1a('hello')).toBe(fnv1a('hello'));
    expect(fnv1a('hello')).toMatch(/^[0-9a-f]{8}$/);
    expect(fnv1a('hello')).not.toBe(fnv1a('hellp'));
    expect(stateChecksum({ a: 1, b: { c: 2, d: 3 } })).toBe(stateChecksum({ b: { d: 3, c: 2 }, a: 1 }));
    expect(stateChecksum({ a: 1 })).not.toBe(stateChecksum({ a: 2 }));
  });

  it('round-trips through text', () => {
    const state = sampleState();
    const backup = createBackup(state, at(24));
    expect(backup).toMatchObject({ format: BACKUP_FORMAT, backupVersion: 1, schemaVersion: 3 });
    expect(backup.app.name).toBe('SAGE FORGE');
    const restored = restoreFromText(backupToText(backup), at(25));
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.state).toEqual(state);
      expect(restored.migrated).toBe(false);
    }
  });

  it('detects a tampered backup', () => {
    const text = backupToText(createBackup(sampleState(), at(24)));
    const tampered = text.replace('TestPlayer', 'OtherPlayer');
    expect(tampered).not.toBe(text);
    const restored = restoreFromText(tampered, NOW);
    expect(restored).toMatchObject({ ok: false });
    if (!restored.ok) expect(restored.error).toMatch(/checksum mismatch/i);
  });

  it('rejects other files and newer backup versions', () => {
    expect(restoreFromText('not json', NOW)).toMatchObject({ ok: false, error: expect.stringMatching(/not valid json/i) });
    expect(verifyBackup({ format: 'something-else' })).toMatchObject({ ok: false });
    const backup = createBackup(sampleState(), at(24)) as unknown as Record<string, unknown>;
    expect(verifyBackup({ ...backup, backupVersion: 2 })).toMatchObject({ ok: false });
    expect(verifyBackup({ ...backup, checksum: 'deadbeef-0' })).toMatchObject({ ok: false });
    expect(verifyBackup(null)).toMatchObject({ ok: false });
  });

  it('refuses to restore state from a newer schema even with a valid checksum', () => {
    const backup = createBackup(sampleState(), at(24)) as unknown as Record<string, unknown>;
    const futureState = { ...(backup.state as Record<string, unknown>), schemaVersion: 99 };
    const future = { ...backup, state: futureState, checksum: stateChecksum(futureState) };
    const restored = restoreFromText(JSON.stringify(future), NOW);
    expect(restored).toMatchObject({ ok: false });
    if (!restored.ok) expect(restored.error).toContain('newer');
  });

  it('names the backup file by local date', () => {
    expect(backupFileName(at(24))).toBe('sage-forge-backup-2026-12-24.json');
  });

  function previewableState(): PersistedState {
    const nowIso = at(23).toISOString();
    return {
      ...withResults(baseState(), [
        result({ id: 'r1', drillId: 'mv-dash-lines', dimension: 'movement', at: at(23), quality: 4 }),
        result({ id: 'r2', drillId: 'mv-dash-lines', dimension: 'movement', at: at(23), quality: 3 }),
      ]),
      replayNotes: [
        {
          id: 'n1',
          title: 'Sample note',
          createdAt: nowIso,
          updatedAt: nowIso,
          legendId: null,
          mode: 'ranked-1v1',
          outcome: 'unknown',
          replayFileName: 'sample.mp4',
          tags: [],
          summary: '',
          markers: [],
          nextAction: '',
          linkedSetId: null,
        },
      ],
      reminders: [{ id: 'rm1', date: '2026-12-24', time: '18:00', label: 'Warm-up', repeat: 'none', doneAt: null }],
      events: [
        {
          id: 'e1',
          name: 'Crew battle',
          date: '2026-12-24',
          game: 'brawlhalla-1v1',
          format: '',
          placement: '',
          wins: 1,
          losses: 1,
          wentWell: '',
          toFix: '',
          nextAction: '',
          createdAt: nowIso,
        },
      ],
      goals: [{ id: 'g1', metric: 'sessions-week', target: 3, dimension: null, deadline: null, createdAt: nowIso }],
      botAttempts: [{ id: 'b1', tierId: 't1', at: nowIso, passed: true, note: '' }],
      trackedPlayers: [{ id: 'tp1', brawlhallaId: 1234567, name: 'OtherPlayer', addedAt: nowIso, snapshot: null, snapshotAt: null }],
      statsSyncs: [
        {
          id: 'sy1',
          at: nowIso,
          snapshot: {
            brawlhallaId: 7654321,
            name: 'TestPlayer',
            mode: 'ranked_1v1',
            games: 10,
            wins: 5,
            rating: 1200,
            peakRating: 1250,
            tier: 'Gold',
            region: 'US-E',
            globalRank: null,
            level: null,
            legends: [],
          },
        },
      ],
    };
  }

  it('previews a backup with export details and counts before restoring', () => {
    const text = backupToText(createBackup(previewableState(), at(24), '3.0.0-remake.7'));
    expect(previewBackup(text, NOW)).toEqual({
      ok: true,
      summary: {
        exportedAt: at(24).toISOString(),
        appVersion: '3.0.0-remake.7',
        backupVersion: 1,
        checksum: expect.stringMatching(/^[0-9a-f]{8}-\d+$/),
        schemaVersion: 3,
        migrated: false,
        warning: null,
        counts: {
          sessions: 2,
          drillResults: 2,
          assessments: 0,
          rankedSessions: 0,
          rankedSets: 0,
          replayNotes: 1,
          mediaClips: 0,
          botAttempts: 1,
          reminders: 1,
          events: 1,
          goals: 1,
          trackedPlayers: 1,
          statsSyncs: 1,
        },
      },
    });
  });

  it('previews the same errors a restore would hit', () => {
    const text = backupToText(createBackup(previewableState(), at(24)));
    const tampered = text.replace('Sample note', 'Edited note');
    expect(tampered).not.toBe(text);
    expect(previewBackup(tampered, NOW)).toMatchObject({ ok: false, error: expect.stringMatching(/checksum mismatch/i) });
    expect(previewBackup('not json', NOW)).toMatchObject({ ok: false, error: expect.stringMatching(/not valid json/i) });
    const backup = createBackup(previewableState(), at(24)) as unknown as Record<string, unknown>;
    expect(previewBackup(JSON.stringify({ ...backup, backupVersion: 2 }), NOW)).toMatchObject({ ok: false });
    const futureState = { ...(backup.state as Record<string, unknown>), schemaVersion: 99 };
    expect(previewBackup(JSON.stringify({ ...backup, state: futureState, checksum: stateChecksum(futureState) }), NOW)).toMatchObject({ ok: false });
  });

  it('previews an older-schema backup as migrated, with the schema it was written in', () => {
    const legacy = { schemaVersion: 1, sessions: [], replayNotes: [], settings: { reduceMotion: true } };
    const text = JSON.stringify({
      format: BACKUP_FORMAT,
      backupVersion: 1,
      schemaVersion: 1,
      app: { name: 'SAGE FORGE', version: '3.0.0-remake.1' },
      exportedAt: at(20).toISOString(),
      checksum: stateChecksum(legacy),
      state: legacy,
    });
    const preview = previewBackup(text, NOW);
    expect(preview.ok).toBe(true);
    if (preview.ok) {
      expect(preview.summary.schemaVersion).toBe(1);
      expect(preview.summary.migrated).toBe(true);
      expect(preview.summary.warning).toBeNull();
      expect(preview.summary.counts.sessions).toBe(0);
    }
  });

  it('previews a backup that carries no export details', () => {
    const state = sampleState();
    const envelope = { format: BACKUP_FORMAT, backupVersion: 1, schemaVersion: 3, checksum: stateChecksum(state), state };
    const preview = previewBackup(JSON.stringify(envelope), NOW);
    expect(preview.ok).toBe(true);
    if (preview.ok) {
      expect(preview.summary.exportedAt).toBeNull();
      expect(preview.summary.appVersion).toBeNull();
      expect(preview.summary.schemaVersion).toBe(3);
      expect(preview.summary.counts.sessions).toBe(1);
      expect(preview.summary.counts.drillResults).toBe(1);
    }
  });

  describe('stored size and clearing one section', () => {
    function fullState(): PersistedState {
      const nowIso = at(23).toISOString();
      return {
        ...previewableState(),
        assessments: [
          {
            id: 'a1',
            takenAt: nowIso,
            answers: { q1: 3 },
            scores: { movement: 3, recovery: 3, neutral: 3, composure: 3, review: 3, consistency: 3 },
            priority: 'movement',
            runnerUp: 'neutral',
            order: ['movement', 'neutral', 'recovery', 'composure', 'review', 'consistency'],
            focusNote: '',
          },
        ],
        rankedSessions: [
          {
            id: 'rs1',
            startedAt: nowIso,
            endedAt: null,
            mode: 'ranked-1v1',
            intention: 'Play patient',
            rule: { maxSets: 5, maxConsecutiveLosses: 2, maxMinutes: 45 },
            endedReason: null,
          },
        ],
        rankedSets: [
          {
            id: 'set1',
            sessionId: 'rs1',
            playedAt: nowIso,
            result: 'win',
            legendId: null,
            opponentLegendId: null,
            opponentTag: 'Opponent',
            scoreLine: '3-1',
            tilt: 4,
            note: '',
          },
        ],
        leaderboardSnapshots: [{ id: '1v1', bracket: '1v1', fetchedAt: nowIso, entries: [] }],
        mediaClips: [
          {
            id: 'clip1',
            fileName: 'match.mp4',
            formatLabel: 'MP4 / MOV video',
            signatureId: 'mp4',
            container: 'ISO-BMFF',
            extension: 'mp4',
            sizeBytes: 1024,
            width: 1280,
            height: 720,
            durationSeconds: 5,
            codec: null,
            fps: null,
            probeNotes: [],
            extMismatch: null,
            importedAt: nowIso,
            lastOpenedAt: nowIso,
          },
        ],
        planPins: [{ id: 'pin1', date: '2026-12-24', drillId: 'mv-dash-lines', repeat: 'mwf', createdAt: nowIso }],
        planSkips: [{ id: 'skip1', date: '2026-12-24', drillId: 'mv-dash-lines', movedTo: null, createdAt: nowIso }],
        restDays: ['2026-12-24'],
        sessionTemplates: [{ id: 'tpl1', name: 'Short', drillIds: ['mv-dash-lines'], createdAt: nowIso }],
        preRankedChecklists: [{ date: '2026-12-24', items: { warmup: true, 'stopping-rule': true, water: false } }],
        scrims: [{ id: 's1', at: nowIso, opponent: 'Crew', score: '2-1', note: '' }],
        seasonArchives: [{ id: 'sa1', label: 'Season', archivedAt: nowIso, rankedSets: 1, wins: 1, losses: 0, lastRating: null }],
      };
    }

    const SECTION_KEYS: Record<ClearableSection, readonly (keyof PersistedState)[]> = {
      training: ['sessions', 'planPins', 'planSkips', 'restDays', 'sessionTemplates'],
      assessments: ['assessments'],
      ranked: ['rankedSessions', 'rankedSets', 'preRankedChecklists'],
      'replay-notes': ['replayNotes'],
      'my-clips': ['mediaClips'],
      'bot-attempts': ['botAttempts'],
      reminders: ['reminders'],
      events: ['events'],
      goals: ['goals'],
      tracker: ['trackedPlayers', 'leaderboardSnapshots'],
      scrims: ['scrims'],
      'season-archives': ['seasonArchives'],
    };

    it('measures the saved JSON in UTF-8 bytes', () => {
      const empty = createEmptyState(NOW);
      const sample = sampleState();
      expect(storageBytes(empty)).toBeGreaterThan(100);
      expect(storageBytes(sample)).toBeGreaterThan(storageBytes(empty));
      // ASCII-only state: byte count equals the saved text length.
      const store = createMemoryStore();
      saveState(store, sample);
      expect(storageBytes(sample)).toBe(store.getItem(STORAGE_KEY)!.length);
      // Non-ASCII characters count as the bytes they take, not as characters.
      const tag = (value: string): PersistedState => ({ ...empty, profile: { ...sample.profile!, tag: value } });
      expect(storageBytes(tag('Bödvar'))).toBe(storageBytes(tag('Bodvar')) + 1);
      const emoji = storageBytes(tag('Bodvar🙂')) - storageBytes(tag('Bodvar'));
      expect(emoji).toBe(4);
    });

    it('has a label for every clearable section and only clears the chosen one', () => {
      const full = fullState();
      const before = JSON.parse(JSON.stringify(full)) as PersistedState;
      expect(Object.keys(CLEAR_SECTION_LABELS).sort()).toEqual([...CLEAR_SECTIONS].sort());

      for (const section of CLEAR_SECTIONS) {
        for (const key of SECTION_KEYS[section]) {
          expect((full[key] as unknown[]).length, `${section}.${String(key)} should start populated`).toBeGreaterThan(0);
        }
        const cleared = clearSection(full, section);
        for (const key of SECTION_KEYS[section]) expect(cleared[key]).toEqual([]);
        const emptied = new Set<string>(SECTION_KEYS[section]);
        for (const [key, value] of Object.entries(full)) {
          if (emptied.has(key)) continue;
          expect(cleared[key as keyof PersistedState], `clearSection(${section}) touched ${key}`).toEqual(value);
        }
        expect(cleared.profile).toBe(full.profile);
        expect(cleared.settings).toBe(full.settings);
        expect(cleared.statsSyncs).toBe(full.statsSyncs);
        expect(cleared.updatedAt).toBe(full.updatedAt);
      }
      expect(full).toEqual(before);
    });
  });
});
