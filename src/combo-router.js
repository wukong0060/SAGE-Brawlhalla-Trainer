// SAGE FORGE — Combo Route Builder (v10.0.0).
// The FORGE Expansion Directive's "Combo Architect" cluster, scoped to what
// this platform can honestly ship: a named, ordered ROUTE composed strictly
// from entries that already exist in the provenance-gated weapons catalog
// (src/weapons-catalog.js). The builder re-sequences and annotates; it never
// invents a combo, a window, a damage value or a frame number.
//
// Honesty envelope (enforced here, printed in UI):
//  - Every step must reference a catalogued entry id — free-text "moves" are
//    structurally impossible, so an unverified combo cannot be smuggled in.
//  - Each step inherits the catalog entry's provenance (community-referenced,
//    awaitingValidation where applicable) and its Training-Mode verification
//    procedure; the route prints the union.
//  - Routes carry no damage-percentage claims and no frame data; damage-band
//    labels are the catalog's own styling bands, printed as such.

import { WEAPONS_CATALOG, WEAPON_IDS } from "./weapons-catalog.js";

export const ROUTE_SCHEMA = "forge.combo-route.v1";
export const ROUTE_STORE_FORMAT = "forge.combo-routes.v1";
export const ROUTE_STORAGE_KEY = "forge.combo-routes.v1";
export const ROUTES_CAP = 60;
export const ROUTE_STEPS_MAX = 6;
export const ROUTE_NAME_MAX = 60;

export const ROUTE_GOALS = Object.freeze({
  openers: { label: "Openers", kinds: ["trueCombo", "string"], note: "Entries that start a fight from neutral or convert first contact." },
  punish: { label: "Punishes", kinds: ["dodgeRead"], note: "Entries that punish an expected dodge direction." },
  kill: { label: "Kill confirms", kinds: ["killConfirm"], note: "Entries the catalog marks as close-to-ledge conversion tools." },
  neutral: { label: "Neutral tools", kinds: ["neutralTool"], note: "Space-claiming and bait entries for the neutral game." },
  all: { label: "All catalogued entries", kinds: ["trueCombo", "string", "dodgeRead", "killConfirm", "neutralTool"], note: "Every entry kind the catalog holds for the weapon." }
});

export const ROUTE_BOUNDARIES = Object.freeze({
  composition: "Routes re-sequence catalogued entries only. A step that does not point at an existing catalog entry id is rejected — there is no free-text move input anywhere in the builder.",
  provenance: "Every step inherits its catalog entry's provenance verbatim (community-referenced, with the entry's confidence and verification note). Nothing is upgraded or re-labelled.",
  damage: "Routes carry the catalog's damage-band styling labels only. Forge records no damage values and no frame data; boundary 3 of KNOWN_LIMITATIONS applies.",
  verification: "The catalog's Training-Mode verification procedure is printed on every step and on the route as a whole. A route is a study plan, not a confirmed in-game truth."
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const KIND_BY_FIELD = Object.freeze([
  ["trueCombos", "trueCombo"],
  ["strings", "string"],
  ["dodgeReads", "dodgeRead"],
  ["killConfirms", "killConfirm"],
  ["neutralTools", "neutralTool"]
]);

/**
 * Flatten the catalog into route-addressable entries. Each entry keeps its
 * catalog id as `ref`, its kind, the weapon it belongs to and its full
 * provenance + verification payload (passed through untouched).
 */
export function buildRouteCatalog(weaponId = null) {
  const entries = [];
  for (const weapon of WEAPONS_CATALOG) {
    if (weaponId && weapon.id !== weaponId) continue;
    for (const [field, kind] of KIND_BY_FIELD) {
      for (const raw of weapon[field] ?? []) {
        entries.push({
          ref: raw.id,
          weaponId: weapon.id,
          weaponName: weapon.name,
          kind,
          route: raw.route,
          damageBand: [...(raw.damageBand ?? [])],
          positioning: raw.positioning ?? "",
          executionCue: raw.executionCue ?? raw.waitNote ?? "",
          windowNote: raw.windowNote ?? "",
          verify: raw.verify ?? "",
          provenance: { ...raw.provenance }
        });
      }
    }
  }
  return entries;
}

const PROVENANCE_KINDS = Object.freeze(["officially-documented", "community-referenced", "self-report", "synthetic"]);
void PROVENANCE_KINDS;

/** Validate one route step against the live catalog (fail-closed). */
export function validateRouteStep(input, catalog = null) {
  const entries = catalog ?? buildRouteCatalog();
  if (!isRecord(input)) throw new Error("route step must be an object");
  if (typeof input.ref !== "string" || !input.ref.trim()) throw new Error("route step needs a catalog entry ref");
  const entry = entries.find((candidate) => candidate.ref === input.ref);
  if (!entry) throw new Error(`unknown catalog entry "${input.ref}" — routes reference catalogued entries only, never free-text moves`);
  const step = { ref: entry.ref, kind: entry.kind, weaponId: entry.weaponId, route: entry.route, provenance: { ...entry.provenance } };
  if (input.note !== undefined) {
    if (typeof input.note !== "string" || input.note.length > 160) throw new Error("step note must be a string of at most 160 characters");
    step.note = input.note.trim();
  }
  return Object.freeze(step);
}

/**
 * Build a named route. Fail-closed on every rule: 1..ROUTE_STEPS_MAX steps,
 * every step resolvable, name bounded, goal known. The route never mutates
 * catalog data — it stores refs and re-resolves on render.
 */
export function buildRoute({ id, name, weaponId, goal = "all", steps, notes = "", createdAt } = {}) {
  if (typeof name !== "string" || !name.trim() || name.length > ROUTE_NAME_MAX) {
    throw new Error(`route name must be a string of 1-${ROUTE_NAME_MAX} characters`);
  }
  if (!Array.isArray(steps) || steps.length < 1 || steps.length > ROUTE_STEPS_MAX) {
    throw new Error(`route needs 1-${ROUTE_STEPS_MAX} steps`);
  }
  if (!WEAPON_IDS.includes(weaponId)) throw new Error(`unknown weapon "${weaponId}"`);
  if (!ROUTE_GOALS[goal]) throw new Error(`unknown route goal "${goal}"`);
  if (!weaponId) throw new Error("route needs a weapon");
  const catalog = buildRouteCatalog(weaponId);
  const validated = steps.map((step) => validateRouteStep(step, catalog));
  const provenanceKinds = [...new Set(validated.map((step) => step.provenance.sourceKind).filter(Boolean))];
  const confidence = validated.every((step) => step.provenance.confidence === "medium") ? "medium" : "low";
  const record = {
    schema: ROUTE_SCHEMA,
    id: typeof id === "string" && id.trim() ? id.trim().slice(0, 60) : `route-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
    name: name.trim(),
    weaponId,
    goal,
    steps: validated,
    notes: typeof notes === "string" ? notes.slice(0, 400) : "",
    createdAt: createdAt ?? new Date().toISOString(),
    summary: {
      stepCount: validated.length,
      kinds: [...new Set(validated.map((step) => step.kind))],
      damageBands: [...new Set(validated.flatMap((step, index) => catalog.find((entry) => entry.ref === validated[index].ref)?.damageBand ?? []))],
      provenanceKinds,
      confidence,
      allStepsRequireVerification: true
    },
    boundaries: ROUTE_BOUNDARIES
  };
  return Object.freeze(record);
}

/** Human-readable verification sheet for a route (used by UI and exports). */
export function routeVerificationSheet(route) {
  if (!isRecord(route) || route.schema !== ROUTE_SCHEMA) throw new Error("routeVerificationSheet needs a validated combo route");
  const catalog = buildRouteCatalog(route.weaponId);
  const lines = route.steps.map((step, index) => {
    const entry = catalog.find((candidate) => candidate.ref === step.ref);
    const cue = entry?.executionCue ? ` Cue: ${entry.executionCue}` : "";
    const window = entry?.windowNote ? ` Window: ${entry.windowNote}` : "";
    return `${index + 1}. ${entry?.route ?? step.route}${cue}${window} Verify: ${entry?.verify ?? "confirm in Training Mode and record the patch"}`;
  });
  return {
    routeId: route.id,
    steps: lines,
    footer: `${ROUTE_BOUNDARIES.verification} Provenance kinds: ${route.summary.provenanceKinds.join(", ") || "as catalogued"}.`
  };
}

/** Suggest a route for a goal by taking the catalog's own order (no scoring magic). */
export function suggestRoute({ weaponId, goal = "all", maxSteps = ROUTE_STEPS_MAX }) {
  if (!ROUTE_GOALS[goal]) throw new Error(`unknown route goal "${goal}"`);
  const catalog = buildRouteCatalog(weaponId).filter((entry) => ROUTE_GOALS[goal].kinds.includes(entry.kind));
  const steps = catalog.slice(0, Math.max(1, Math.min(ROUTE_STEPS_MAX, maxSteps))).map((entry) => ({ ref: entry.ref }));
  if (!steps.length) throw new Error(`no catalogued entries for weapon "${weaponId}" and goal "${goal}"`);
  return buildRoute({ name: `${goal} · suggested`, weaponId, goal, steps });
}

/** Persist routes (cap ROUTES_CAP, fail-closed JSON parse). */
export function saveRoutes(routes, storage = globalThis.localStorage) {
  if (!Array.isArray(routes)) throw new Error("routes must be an array");
  if (routes.length > ROUTES_CAP) throw new Error(`route store exceeds its ${ROUTES_CAP}-route cap`);
  const payload = { format: ROUTE_STORE_FORMAT, savedAt: new Date().toISOString(), routes };
  storage?.setItem?.(ROUTE_STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

export function loadRoutes(storage = globalThis.localStorage) {
  let raw = null;
  try {
    raw = storage?.getItem?.(ROUTE_STORAGE_KEY) ?? null;
  } catch {
    return [];
  }
  if (!raw) return [];
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!isRecord(parsed) || parsed.format !== ROUTE_STORE_FORMAT || !Array.isArray(parsed.routes)) return [];
  return parsed.routes.filter((route) => isRecord(route) && route.schema === ROUTE_SCHEMA);
}

export function deleteRoute(routes, id) {
  if (!Array.isArray(routes)) throw new Error("routes must be an array");
  return routes.filter((route) => route?.id !== id);
}
