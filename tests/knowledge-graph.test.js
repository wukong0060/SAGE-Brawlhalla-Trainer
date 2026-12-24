// Knowledge graph (v11.0.0) — edges only from stored relation fields, capped
// BFS traversal, shortest path, deterministic radial layout.
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildKnowledgeGraph, graphNeighbors, queryGraph, shortestPath, graphStats, radialLayout,
  GRAPH_SCHEMA, GRAPH_HOPS_MAX, GRAPH_BOUNDARIES, NODE_KINDS
} from "../src/knowledge-graph.js";

const graph = buildKnowledgeGraph({});

test("the default graph builds from real stores with honest stats", () => {
  assert.equal(graph.schema, GRAPH_SCHEMA);
  assert.ok(graph.nodes.length >= 120, `${graph.nodes.length} nodes from codex + glossary + weapons + curriculum`);
  assert.ok(graph.edges.length >= 150, `${graph.edges.length} edges from stored relations`);
  const byKind = new Set(graph.nodes.map((node) => node.kind));
  for (const kind of ["codex", "glossary-term", "weapon", "subskill", "domain", "view"]) {
    assert.ok(byKind.has(kind), `kind ${kind} present`);
  }
  assert.match(graph.note, /never invents a node/);
  assert.match(GRAPH_BOUNDARIES.edges, /no semantic inference/i);
});

test("glossary related-term edges mirror the glossary's own relations", () => {
  const frame = graph.nodes.find((node) => node.id === "glossary:frame");
  assert.ok(frame, "the glossary's Frame term is a node");
  const neighbors = graphNeighbors(graph, "glossary:frame").map((link) => link.to);
  assert.ok(neighbors.includes("glossary:startup"), "Frame relates to Startup via the glossary's own `related` field");
  assert.ok(graphNeighbors(graph, "glossary:frame").every((link) => link.kind === "related-term"));
});

test("codex weapon tags produce weapon edges and view edges exist", () => {
  const weaponEdges = graph.edges.filter((edge) => edge.kind === "mentions-weapon");
  assert.ok(weaponEdges.length >= 10, `${weaponEdges.length} codex->weapon edges from tags`);
  const viewEdges = graph.edges.filter((edge) => edge.kind === "references-view");
  assert.ok(viewEdges.length >= 10, `${viewEdges.length} codex->view edges from relatedView`);
  assert.ok(graph.nodes.some((node) => node.id === "weapon:sword" && node.label === "Sword"));
});

test("curriculum structure produces domain/subskill and prereq edges", () => {
  const contains = graph.edges.filter((edge) => edge.kind === "contains-subskill");
  const requires = graph.edges.filter((edge) => edge.kind === "requires-subskill");
  assert.ok(contains.length >= 40, `${contains.length} domain->subskill edges (12 domains / 46 subskills)`);
  assert.ok(requires.length >= 5, `${requires.length} prereq edges from subskill.requires`);
  assert.ok(graph.nodes.some((node) => node.id === "domain:dom-inputs"));
});

test("queryGraph is BFS with a hard hop cap", () => {
  const sub = queryGraph(graph, "glossary:frame", { hops: 2 });
  assert.equal(sub.startId, "glossary:frame");
  assert.ok(sub.nodes.length >= 2);
  assert.ok(Object.keys(sub.reachedAt).length === sub.nodes.length);
  assert.match(sub.boundaryNote, /200 nodes/);
  assert.throws(() => queryGraph(graph, "glossary:frame", { hops: 0 }), /hops must be 1-3/);
  assert.throws(() => queryGraph(graph, "glossary:frame", { hops: GRAPH_HOPS_MAX + 1 }), /hops must be 1-3/);
  assert.throws(() => queryGraph(graph, "nope:missing"), /unknown start node/);
  assert.throws(() => queryGraph({ schema: "x" }, "a"), /built knowledge graph/);
});

test("shortestPath finds real paths through stored edges only", () => {
  const within = shortestPath(graph, "glossary:frame", "glossary:startup");
  assert.ok(Array.isArray(within.path), "a stored related-term edge means a path exists");
  assert.equal(within.path[0], "glossary:frame");
  assert.equal(within.path[within.path.length - 1], "glossary:startup");
  const same = shortestPath(graph, "glossary:frame", "glossary:frame");
  assert.deepEqual(same.path, ["glossary:frame"]);
  assert.throws(() => shortestPath(graph, "nope:x", "glossary:frame"), /unknown node/);
});

test("graphStats count nodes/edges/kinds and connectivity without inventing links", () => {
  const stats = graphStats(graph);
  assert.equal(stats.nodes, graph.nodes.length);
  assert.equal(stats.edges, graph.edges.length);
  assert.ok(stats.topConnected.length >= 1 && stats.topConnected[0].count >= stats.topConnected[stats.topConnected.length - 1].count);
  assert.ok(stats.isolatedNodes >= 0);
  assert.throws(() => graphStats({ schema: "x" }), /built knowledge graph/);
});

test("radialLayout is deterministic and covers every node", () => {
  const layout = radialLayout(graph);
  assert.equal(Object.keys(layout.positions).length, graph.nodes.length);
  const again = radialLayout(graph);
  assert.deepEqual(layout.positions, again.positions, "same graph -> same picture");
  for (const position of Object.values(layout.positions)) {
    assert.ok(Number.isFinite(position.x) && Number.isFinite(position.y));
  }
});

test("buildKnowledgeGraph validates injected arrays", () => {
  assert.throws(() => buildKnowledgeGraph({ codexRecords: "no" }), /array of codex records/);
  assert.throws(() => buildKnowledgeGraph({ glossaryTerms: 42 }), /array of glossary terms/);
});
