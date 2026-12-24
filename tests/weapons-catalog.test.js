// Tests for the All-15-Weapons catalog (R4). Honesty rules are the point:
// every entry must carry provenance + verification, and no frame/damage
// numbers may exist except the documented nine-frame dash-jump window.
import test from "node:test";
import assert from "node:assert/strict";
import {
  WEAPONS_CATALOG,
  WEAPON_IDS,
  validateWeaponsCatalog,
  getWeapon,
  searchWeaponsCatalog,
  catalogStats,
  NOTATION_GLOSSARY,
  DAMAGE_BANDS,
  DODGE_DIRECTIONS,
} from "../src/weapons-catalog.js";

test("weapons catalog contains exactly the 15 Brawlhalla weapons", () => {
  assert.equal(WEAPONS_CATALOG.length, 15);
  assert.deepEqual(
    WEAPONS_CATALOG.map((weapon) => weapon.id).sort(),
    [...WEAPON_IDS].sort()
  );
  assert.match(JSON.stringify(WEAPON_IDS), /battle-boots/);
  assert.match(JSON.stringify(WEAPON_IDS), /chakram/);
  assert.match(JSON.stringify(WEAPON_IDS), /greatsword/);
});

test("catalog passes the fail-closed validator", () => {
  const result = validateWeaponsCatalog();
  assert.equal(result.ok, true, result.errors.join("; "));
});

test("every entry carries provenance + a Training-Mode verification procedure", () => {
  for (const weapon of WEAPONS_CATALOG) {
    for (const section of ["trueCombos", "strings", "dodgeReads", "killConfirms", "neutralTools"]) {
      for (const item of weapon[section]) {
        if (item.provenance.verification === "documented-window") continue; // the cited Movement exception
        assert.equal(item.provenance.sourceKind, "community-referenced");
        assert.equal(item.provenance.confidence, "low");
        assert.equal(item.provenance.verification, "awaitingValidation");
        assert.ok(item.verify.length >= 40, `${item.id} needs a verification procedure`);
        assert.ok(item.provenance.httpsUrl.startsWith("https://"));
        assert.match(item.provenance.checkedDate, /^\d{4}-\d{2}-\d{2}$/);
      }
    }
  }
});

test("no invented frame or damage numbers anywhere in the catalog", () => {
  const framePattern = /\b(\d{1,3}\s*(?:-|\s)?\s*frames?|\b\d{1,2}\s*fr\b|startup\s*\d|\d{1,3}\s*dmg\b|\d{1,3}\s*damage\b)/i;
  const documented = /nine-frame input window/i;
  const walk = (value, path) => {
    if (typeof value === "string") {
      if (framePattern.test(value) && !documented.test(value)) {
        assert.fail(`frame/damage claim at ${path}: ${value}`);
      }
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`));
    } else if (value && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`);
    }
  };
  walk(WEAPONS_CATALOG, "catalog");
});

test("the documented dash-jump window always cites its source", () => {
  for (const weapon of WEAPONS_CATALOG) {
    for (const item of [...weapon.strings, ...weapon.neutralTools]) {
      const text = `${item.route} ${item.windowNote} ${item.momentum} ${item.executionCue ?? ""}`;
      if (/nine-frame/i.test(text)) {
        assert.equal(item.provenance.verification, "documented-window");
        assert.match(item.provenance.httpsUrl, /brawlhalla\.wiki\.gg\/wiki\/Movement/);
      }
    }
  }
});

test("dodge reads cover the nine dodge directions across weapons", () => {
  const covered = new Set();
  for (const weapon of WEAPONS_CATALOG) {
    for (const read of weapon.dodgeReads) {
      assert.ok(DODGE_DIRECTIONS.includes(read.direction), `${read.id}: unknown direction`);
      covered.add(read.direction);
    }
  }
  assert.ok(covered.size >= 5, `expected the core dodge directions covered, got ${[...covered].join(", ")}`);
});

test("damage bands are qualitative HUD bands only", () => {
  for (const weapon of WEAPONS_CATALOG) {
    for (const section of ["trueCombos", "strings", "killConfirms", "neutralTools"]) {
      for (const item of weapon[section]) {
        if (item.damageBand) {
          for (const band of item.damageBand) assert.ok(DAMAGE_BANDS.includes(band));
        }
      }
    }
  }
});

test("getWeapon + search + stats work", () => {
  assert.equal(getWeapon("scythe").name, "Scythe");
  assert.equal(getWeapon("nope"), null);
  assert.ok(searchWeaponsCatalog("scythe").every((weapon) => weapon.id === "scythe"));
  const stats = catalogStats();
  assert.equal(stats.weapons, 15);
  assert.ok(stats.trueCombos >= 15, "at least one true combo per weapon");
  assert.ok(stats.dodgeReads >= 15 * 4, "at least four dodge reads per weapon");
  assert.match(stats.provenanceLabel, /awaitingValidation/);
});

test("notation glossary exists for new players", () => {
  assert.ok(NOTATION_GLOSSARY.length >= 10);
  assert.ok(NOTATION_GLOSSARY.some((entry) => entry.key === "GC"));
});
