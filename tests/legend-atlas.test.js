// Legend Atlas engine (v9.1.0) — dataset gates, fail-closed validation,
// provenance honesty (combos never verified), stance calculator math over the
// official infobox takeaways, and the query API.
import test from "node:test";
import assert from "node:assert/strict";
import {
  getAllAtlasRecords, getAtlasRecordCount, getAtlasKindCounts, getAtlasRecord,
  queryAtlas, getAtlasWeapons, getAtlasLegend, computeLegendStances,
  validateAtlasRecord, DAMAGE_RAMP, ATLAS_KINDS, ATLAS_MIN_RECORDS, ATLAS_BOUNDARY_NOTE
} from "../src/legend-atlas.js";
import { ATLAS_LEGENDS } from "../src/atlas-legends-data.js";

test("the Atlas dataset clears the 600-record floor with fail-closed build", () => {
  const count = getAtlasRecordCount();
  assert.ok(count >= ATLAS_MIN_RECORDS, `expected >= ${ATLAS_MIN_RECORDS} records, got ${count}`);
  assert.equal(getAllAtlasRecords().length, count);
});

test("every record passes validation with provenance fields and a check date", () => {
  for (const record of getAllAtlasRecords()) {
    assert.ok(ATLAS_KINDS.includes(record.kind), `${record.id}: unknown kind`);
    assert.ok(record.facts.length >= 1, `${record.id}: no facts`);
    assert.ok(["officially-documented", "training-mode-observed", "community-referenced", "in-app-derived"].includes(record.verification), `${record.id}: verification class`);
    assert.ok(["high", "medium", "low"].includes(record.confidence), `${record.id}: confidence`);
    assert.match(record.checkedOn, /^\d{4}-\d{2}-\d{2}$/, `${record.id}: checkedOn date`);
    assert.ok(typeof record.sourceTitle === "string" && record.sourceTitle.length >= 3, `${record.id}: sourceTitle`);
  }
});

test("combo records are always community-referenced, low confidence and awaiting validation", () => {
  const combos = queryAtlas({ kind: "combo" });
  assert.ok(combos.length >= 25, "the combo library carries a meaningful set of candidates");
  for (const combo of combos) {
    assert.equal(combo.verification, "community-referenced");
    assert.equal(combo.confidence, "low");
    assert.equal(combo.awaitingValidation, true);
    assert.ok(combo.facts.some((fact) => /Training Mode|Training-Mode/i.test(fact)), `${combo.id}: verification procedure`);
    assert.ok(combo.patchScope, `${combo.id}: patch scope required`);
  }
  assert.doesNotMatch(ATLAS_BOUNDARY_NOTE, /verified/);
  assert.match(ATLAS_BOUNDARY_NOTE, /community-referenced/);
});

test("no Atlas record contains invented frame data, damage values or force numbers", () => {
  for (const record of getAllAtlasRecords()) {
    const text = `${record.title} ${record.summary} ${record.facts.join(" ")}`;
    assert.doesNotMatch(text, /\b\d+f\b\s*(startup|recovery|advantage|window)/i, `${record.id}: frame-data claim`);
    assert.doesNotMatch(text, /\b(deals|damage of|base damage)\s+\d/i, `${record.id}: damage claim`);
  }
});

test("all 71 legends are complete: two weapons, 22 stat points, a portrait asset", () => {
  // 71 since 2026-11-24: Morgwyn the Dreadknight (Patch 11.01, 2026-11-18)
  // synced into the generated snapshot from the official wiki infobox.
  assert.equal(ATLAS_LEGENDS.length, 71);
  for (const legend of ATLAS_LEGENDS) {
    assert.equal(legend.weapons.length, 2, `${legend.id}: two weapons`);
    const total = legend.stats.strength + legend.stats.dexterity + legend.stats.defense + legend.stats.speed;
    assert.equal(total, 22, `${legend.id}: stat budget`);
    assert.match(legend.portrait, /^assets\/img\/atlas\/[a-z0-9-]+\.webp$/);
    const record = getAtlasRecord(`legend-${legend.id}`);
    assert.ok(record, `${legend.id}: legend record exists`);
  }
  const mordex = getAtlasLegend("mordex");
  assert.deepEqual(mordex.stats, { strength: 6, dexterity: 4, defense: 5, speed: 7 });
  assert.deepEqual(mordex.weapons, ["Scythe", "Gauntlets"]);
});

test("the stance calculator applies the official +1/−1 rules with infobox takeaways", () => {
  const mordex = getAtlasLegend("mordex");
  const stances = computeLegendStances(mordex);
  assert.equal(stances.length, 5);
  const byId = Object.fromEntries(stances.map((stance) => [stance.id, stance]));
  assert.deepEqual(byId.base.stats, { strength: 6, dexterity: 4, defense: 5, speed: 7 });
  // takeaway_atk = dex on the official infobox
  assert.deepEqual(byId["strength-stance"].stats, { strength: 7, dexterity: 3, defense: 5, speed: 7 });
  assert.deepEqual(byId["dexterity-stance"].stats, { strength: 6, dexterity: 5, defense: 5, speed: 6 });
  assert.deepEqual(byId["defense-stance"].stats, { strength: 5, dexterity: 4, defense: 6, speed: 7 });
  assert.deepEqual(byId["speed-stance"].stats, { strength: 6, dexterity: 4, defense: 4, speed: 8 });
  assert.throws(() => computeLegendStances(null));
  assert.throws(() => computeLegendStances({ stats: mordex.stats }));
});

test("every legend's stance total stays at 22 points in every stance", () => {
  for (const legend of ATLAS_LEGENDS) {
    for (const stance of computeLegendStances(legend)) {
      const total = stance.stats.strength + stance.stats.dexterity + stance.stats.defense + stance.stats.speed;
      assert.equal(total, 22, `${legend.id}/${stance.id}: stance total drifted to ${total}`);
    }
  }
});

test("queryAtlas filters deterministically across kind, weapon, verification and search", () => {
  assert.equal(queryAtlas({ kind: "weapon" }).length, 15);
  assert.equal(getAtlasWeapons().length, 15);
  assert.ok(queryAtlas({ q: "scythe" }).length > 20);
  assert.equal(queryAtlas({ q: "zzz-no-such-record" }).length, 0);
  const once = queryAtlas({ kind: "legend", q: "mordex" });
  assert.equal(once.length, 1);
  assert.equal(getAtlasRecord(once[0].id).id, "legend-mordex");
  const communityOnly = queryAtlas({ verification: "community-referenced", confidence: "low" });
  assert.ok(communityOnly.every((record) => record.verification === "community-referenced" && record.confidence === "low"));
});

test("validateAtlasRecord rejects malformed records fail-closed", () => {
  assert.throws(() => validateAtlasRecord(null));
  assert.throws(() => validateAtlasRecord({}));
  assert.throws(() => validateAtlasRecord({ id: "bad id!", kind: "legend", title: "x", summary: "y", facts: ["z"], verification: "community-referenced", confidence: "low" }));
  assert.throws(() => validateAtlasRecord({
    id: "legend-test", kind: "legend", title: "Test legend", summary: "A test summary over ten characters.",
    facts: ["A fact string long enough."], verification: "not-a-class", confidence: "low"
  }));
  assert.throws(() => validateAtlasRecord({
    id: "combo-test", kind: "combo", title: "Test combo", summary: "A test summary over ten characters.",
    facts: ["A fact string long enough."], verification: "officially-documented", confidence: "low", awaitingValidation: true,
    sourceKind: "Community-maintained wiki / community guides", tags: ["combo", "test"]
  }), /awaitingValidation/);
});

test("the damage ramp exposes the five-band visual tokens", () => {
  assert.equal(DAMAGE_RAMP.length, 5);
  assert.deepEqual(DAMAGE_RAMP.map((band) => band.id), ["b0-white", "b1-yellow", "b2-orange", "b3-red", "b4-crimson"]);
});

test("ranked tier records cover Tin through Valhallan with the published Elo ranges", () => {
  const tiers = queryAtlas({ kind: "ranked-tier" });
  assert.ok(tiers.length >= 9);
  const titles = tiers.map((tier) => tier.title).join(" | ");
  assert.match(titles, /Tin \(200–909\)/);
  assert.match(titles, /Silver \(1130–1389\)/);
  assert.match(titles, /Diamond \(2000\+\)/);
  assert.match(titles, /Valhallan/);
});

test("patch timeline records the official 11.01 rotation with its official source", () => {
  const patch = getAtlasRecord("patch-11-01");
  assert.ok(patch, "patch-11-01 exists in the Atlas patch timeline");
  assert.equal(patch.patchScope.since, "11.01");
  assert.equal(patch.verification, "officially-documented");
  assert.equal(patch.sourceUrl, "https://www.brawlhalla.com/news/patch-1101-morgwyn");
  const facts = patch.facts.join(" ") + " " + patch.summary;
  assert.match(facts, /Morgwyn/);
  assert.match(facts, /no legend\/weapon balance changes/);
  assert.match(facts, /Shrek's Swamp/);
  assert.match(facts, /2026-11-18/);
  const ranked = queryAtlas({ kind: "map" }).filter((map) => map.id.startsWith("map-ranked-1v1"));
  assert.equal(ranked.length, 31, "the community-documented ranked set is unchanged by 11.01");
});

// v9.3.x — M-E re-check 2026-12-24: Patch 11.02 (2026-12-08) is the newest named
// patch and the first balance-adjusting release after 11.00. Qualitative facts only.
test("patch timeline records the official 11.02 release with its official source", () => {
  const patch = getAtlasRecord("patch-11-02");
  assert.ok(patch, "patch-11-02 exists in the Atlas patch timeline");
  assert.equal(patch.patchScope.since, "11.02");
  assert.equal(patch.verification, "officially-documented");
  assert.equal(patch.confidence, "high");
  assert.equal(patch.sourceUrl, "https://www.brawlhalla.com/news/patch-1102-my-hero-academia/");
  const facts = patch.facts.join(" ") + " " + patch.summary;
  assert.match(facts, /My Hero Academia/);
  assert.match(facts, /U\.S\.J\. Facility/);
  assert.match(facts, /Spear and Unarmed/);
  assert.match(facts, /no Sword, Orb, Chakram or Greatsword/);
  assert.match(facts, /weapon-spawn viewer/);
  assert.match(facts, /Open Beta/);
  assert.match(facts, /no map-pool rotation listed/i);
  assert.match(facts, /2026-12-08/);
  const recorded = getAllAtlasRecords();
  assert.equal(recorded.filter((row) => row.kind === "patch-timeline").length >= 13, true);
  assert.equal(new Set(recorded.map((row) => row.id)).size, recorded.length, "record ids stay unique with 11.02 added");
  const ranked = queryAtlas({ kind: "map" }).filter((map) => map.id.startsWith("map-ranked-1v1"));
  assert.equal(ranked.length, 31, "the community-documented ranked set is unchanged by 11.02 (no rotation listed)");
});

test("the ranked map set family covers the community-documented 1v1 pool with removal notes", () => {
  const maps = queryAtlas({ kind: "map" });
  assert.ok(maps.length >= 55);
  const ranked = maps.filter((map) => map.id.startsWith("map-ranked-1v1"));
  assert.equal(ranked.length, 31);
  const halo = maps.find((map) => map.title.startsWith("Halo (removed)"));
  assert.ok(halo, "Halo removal is recorded with patch scope");
  assert.match(halo.facts.join(" "), /10\.04/);
  const inverted = maps.find((map) => map.title === "Inverted Dracula's Castle");
  assert.ok(inverted && inverted.patchScope && /8\.15/.test(inverted.patchScope.note ?? "") === false ? true : Boolean(inverted.patchScope));
});

// ---------------------------------------------------------------------------
// v9.1.0 — Local vector art mode: a fully local artwork alternative with zero
// third-party assets, selectable in the Atlas, honest where it appears.
// ---------------------------------------------------------------------------
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

test("every atlas legend has a generated vector stand-in carrying the honest caption", () => {
  const dir = new URL("../assets/img/atlas-vector/", import.meta.url);
  assert.ok(existsSync(dir), "the vector directory exists");
  const files = readdirSync(dir);
  assert.equal(files.length, ATLAS_LEGENDS.length, "one stand-in per legend");
  for (const legend of ATLAS_LEGENDS) {
    const file = new URL(`../assets/img/atlas-vector/${legend.id}.svg`, import.meta.url);
    assert.ok(existsSync(file), `${legend.id}.svg exists`);
    const svg = readFileSync(file, "utf8");
    assert.ok(svg.startsWith("<svg"), `${legend.id} is valid SVG`);
    assert.match(svg, /not official artwork/, `${legend.id} carries the honesty caption`);
    assert.match(svg, new RegExp(legend.name.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `${legend.id} names its legend`);
    // The published stat table is baked in — data the row already carries.
    assert.match(svg, />STR</);
    assert.match(svg, />SPD</);
  }
});

test("the vector generator is deterministic (same input → same bytes)", () => {
  const sample = new URL("../assets/img/atlas-vector/ada.svg", import.meta.url);
  const before = readFileSync(sample, "utf8");
  execFileSync("node", ["scripts/generate_atlas_vector_art.mjs"], { cwd: ROOT });
  const after = readFileSync(sample, "utf8");
  assert.equal(before, after, "regeneration is byte-identical");
});

test("the atlas UI wires the artwork-source toggle with a persisted, validated choice", () => {
  const ui = readFileSync(new URL("../src/atlas-ui.js", import.meta.url), "utf8");
  assert.match(ui, /forge\.atlas-art-mode\.v1/);
  assert.match(ui, /ATLAS_ART_MODES/);
  assert.match(ui, /assets\/img\/atlas-vector\//, "vector mode points at the generated set");
  assert.match(ui, /generated vector stand-in, not official artwork/, "the img alt text stays honest");
  assert.match(ui, /data-art-mode/, "the filter bar renders the toggle");
  const styles = readFileSync(new URL("../src/valhallan.css", import.meta.url), "utf8");
  assert.match(styles, /\.atlas-art-mode-group/);
});
