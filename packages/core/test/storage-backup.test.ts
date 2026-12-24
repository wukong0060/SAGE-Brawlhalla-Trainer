import { describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT,
  STORAGE_KEY,
  backupFileName,
  backupToText,
  createBackup,
  createEmptyState,
  createMemoryStore,
  fnv1a,
  loadState,
  migrateState,
  restoreFromText,
  saveState,
  stateChecksum,
  verifyBackup,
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
    settings: { reduceMotion: true, brawlhallaId: null, theme: 'noir' },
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
      expect(outcome.state.settings).toEqual({ reduceMotion: false, brawlhallaId: null, theme: 'midnight' });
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
    const backup = backupToText(createBackup({ ...baseState(), settings: { reduceMotion: false, brawlhallaId: null, theme: 'noir' } }, NOW));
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
});
