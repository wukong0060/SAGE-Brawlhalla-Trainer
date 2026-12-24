// Combo Route Builder (v11.0.0) — catalog-only composition, provenance
// inheritance, verification sheet, suggestion, store round-trip.
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRouteCatalog, validateRouteStep, buildRoute, routeVerificationSheet,
  suggestRoute, saveRoutes, loadRoutes, deleteRoute,
  ROUTE_SCHEMA, ROUTE_GOALS, ROUTE_STEPS_MAX, ROUTES_CAP, ROUTE_BOUNDARIES
} from "../src/combo-router.js";

const fakeStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
};

test("the route catalog flattens every catalogued entry with provenance", () => {
  const catalog = buildRouteCatalog();
  assert.ok(catalog.length >= 80, `catalog holds ${catalog.length} entries across 15 weapons`);
  for (const entry of catalog) {
    assert.ok(["trueCombo", "string", "dodgeRead", "killConfirm", "neutralTool"].includes(entry.kind));
    assert.ok(entry.route.length >= 2);
    assert.ok(entry.provenance && typeof entry.provenance.sourceKind === "string", `${entry.ref} keeps its provenance`);
    assert.ok(entry.verify.length > 10, `${entry.ref} carries a verification procedure`);
  }
  const sword = buildRouteCatalog("sword");
  assert.ok(sword.every((entry) => entry.weaponId === "sword"));
});

test("steps validate against the catalog only — free-text moves are impossible", () => {
  const catalog = buildRouteCatalog("sword");
  const step = validateRouteStep({ ref: "sword-tc-1", note: "works for me" }, catalog);
  assert.equal(step.ref, "sword-tc-1");
  assert.equal(step.note, "works for me");
  assert.equal(step.provenance.sourceKind, "community-referenced");
  assert.throws(() => validateRouteStep({ ref: "my-made-up-combo" }, catalog), /routes reference catalogued entries only/);
  assert.throws(() => validateRouteStep({ ref: "" }, catalog), /needs a catalog entry ref/);
  assert.throws(() => validateRouteStep({ ref: "sword-tc-1", note: "x".repeat(161) }, catalog), /at most 160/);
});

test("buildRoute fail-closes and prints its honesty boundaries", () => {
  const route = buildRoute({
    name: "Sword opener study",
    weaponId: "sword",
    goal: "openers",
    steps: [{ ref: "sword-tc-1" }, { ref: "sword-tc-2" }, { ref: "sword-str-1", note: "rhythm focus" }]
  });
  assert.equal(route.schema, ROUTE_SCHEMA);
  assert.equal(route.summary.stepCount, 3);
  assert.deepEqual(route.summary.kinds, ["trueCombo", "string"]);
  assert.ok(route.summary.provenanceKinds.includes("community-referenced"));
  assert.match(route.boundaries.composition, /catalogued entries only/);
  assert.match(ROUTE_BOUNDARIES.damage, /no damage values/i);
  assert.throws(() => buildRoute({ name: "", weaponId: "sword", steps: [{ ref: "sword-tc-1" }] }), /route name/);
  assert.throws(() => buildRoute({ name: "ok name", weaponId: "sword", steps: [] }), /1-6 steps|route needs/);
  assert.throws(() => buildRoute({ name: "ok name", weaponId: "blasters", steps: [{ ref: "sword-tc-1" }] }), /unknown catalog entry/);
  assert.throws(() => buildRoute({ name: "ok name", weaponId: "not-a-weapon", steps: [{ ref: "sword-tc-1" }] }), /unknown weapon/);
  assert.throws(() => buildRoute({ name: "ok name", weaponId: "sword", goal: "magic", steps: [{ ref: "sword-tc-1" }] }), /unknown route goal/);
  assert.throws(() => buildRoute({ name: "", weaponId: "sword", steps: [{ ref: "sword-tc-1" }] }), /route name/);
});

test("suggested routes stay within the goal's entry kinds and the step cap", () => {
  const punish = suggestRoute({ weaponId: "scythe", goal: "punish", maxSteps: 3 });
  const catalog = buildRouteCatalog("scythe");
  for (const step of punish.steps) {
    const entry = catalog.find((candidate) => candidate.ref === step.ref);
    assert.equal(entry.kind, "dodgeRead");
  }
  assert.ok(punish.steps.length <= ROUTE_STEPS_MAX);
  assert.throws(() => suggestRoute({ weaponId: "sword", goal: "nope" }), /unknown route goal/);
});

test("the verification sheet re-prints every step's own procedure", () => {
  const route = buildRoute({ name: "Kill study", weaponId: "hammer", goal: "kill", steps: [{ ref: "hammer-kc-1" }] }).schema === ROUTE_SCHEMA
    ? buildRoute({ name: "Kill study", weaponId: "hammer", goal: "kill", steps: [{ ref: "hammer-kc-1" }] })
    : null;
  const sheet = routeVerificationSheet(route);
  assert.equal(sheet.routeId, route.id);
  assert.equal(sheet.steps.length, 1);
  assert.match(sheet.steps[0], /^1\. /);
  assert.match(sheet.steps[0], /Verify: /);
  assert.match(sheet.footer, /Provenance kinds:/);
  assert.throws(() => routeVerificationSheet({ schema: "nope" }), /validated combo route/);
});

test("route store round-trips and enforces its cap", () => {
  const storage = fakeStorage();
  const route = buildRoute({ name: "Study", weaponId: "sword", steps: [{ ref: "sword-tc-1" }] });
  saveRoutes([route], storage);
  const loaded = loadRoutes(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, route.id);
  assert.deepEqual(loadRoutes({ getItem: () => "{broken" }), [], "corrupt store degrades to empty");
  const many = Array.from({ length: ROUTES_CAP + 1 }, (_, i) => ({ ...route, id: `r${i}` }));
  assert.throws(() => saveRoutes(many, storage), /60-route cap/);
  assert.deepEqual(deleteRoute([route, { id: "other" }], route.id), [{ id: "other" }]);
});

test("every route goal maps to real catalog kinds", () => {
  for (const goal of Object.keys(ROUTE_GOALS)) {
    assert.ok(Array.isArray(ROUTE_GOALS[goal].kinds) && ROUTE_GOALS[goal].kinds.length >= 1);
  }
});
