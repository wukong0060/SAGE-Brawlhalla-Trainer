/**
 * M-A (v12.5.0): legend gameplans into the Training Director's one-focus
 * flow, and the Weapon Matrix's bridge into the matchup doctrine library.
 *
 * Engine contract:
 *  - getLegendGameplan resolves every Atlas legend (id/name/LG id) into the
 *    structured neutral/kill lines the composed LG-1xx entries carry, with a
 *    compact one-focus statement inside the recommendation contract limits.
 *  - The director's "legend-gameplan" rule slots after "user-override",
 *    before "repeated-tendency"; the review gate outranks everything; a
 *    malformed selection warns instead of silently disappearing.
 *  - Accepting the gameplan focus puts a valid record in the ledger with the
 *    LG entry as drillRef + hypothesis evidence.
 *
 * Wiring contract (static, since app.js needs a DOM to run):
 *  - index.html carries the #director-gameplan controls.
 *  - app.js feeds legendGameplan into the director bundle and renders the
 *    doctrine lines + clear control.
 *  - builder-ui.js exposes the matrix "Matchup doctrine" bridge and app.js
 *    wires it to the companion's openMatchupDoctrine.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  getLegendGameplan, legendGameplanOptions,
  COMPANION_KNOWLEDGE_ENTRIES, LEGEND_GAMEPLAN_ENTRIES
} from "../src/companion/knowledge.js";
import { ATLAS_LEGENDS, ATLAS_LEGEND_COUNT } from "../src/atlas-legends-data.js";
import {
  DIRECTOR_RULES, buildTrainingDirectorState,
  acceptFocusRecord, normalizeFocusStore, createEmptyFocusStore
} from "../src/training-director.js";
import { RECOMMENDATION_SCHEMA } from "../src/contracts.js";

test("the ladder documents the gameplan rule in its priority slot", () => {
  assert.deepEqual(DIRECTOR_RULES, ["review-due", "user-override", "legend-gameplan", "repeated-tendency", "training-room", "adaptive-fallback", "cold-start"]);
});

test("every atlas legend resolves to a structured gameplan", () => {
  assert.equal(legendGameplanOptions().length, ATLAS_LEGEND_COUNT);
  assert.equal(LEGEND_GAMEPLAN_ENTRIES.length, ATLAS_LEGEND_COUNT);
  for (const legend of ATLAS_LEGENDS) {
    const plan = getLegendGameplan(legend.id);
    assert.ok(plan, `${legend.id}: gameplan resolves by id`);
    assert.match(plan.entryId, /^LG-\d+$/, `${legend.id}: entry id shape`);
    assert.equal(plan.legendName, legend.name);
    assert.equal(plan.weapons.length, 2, `${legend.id}: two weapon lines`);
    assert.equal(plan.lines.length, 4, `${legend.id}: opening+closing per weapon`);
    for (const line of plan.lines) {
      assert.ok(line.line.trim().length > 20, `${legend.id}: doctrine line has substance`);
      assert.ok(["opening", "closing"].includes(line.phase));
    }
    assert.ok(plan.statement.length <= 400, `${legend.id}: statement inside the 400-char contract limit`);
    assert.ok(plan.statement.includes(legend.name) && plan.statement.includes(plan.entryId));
    assert.ok(plan.provenance?.checkedOn, `${legend.id}: provenance travels`);
    // name and LG-id lookups agree with the id lookup
    assert.equal(getLegendGameplan(legend.name)?.entryId, plan.entryId);
    assert.equal(getLegendGameplan(plan.entryId)?.entryId, plan.entryId);
  }
});

test("unknown and empty refs resolve to null, not a fabricated plan", () => {
  assert.equal(getLegendGameplan(null), null);
  assert.equal(getLegendGameplan(""), null);
  assert.equal(getLegendGameplan("not-a-legend"), null);
  assert.equal(getLegendGameplan("LG-99999"), null);
});

test("the gameplan rule fires with the doctrine lines and cites the LG entry", () => {
  const plan = getLegendGameplan("hattori");
  const state = buildTrainingDirectorState({ legendGameplan: plan, now: new Date("2026-11-24T10:00:00Z") });
  assert.equal(state.rule, "legend-gameplan");
  assert.deepEqual(state.gameplan, { entryId: plan.entryId, legendName: plan.legendName });
  assert.equal(state.focus.focus.statement, plan.statement);
  assert.equal(state.focus.focus.drillRef, plan.entryId);
  assert.equal(state.focus.focus.category, "general");
  assert.equal(state.focus.confidence, "low");
  assert.equal(state.focus.evidence.length, 1);
  assert.equal(state.focus.evidence[0].id, plan.entryId);
  assert.equal(state.focus.evidence[0].kind, "hypothesis", "doctrine is a hypothesis, not a recorded fact");
  assert.ok(state.focus.observation.includes(plan.entryId));
  assert.ok(state.focus.observation.includes("opening"));
  assert.ok(state.rationale.includes("legend-gameplan"));
});

test("the review gate and a hand-pinned focus outrank the gameplan", () => {
  const plan = getLegendGameplan("hattori");
  // A due review blocks everything:
  const active = acceptFocusRecord(
    createEmptyFocusStore(),
    buildTrainingDirectorState({ legendGameplan: plan, now: new Date("2026-11-20T10:00:00Z") }),
    new Date("2026-11-20T10:00:00Z")
  );
  const gated = buildTrainingDirectorState({ legendGameplan: plan, focusStore: active, now: new Date("2026-11-24T10:00:00Z") });
  assert.equal(gated.rule, "review-due", "the review gate still wins over the pinned gameplan");
  // An explicit user override wins over the gameplan:
  const overridden = buildTrainingDirectorState({
    legendGameplan: plan,
    overrideFocus: { statement: "My own focus: dash-dance timing" },
    now: new Date("2026-11-24T10:00:00Z")
  });
  assert.equal(overridden.rule, "user-override");
  // A repeated tendency does NOT outrank the deliberate gameplan choice:
  const tendency = buildTrainingDirectorState({
    legendGameplan: plan,
    tendencies: { opponents: [{ id: "opp-1", name: "Rival", observations: [{ id: "t1", statement: "dodge-in after whiff", category: "defence", status: "repeated", updatedAt: "2026-11-23T00:00:00Z", evidence: [{ kind: "support", reportId: "r1" }, { kind: "support", reportId: "r2" }] }] }] },
    reports: [{ id: "r1", createdAt: "2026-11-22T00:00:00Z" }, { id: "r2", createdAt: "2026-11-23T00:00:00Z" }],
    now: new Date("2026-11-24T10:00:00Z")
  });
  assert.equal(tendency.rule, "legend-gameplan");
});

test("a malformed gameplan warns and falls through to the next rule", () => {
  const broken = buildTrainingDirectorState({ legendGameplan: { entryId: "LG-101" }, now: new Date("2026-11-24T10:00:00Z") });
  assert.equal(broken.rule, "cold-start", "missing fields fall through the ladder");
  assert.ok(broken.warnings.some((warning) => warning.includes("gameplan")), "the ignore is visible, not silent");
  const notAnObject = buildTrainingDirectorState({ legendGameplan: "hattori", now: new Date("2026-11-24T10:00:00Z") });
  assert.equal(notAnObject.rule, "cold-start");
  assert.ok(notAnObject.warnings.length >= 1);
  assert.equal(buildTrainingDirectorState({ legendGameplan: null, now: new Date() }).warnings.length, 0, "null input is the normal no-selection path");
});

test("accepting the gameplan focus produces a valid ledger record", () => {
  const plan = getLegendGameplan("morgwyn");
  const state = buildTrainingDirectorState({ legendGameplan: plan, now: new Date("2026-11-24T10:00:00Z") });
  const store = acceptFocusRecord(createEmptyFocusStore(), state, new Date("2026-11-24T10:00:00Z"));
  const clean = normalizeFocusStore(store);
  assert.ok(clean.activeFocus, "the gameplan focus is active");
  assert.equal(clean.activeFocus.recommendation.focus.drillRef, plan.entryId);
  assert.equal(clean.activeFocus.recommendation.schema, RECOMMENDATION_SCHEMA);
  assert.equal(clean.activeFocus.status, "active");
  assert.equal(clean.history.length, 0);
});

test("the static wiring exists: director picker, bundle input, matrix doctrine bridge", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="director-gameplan"/);
  assert.match(html, /id="director-gameplan-set"/);
  assert.match(html, /id="director-gameplan-clear"/);
  assert.match(html, /id="director-gameplan-lines"/);
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(app, /legendGameplan: state\.directorGameplan \?\? null/);
  assert.match(app, /import \{ getLegendGameplan, legendGameplanOptions \} from "\.\/companion\/knowledge\.js";/);
  assert.match(app, /openMatchupDoctrine/);
  const builder = readFileSync(new URL("../src/builder-ui.js", import.meta.url), "utf8");
  assert.match(builder, /matrix-doctrine-open/);
  assert.match(builder, /deps\.openMatchupDoctrine\(/);
  const companion = readFileSync(new URL("../src/companion/ui.js", import.meta.url), "utf8");
  assert.match(companion, /openMatchupDoctrine: \(weaponA, weaponB\)/);
  assert.match(companion, /searchCompanionKnowledge\(query, \{ domain: "matchup-theory"/);
});

test("the companion library grew with the accessor without breaking its contracts", () => {
  // One LG entry per legend + the ten methodology entries, all in the LG domain:
  const lg = COMPANION_KNOWLEDGE_ENTRIES.filter((entry) => entry.domain === "legend-gameplans");
  assert.equal(lg.length, ATLAS_LEGEND_COUNT + 10);
});
