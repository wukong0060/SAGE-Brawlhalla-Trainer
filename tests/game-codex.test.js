import test from "node:test";
import assert from "node:assert/strict";
import {
  CODEX_SEED, CODEX_STATS, CODEX_CATEGORIES, CODEX_VIEWS, MAX_CODEX_RECORDS,
  validateCodexRecord, validateCodexStore, isRecordStale, searchCodex,
  filterCodex, codexPatchTimeline, getCodexCategories, countStaleRecords
} from "../src/game-codex.js";

test("codex seed store validates as a whole and carries provenance on every record", () => {
  const store = validateCodexStore(CODEX_SEED);
  assert.equal(store.length, CODEX_SEED.length);
  for (const record of store) {
    assert.ok(record.provenance.sourceUrl.startsWith("https://"), `${record.id} needs an https source`);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(record.provenance.checkedOn), `${record.id} needs a check date`);
    assert.ok(CODEX_CATEGORIES.includes(record.category));
    assert.ok(CODEX_VIEWS.includes(record.relatedView), `${record.id} deep-links to a real view`);
  }
});

test("codex seed has unique ids and stays inside store bounds", () => {
  const ids = CODEX_SEED.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(CODEX_SEED.length <= MAX_CODEX_RECORDS);
  assert.ok(CODEX_STATS.recordCount === CODEX_SEED.length);
});

test("weapon-class coverage lists all fourteen classes", () => {
  const weapons = CODEX_SEED.filter((r) => r.category === "Weapon class");
  assert.equal(weapons.length, 14);
  for (const weapon of weapons) {
    assert.ok(weapon.facts.some((fact) => /not recorded without a verified source/.test(fact)),
      `${weapon.id} must keep the no-fabrication boundary visible`);
  }
});

test("patch timeline records the audited patches with their official sources", () => {
  const timeline = codexPatchTimeline(CODEX_SEED);
  assert.equal(timeline.length, 3);
  assert.deepEqual(timeline.map((patch) => patch.id), ["patch-11-02", "patch-11-01", "patch-11-00"]);
  const current = timeline.find((patch) => patch.id === "patch-11-02");
  const prior = timeline.find((patch) => patch.id === "patch-11-01");
  const earliest = timeline.find((patch) => patch.id === "patch-11-00");
  assert.ok(current && prior && earliest, "11.02, 11.01 and 11.00 are recorded");
  assert.equal(current.patch.since, "11.02");
  assert.equal(current.verification, "Officially documented");
  assert.equal(current.provenance.sourceKind, "Official patch notes");
  assert.match(current.provenance.sourceUrl, /patch-1102-my-hero-academia/);
  assert.match(current.facts.join(" "), /My Hero Academia/);
  assert.match(current.facts.join(" "), /weapon-spawn viewer/i);
  assert.match(current.facts.join(" "), /Open Beta/);
  assert.match(current.summary, /Current official patch entry/);
  assert.equal(prior.patch.since, "11.01");
  assert.equal(prior.verification, "Officially documented");
  assert.equal(prior.provenance.sourceKind, "Official patch notes");
  assert.match(prior.facts.join(" "), /Morgwyn/);
  assert.match(prior.facts.join(" "), /no legend\/weapon balance changes/i);
  assert.equal(earliest.patch.since, "11.00");
  assert.ok(earliest.facts.some((fact) => /pending in-game validation/.test(fact)));
  assert.equal(earliest.provenance.sourceKind, "Official patch notes");
});

test("validation rejects records without an https source url", () => {
  assert.throws(() => validateCodexRecord({
    id: "bad-url", category: "Terminology", title: "Broken record", summary: "Missing source URL entirely.",
    facts: ["A fact that is long enough to pass."], provenance: { sourceKind: "Community-maintained wiki", sourceTitle: "Somewhere", sourceUrl: "", checkedOn: "2026-11-07", reviewDays: 90 },
    patch: { since: "11.00", until: null }, verification: "Community-referenced", confidence: "Low",
    relatedView: "codex", relatedLabel: "Back"
  }), /sourceUrl/);
});

test("validation rejects unknown categories, invalid dates and non-codex views", () => {
  const base = {
    id: "probe", category: "Terminology", title: "Probe record", summary: "A probe summary long enough.",
    facts: ["A fact that is long enough to pass."],
    provenance: { sourceKind: "Community-maintained wiki", sourceTitle: "Wiki", sourceUrl: "https://example.test/a", checkedOn: "2026-11-07", reviewDays: 90 },
    patch: { since: "11.00", until: null }, verification: "Community-referenced", confidence: "Low",
    relatedView: "codex", relatedLabel: "Back"
  };
  assert.throws(() => validateCodexRecord({ ...base, category: "Not a category" }), /category/);
  assert.throws(() => validateCodexRecord({
    ...base, provenance: { ...base.provenance, checkedOn: "2026-13-40" }
  }), /checkedOn/);
  assert.throws(() => validateCodexRecord({ ...base, relatedView: "not-a-view" }), /relatedView/);
  assert.throws(() => validateCodexRecord({
    ...base, provenance: { ...base.provenance, reviewDays: 3 }
  }), /reviewDays/);
  assert.throws(() => validateCodexRecord({
    ...base, provenance: { ...base.provenance, sourceUrl: "http://insecure.example" }
  }), /https/);
});

test("search matches across title, summary, facts and tags and returns nothing for gibberish", () => {
  assert.ok(searchCodex(CODEX_SEED, "scythe").some((r) => r.id === "weapon-scythe"));
  assert.ok(searchCodex(CODEX_SEED, "dodge").some((r) => r.id === "mechanic-dodge-evasion"));
  assert.ok(searchCodex(CODEX_SEED, "patch balance").some((r) => r.id === "patch-11-00"));
  assert.equal(searchCodex(CODEX_SEED, "zzzqqquuux").length, 0);
  assert.equal(searchCodex(CODEX_SEED, "").length, CODEX_SEED.length);
});

test("filters narrow by category, verification and source kind", () => {
  const byCategory = filterCodex(CODEX_SEED, { category: "Weapon class" });
  assert.equal(byCategory.length, 14);
  assert.deepEqual(getCodexCategories(byCategory), ["Weapon class"]);
  const official = filterCodex(CODEX_SEED, { sourceKind: "Official API" });
  assert.ok(official.length >= 2);
  const documented = filterCodex(CODEX_SEED, { verification: "Officially documented" });
  assert.ok(documented.every((r) => r.verification === "Officially documented"));
  assert.equal(filterCodex(CODEX_SEED, { category: "Terminology" }).every((r) => r.category === "Terminology"), true);
});

test("stale detection honours the review horizon deterministically", () => {
  const staleRecord = validateCodexRecord({
    id: "stale-probe", category: "Terminology", title: "Stale probe", summary: "A record used to test staleness.",
    facts: ["A fact that is long enough to pass."],
    provenance: { sourceKind: "Community-maintained wiki", sourceTitle: "Wiki", sourceUrl: "https://example.test/s", checkedOn: "2026-01-01", reviewDays: 90 },
    patch: { since: "9.00", until: null }, verification: "Community-referenced", confidence: "Low",
    relatedView: "codex", relatedLabel: "Back"
  });
  assert.equal(isRecordStale(staleRecord, "2026-03-31"), false);
  assert.equal(isRecordStale(staleRecord, "2026-04-01"), true);
  assert.equal(isRecordStale(staleRecord, "2026-01-01"), false);

  const withStale = [...CODEX_SEED, staleRecord];
  assert.equal(countStaleRecords(CODEX_SEED, "2026-11-07"), 0);
  assert.equal(countStaleRecords(withStale, "2026-11-07"), 1);
  assert.equal(filterCodex(withStale, { includeStale: false, today: "2026-11-07" }).length, CODEX_SEED.length);
});

test("codex facts never contain frame, damage or combo-truth claims", () => {
  const risky = /(frame [0-9]|[0-9]+ frames|\bdeals [0-9]+ damage|damage: ?[0-9]|is a true combo)/i;
  for (const record of CODEX_SEED) {
    for (const fact of record.facts) {
      assert.doesNotMatch(fact, risky, `${record.id} fact crosses the mechanics-evidence boundary: ${fact}`);
    }
  }
});

test("historical records keep a closed patch scope when superseded", () => {
  const closed = validateCodexRecord({
    id: "historical-probe", category: "Universal mechanics", title: "Historical probe",
    summary: "A record that a newer patch superseded.",
    facts: ["A fact that is long enough to pass."],
    provenance: { sourceKind: "Community-maintained wiki", sourceTitle: "Wiki", sourceUrl: "https://example.test/h", checkedOn: "2026-09-01", reviewDays: 90 },
    patch: { since: "9.00", until: "10.09" }, verification: "Community-referenced", confidence: "Low",
    relatedView: "codex", relatedLabel: "Back"
  });
  assert.equal(closed.patch.until, "10.09");
});
