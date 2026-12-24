// SAGE FORGE — Builder suite UI (v10.0.0): Combo Route Builder, Weapon
// Interaction Matrix, Skill Passport, Knowledge Graph pages plus the Settings
// hub's ForgeCore registry and Universal File Hub panels.
// Every number on screen comes from the deterministic engines in
// src/combo-router.js / src/weapon-matrix.js / src/skill-passport.js /
// src/knowledge-graph.js / src/forge-core.js / src/file-hub.js and the
// validated local stores. Honesty envelopes are printed on-panel, never hidden.

import {
  buildRouteCatalog, buildRoute, suggestRoute, routeVerificationSheet,
  loadRoutes, saveRoutes, deleteRoute, ROUTE_GOALS, ROUTE_BOUNDARIES, ROUTES_CAP
} from "./combo-router.js";
import {
  buildMatrix, validateMatrixNote, saveMatrixNotes, loadMatrixNotes, deleteMatrixNote,
  aggregatePair, matrixHighlights, weaponName, MATRIX_METHOD, MATRIX_BOUNDARIES, DIFFICULTY_BANDS
} from "./weapon-matrix.js";
import {
  buildSkillPassport, passportDelta, loadPassportHistory, recordPassportSnapshot,
  PASSPORT_METHOD, PASSPORT_BOUNDARIES, PASSPORT_HISTORY_CAP
} from "./skill-passport.js";
import {
  buildKnowledgeGraph, queryGraph, shortestPath, graphStats, radialLayout, GRAPH_BOUNDARIES, GRAPH_HOPS_MAX
} from "./knowledge-graph.js";
import { getForgeCore } from "./forge-core.js";
import {
  importFile, loadImports, saveImports, cuesToBookmarkDrafts,
  FILE_HUB_NOTE, FILE_HUB_BOUNDARIES
} from "./file-hub.js";
import { WEAPON_IDS } from "./weapons-catalog.js";

let deps = {
  storage: null,
  escapeHtml: (value) => String(value),
  navigate: () => {},
  openMatchupDoctrine: null,
  getLeagueStore: () => null,
  getCurriculumResults: () => [],
  onChanged: () => {}
};

export function initBuilderUi(customDeps = {}) {
  deps = { ...deps, ...customDeps };
}

function esc(value) {
  return deps.escapeHtml(value);
}

const BAND_CLASS = {
  "not-started": "matrix-band-none",
  emerging: "matrix-band-low",
  developing: "matrix-band-low",
  consistent: "matrix-band-mid",
  strong: "matrix-band-high",
  "transfer-ready": "matrix-band-high"
};

/* ============================================================ combo routes */

let comboState = { weaponId: "sword", goal: "openers", draft: null, routeName: "", savedSheetId: null };

function comboDraftFor(weaponId, goal) {
  try {
    return suggestRoute({ weaponId, goal, maxSteps: 5 });
  } catch {
    return null;
  }
}

function renderComboDraft() {
  const { weaponId, goal } = comboState;
  const draft = comboDraftFor(weaponId, goal) ?? comboState.draft;
  comboState.draft = draft;
  const preview = document.querySelector("#combo-draft-preview");
  if (!preview) return;
  if (!draft) {
    preview.innerHTML = `<div class="builder-empty">No catalogued entries for this weapon and goal combination yet.</div>`;
    return;
  }
  const catalog = buildRouteCatalog(weaponId);
  const rows = draft.steps.map((step, index) => {
    const entry = catalog.find((candidate) => candidate.ref === step.ref);
    return `<li class="combo-step"><span class="combo-step-index">${index + 1}</span><div><strong>${esc(entry?.route ?? step.route)}</strong><small>${esc(entry?.kind ?? "")} · ${esc(entry?.provenance?.sourceKind ?? "")} · ${esc(entry?.provenance?.confidence ?? "")} confidence</small>${entry?.positioning ? `<small>${esc(entry.positioning)}</small>` : ""}</div></li>`;
  }).join("");
  preview.innerHTML = `
    <div class="builder-callout">${esc(ROUTE_GOALS[goal]?.note ?? "")}</div>
    <ol class="combo-step-list">${rows}</ol>
    <label class="builder-field">Route name <input id="combo-route-name" maxlength="60" placeholder="e.g. Sword opener study" value="${esc(comboState.routeName)}"></label>
    <button class="button button-primary" type="button" id="combo-route-save">Save route (${draft.steps.length} steps)</button>
    <p class="builder-note">${esc(ROUTE_BOUNDARIES.composition)}</p>`;
  preview.querySelector("#combo-route-name")?.addEventListener("input", (event) => { comboState.routeName = event.target.value; });
  preview.querySelector("#combo-route-save")?.addEventListener("click", () => {
    const status = document.querySelector("#combo-status");
    try {
      const name = comboState.routeName.trim() || `${draft.goal} · ${weaponId}`;
      const existing = loadRoutes(deps.storage);
      if (existing.length >= ROUTES_CAP) throw new Error(`the route store holds the maximum of ${ROUTES_CAP} routes — delete one first`);
      const route = buildRoute({ name, weaponId, goal, steps: draft.steps.map((step) => ({ ref: step.ref })) });
      saveRoutes([...existing, route], deps.storage);
      comboState.routeName = "";
      status.textContent = `Route "${route.name}" saved with ${route.summary.stepCount} catalogued steps.`;
      renderComboRoutesPage();
    } catch (error) {
      status.textContent = `Route rejected: ${error.message}`;
    }
  });
}

export function renderComboRoutesPage() {
  const root = document.querySelector("#combo-routes-root");
  if (!root) return;
  const routes = loadRoutes(deps.storage);
  const catalog = buildRouteCatalog(comboState.weaponId);
  const options = WEAPON_IDS.map((id) => `<option value="${esc(id)}" ${id === comboState.weaponId ? "selected" : ""}>${esc(weaponName(id))}</option>`).join("");
  const goalOptions = Object.entries(ROUTE_GOALS).map(([key, goal]) => `<option value="${esc(key)}" ${key === comboState.goal ? "selected" : ""}>${esc(goal.label)}</option>`).join("");
  const savedRows = routes.length ? routes.map((route) => {
    const sheet = routeVerificationSheet(route);
    return `<details class="combo-saved" ${comboState.savedSheetId === route.id ? "open" : ""}>
      <summary><strong>${esc(route.name)}</strong><small>${esc(weaponName(route.weaponId))} · ${route.summary.stepCount} steps · ${esc(route.summary.provenanceKinds.join(", ") || "catalogued")}</small></summary>
      <ol class="combo-step-list">${sheet.steps.map((line) => `<li class="combo-step"><div><small>${esc(line)}</small></div></li>`).join("")}</ol>
      <p class="builder-note">${esc(sheet.footer)}</p>
      <button class="button button-quiet" type="button" data-combo-delete="${esc(route.id)}">Delete route</button>
    </details>`;
  }).join("") : `<div class="builder-empty">No saved routes yet — compose one from the suggested draft above and save it with a name.</div>`;
  root.innerHTML = `
    <div class="page-heading-sub"><div><h2>Compose from the catalog</h2><p>Suggested drafts take the catalog's own entry order for the chosen goal — no scoring magic. Save the ones you actually verify.</p></div></div>
    <div class="builder-controls">
      <label>Weapon <select id="combo-weapon">${options}</select></label>
      <label>Goal <select id="combo-goal">${goalOptions}</select></label>
    </div>
    <div id="combo-draft-preview" class="builder-card" aria-live="polite"></div>
    <p id="combo-status" class="builder-status" role="status"></p>
    <div class="page-heading-sub"><div><h2>Saved routes (${routes.length}/${ROUTES_CAP})</h2><p>Each saved route prints its per-step verification procedure and provenance kinds.</p></div></div>
    <div class="builder-card">${savedRows}</div>
    <div class="builder-callout builder-boundaries"><strong>Honesty envelope</strong><ul><li>${esc(ROUTE_BOUNDARIES.composition)}</li><li>${esc(ROUTE_BOUNDARIES.provenance)}</li><li>${esc(ROUTE_BOUNDARIES.damage)}</li><li>${esc(ROUTE_BOUNDARIES.verification)}</li></ul></div>
    <p class="builder-note">Catalogue snapshot: ${catalog.length} entries for ${esc(weaponName(comboState.weaponId))}.</p>`;
  root.querySelector("#combo-weapon")?.addEventListener("change", (event) => { comboState.weaponId = event.target.value; comboState.routeName = ""; renderComboRoutesPage(); });
  root.querySelector("#combo-goal")?.addEventListener("change", (event) => { comboState.goal = event.target.value; renderComboRoutesPage(); });
  root.querySelectorAll("[data-combo-delete]").forEach((button) => button.addEventListener("click", () => {
    saveRoutes(deleteRoute(routes, button.dataset.comboDelete), deps.storage);
    renderComboRoutesPage();
  }));
  renderComboDraft();
}

/* ========================================================== weapon matrix */

let matrixState = { pairKey: null, difficulty: "even" };

function matrixCellClass(cell) {
  if (cell.count === 0) return "matrix-cell-empty";
  if (cell.score > 0.34) return "matrix-cell-good";
  if (cell.score < -0.34) return "matrix-cell-bad";
  return "matrix-cell-even";
}

export function renderWeaponMatrixPage() {
  const root = document.querySelector("#weapon-matrix-root");
  if (!root) return;
  const notes = loadMatrixNotes(deps.storage);
  const matrix = buildMatrix(notes);
  const highlights = matrixHighlights(matrix, 4);
  const grid = matrix.cells.map((cell) => {
    const title = `${weaponName(cell.pair[0])} vs ${weaponName(cell.pair[1])} — ${cell.count} note(s)`;
    return `<button class="matrix-cell ${matrixCellClass(cell)}" type="button" data-matrix-cell="${esc(cell.pairKey)}" title="${esc(title)}"><span>${esc(cell.pair[0].slice(0, 2))}·${esc(cell.pair[1].slice(0, 2))}</span><small>${cell.count || ""}</small></button>`;
  }).join("");
  const selectedCell = matrix.cells.find((cell) => cell.pairKey === matrixState.pairKey) ?? null;
  const selectedNotes = selectedCell ? notes.filter((note) => note.pairKey === selectedCell.pairKey) : [];
  let detail = `<div class="builder-empty">Select a pair cell to record what you experienced. The matrix starts empty on purpose — no invented matchup facts.</div>`;
  if (selectedCell) {
    const aggregate = aggregatePair(notes, selectedCell.pairKey);
    const noteRows = selectedNotes.map((note) => `<li><div><strong class="matrix-band matrix-band-${note.difficulty === "favourable" ? "good" : note.difficulty === "tough" ? "bad" : "even"}">${esc(note.difficulty)}</strong><small>${esc(note.summary)}</small><small>${esc(note.patchScope)} · ${esc(note.recordedAt.slice(0, 10))}</small></div><button class="button button-quiet" type="button" data-matrix-delete="${esc(note.id)}">Delete</button></li>`).join("");
    detail = `
      <h3>${esc(weaponName(selectedCell.pair[0]))} vs ${esc(weaponName(selectedCell.pair[1]))}</h3>
      <p class="builder-agg">Aggregate: <strong>${aggregate.verdict}</strong> · score ${aggregate.score ?? "—"} over ${aggregate.count} note(s) ${aggregate.provisional ? "· PROVISIONAL (below 3 notes)" : ""}</p>
      <button class="button button-quiet" type="button" id="matrix-doctrine-open" title="Open the closest matchup-theory doctrine entries in the companion library (deterministic search — no invented pair data)">Matchup doctrine →</button>
      <form id="matrix-note-form" class="builder-form">
        <label>Difficulty <select id="matrix-difficulty">${DIFFICULTY_BANDS.map((band) => `<option value="${esc(band)}" ${band === matrixState.difficulty ? "selected" : ""}>${esc(band)}</option>`).join("")}</select></label>
        <label>What you experienced <textarea id="matrix-summary" rows="3" maxlength="280" placeholder="Concrete, dated observations only — this is a self-report"></textarea></label>
        <button class="button button-primary" type="submit">Add note</button>
      </form>
      <ul class="matrix-notes">${noteRows || `<li class="builder-empty">No notes for this pair yet.</li>`}</ul>`;
  }
  root.innerHTML = `
    <div class="page-heading-sub"><div><h2>15 × 15 self-report matrix</h2><p>${matrix.stats.notes} note(s) · ${matrix.stats.pairsCovered}/${matrix.stats.pairsTotal} pairs covered · ${matrix.stats.provisionalPairs} provisional pair(s). ${esc(MATRIX_METHOD)}</p></div></div>
    <div class="matrix-grid">${grid}</div>
    ${highlights.length ? `<div class="builder-card"><h3>Supported pair highlights</h3><ul>${highlights.map((cell) => `<li><strong>${esc(weaponName(cell.pair[0]))} vs ${esc(weaponName(cell.pair[1]))}</strong><small>${esc(cell.verdict)} · score ${cell.score} · ${cell.count} notes</small></li>`).join("")}</ul></div>` : ""}
    <div id="matrix-detail" class="builder-card" aria-live="polite">${detail}</div>
    <div class="builder-callout builder-boundaries"><strong>Honesty envelope</strong><ul><li>${esc(MATRIX_BOUNDARIES.seed)}</li><li>${esc(MATRIX_BOUNDARIES.selfReport)}</li><li>${esc(MATRIX_BOUNDARIES.symmetry)}</li><li>${esc(MATRIX_BOUNDARIES.scope)}</li></ul></div>`;
  root.querySelectorAll("[data-matrix-cell]").forEach((button) => button.addEventListener("click", () => {
    matrixState.pairKey = button.dataset.matrixCell;
    renderWeaponMatrixPage();
  }));
  root.querySelector("#matrix-doctrine-open")?.addEventListener("click", () => {
    if (selectedCell && typeof deps.openMatchupDoctrine === "function") {
      deps.openMatchupDoctrine(weaponName(selectedCell.pair[0]), weaponName(selectedCell.pair[1]));
    }
  });
  root.querySelectorAll("[data-matrix-delete]").forEach((button) => button.addEventListener("click", () => {
    saveMatrixNotes(deleteMatrixNote(notes, button.dataset.matrixDelete), deps.storage);
    renderWeaponMatrixPage();
  }));
  root.querySelector("#matrix-note-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = document.querySelector("#matrix-detail .builder-status") ?? null;
    try {
      const summary = root.querySelector("#matrix-summary").value;
      const note = validateMatrixNote({ weaponA: selectedCell.pair[0], weaponB: selectedCell.pair[1], difficulty: root.querySelector("#matrix-difficulty").value, summary });
      const existing = loadMatrixNotes(deps.storage);
      if (existing.length >= 400) throw new Error("the matrix store holds 400 notes — delete one first");
      saveMatrixNotes([...existing, note], deps.storage);
      renderWeaponMatrixPage();
    } catch (error) {
      if (status) status.textContent = `Note rejected: ${error.message}`;
      else window.alert(`Note rejected: ${error.message}`);
    }
  });
  root.querySelector("#matrix-difficulty")?.addEventListener("change", (event) => { matrixState.difficulty = event.target.value; });
}

/* =========================================================== skill passport */

export function renderPassportPage() {
  const root = document.querySelector("#passport-root");
  if (!root) return;
  const results = deps.getCurriculumResults();
  const league = deps.getLeagueStore();
  const passport = buildSkillPassport({ results, league, assessments: [] });
  const history = loadPassportHistory(deps.storage);
  const previous = history.length >= 2 ? history[history.length - 2] : null;
  const delta = previous ? passportDelta(previous, passport) : null;
  const domainRows = passport.domains.map((domain) => `
    <tr><td><strong>${esc(domain.letter)} · ${esc(domain.title)}</strong></td>
    <td><span class="passport-band ${BAND_CLASS[domain.band] ?? ""}">${esc(domain.band)}${domain.provisional ? " · provisional" : ""}</span></td>
    <td>${domain.assessed}/${domain.subskills}</td>
    <td>${domain.attempts}</td>
    <td>${domain.transferReady}</td>
    <td><small>${esc(domain.method)}</small></td></tr>`).join("");
  const historyRows = history.length ? [...history].reverse().map((snapshot, index, list) => {
    const earlier = list[index + 1] ?? null;
    const change = earlier ? passportDelta(earlier, snapshot) : null;
    const moved = change ? change.rows.filter((row) => row.delta !== 0).length : 0;
    return `<li><div><strong>${esc(snapshot.generatedAt.slice(0, 10))}</strong><small>${esc(snapshot.headline.statement)}${change ? ` · ${moved} domain band(s) moved since the previous snapshot` : ""}</small></div></li>`;
  }).join("") : `<li class="builder-empty">No snapshots yet — record one to start the history.</li>`;
  root.innerHTML = `
    <div class="page-heading-sub"><div><h2>Evidence coverage, not a rating</h2><p>${esc(passport.headline.statement)} ${passport.headline.attempts} recorded attempt(s). ${passport.headline.strongestDomain ? `Strongest domain so far: ${esc(passport.headline.strongestDomain.title)} (${esc(passport.headline.strongestDomain.band)}). ` : ""}${passport.headline.currentFrontier ? `Current frontier: ${esc(passport.headline.currentFrontier.title)} (${esc(passport.headline.currentFrontier.band)}).` : ""}</p></div><span class="label label-cyan">NO OVERALL NUMBER · BY DESIGN</span></div>
    <div class="table-scroll"><table class="builder-table"><thead><tr><th>Domain</th><th>Band</th><th>Assessed</th><th>Attempts</th><th>Transfer-ready</th><th>Method</th></tr></thead><tbody>${domainRows}</tbody></table></div>
    <div class="builder-grid-two">
      <div class="builder-card"><h3>FORGE Practice League (system B)</h3>${passport.league.exists ? `<p><strong>${esc(passport.league.division)}</strong> · rating ${passport.league.publishedRating ?? "provisional"} · ${esc(passport.league.record ?? "")} over ${passport.league.matchesPlayed} match(es) ${passport.league.provisional ? "· PROVISIONAL" : ""}</p><p class="builder-note">${esc(passport.league.note)}</p>` : `<p class="builder-empty">${esc(passport.league.note)}</p>`}</div>
      <div class="builder-card"><h3>AI Skill Assessment (system C)</h3><p class="builder-empty">${esc(passport.assessment.note)}</p></div>
    </div>
    <div class="page-heading-sub"><div><h2>Snapshot history (${history.length}/${PASSPORT_HISTORY_CAP})</h2><p>Point-in-time records of what the evidence said — deltas print per-domain band movement only.</p></div></div>
    <ul class="builder-list">${historyRows}</ul>
    <button class="button button-primary" type="button" id="passport-snapshot">Record today's snapshot</button>
    ${delta ? `<div class="builder-card"><h3>Change vs previous snapshot (${esc(previous.generatedAt.slice(0, 10))} → today)</h3><ul>${delta.rows.filter((row) => row.delta !== 0).map((row) => `<li><strong>${esc(row.title)}</strong><small>${esc(row.before)} → ${esc(row.after)} · ${esc(row.note)}</small></li>`).join("") || `<li class="builder-empty">No band movement since the previous snapshot.</li>`}</ul></div>` : ""}
    <div class="builder-callout builder-boundaries"><strong>Method & boundaries</strong><p>${esc(PASSPORT_METHOD)}</p><ul><li>${esc(PASSPORT_BOUNDARIES.headline)}</li><li>${esc(PASSPORT_BOUNDARIES.systems)}</li><li>${esc(PASSPORT_BOUNDARIES.selfReport)}</li><li>${esc(PASSPORT_BOUNDARIES.history)}</li></ul></div>`;
  root.querySelector("#passport-snapshot")?.addEventListener("click", () => {
    try {
      recordPassportSnapshot(loadPassportHistory(deps.storage), buildSkillPassport({ results: deps.getCurriculumResults(), league: deps.getLeagueStore(), assessments: [] }), deps.storage);
      renderPassportPage();
    } catch (error) {
      window.alert(`Snapshot rejected: ${error.message}`);
    }
  });
}

/* =========================================================== knowledge graph */

let graphState = { startId: "glossary:frame", pathA: "glossary:frame", pathB: "weapon:sword", selectedId: null };

const GRAPH_COLORS = {
  codex: "#00E5FF", "glossary-term": "#FFB800", weapon: "#FF3B5C", subskill: "#10B981", domain: "#8B5CF6", view: "#64748B"
};

function renderGraphSvg(graph, nodeIds = null, highlightEdges = null) {
  const layout = radialLayout(graph);
  const nodes = nodeIds ? graph.nodes.filter((node) => nodeIds.has(node.id)) : graph.nodes;
  const edges = highlightEdges ?? graph.edges;
  const positions = layout.positions;
  const lines = edges.map((edge) => {
    const from = positions[edge.from];
    const to = positions[edge.to];
    if (!from || !to) return "";
    const highlighted = highlightEdges ? ' stroke="#FFB800" stroke-width="2"' : "";
    return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" stroke="rgba(0,229,255,0.18)" stroke-width="1"${highlighted}></line>`;
  }).join("");
  const circles = nodes.map((node) => {
    const position = positions[node.id];
    if (!position) return "";
    const color = GRAPH_COLORS[node.kind] ?? "#64748B";
    const selected = graphState.selectedId === node.id ? ' stroke="#FFFFFF" stroke-width="2"' : "";
    return `<circle cx="${position.x}" cy="${position.y}" r="${node.kind === "domain" ? 9 : node.kind === "codex" ? 7 : 5}" fill="${color}" fill-opacity="0.75" stroke="${color}"${selected} data-graph-node="${esc(node.id)}" tabindex="0" role="button" aria-label="${esc(node.label)}"><title>${esc(node.label)}</title></circle>`;
  }).join("");
  return `<svg viewBox="0 0 ${layout.width} ${layout.height}" class="graph-svg" role="img" aria-label="Knowledge graph study map">${lines}${circles}</svg>`;
}

export function renderGraphPage() {
  const root = document.querySelector("#graph-root");
  if (!root) return;
  const graph = buildKnowledgeGraph({});
  const stats = graphStats(graph);
  const sub = queryGraph(graph, graphState.startId, { hops: 2 });
  const pathResult = (() => {
    try {
      return shortestPath(graph, graphState.pathA, graphState.pathB);
    } catch {
      return null;
    }
  })();
  const selected = graphState.selectedId ? graph.nodes.find((node) => node.id === graphState.selectedId) : null;
  const neighbors = selected ? queryGraph(graph, selected.id, { hops: 1 }) : null;
  const kindOptions = graph.nodes
    .filter((node) => ["domain", "weapon", "glossary-term", "codex"].includes(node.kind))
    .slice(0, 400)
    .map((node) => `<option value="${esc(node.id)}">${esc(`[${node.kind}] ${node.label}`)}</option>`)
    .join("");
  root.innerHTML = `
    <div class="page-heading-sub"><div><h2>Stored relations only</h2><p>${stats.nodes} nodes · ${stats.edges} edges · ${stats.connectedNodes} connected · top-linked: ${stats.topConnected.slice(0, 3).map((entry) => esc(entry.label)).join(", ")}. ${esc(GRAPH_BOUNDARIES.edges)}</p></div><span class="label label-cyan">NO INFERRED EDGES</span></div>
    <div class="graph-map">${renderGraphSvg(graph)}</div>
    <div class="builder-grid-two">
      <div class="builder-card"><h3>Neighbourhood explorer</h3>
        <label class="builder-field">Start node <select id="graph-start">${kindOptions}</select></label>
        <p class="builder-note">BFS subgraph from <strong>${esc(sub.startId)}</strong> at 2 hops — ${sub.nodes.length} node(s) within the ${GRAPH_HOPS_MAX}-hop cap.</p>
        ${selected ? `<h4>${esc(selected.label)}</h4><ul class="builder-list">${(neighbors?.nodes ?? []).filter((node) => node.id !== selected.id).slice(0, 8).map((node) => `<li><small><strong>${esc(node.label)}</strong> · ${esc(node.kind)} · ${esc(node.detail || "")}</small></li>`).join("") || `<li class="builder-empty">No neighbours in stored relations.</li>`}</ul>` : `<p class="builder-note">Click a circle in the map to list its stored neighbours.</p>`}
      </div>
      <div class="builder-card"><h3>Path finder</h3>
        <label class="builder-field">From <select id="graph-path-a">${kindOptions}</select></label>
        <label class="builder-field">To <select id="graph-path-b">${kindOptions}</select></label>
        ${pathResult ? `<p class="builder-agg">Path: ${pathResult.path.map((id) => esc(graph.nodes.find((node) => node.id === id)?.label ?? id)).join(" → ")}</p><p class="builder-note">${pathResult.edges.length} edge(s), shortest over stored relations only.</p>` : `<p class="builder-agg">No path over stored relations — the graph refuses to invent a link.</p>`}
      </div>
    </div>
    <div class="builder-callout builder-boundaries"><strong>Honesty envelope</strong><ul><li>${esc(GRAPH_BOUNDARIES.edges)}</li><li>${esc(GRAPH_BOUNDARIES.traversal)}</li><li>${esc(GRAPH_BOUNDARIES.labels)}</li></ul></div>`;
  root.querySelectorAll("[data-graph-node]").forEach((circle) => {
    const select = () => { graphState.selectedId = circle.dataset.graphNode; renderGraphPage(); };
    circle.addEventListener("click", select);
    circle.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") select(); });
  });
  const startSelect = root.querySelector("#graph-start");
  if (startSelect) {
    startSelect.value = graphState.startId;
    startSelect.addEventListener("change", () => { graphState.startId = startSelect.value; graphState.selectedId = null; renderGraphPage(); });
  }
  const pathA = root.querySelector("#graph-path-a");
  const pathB = root.querySelector("#graph-path-b");
  if (pathA && pathB) {
    pathA.value = graphState.pathA;
    pathB.value = graphState.pathB;
    pathA.addEventListener("change", () => { graphState.pathA = pathA.value; renderGraphPage(); });
    pathB.addEventListener("change", () => { graphState.pathB = pathB.value; renderGraphPage(); });
  }
}

/* ============================================= settings: ForgeCore registry */

export function renderForgeCorePanel() {
  const root = document.querySelector("#forgecore-panel");
  if (!root) return;
  const core = getForgeCore();
  const snapshot = core.snapshot();
  const rows = core.listEngines().map((engine) => `
    <tr><td><strong>${esc(engine.id)}</strong></td><td>${esc(engine.name)}</td><td><small>${esc(engine.module)}</small></td><td><span class="passport-band ${engine.status === "active" ? "matrix-band-mid" : engine.status === "optional" ? "matrix-band-low" : "matrix-band-high"}">${esc(engine.status)}</span></td></tr>`).join("");
  root.innerHTML = `
    <div class="settings-heading"><span class="settings-icon">⬢</span><div><h3>ForgeCore engine registry (v10.0.0)</h3><p>${snapshot.engines.total} engines inventoried · bus: ${snapshot.bus.emitted} event(s) emitted, ${snapshot.bus.dropped} rejected, ${snapshot.bus.subscriptions} subscription(s)</p></div></div>
    <details class="builder-details"><summary>Engine inventory</summary><div class="table-scroll"><table class="builder-table"><thead><tr><th>ID</th><th>Engine</th><th>Module</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div></details>
    <p class="builder-note">${esc(snapshot.note)} ${esc(snapshot.boundaries.plugins)}</p>`;
}

/* =============================================== settings: Universal File Hub */

let fileHubState = { lastResult: null };

export function renderFileHubPanel() {
  const root = document.querySelector("#filehub-panel");
  if (!root) return;
  const imports = loadImports(deps.storage);
  const last = fileHubState.lastResult;
  let preview = `<p class="builder-note">Import a .csv, .srt, .vtt or .md file. Detection sniffs content first — extensions are never trusted alone. The hub stores import metadata, not file bytes.</p>`;
  if (last) {
    const { kind, parsed, record, drafts, draftNote } = last;
    let detail = "";
    if (kind === "csv" && parsed) {
      detail = `<p class="builder-agg">${parsed.rowCount} row(s) · ${parsed.headers.length} column(s)${parsed.truncated ? " · truncated at the row cap" : ""}</p><div class="table-scroll"><table class="builder-table"><thead><tr>${parsed.headers.map((header) => `<th>${esc(header)}</th>`).join("")}</tr></thead><tbody>${parsed.rows.slice(0, 5).map((row) => `<tr>${parsed.headers.map((header) => `<td>${esc(String(row[header] ?? ""))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    } else if ((kind === "srt" || kind === "vtt") && parsed) {
      const draftBridge = drafts ?? cuesToBookmarkDrafts(parsed);
      fileHubState.lastResult.drafts = draftBridge.drafts;
      fileHubState.lastResult.draftNote = draftBridge.note;
      detail = `<p class="builder-agg">${parsed.cueCount} cue(s) · format ${esc(parsed.format)}</p><ul class="builder-list">${parsed.cues.slice(0, 5).map((cue) => `<li><small>${Math.floor(cue.startMs / 1000)}s — ${esc(cue.text)}</small></li>`).join("")}</ul><p class="builder-note">${esc(draftBridge.note)} Bookmark drafts: <button class="button button-quiet" type="button" id="filehub-download-drafts">Download drafts JSON</button></p>`;
    } else if ((kind === "markdown" || kind === "text") && parsed) {
      detail = `<p class="builder-agg">"${esc(parsed.title)}" · ${parsed.wordCount} words · ${parsed.headings.length} heading(s) · ~${parsed.readingMinutes} min read</p><pre class="builder-toc">${esc(parsed.toc.slice(0, 12).join("\n") || "(no headings)")}</pre>`;
    } else if (kind === "json") {
      detail = `<p class="builder-agg">Valid JSON — staged as metadata only.</p>`;
    }
    preview = `
      <p class="builder-agg"><strong>${esc(record.filename)}</strong> · kind ${esc(record.kind)} · ${record.bytes} bytes · sha256 ${esc(record.sha256.slice(0, 16))}…</p>
      ${detail}
      ${record.summary.warnings.length ? `<p class="builder-note">Warnings: ${esc(record.summary.warnings.join(" · "))}</p>` : ""}
      <button class="button button-primary" type="button" id="filehub-save">Save import record</button>`;
  }
  root.innerHTML = `
    <div class="settings-heading"><span class="settings-icon">⇪</span><div><h3>Universal File Hub (v10.0.0)</h3><p>Fail-closed importers for study files · ${imports.length}/50 staged record(s)</p></div></div>
    <label class="builder-field">File <input type="file" id="filehub-input" accept=".csv,.srt,.vtt,.md,.markdown,.txt,.json"></label>
    <div id="filehub-preview" aria-live="polite">${preview}</div>
    ${imports.length ? `<details class="builder-details"><summary>Import records</summary><ul class="builder-list">${[...imports].reverse().map((record) => `<li><div><strong>${esc(record.filename)}</strong><small>${esc(record.kind)} · ${record.bytes} B · ${esc(record.importedAt.slice(0, 16))}</small></div></li>`).join("")}</ul></details>` : ""}
    <p class="builder-note">${esc(FILE_HUB_NOTE)}</p>`;
  const input = root.querySelector("#filehub-input");
  input?.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("file exceeds the 2 MB import limit");
      const text = await file.text();
      const result = importFile({ filename: file.name, text });
      let drafts = null;
      let draftNote = "";
      if (result.kind === "srt" || result.kind === "vtt") {
        const bridge = cuesToBookmarkDrafts(result.parsed);
        drafts = bridge.drafts;
        draftNote = bridge.note;
      }
      fileHubState.lastResult = { ...result, drafts, draftNote };
      renderFileHubPanel();
    } catch (error) {
      fileHubState.lastResult = null;
      const box = root.querySelector("#filehub-preview");
      if (box) box.innerHTML = `<p class="builder-note builder-note-error">Import rejected: ${esc(error.message)}</p>`;
    }
  });
  root.querySelector("#filehub-save")?.addEventListener("click", () => {
    const last = fileHubState.lastResult;
    if (!last) return;
    try {
      saveImports([...loadImports(deps.storage), last.record], deps.storage);
      renderFileHubPanel();
    } catch (error) {
      window.alert(`Import record rejected: ${error.message}`);
    }
  });
  root.querySelector("#filehub-download-drafts")?.addEventListener("click", () => {
    const last = fileHubState.lastResult;
    if (!last?.drafts) return;
    const blob = new Blob([JSON.stringify({ schema: "forge.vod-bookmark-drafts.v1", source: "subtitle-import", drafts: last.drafts, note: last.draftNote }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "forge-vod-bookmark-drafts.json";
    link.click();
    URL.revokeObjectURL(url);
  });
}
