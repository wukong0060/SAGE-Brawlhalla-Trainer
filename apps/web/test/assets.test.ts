import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LEGENDS, WEAPONS, WEAPON_ICON_IDS, getWeapon } from '@sage-forge/content';

/**
 * Guards the bundled roster artwork: every legend the app lists ships a real
 * PNG portrait and every weapon a legend uses ships a real PNG icon, so the
 * roster UI never falls back to initials or letter tiles.
 */
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function assetPath(kind: 'legends' | 'weapons', id: string): string {
  return fileURLToPath(new URL(`../public/${kind}/${id}.png`, import.meta.url));
}

/** Reads a PNG's signature and IHDR dimensions; null when it is not a valid PNG. */
function readPng(file: string): { width: number; height: number; bytes: number } | null {
  if (!existsSync(file)) return null;
  const bytes = readFileSync(file);
  if (bytes.length < 24) return null;
  for (let i = 0; i < PNG_MAGIC.length; i++) {
    if (bytes[i] !== PNG_MAGIC[i]) return null;
  }
  if (bytes.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), bytes: bytes.length };
}

describe('bundled legend artwork', () => {
  it('ships a real PNG portrait for every legend in the roster', () => {
    expect(LEGENDS.length).toBeGreaterThan(0);
    const missing: string[] = [];
    const tooSmall: string[] = [];
    for (const legend of LEGENDS) {
      const png = readPng(assetPath('legends', legend.id));
      if (!png) {
        missing.push(legend.id);
        continue;
      }
      if (png.width < 128 || png.height < 128 || png.bytes < 4096) tooSmall.push(`${legend.id} (${png.width}×${png.height}, ${png.bytes} B)`);
    }
    expect(missing).toEqual([]);
    expect(tooSmall).toEqual([]);
  });

  it('ships a real PNG icon for every weapon a legend uses', () => {
    const usedIds = weaponIds();
    expect(usedIds.length).toBeGreaterThan(0);
    const withoutIconRecord = usedIds.filter((id) => !(WEAPON_ICON_IDS as readonly string[]).includes(id));
    expect(withoutIconRecord).toEqual([]);
    const broken: string[] = [];
    for (const id of usedIds) {
      const png = readPng(assetPath('weapons', id));
      if (!png || png.width < 32 || png.height < 32 || png.bytes < 512) broken.push(id);
    }
    expect(broken).toEqual([]);
  });

  it('records provenance for every bundled weapon icon', () => {
    const unprovenanced = WEAPONS.filter((w) => w.iconSource && (!w.iconSource.url || !w.iconSource.page || !/^\d{4}-\d{2}-\d{2}$/.test(w.iconSource.retrievedAt)));
    expect(unprovenanced.map((w) => w.id)).toEqual([]);
    for (const id of weaponIds()) {
      expect(getWeapon(id)?.iconSource, `iconSource for ${id}`).toBeTruthy();
    }
  });
});

function weaponIds(): string[] {
  return [...new Set(LEGENDS.flatMap((l) => l.weaponIds))].sort();
}
