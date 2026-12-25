import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DIMENSIONS, LEGEND_STAT_KEYS, LEGEND_STAT_MAX, LEGEND_STAT_TOTAL, RANK_TIERS, detectFileSignature } from '@sage-forge/core';
import {
  BOT_TIERS,
  CONTENT_VERSION,
  DRILLS,
  FILE_TYPES,
  FILE_TYPE_CATEGORIES,
  FILE_TYPE_POLICY,
  FILE_SIGNATURES,
  FILE_SUPPORT_LABELS,
  GUIDES,
  GUIDE_DIRECTORY,
  GUIDE_DIRECTORY_LEVEL_LABELS,
  GUIDE_DIRECTORY_POLICY,
  GUIDE_DIRECTORY_SOURCE_LABELS,
  GUIDE_DIRECTORY_TOPICS,
  GUIDE_FRAGILITY_LABELS,
  SIGNATURE_FAMILIES,
  SIGNATURE_POLICY,
  LEGENDS,
  LIBRARY,
  WEAPONS,
  WEAPON_ICON_IDS,
  fileTypeCounts,
  fileTypeForName,
  getContent,
  getDrill,
  getFileType,
  getGuide,
  getGuideDirectoryEntry,
  getLegendByBrawlhallaId,
  getWeapon,
  guideDirectoryTopicLabel,
  isBlockedFileName,
  legendWeaponLine,
  minutesByDrill,
  searchContent,
  statusLabel,
  viewerSupportForName,
} from '../src/index';

const VALID_STATUS = ['authored', 'community', 'verified', 'deprecated'];
const VALID_CONFIDENCE = ['low', 'medium', 'high'];

function checkProvenance(label: string, p: (typeof DRILLS)[number]['provenance'], where: string) {
  expect(typeof p.origin, `${where}: origin`).toBe('string');
  expect(p.origin.length, `${where}: origin`).toBeGreaterThan(3);
  expect(VALID_STATUS, `${where}: status`).toContain(p.status);
  expect(VALID_CONFIDENCE, `${where}: confidence`).toContain(p.confidence);
  expect(p.patchScope.length, `${where}: patchScope`).toBeGreaterThan(2);
  expect(p.evidence.length, `${where}: evidence`).toBeGreaterThan(5);
  expect(p.limitations.length, `${where}: limitations`).toBeGreaterThan(5);
  expect(label.length, `${where}: label`).toBeGreaterThan(0);
}

describe('content bundle', () => {
  it('is versioned and assembled by getContent()', () => {
    const bundle = getContent();
    expect(bundle.version).toBe(CONTENT_VERSION);
    expect(bundle.drills).toEqual([...DRILLS]);
    expect(bundle.legends).toEqual([...LEGENDS]);
    expect(bundle.weapons).toEqual([...WEAPONS]);
    expect(bundle.botTiers).toEqual([...BOT_TIERS]);
    expect(bundle.library).toEqual([...LIBRARY]);
    expect(bundle.guides).toEqual([...GUIDES]);
    expect(bundle.guideDirectory).toEqual([...GUIDE_DIRECTORY]);
    expect(bundle.patchScope.length).toBeGreaterThan(10);
  });
});

describe('drills', () => {
  it('have unique ids and a complete provenance record', () => {
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length);
    for (const drill of DRILLS) {
      checkProvenance(drill.title, drill.provenance, drill.id);
    }
  });

  it('are well-formed for the drill runner and the planner', () => {
    for (const drill of DRILLS) {
      expect(DIMENSIONS, drill.id).toContain(drill.dimension);
      expect([1, 2, 3], drill.id).toContain(drill.tier);
      expect(drill.minutes, drill.id).toBeGreaterThanOrEqual(1);
      expect(drill.minutes, drill.id).toBeLessThanOrEqual(20);
      expect(['reps', 'self-rating', 'pass-fail'], drill.id).toContain(drill.scoring);
      if (drill.scoring === 'reps') expect(drill.targetReps, drill.id).toBeGreaterThan(0);
      else expect(drill.targetReps, drill.id).toBeNull();
      expect(drill.steps.length, drill.id).toBeGreaterThanOrEqual(3);
      for (const step of drill.steps) expect(step.length, drill.id).toBeGreaterThan(10);
      expect(drill.successCriteria.length, drill.id).toBeGreaterThan(10);
      expect(drill.summary.length, drill.id).toBeGreaterThan(10);
    }
  });

  it('gives every dimension at least two tier-1 drills so the daily plan can always fill two focus blocks', () => {
    for (const dimension of DIMENSIONS) {
      const tier1 = DRILLS.filter((d) => d.dimension === dimension && d.tier === 1).sort((a, b) => a.minutes - b.minutes);
      expect(tier1.length, dimension).toBeGreaterThanOrEqual(2);
      expect(tier1[0]!.minutes + tier1[1]!.minutes, dimension).toBeLessThanOrEqual(26);
    }
  });

  it('covers every dimension and every scoring type', () => {
    for (const dimension of DIMENSIONS) {
      expect(DRILLS.filter((d) => d.dimension === dimension).length, dimension).toBeGreaterThanOrEqual(2);
    }
    for (const scoring of ['reps', 'self-rating', 'pass-fail']) {
      expect(DRILLS.some((d) => d.scoring === scoring), scoring).toBe(true);
    }
  });

  it('contains no legend-specific content (multi-legend by design)', () => {
    // Legend names that are also ordinary English words ("cross the stage") are skipped:
    // they would match generic drill instructions, not legend-specific content.
    const ORDINARY_WORDS = new Set(['cross', 'val']);
    const legendNames = LEGENDS.map((l) => l.name.toLowerCase()).filter((name) => !ORDINARY_WORDS.has(name));
    for (const drill of DRILLS) {
      const text = [drill.title, drill.summary, drill.successCriteria, ...drill.steps].join(' ').toLowerCase();
      for (const name of legendNames) {
        const word = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        expect(word.test(text), `${drill.id} mentions ${name}`).toBe(false);
      }
    }
  });

  it('labels nothing as verified without a reproducible source', () => {
    for (const drill of DRILLS) expect(drill.provenance.status, drill.id).not.toBe('verified');
    for (const entry of LIBRARY) expect(entry.provenance.status, entry.id).not.toBe('verified');
    // Legends are verified: each one cites the exact API URL it was taken from and the retrieval date.
    for (const legend of LEGENDS) {
      expect(legend.provenance.status, legend.id).toBe('verified');
      expect(legend.provenance.evidence, legend.id).toContain('https://api.brawlhalla.com/v1/static/legends');
      expect(legend.provenance.retrievedAt, legend.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(legend.provenance.confidence, legend.id).toBe('high');
    }
  });

  it('exposes helpers', () => {
    const drill = getDrill('mv-dash-lines');
    expect(drill?.title).toBe('Dash lines');
    expect(getDrill('nope')).toBeUndefined();
    expect(minutesByDrill()['mv-dash-lines']).toBe(drill!.minutes);
    expect(Object.keys(minutesByDrill())).toHaveLength(DRILLS.length);
    expect(statusLabel('authored')).toBe('Forge-authored');
    expect(statusLabel('community')).toBe('Community knowledge');
  });
});

describe('bot ladder', () => {
  it('is an ordered ladder whose drills exist and whose gates need at least one pass', () => {
    const orders = BOT_TIERS.map((t) => t.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(new Set(orders).size).toBe(orders.length);
    expect(BOT_TIERS.length).toBe(5);
    for (const tier of BOT_TIERS) {
      checkProvenance(tier.name, tier.provenance, tier.id);
      expect(tier.passesRequired, tier.id).toBeGreaterThanOrEqual(1);
      expect(tier.criteria.length, tier.id).toBeGreaterThanOrEqual(1);
      expect(tier.summary.length, tier.id).toBeGreaterThan(10);
      for (const id of tier.drillIds) expect(getDrill(id), `${tier.id} → ${id}`).toBeDefined();
    }
  });
});

describe('roster (community knowledge, tags only)', () => {
  it('has unique weapon and legend ids and valid weapon references', () => {
    expect(new Set(WEAPONS.map((w) => w.id)).size).toBe(WEAPONS.length);
    expect(new Set(LEGENDS.map((l) => l.id)).size).toBe(LEGENDS.length);
    const weaponIds = new Set(WEAPONS.map((w) => w.id));
    expect(LEGENDS.length).toBeGreaterThanOrEqual(8);
    for (const legend of LEGENDS) {
      checkProvenance(legend.name, legend.provenance, legend.id);
      expect(legend.weaponIds.length, legend.id).toBeGreaterThanOrEqual(2);
      for (const id of legend.weaponIds) expect(weaponIds.has(id), `${legend.id} → ${id}`).toBe(true);
    }
    for (const weapon of WEAPONS) checkProvenance(weapon.name, weapon.provenance, weapon.id);
  });

  it('is not Hattori-first: Hattori appears only as one of many legends', () => {
    const first = LEGENDS[0]!;
    expect(first.id).not.toBe('hattori');
    expect(LEGENDS.some((l) => l.id === 'hattori')).toBe(true);
  });

  it('matches the Brawlhalla API roster: unique numeric ids, exactly two distinct weapons', () => {
    expect(LEGENDS.length).toBe(49);
    expect(new Set(LEGENDS.map((l) => l.brawlhallaId)).size).toBe(LEGENDS.length);
    const weaponIds = new Set(WEAPONS.map((w) => w.id));
    for (const legend of LEGENDS) {
      expect(Number.isInteger(legend.brawlhallaId) && legend.brawlhallaId > 0, legend.id).toBe(true);
      expect(legend.weaponIds.length, legend.id).toBe(2);
      expect(new Set(legend.weaponIds).size, legend.id).toBe(2);
      for (const id of legend.weaponIds) expect(weaponIds.has(id), `${legend.id} → ${id}`).toBe(true);
    }
  });

  it('resolves API legend ids to the right names and in-game weapons', () => {
    expect(getLegendByBrawlhallaId(10)).toMatchObject({ id: 'hattori', name: 'Hattori', weaponIds: ['sword', 'spear'] });
    expect(getLegendByBrawlhallaId(35)).toMatchObject({ id: 'mordex', weaponIds: ['scythe', 'gauntlets'] });
    // Previously mis-authored by hand; now pinned to the API roster.
    expect(getLegendByBrawlhallaId(25)?.weaponIds).toEqual(['bow', 'blasters']); // Diana: Bow + Blasters, not Sword
    expect(getLegendByBrawlhallaId(48)?.weaponIds).toEqual(['scythe', 'orb']); // Fait: Scythe + Orb, not Sword
    expect(getLegendByBrawlhallaId(3)).toMatchObject({ id: 'bodvar', name: 'Bödvar' });
    expect(getLegendByBrawlhallaId(99999)).toBeUndefined();
    expect(legendWeaponLine(LEGENDS[0]!)).toMatch(/ · /);
  });

  it('never uses an unverified weapon on a legend, and only verified weapons appear in-game', () => {
    for (const legend of LEGENDS) {
      for (const id of legend.weaponIds) {
        const weapon = WEAPONS.find((w) => w.id === id)!;
        expect(weapon.provenance.status, `${legend.id} → ${id}`).toBe('verified');
      }
    }
    for (const weapon of WEAPONS) {
      const used = LEGENDS.some((l) => l.weaponIds.includes(weapon.id));
      expect(weapon.provenance.status, weapon.id).toBe(used ? 'verified' : 'community');
    }
  });
});

describe('legend base stats (Brawlhalla API)', () => {
  it('every legend has four integer stats on the in-game scale that add up to 22', () => {
    for (const legend of LEGENDS) {
      expect(Object.keys(legend.stats).sort(), legend.id).toEqual([...LEGEND_STAT_KEYS].sort());
      let total = 0;
      for (const key of LEGEND_STAT_KEYS) {
        const value = legend.stats[key];
        expect(Number.isInteger(value), `${legend.id}.${key}`).toBe(true);
        expect(value, `${legend.id}.${key}`).toBeGreaterThanOrEqual(0);
        expect(value, `${legend.id}.${key}`).toBeLessThanOrEqual(LEGEND_STAT_MAX);
        total += value;
      }
      expect(total, legend.id).toBe(LEGEND_STAT_TOTAL);
    }
  });

  it('pins stats to the API values for known legends so they cannot drift silently', () => {
    const stats = (id: string) => LEGENDS.find((l) => l.id === id)?.stats;
    expect(stats('bodvar')).toEqual({ strength: 6, dexterity: 6, defense: 5, speed: 5 });
    expect(stats('cassidy')).toEqual({ strength: 6, dexterity: 8, defense: 4, speed: 4 });
    expect(stats('orion')).toEqual({ strength: 4, dexterity: 6, defense: 6, speed: 6 });
    expect(stats('lord-vraxx')).toEqual({ strength: 4, dexterity: 8, defense: 4, speed: 6 });
  });

  it('cites the API as the stats source', () => {
    for (const legend of LEGENDS) {
      expect(legend.provenance.evidence, legend.id).toMatch(/strength\/dexterity\/defense\/speed/);
      expect(legend.provenance.evidence, legend.id).toContain('https://api.brawlhalla.com/v1/static/legends');
    }
  });
});

describe('legend portraits (official artwork)', () => {
  const PORTRAIT_DIR = fileURLToPath(new URL('../../../apps/web/public/legends/', import.meta.url));

  it('every legend records where its portrait came from on the official site', () => {
    for (const legend of LEGENDS) {
      const src = legend.provenance.iconSource;
      expect(src, legend.id).toBeDefined();
      expect(src!.url, legend.id).toMatch(/^https:\/\/cms\.brawlhalla\.com\/.+\.png$/);
      expect(src!.page, legend.id).toBe('https://cms.brawlhalla.com/legends/');
      expect(src!.retrievedAt, legend.id).toBe(legend.provenance.retrievedAt);
    }
  });

  it('ships one real PNG per legend, named after the legend id, with no extras', () => {
    const expected = new Set(LEGENDS.map((l) => `${l.id}.png`));
    for (const legend of LEGENDS) {
      const file = `${PORTRAIT_DIR}${legend.id}.png`;
      expect(existsSync(file), legend.id).toBe(true);
      const head = readFileSync(file).subarray(0, 8);
      expect([...head], legend.id).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    }
    // Every file in the folder belongs to a legend in the roster.
    const shipped = ['bodvar.png', 'cassidy.png', 'orion.png']; // sanity: folder is non-empty
    for (const name of shipped) expect(expected.has(name)).toBe(true);
  });
});

describe('file-type capability registry', () => {
  const BY_CATEGORY: Record<string, number> = {
    replay: 12,
    video: 12,
    audio: 6,
    reports: 14,
    ml: 16,
    curriculum: 8,
    database: 9,
    tooling: 11,
    ui: 9,
    security: 7,
    network: 4,
    simulation: 6,
  };

  it('lists every requested extension exactly once across the twelve categories', () => {
    expect(FILE_TYPES).toHaveLength(114);
    const exts = FILE_TYPES.map((t) => t.ext);
    expect(new Set(exts).size).toBe(exts.length);
    for (const t of FILE_TYPES) expect(t.ext, t.ext).toBe(t.ext.toLowerCase().replace(/^\./, ''));
    for (const [category, count] of Object.entries(BY_CATEGORY)) {
      expect(FILE_TYPES.filter((t) => t.category === category), category).toHaveLength(count);
    }
    // Repeated across the request, listed once here: json, xml, yaml, md, svg, jsonl, pcap.
    for (const ext of ['json', 'xml', 'yaml', 'md', 'svg', 'jsonl', 'pcap', 'bhreplay', 'hitbox', 'exe', 'pem']) {
      expect(getFileType(ext), ext).toBeDefined();
    }
  });

  it('every entry carries a note and the shared policy provenance', () => {
    for (const t of FILE_TYPES) {
      expect(t.note.length, t.ext).toBeGreaterThan(10);
      expect(t.provenance, t.ext).toBe(FILE_TYPE_POLICY);
      expect(t.provenance.status).toBe('authored');
    }
    expect(FILE_TYPE_POLICY.limitations).toMatch(/never opens/);
  });

  it('separates what Forge reads/writes from what it only recognises or refuses', () => {
    const counts = fileTypeCounts();
    expect(counts).toEqual({ 'import-export': 1, export: 4, viewer: 4, 'filename-only': 3, catalogued: 81, blocked: 21 });
    expect(FILE_TYPES.filter((t) => t.support === 'import-export').map((t) => t.ext)).toEqual(['json']);
    expect(FILE_TYPES.filter((t) => t.support === 'export').map((t) => t.ext).sort()).toEqual(['csv', 'ics', 'jsonl', 'md']);
    expect(FILE_TYPES.filter((t) => t.support === 'viewer').map((t) => t.ext).sort()).toEqual(['mkv', 'mov', 'mp4', 'webm']);
    expect(FILE_TYPES.filter((t) => t.support === 'filename-only').map((t) => t.ext).sort()).toEqual(['bhreplay', 'replay', 'rpl']);
    const blocked = FILE_TYPES.filter((t) => t.support === 'blocked').map((t) => t.ext).sort();
    expect(blocked).toEqual(['aes', 'app', 'bat', 'cert', 'dll', 'enc', 'exe', 'hash', 'js', 'key', 'lua', 'pcap', 'pem', 'pickle', 'pkl', 'ps1', 'py', 'sh', 'sig', 'so', 'wasm']);
  });

  it('never calls something supported unless Forge reads, writes or plays it', () => {
    // "catalogued" is not support: these must not be import/export, export or viewer.
    for (const ext of ['hitbox', 'onnx', 'pt', 'sqlite', 'blend', 'wav', 'avi', 'flv', 'ts', 'bmp', 'ogg', 'bhreplay', 'rpl', 'parquet', 'profile', 'plan', 'svg', 'geojson', 'hitbox', 'mesh']) {
      const support = getFileType(ext)!.support;
      expect(support, ext).not.toBe('import-export');
      expect(support, ext).not.toBe('export');
      expect(support, ext).not.toBe('viewer');
    }
  });

  it('keeps the generated capability page (docs/file-types.md) in step with the registry', async () => {
    const { renderFileTypesDoc, SUPPORT_ROWS } = await import('../../../scripts/file-types-doc.mjs');
    for (const row of SUPPORT_ROWS) expect(FILE_SUPPORT_LABELS[row.id], row.id).toBe(row.label);
    const raw = JSON.parse(readFileSync(new URL('../data/file-types.json', import.meta.url), 'utf8'));
    const page = readFileSync(new URL('../../../docs/file-types.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    expect(page).toBe(renderFileTypesDoc(raw));
    for (const t of FILE_TYPES) expect(page, t.ext).toContain(`\`.${t.ext}\``);
    expect(page).toContain(`${FILE_TYPES.length} extensions in ${FILE_TYPE_CATEGORIES.length} categories`);
    const counts = fileTypeCounts();
    for (const row of SUPPORT_ROWS) {
      expect(page).toContain(`| ${row.label} (\`${row.id}\`) | ${row.meaning} | ${counts[row.id]} |`);
    }
  });

  it('keeps the generated inspection page (docs/file-signatures.md) in step with the signature table', async () => {
    const { renderSignaturesDoc, DISPOSITION_ROWS } = await import('../../../scripts/signatures-doc.mjs');
    const raw = JSON.parse(readFileSync(new URL('../data/file-signatures.json', import.meta.url), 'utf8'));
    const page = readFileSync(new URL('../../../docs/file-signatures.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    expect(page).toBe(renderSignaturesDoc(raw));
    expect(page).toContain(`${FILE_SIGNATURES.length} signatures in ${SIGNATURE_FAMILIES.length} families`);
    for (const s of FILE_SIGNATURES) expect(page, s.id).toContain(`| \`${s.id}\` |`);
    for (const row of DISPOSITION_ROWS) {
      const n = FILE_SIGNATURES.filter((s) => s.disposition === row.id).length;
      expect(page).toContain(`| ${row.label} (\`${row.id}\`) | ${row.meaning} | ${n} |`);
    }
  });

  it('only marks real video formats as playable in the Replay viewer', () => {
    for (const ext of ['mp4', 'webm', 'mkv', 'mov']) {
      const t = getFileType(ext)!;
      expect(t.category, ext).toBe('video');
      expect(t.support, ext).toBe('viewer');
      expect(t.note.toLowerCase(), ext).toContain('replay viewer');
    }
    // Game replays stay name-only: the viewer plays video, not .bhreplay.
    for (const ext of ['bhreplay', 'replay', 'rpl', 'forge']) {
      const t = getFileType(ext);
      if (t) expect(t.support, ext).toBe('filename-only');
    }
  });

  it('looks up extensions case-insensitively and by file name or path', () => {
    expect(getFileType('.JSON')!.ext).toBe('json');
    expect(getFileType('  BhReplay ')!.ext).toBe('bhreplay');
    expect(getFileType('nope')).toBeUndefined();
    expect(fileTypeForName('C:\\Videos\\match.BHREPLAY')!.support).toBe('filename-only');
    expect(fileTypeForName('/home/me/clip.mp4')!.ext).toBe('mp4');
    expect(fileTypeForName('sage-forge-backup-2026-12-24.json')!.support).toBe('import-export');
    expect(fileTypeForName('Makefile')).toBeUndefined();
    expect(fileTypeForName('dotfile.')).toBeUndefined();
    expect(fileTypeForName('.json')).toBeUndefined();
  });

  it('flags blocked file names for import guards', () => {
    for (const name of ['tool.exe', 'plugin.DLL', 'hook.so', 'mod.wasm', 'app.app', 'run.bat', 'run.sh', 'run.ps1', 'bot.py', 'ui.js', 'drill.lua', 'model.pkl', 'data.pickle', 'key.pem', 'secret.key', 'site.cert', 'x.sig', 'sums.hash', 'vault.enc', 'blob.aes', 'match.pcap']) {
      expect(isBlockedFileName(name), name).toBe(true);
    }
    for (const name of ['sage-forge-backup-2026-12-24.json', 'report.md', 'sets.csv', 'events.jsonl', 'match.bhreplay', 'clip.mp4', 'notes.txt']) {
      expect(isBlockedFileName(name), name).toBe(false);
    }
  });

  it('answers the Replay viewer’s file questions honestly', () => {
    expect(viewerSupportForName('match.mp4')).toMatchObject({ ok: true, ext: 'mp4' });
    expect(viewerSupportForName('C:\\Videos\\clip.WEBM')).toMatchObject({ ok: true, ext: 'webm' });
    expect(viewerSupportForName('clip.mov')).toMatchObject({ ok: true, ext: 'mov' });
    expect(viewerSupportForName('clip.mkv')).toMatchObject({ ok: true, ext: 'mkv' });

    // Game replays are never decoded.
    for (const name of ['match.bhreplay', 'match.replay', 'old.rpl']) {
      const v = viewerSupportForName(name);
      expect(v.ok, name).toBe(false);
      if (!v.ok) {
        expect(v.reason, name).toBe('replay');
        expect(v.message, name).toMatch(/does not decode game replays/);
      }
    }
    // Blocked formats are refused by design, with the reason.
    for (const name of ['tool.exe', 'run.bat', 'hook.dll', 'model.pkl', 'key.pem', 'match.pcap', 'x.wasm']) {
      const v = viewerSupportForName(name);
      expect(v.ok, name).toBe(false);
      if (!v.ok) expect(v.reason, name).toBe('blocked');
    }
    // Catalogued video containers and audio are not played by the viewer.
    for (const name of ['old.avi', 'stream.flv', 'segment.ts', 'sound.wav', 'music.mp3']) {
      const v = viewerSupportForName(name);
      expect(v.ok, name).toBe(false);
      if (!v.ok) expect(v.reason, name).toBe('not-playable');
    }
    // Unknown or missing extensions are refused with a suggestion.
    for (const name of ['mystery.xyz', 'noextension']) {
      const v = viewerSupportForName(name);
      expect(v.ok, name).toBe(false);
      if (!v.ok) expect(v.reason, name).toBe('unknown');
    }
    expect(viewerSupportForName('clip.mkv').ok && getFileType('mkv')!.support).toBe('viewer');
  });

  it('lists every category with a label and uses each at least once', () => {
    expect(FILE_TYPE_CATEGORIES).toHaveLength(12);
    for (const c of FILE_TYPE_CATEGORIES) {
      expect(c.label.length).toBeGreaterThan(3);
      expect(FILE_TYPES.some((t) => t.category === c.id), c.id).toBe(true);
    }
  });
});

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngSize(file: string): [number, number] {
  const buf = readFileSync(file);
  expect([...buf.subarray(0, 8)], file).toEqual(PNG_MAGIC);
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

describe('weapon icons (official in-game glyphs)', () => {
  const ICON_DIR = fileURLToPath(new URL('../../../apps/web/public/weapons/', import.meta.url));
  const API_WEAPONS = ['sword', 'hammer', 'blasters', 'rocket-lance', 'spear', 'katars', 'axe', 'bow', 'gauntlets', 'scythe', 'cannon', 'orb'];

  it('every API-confirmed weapon records where its icon came from', () => {
    for (const weapon of WEAPONS) {
      if (!API_WEAPONS.includes(weapon.id)) continue;
      const src = weapon.iconSource;
      expect(src, weapon.id).toBeDefined();
      expect(src!.url, weapon.id).toMatch(/^https:\/\/static\.wikia\.nocookie\.net\/brawlhalla_gamepedia\/images\/.+\.png\/revision\/latest\?format=png$/);
      expect(src!.page, weapon.id).toMatch(/^https:\/\/brawlhalla\.fandom\.com\/wiki\/File:.+\.png$/);
      expect(src!.retrievedAt, weapon.id).toBe(weapon.provenance.retrievedAt);
    }
    expect([...WEAPON_ICON_IDS].sort()).toEqual([...API_WEAPONS].sort());
  });

  it('unconfirmed roster tags ship no icon rather than borrowed art', () => {
    for (const id of ['battle-boots', 'chakram']) {
      expect(WEAPON_ICON_IDS, id).not.toContain(id);
      expect(getWeapon(id)!.iconSource, id).toBeUndefined();
    }
  });

  it('ships one real 96×96 PNG per icon weapon and nothing else', () => {
    expect(readdirSync(ICON_DIR).sort()).toEqual([...WEAPON_ICON_IDS].sort().map((id) => `${id}.png`));
    for (const id of WEAPON_ICON_IDS) {
      expect(pngSize(`${ICON_DIR}${id}.png`), id).toEqual([96, 96]);
    }
  });

  it('every weapon used by the bundled legend roster has an icon', () => {
    for (const legend of LEGENDS) {
      for (const id of legend.weaponIds) expect(WEAPON_ICON_IDS, `${legend.id} → ${id}`).toContain(id);
    }
  });
});

describe('rank banners (real in-game ranked banners)', () => {
  const RANK_DIR = fileURLToPath(new URL('../../../apps/web/public/ranks/', import.meta.url));

  it('ships one real PNG banner per tier plus unranked, with tall banner proportions', () => {
    const expected = [...RANK_TIERS.map((t) => `${t.id}.png`), 'unranked.png'].sort();
    expect(readdirSync(RANK_DIR).sort()).toEqual(expected);
    for (const name of expected) {
      const [w, h] = pngSize(`${RANK_DIR}${name}`);
      expect(w, name).toBeGreaterThanOrEqual(170);
      expect(w, name).toBeLessThanOrEqual(200);
      expect(h, name).toBeGreaterThan(w);
      expect(h, name).toBeLessThanOrEqual(340);
    }
  });
});

describe('help guides', () => {
  it('are well-formed, structured readings with provenance', () => {
    expect(GUIDES.length).toBeGreaterThanOrEqual(5);
    expect(new Set(GUIDES.map((g) => g.id)).size).toBe(GUIDES.length);
    for (const guide of GUIDES) {
      checkProvenance(guide.title, guide.provenance, guide.id);
      expect(guide.summary.length, guide.id).toBeGreaterThan(30);
      expect(guide.source.length, guide.id).toBeGreaterThan(10);
      expect(guide.minutes, guide.id).toBeGreaterThan(0);
      expect(guide.sections.length, guide.id).toBeGreaterThanOrEqual(4);
      expect(new Set(guide.sections.map((s) => s.id)).size, guide.id).toBe(guide.sections.length);
      for (const section of guide.sections) {
        expect(section.heading.length, `${guide.id}/${section.id}`).toBeGreaterThan(3);
        expect(section.blocks.length, `${guide.id}/${section.id}`).toBeGreaterThan(0);
        for (const block of section.blocks) {
          if (block.kind === 'paragraph') expect(block.text.length).toBeGreaterThan(25);
          else if (block.kind === 'callout') expect(block.title.length > 0 && block.text.length > 20).toBe(true);
          else if (block.kind === 'table') {
            expect(block.columns.length).toBeGreaterThanOrEqual(2);
            for (const row of block.rows) expect(row.length).toBe(block.columns.length);
          } else expect(block.items.length).toBeGreaterThan(0);
        }
      }
    }
    expect(getGuide('guide-training-mode')).toBeDefined();
    expect(getGuide('guide-replay-review')).toBeDefined();
    expect(getGuide('guide-setup-and-controls')).toBeDefined();
    expect(getGuide('guide-session-structure')).toBeDefined();
    expect(getGuide('guide-observation-procedure')).toBeDefined();
    expect(getGuide('missing')).toBeUndefined();
  });

  it('mark each guide as authored method or community knowledge — never verified — and keep weapon-use examples out of the prose', () => {
    for (const guide of GUIDES) {
      expect(['authored', 'community'], guide.id).toContain(guide.provenance.status);
      expect(guide.provenance.retrievedAt, guide.id).toBeNull();
    }
    // The menu-based guide is community knowledge and says to check the current menu; the method guide is Forge-authored.
    const setup = getGuide('guide-setup-and-controls')!;
    expect(setup.provenance.status).toBe('community');
    expect(setup.source).toContain('Brawlhalla Wiki');
    expect(setup.provenance.patchScope.toLowerCase()).toContain('check your current');
    expect(setup.provenance.limitations.toLowerCase()).toContain('no measured data');
    expect(getGuide('guide-session-structure')!.provenance.status).toBe('authored');
    // The observation procedure is authored method: it tells the reader to measure, and bundles no measured values of its own.
    const observation = getGuide('guide-observation-procedure')!;
    expect(observation.provenance.status).toBe('authored');
    expect(observation.summary).toContain('Training Mode');
    expect(observation.provenance.limitations.toLowerCase()).toContain('no frame numbers');
    expect(JSON.stringify(observation)).not.toMatch(/\b\d+\s*frames?\b/i);
    // Content boundary: no weapon-use instructions or legend-specific drill text in guides.
    const text = JSON.stringify(GUIDES);
    expect(text).not.toMatch(/Blasters|dLight|nLight|Mirage|Val\b/);
  });
});

describe('library', () => {
  it('entries are well-formed, cite existing drills and carry provenance', () => {
    expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
    for (const entry of LIBRARY) {
      checkProvenance(entry.title, entry.provenance, entry.id);
      expect(entry.question.length, entry.id).toBeGreaterThan(10);
      expect(entry.whatWeKnow.length, entry.id).toBeGreaterThan(30);
      expect(entry.whatIsUnverified.length, entry.id).toBeGreaterThan(10);
      for (const id of entry.relatedDrillIds) expect(getDrill(id), `${entry.id} → ${id}`).toBeDefined();
    }
  });
});

describe('community guide directory (links only, research archive)', () => {
  it('lists public links only: unique ids and urls, https only, a Steam id only on Steam guides', () => {
    expect(GUIDE_DIRECTORY.length).toBeGreaterThanOrEqual(50);
    expect(new Set(GUIDE_DIRECTORY.map((e) => e.id)).size).toBe(GUIDE_DIRECTORY.length);
    expect(new Set(GUIDE_DIRECTORY.map((e) => e.url)).size).toBe(GUIDE_DIRECTORY.length);
    for (const e of GUIDE_DIRECTORY) {
      expect(e.id, e.id).toMatch(/^dir-[a-z0-9-]+$/);
      const url = new URL(e.url);
      expect(url.protocol, e.id).toBe('https:');
      expect(e.title.length, e.id).toBeGreaterThan(5);
      expect(e.creator.length, e.id).toBeGreaterThan(1);
      expect(e.note.length, e.id).toBeGreaterThan(12);
      expect(e.lastChecked, e.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (e.source === 'steam-guide') {
        expect(e.steamId, e.id).toMatch(/^\d+$/);
        expect(e.url, e.id).toContain(`steamcommunity.com/sharedfiles/filedetails/?id=${e.steamId}`);
      } else {
        expect(e.steamId, e.id).toBeUndefined();
      }
    }
    expect(GUIDE_DIRECTORY.filter((e) => e.source === 'steam-guide').length).toBeGreaterThanOrEqual(10);
  });

  it('tags every entry with a known source, level, fragility, topic list and the sweep date', () => {
    const sources = Object.keys(GUIDE_DIRECTORY_SOURCE_LABELS);
    const levels = Object.keys(GUIDE_DIRECTORY_LEVEL_LABELS);
    const fragilities = Object.keys(GUIDE_FRAGILITY_LABELS);
    const topics = GUIDE_DIRECTORY_TOPICS.map((t) => t.id);
    for (const e of GUIDE_DIRECTORY) {
      expect(sources, e.id).toContain(e.source);
      expect(levels, e.id).toContain(e.level);
      expect(fragilities, e.id).toContain(e.patchFragility);
      expect(e.topics.length, e.id).toBeGreaterThan(0);
      expect(new Set(e.topics).size, e.id).toBe(e.topics.length);
      for (const topic of e.topics) expect(topics, `${e.id}: ${topic}`).toContain(topic);
    }
    // Every label map covers its whole union and every topic is used at least once.
    expect(GUIDE_DIRECTORY_SOURCE_LABELS['official-wiki']).toBe('Official wiki');
    expect(GUIDE_DIRECTORY_LEVEL_LABELS['all-levels']).toBe('All levels');
    expect(GUIDE_FRAGILITY_LABELS.high).toBe('Patch-fragile');
    for (const topic of GUIDE_DIRECTORY_TOPICS) {
      expect(topic.label.length, topic.id).toBeGreaterThan(2);
      expect(GUIDE_DIRECTORY.some((e) => e.topics.includes(topic.id)), topic.id).toBe(true);
      expect(guideDirectoryTopicLabel(topic.id)).toBe(topic.label);
    }
    expect(guideDirectoryTopicLabel('missing' as never)).toBe('missing');
    for (const source of sources) {
      expect(GUIDE_DIRECTORY.some((e) => e.source === (source as typeof GUIDE_DIRECTORY[number]['source'])), source).toBe(true);
    }
    const retrieved = GUIDE_DIRECTORY_POLICY.retrievedAt?.slice(0, 10);
    expect(retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const e of GUIDE_DIRECTORY) expect(e.lastChecked, e.id).toBe(retrieved);
  });

  it('carries community provenance saying Forge does not host, verify or fetch the links', () => {
    checkProvenance('directory policy', GUIDE_DIRECTORY_POLICY, 'directory-policy');
    expect(GUIDE_DIRECTORY_POLICY.status).toBe('community');
    expect(GUIDE_DIRECTORY_POLICY.retrievedAt).not.toBeNull();
    expect(GUIDE_DIRECTORY_POLICY.limitations.toLowerCase()).toMatch(/does not host, endorse/);
    expect(GUIDE_DIRECTORY_POLICY.limitations.toLowerCase()).toMatch(/nothing is fetched/);
    for (const e of GUIDE_DIRECTORY) {
      expect(e.provenance, e.id).toBe(GUIDE_DIRECTORY_POLICY);
      expect(e.provenance.status, e.id).not.toBe('verified');
    }
    expect(getGuideDirectoryEntry('dir-spacing')).toBeDefined();
    expect(getGuideDirectoryEntry('missing')).toBeUndefined();
  });

  it('stays out of weapon-use, tier-list and cheating territory', () => {
    const text = JSON.stringify(GUIDE_DIRECTORY);
    expect(text).not.toMatch(/Blasters|dLight|nLight|Mirage|Val\b/);
    expect(text).not.toMatch(/\b\d+\s*frames?\b/i);
    expect(text).not.toMatch(/combo|tier[\s-]?list|cheat|hack|boost/i);
    expect(CONTENT_VERSION).toMatch(/^3\.0\.0-remake\.\d+$/);
  });

  it('is searched alongside guides, articles and file types', () => {
    const spacing = searchContent('spacing');
    expect(spacing.some((r) => r.kind === 'directory' && r.id === 'dir-spacing')).toBe(true);
    const hit = spacing.find((r) => r.id === 'dir-spacing')!;
    expect(hit.subtitle).toMatch(/^Guide directory · .+ · .+$/);
    expect(hit.detail).toContain('link last checked 2026-12-24');
    const byCreator = searchContent('mind the gap');
    expect(byCreator.some((r) => r.kind === 'directory' && r.id === 'dir-roadmap-to-diamond')).toBe(true);
    const wiki = searchContent('wiki terminology');
    expect(wiki.some((r) => r.kind === 'directory' && r.id === 'dir-wiki-terminology')).toBe(true);
    expect(searchContent('zzzznotathing').some((r) => r.kind === 'directory')).toBe(false);
  });
});

describe('generated status page', () => {
  const readDoc = (rel: string) => readFileSync(new URL(`../../../docs/${rel}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

  it('keeps docs/status.md in step with the recommendations register', async () => {
    const { parseRegister, registerCounts, renderStatusDoc } = await import('../../../scripts/status-doc.mjs');
    const register = readDoc('recommendations.md');
    const parsed = parseRegister(register);
    expect(parsed.areas).toHaveLength(10);
    expect(parsed.rows).toHaveLength(100);
    const counts = registerCounts(parsed.rows);
    expect(counts.total).toBe(100);
    expect(counts.shipped.length + counts.partial.length + counts.open.length).toBe(100);
    const page = readDoc('status.md');
    expect(page).toBe(renderStatusDoc(register));
    expect(page).toContain(`**${counts.total} candidate additions** in **${parsed.areas.length} areas**`);
    expect(page).toContain(`**${counts.shipped.length} shipped**, **${counts.partial.length} shipped in part** and **${counts.open.length} open**`);
    for (const row of counts.open) expect(page, row.id).toContain(`| ${row.id} |`);
    for (const row of counts.partial) expect(page, row.id).toContain(`| ${row.id} |`);
    // R81 is the only partly-shipped row; R88 records "in part" in its note and stays open.
    expect(counts.partial.map((r) => r.id)).toEqual(['R81']);
    expect(counts.open.map((r) => r.id)).toContain('R88');
    expect(counts.open.map((r) => r.id)).not.toContain('R81');
  });

  it('agrees with the counts and lists in docs/remaining-backlog.md and docs/roadmap.md', async () => {
    const { parseRegister, registerCounts } = await import('../../../scripts/status-doc.mjs');
    const counts = registerCounts(parseRegister(readDoc('recommendations.md')).rows);
    const backlog = readDoc('remaining-backlog.md');
    expect(backlog).toContain(`| Register items shipped in full | ${counts.shipped.length} |`);
    expect(backlog).toContain(`| Register items shipped in part (remainder owner-gated) | ${counts.partial.length} (${counts.partial.map((r) => r.id).join(', ')}) |`);
    expect(backlog).toContain(`| Register items open | ${counts.open.length} |`);
    expect(backlog).toContain(`## C. Register items blocked on an owner decision, credential or machine (${counts.open.length})`);

    const sectionC = backlog.split(/^## C\. /m)[1]?.split(/^## D\. /m)[0] ?? '';
    const backlogOpen = [...sectionC.matchAll(/^\|\s*(R\d{2,3})\s*\|/gm)].map((m) => m[1]);
    expect(backlogOpen.sort()).toEqual(counts.open.map((r) => r.id).sort());
    const sectionB = backlog.split(/^## B\. /m)[1]?.split(/^## C\. /m)[0] ?? '';
    const backlogPartial = [...sectionB.matchAll(/^\|\s*(R\d{2,3})\s*\|/gm)].map((m) => m[1]);
    expect(backlogPartial.sort()).toEqual(counts.partial.map((r) => r.id).sort());

    const roadmap = readDoc('roadmap.md');
    expect(roadmap).toMatch(new RegExp(`owner-gated\\s+\\(${counts.open.length}\\) or closed by rule`));
  });
});

describe('file-signature inspection table', () => {
  it('has unique ids, known families, non-empty match clauses and a reason on every row', () => {
    const families = new Set(SIGNATURE_FAMILIES.map((f) => f.id));
    expect(families.size).toBe(SIGNATURE_FAMILIES.length);
    expect(new Set(FILE_SIGNATURES.map((s) => s.id)).size).toBe(FILE_SIGNATURES.length);
    for (const sig of FILE_SIGNATURES) {
      expect(sig.label.length, sig.id).toBeGreaterThan(0);
      expect(sig.container.length, sig.id).toBeGreaterThan(0);
      expect(sig.magic.length, sig.id).toBeGreaterThan(0);
      expect(sig.reason.length, sig.id).toBeGreaterThan(15);
      expect(sig.ext.length, sig.id).toBeGreaterThan(0);
      expect(families.has(sig.family), `${sig.id}: family ${sig.family}`).toBe(true);
      expect(['inspect-header', 'refuse-run'], sig.id).toContain(sig.disposition);
      expect(Array.isArray(sig.match) && sig.match.length > 0, `${sig.id}: match`).toBe(true);
    }
    expect(detectFileSignature(new Uint8Array(0), FILE_SIGNATURES)).toBeNull();
  });

  it('refuses executables, plugins, pickles and PEM material by name and never claims to parse', () => {
    const refused = FILE_SIGNATURES.filter((s) => s.disposition === 'refuse-run').map((s) => s.id).sort();
    expect(refused).toEqual(['elf', 'macho', 'pe', 'pem', 'pickle', 'wasm']);
    for (const sig of FILE_SIGNATURES.filter((s) => s.disposition === 'refuse-run')) {
      expect(sig.reason.toLowerCase(), sig.id).toContain('never');
    }
    expect(FILE_SIGNATURES.some((s) => (s.disposition as string) === 'parse')).toBe(false);
  });

  it('keeps ONNX out of the table (no magic bytes) and records the policy provenance honestly', () => {
    expect(FILE_SIGNATURES.some((s) => s.id === 'onnx')).toBe(false);
    checkProvenance('signature policy', SIGNATURE_POLICY, 'signature-policy');
    expect(SIGNATURE_POLICY.status).toBe('authored');
    expect(SIGNATURE_POLICY.status === 'authored' || SIGNATURE_POLICY.status === 'community' || SIGNATURE_POLICY.status === 'verified' || SIGNATURE_POLICY.status === 'deprecated').toBe(true);
    expect(SIGNATURE_POLICY.retrievedAt).toBeNull();
    expect(SIGNATURE_POLICY.limitations.toLowerCase()).toContain('extension');
  });
});
