// Tests for the Multi-Source Research & Patch Intelligence Hub (Blueprint D,
// v9.3.0). The 5-tier trust hierarchy, staleness flags, tier-tagged
// deterministic synthesis and the "never invents, never auto-writes" rules
// are the point of this engine.
import test from "node:test";
import assert from "node:assert/strict";
import {
  RESEARCH_HUB_SCHEMA,
  TRUST_TIERS,
  tierByLabel,
  createResearchIndex,
  searchResearch,
  synthesizeResearch,
  summarizeResearchHub,
  validateResearchHub,
  SEED_RECORDS,
} from "../src/research-hub.js";

test("the trust hierarchy is the documented five tiers in order", () => {
  assert.equal(TRUST_TIERS.length, 5);
  assert.deepEqual(TRUST_TIERS.map((tier) => tier.tier), [1, 2, 3, 4, 5]);
  assert.match(TRUST_TIERS[0].description, /balance truth/);
  assert.match(TRUST_TIERS[4].label, /AI interpretation/);
  assert.equal(tierByLabel(3).horizonDays, 90);
  assert.throws(() => tierByLabel(6), RangeError);
  assert.throws(() => tierByLabel(0), RangeError);
});

test("seed records build a validated index with zero invented facts", () => {
  const index = createResearchIndex();
  assert.equal(index.records.length, SEED_RECORDS.length);
  for (const record of index.records) {
    assert.ok(record.id.startsWith("T"), `${record.id} must be tier-tagged`);
    assert.match(record.checkedDate, /^\d{4}-\d{2}-\d{2}$/);
    if (record.sourceUrl) assert.match(record.sourceUrl, /^https:\/\//);
  }
  assert.throws(() => createResearchIndex([{ id: "x", tier: 9, title: "t", claim: "c", checkedDate: "2026-11-01" }]));
  assert.throws(() => createResearchIndex([{ id: "x", tier: 1, title: "t", claim: "c", checkedDate: "2026-13-01" }]));
  assert.throws(() => createResearchIndex([{ id: "x", tier: 1, title: "t", claim: "c", checkedDate: "2026-11-01", sourceUrl: "http://insecure.example" }]));
  assert.throws(() => createResearchIndex("nope"), TypeError);
});

test("search scores, filters by tier and never leaks across tiers", () => {
  const index = createResearchIndex();
  const hits = searchResearch(index, "weapon-throw modifiers");
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].record.id, "T3-throw-modifiers");
  const officialOnly = searchResearch(index, "patch balance", { tier: 1 });
  assert.ok(officialOnly.length >= 1);
  for (const hit of officialOnly) assert.equal(hit.record.tier, 1);
  const nothing = searchResearch(index, "zzzz-not-a-real-term");
  assert.equal(nothing.length, 0);
  assert.throws(() => searchResearch(index, "x", { tier: 9 }), RangeError);
  assert.throws(() => searchResearch(null, "x"), TypeError);
});

test("staleness flags fire exactly when the review horizon lapses", () => {
  const index = createResearchIndex();
  const fresh = searchResearch(index, "dash-jump", { today: "2026-11-13" });
  assert.equal(fresh[0].stale, false);
  const stale = searchResearch(index, "dash-jump", { today: "2027-06-01" });
  assert.equal(stale[0].stale, true);
  const today = searchResearch(index, "patch");
  assert.equal(today[0].stale, null); // unknown today → honest null, not a guess
});

test("deterministic synthesis cites tier tags, flags stale rows and names the gaps", () => {
  const index = createResearchIndex();
  const result = synthesizeResearch(index, "how do weapon throws compare in speed?");
  assert.equal(result.schema, RESEARCH_HUB_SCHEMA);
  assert.ok(result.citations.length >= 1);
  for (const citation of result.citations) {
    assert.match(citation.tierTag, /^\[Tier \d/);
    assert.ok(citation.sourceTitle);
  }
  const tierTags = result.citations.map((citation) => citation.tier);
  assert.ok(!tierTags.includes(5), "offline synthesis must not fabricate Tier 5");
  const gapTiers = result.gaps.map((gap) => gap.tier);
  assert.ok(gapTiers.includes(2));
  assert.ok(gapTiers.includes(5));
  assert.match(result.gaps.find((gap) => gap.tier === 5).gap, /sidecar/);
  assert.ok(result.drillPreset && /Training Mode/.test(result.drillPreset.suggestion));
  assert.match(result.answer.method, /tiers are never merged/);
  // determinism
  const again = synthesizeResearch(index, "how do weapon throws compare in speed?");
  assert.deepEqual(result, again);
});

test("synthesis with a stale record flags it instead of trusting it", () => {
  const index = createResearchIndex();
  const result = synthesizeResearch(index, "dash-jump window", { today: "2027-06-01" });
  const dash = result.citations.find((citation) => citation.title === "Dash-jump input window");
  assert.ok(dash);
  assert.equal(dash.stale, true);
});

test("empty matches produce an honest no-invention answer", () => {
  const index = createResearchIndex();
  const result = synthesizeResearch(index, "zzzz qqqq xxxx");
  assert.equal(result.citations.length, 0);
  assert.match(result.answer.headline, /nothing is invented/);
  assert.equal(result.drillPreset, null);
  assert.throws(() => synthesizeResearch(index, "hi"), RangeError);
  assert.throws(() => synthesizeResearch(index, ""), RangeError);
});

test("tier-5 records can exist only when explicitly user-provided", () => {
  const index = createResearchIndex([
    ...SEED_RECORDS,
    {
      id: "T5-user-note",
      tier: 5,
      title: "User notebook observation",
      claim: "The user recorded a personal observation in their match notebook.",
      sourceTitle: "User notebook",
      checkedDate: "2026-11-10",
      reviewHorizonDays: 0,
      tags: ["user"],
    },
  ]);
  const hits = searchResearch(index, "notebook observation", { today: "2026-11-13" });
  assert.equal(hits[0].record.tier, 5);
  assert.equal(hits[0].stale, false); // horizon 0 → never stale, but never trusted either
  assert.equal(hits[0].record.reviewHorizonDays, 0);
});

test("summary + fail-closed validator", () => {
  const summary = summarizeResearchHub();
  assert.equal(summary.schema, RESEARCH_HUB_SCHEMA);
  assert.equal(summary.tiers, 5);
  assert.equal(summary.seedRecords, SEED_RECORDS.length);
  const validated = validateResearchHub();
  assert.equal(validated.tiers, 5);
});

test("the Patch 11.02 official record supersedes 11.00 as the current balance baseline", () => {
  const current = SEED_RECORDS.find((record) => record.id === "T1-patch-1102-record");
  assert.ok(current, "T1-patch-1102-record is seeded");
  assert.equal(current.tier, 1);
  assert.equal(current.patchScope, "11.02");
  assert.equal(current.checkedDate, "2026-12-24");
  assert.equal(current.sourceUrl, "https://www.brawlhalla.com/news/patch-1102-my-hero-academia/");
  assert.match(current.claim, /qualitative balance adjustments/);
  assert.match(current.claim, /weapon-spawn/);
  const prior = SEED_RECORDS.find((record) => record.id === "T1-patch-1100-record");
  assert.match(prior.claim, /superseded as the balance baseline by Patch 11\.02/);
  const index = createResearchIndex();
  const hits = searchResearch(index, "11.02 balance", { tier: 1, today: "2026-12-24" });
  assert.equal(hits[0].record.id, "T1-patch-1102-record");
  assert.equal(hits[0].stale, false);
  const expired = searchResearch(index, "11.02 balance", { tier: 1, today: "2027-06-01" });
  assert.equal(expired[0].stale, true, "tier-1 horizon lapses after 30 days");
});
