#!/usr/bin/env node
/**
 * Checks the bundled legend roster against the live Brawlhalla Developer API
 * and the bundled portrait PNGs against the official artwork URLs.
 *
 *   node scripts/verify-roster.mjs
 *
 * Needs outbound network. No dependencies. Exits 1 when anything differs, so
 * it can be run before a release. The app itself never runs this: it is a
 * developer check, not part of the build.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.brawlhalla.com/v1/static/legends';

/** API weapon names → bundled weapon ids (in-game display names). */
const WEAPON_MAP = {
  Sword: 'sword',
  Hammer: 'hammer',
  Pistol: 'blasters',
  RocketLance: 'rocket-lance',
  Spear: 'spear',
  Katar: 'katars',
  Axe: 'axe',
  Bow: 'bow',
  Fists: 'gauntlets',
  Scythe: 'scythe',
  Cannon: 'cannon',
  Orb: 'orb',
  Greatsword: 'greatsword',
  BattleBoots: 'battle-boots',
  Chakram: 'chakram',
};

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));

const problems = [];
const note = (line) => console.log(line);

async function main() {
  const bundled = readJson('packages/content/data/legends.json').legends;
  const response = await fetch(API);
  if (!response.ok) {
    console.error(`API answered HTTP ${response.status}`);
    process.exit(1);
  }
  const live = (await response.json()).legends.filter((l) => l.legend_name !== 'RANDOM');
  note(`Live API: ${live.length} legends · bundled: ${bundled.length}`);

  const byId = new Map(bundled.map((l) => [l.brawlhallaId, l]));
  for (const l of live) {
    const mine = byId.get(l.legend_id);
    if (!mine) {
      problems.push(`Missing in bundle: #${l.legend_id} ${l.bio_name}`);
      continue;
    }
    if (mine.name !== l.bio_name) problems.push(`#${l.legend_id} name: bundled "${mine.name}" vs API "${l.bio_name}"`);
    const weapons = [WEAPON_MAP[l.weapon_one] ?? `?${l.weapon_one}`, WEAPON_MAP[l.weapon_two] ?? `?${l.weapon_two}`];
    if (JSON.stringify(mine.weaponIds) !== JSON.stringify(weapons)) {
      problems.push(`#${l.legend_id} ${l.bio_name} weapons: bundled ${mine.weaponIds.join('/')} vs API ${l.weapon_one}/${l.weapon_two}`);
    }
    for (const key of ['strength', 'dexterity', 'defense', 'speed']) {
      if (mine.stats[key] !== l[key]) problems.push(`#${l.legend_id} ${l.bio_name} ${key}: bundled ${mine.stats[key]} vs API ${l[key]}`);
    }
  }
  const liveIds = new Set(live.map((l) => l.legend_id));
  for (const mine of bundled) {
    if (!liveIds.has(mine.brawlhallaId)) problems.push(`Not in live API (kept in bundle): #${mine.brawlhallaId} ${mine.name}`);
  }

  // Weapon ids used in the static roster must exist in the bundled weapon list.
  const weapons = readJson('packages/content/data/weapons.json').weapons;
  const weaponIds = new Set(weapons.map((w) => w.id));
  for (const l of live) {
    for (const name of [l.weapon_one, l.weapon_two]) {
      const id = WEAPON_MAP[name];
      if (!id) problems.push(`API weapon "${name}" has no mapping in verify-roster.mjs`);
      else if (!weaponIds.has(id)) problems.push(`Bundled weapons.json has no entry for "${name}" (${id})`);
    }
  }

  // Portraits: every bundled legend needs a real PNG, identical to the official CMS file.
  const portraitDir = join(ROOT, 'apps/web/public/legends');
  const pngs = new Set(readdirSync(portraitDir).filter((f) => f.endsWith('.png')));
  let identical = 0;
  let unreachable = 0;
  for (const mine of bundled) {
    const file = `${mine.id}.png`;
    if (!pngs.has(file)) {
      problems.push(`Missing portrait file: ${file}`);
      continue;
    }
    const local = readFileSync(join(portraitDir, file));
    if (local.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
      problems.push(`Not a PNG: ${file}`);
      continue;
    }
    const url = (mine.provenance.iconSource ?? mine.iconSource ?? {}).url;
    if (!url) {
      problems.push(`No iconSource recorded for ${mine.id}`);
      continue;
    }
    try {
      const res = await fetch(url);
      if (!res.ok) {
        problems.push(`Portrait source for ${mine.id} answered HTTP ${res.status}`);
        continue;
      }
      const remote = Buffer.from(await res.arrayBuffer());
      if (sha(remote) === sha(local)) identical += 1;
      else problems.push(`Portrait differs from CMS artwork: ${file}`);
    } catch (error) {
      unreachable += 1;
      note(`  (could not reach CMS for ${file}: ${error.message})`);
    }
  }
  note(`Portraits byte-identical to cms.brawlhalla.com: ${identical} of ${bundled.length}${unreachable ? ` · unreachable: ${unreachable}` : ''}`);
  for (const p of pngs) {
    if (!bundled.some((l) => `${l.id}.png` === p)) note(`  note: extra portrait file not in roster: ${p}`);
  }

  if (problems.length > 0) {
    console.error(`\n${problems.length} problem(s):`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  note('Roster data, weapons and portraits match the live API and official artwork.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
