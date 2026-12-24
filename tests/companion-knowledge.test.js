import test from "node:test";
import assert from "node:assert/strict";
import {
  COMPANION_KNOWLEDGE_ENTRIES,
  COMPANION_KNOWLEDGE_SCHEMA,
  KNOWLEDGE_TIERS,
  KNOWLEDGE_DOMAINS,
  LEGEND_GAMEPLAN_ENTRIES,
  LEGEND_GAMEPLAN_WEAPON_DOCTRINE,
  LEGEND_GAMEPLAN_STAT_DOCTRINE,
  getCompanionKnowledgeEntry,
  knowledgeStats,
  searchCompanionKnowledge,
  pickKnowledgeTip
} from "../src/companion/knowledge.js";
import { ATLAS_LEGENDS, ATLAS_LEGEND_COUNT } from "../src/atlas-legends-data.js";

const STRICT_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DOMAIN_IDS = new Set(KNOWLEDGE_DOMAINS.map((domain) => domain.id));
const TIER_IDS = new Set(Object.keys(KNOWLEDGE_TIERS));
/** The only numeric frame windows allowed: the platform's already-documented throw trio. */
const ALLOWED_FRAME_TOKENS = new Set(["11f", "10f", "15f"]);

test("companion knowledge library: ids unique, prefixed, dates strict, provenance valid", () => {
  const seen = new Set();
  for (const item of COMPANION_KNOWLEDGE_ENTRIES) {
    assert.ok(!seen.has(item.id), `duplicate knowledge id ${item.id}`);
    seen.add(item.id);
    assert.match(item.id, /^(GF|BH|LG|MU|RC|TS|PE|MH|FP)-\d{3}$/, `id ${item.id} breaks the domain-code format`);
    assert.ok(DOMAIN_IDS.has(item.domain), `entry ${item.id} has unknown domain ${item.domain}`);
    assert.ok(TIER_IDS.has(item.provenance.tier), `entry ${item.id} has unknown tier ${item.provenance.tier}`);
    assert.match(item.provenance.checkedOn, STRICT_DATE, `entry ${item.id} checkedOn must be YYYY-MM-DD`);
    assert.ok(item.topic.length >= 10, `entry ${item.id} topic too short`);
    assert.ok(item.summary.length >= 80, `entry ${item.id} summary too thin`);
    assert.ok(item.keyPoints.length >= 2, `entry ${item.id} needs at least 2 key points`);
    assert.ok(item.keyPoints.every((point) => point.length >= 20), `entry ${item.id} key points must be substantive`);
    assert.ok(typeof item.provenance.source === "string" && item.provenance.source.length >= 10, `entry ${item.id} needs a real source line`);
  }
  assert.ok(COMPANION_KNOWLEDGE_ENTRIES.length >= 120, `library expected >=120 entries, has ${COMPANION_KNOWLEDGE_ENTRIES.length}`);
});

test("companion knowledge library: no invented frame data or damage values (hard boundary 3)", () => {
  for (const item of COMPANION_KNOWLEDGE_ENTRIES) {
    const text = [item.topic, item.summary, ...item.keyPoints].join(" ");
    // Frame tokens: only the documented throw trio may appear.
    const frameTokens = text.match(/\b\d{1,3}f\b/gi) ?? [];
    for (const token of frameTokens) {
      assert.ok(ALLOWED_FRAME_TOKENS.has(token.toLowerCase()), `entry ${item.id} carries undocumented frame token ${token}`);
    }
    // Startup/recovery-style per-move frame claims are rejected outright.
    assert.doesNotMatch(text, /(startup|active window|recovery)\s*(of|:|is)?\s*\d+/i, `entry ${item.id} carries per-move frame numbers`);
    // No damage values anywhere.
    assert.doesNotMatch(text, /(base dmg|damage\s*(of|=|:)\s*\d|\d+\s*damage\b)/i, `entry ${item.id} carries a damage value`);
    assert.doesNotMatch(text, /\b\d+(\.\d+)?\s*%\s*(win|winrate|win rate)/i, `entry ${item.id} carries an invented win rate`);
  }
});

test("companion knowledge library: every domain has entries and related links resolve", () => {
  const stats = knowledgeStats();
  assert.equal(stats.total, COMPANION_KNOWLEDGE_ENTRIES.length);
  assert.equal(stats.domains, KNOWLEDGE_DOMAINS.length);
  for (const domain of KNOWLEDGE_DOMAINS) {
    assert.ok((stats.byDomain[domain.id] ?? 0) >= 12, `domain ${domain.id} is under-served (${stats.byDomain[domain.id] ?? 0})`);
  }
  for (const item of COMPANION_KNOWLEDGE_ENTRIES) {
    for (const related of item.related) {
      assert.ok(getCompanionKnowledgeEntry(related), `entry ${item.id} links to unknown ${related}`);
    }
  }
});

test("companion knowledge retrieval: keyword scoring, domain filter, deterministic", () => {
  const hits = searchCompanionKnowledge("what is gravity cancel");
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].entry.id, "BH-006");
  const again = searchCompanionKnowledge("what is gravity cancel");
  assert.deepEqual(again.map((hit) => hit.entry.id), hits.map((hit) => hit.entry.id));

  const domainHits = searchCompanionKnowledge("tilt", { domain: "mindset-and-health" });
  assert.ok(domainHits.length >= 1);
  assert.ok(domainHits.every((hit) => hit.entry.domain === "mindset-and-health"));

  const none = searchCompanionKnowledge("zzzzunfindable");
  assert.equal(none.length, 0);
});

test("companion knowledge tips: deterministic seeded pick", () => {
  const first = pickKnowledgeTip(7);
  const second = pickKnowledgeTip(7);
  assert.equal(first.entry.id, second.entry.id);
  assert.equal(first.keyPoint, second.keyPoint);
  const other = pickKnowledgeTip(8);
  assert.ok(first.entry.id !== other.entry.id || first.keyPoint !== other.keyPoint);
});

test("companion knowledge schema constant is exact", () => {
  assert.equal(COMPANION_KNOWLEDGE_SCHEMA, "forge.companion-knowledge.v1");
});

test("legend gameplans: exactly one composed plan per atlas legend, deterministic ids", () => {
  assert.equal(LEGEND_GAMEPLAN_ENTRIES.length, ATLAS_LEGEND_COUNT);
  assert.equal(LEGEND_GAMEPLAN_ENTRIES.length, ATLAS_LEGENDS.length);
  const seenLegends = new Set();
  for (const plan of LEGEND_GAMEPLAN_ENTRIES) {
    assert.match(plan.id, /^LG-1\d{2}$/);
    assert.equal(plan.domain, "legend-gameplans");
    assert.equal(plan.provenance.tier, "forge-doctrine");
    assert.match(plan.topic, /^Gameplan — .+ \(.+ & .+\)$/);
    const legendTag = plan.tags[1];
    assert.ok(!seenLegends.has(legendTag), `duplicate gameplan for legend ${legendTag}`);
    seenLegends.add(legendTag);
    assert.ok(ATLAS_LEGENDS.some((legend) => legend.id === legendTag), `plan tag ${legendTag} is not an atlas legend`);
  }
  assert.equal(seenLegends.size, ATLAS_LEGENDS.length);
  for (const legend of ATLAS_LEGENDS) {
    const plan = LEGEND_GAMEPLAN_ENTRIES.find((item) => item.tags[1] === legend.id);
    assert.ok(plan, `missing gameplan for atlas legend ${legend.id}`);
    for (const weapon of legend.weapons) {
      const canonical = canonicalTitle(weapon);
      assert.ok(plan.topic.includes(canonical), `${legend.id} plan topic misses recorded weapon ${canonical}`);
    }
  }
});

function canonicalTitle(raw) {
  const map = { "sword": "Sword", "spear": "Spear", "hammer": "Hammer", "bow": "Bow", "blasters": "Blasters", "rocket lance": "Rocket Lance", "lance": "Rocket Lance", "scythe": "Scythe", "gauntlets": "Gauntlets", "axe": "Axe", "orb": "Orb", "greatsword": "Greatsword", "katars": "Katars", "cannon": "Cannon", "chakram": "Chakram", "battle boots": "Battle Boots" };
  const canonical = map[String(raw).trim().toLowerCase()];
  assert.ok(canonical, `unmapped atlas weapon ${raw}`);
  return canonical;
}

test("legend gameplans: doctrine table covers every weapon the atlas records", () => {
  const recorded = new Set(ATLAS_LEGENDS.flatMap((legend) => legend.weapons.map((weapon) => canonicalTitle(weapon))));
  const doctrineKeys = new Set(Object.keys(LEGEND_GAMEPLAN_WEAPON_DOCTRINE).map((key) => key.toLowerCase()));
  for (const weapon of recorded) {
    assert.ok(doctrineKeys.has(weapon.toLowerCase()), `no gameplan doctrine for recorded weapon ${weapon}`);
  }
  for (const [weapon, doctrine] of Object.entries(LEGEND_GAMEPLAN_WEAPON_DOCTRINE)) {
    assert.ok(doctrine.neutral.length >= 40, `${weapon} neutral doctrine too thin`);
    assert.ok(doctrine.kill.length >= 40, `${weapon} kill doctrine too thin`);
  }
  const hattoriPlan = LEGEND_GAMEPLAN_ENTRIES.find((plan) => plan.tags.includes("hattori"));
  assert.ok(hattoriPlan, "hattori gameplan missing");
  assert.ok(hattoriPlan.keyPoints.length >= 5);
  assert.match(hattoriPlan.summary, /tempo skirmisher|heavy finisher|durable anchor|technical rusher/);
});

test("legend gameplans: stat archetype is deterministic and bounded", () => {
  const bands = new Set(Object.values(LEGEND_GAMEPLAN_STAT_DOCTRINE).map((item) => item.archetype));
  assert.deepEqual([...bands].sort(), ["durable anchor", "heavy finisher", "technical rusher", "tempo skirmisher"].sort());
  const hattori = ATLAS_LEGENDS.find((legend) => legend.id === "hattori");
  const plan = LEGEND_GAMEPLAN_ENTRIES.find((item) => item.tags.includes("hattori"));
  assert.equal(hattori.stats.speed, 8);
  assert.match(plan.summary, /leans speed/);
  assert.ok(plan.tags.includes("tempo skirmisher"));
});
