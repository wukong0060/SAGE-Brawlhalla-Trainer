// SAGE FORGE — Knowledge graph (v10.0.0).
// The FORGE Expansion Directive's "Knowledge Graph & Research Intelligence"
// cluster and register rows CAP-037 (Player skill graph) / REC-007 (Mechanics
// relationship graph), scoped honestly: a real graph store whose nodes and
// edges come ONLY from relation fields the platform already stores —
//
//   Codex records      -> view edges (relatedView), weapon edges (tags)
//   Glossary terms     -> related-term edges (the glossary's own `related`)
//   Weapons catalog    -> one node per weapon, edges from codex tags
//   Curriculum pack    -> domain -> subskill edges and `requires` prereq edges
//
// Nothing is inferred: if two records do not reference each other in stored
// data, no edge exists between them. Traversal is BFS with a hop cap; the
// layout helper is a deterministic radial arrangement for the SVG view.

import { CODEX_SEED } from "./game-codex.js";
import { GLOSSARY } from "./frame-academy.js";
import { WEAPONS_CATALOG } from "./weapons-catalog.js";
import { CURRICULUM_FULL_PACK } from "./curriculum.js";

export const GRAPH_SCHEMA = "forge.knowledge-graph.v1";
export const GRAPH_HOPS_MAX = 3;
export const NODE_KINDS = Object.freeze(["codex", "glossary-term", "weapon", "subskill", "domain", "view"]);
export const EDGE_KINDS = Object.freeze(["references-view", "mentions-weapon", "related-term", "contains-subskill", "requires-subskill"]);

export const GRAPH_BOUNDARIES = Object.freeze({
  edges: "Edges exist only where stored relation fields reference another stored record (codex relatedView, glossary `related`, codex weapon tags, curriculum domain/subskill structure and `requires` prereqs). No semantic inference, no similarity guessing.",
  traversal: "BFS traversal is capped at 3 hops and 200 visited nodes; the graph is a study map, not a completeness claim about game knowledge.",
  labels: "Node labels re-print the source records verbatim. The graph adds no facts of its own."
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function slug(value) {
  return String(value).toLowerCase().replaceAll(" ", "-");
}

/**
 * Build the graph from injected stores (defaults: the shipped seeds/pack).
 * Deterministic: identical inputs produce identical node/edge order.
 */
export function buildKnowledgeGraph({ codexRecords = CODEX_SEED, glossaryTerms = GLOSSARY, weapons = WEAPONS_CATALOG, pack = CURRICULUM_FULL_PACK } = {}) {
  if (!Array.isArray(codexRecords)) throw new Error("knowledge graph needs an array of codex records");
  if (!Array.isArray(glossaryTerms)) throw new Error("knowledge graph needs an array of glossary terms");
  const nodes = [];
  const edges = [];
  const nodeIds = new Set();

  function addNode(node) {
    if (!nodeIds.has(node.id)) {
      nodeIds.add(node.id);
      nodes.push(node);
    }
  }

  function addEdge(from, to, kind, label = "") {
    if (!nodeIds.has(from) || !nodeIds.has(to)) return;
    edges.push({ from, to, kind, label });
  }

  const weaponNames = new Map(weapons.map((weapon) => [weapon.id, weapon.name]));

  // Codex records + their view and weapon edges.
  for (const record of codexRecords) {
    addNode({ id: `codex:${record.id}`, kind: "codex", label: record.title, detail: record.category, source: record.sourceTitle ?? record.source ?? "" });
    if (record.relatedView) {
      addNode({ id: `view:${record.relatedView}`, kind: "view", label: record.relatedLabel || record.relatedView, detail: "workspace view" });
      addEdge(`codex:${record.id}`, `view:${record.relatedView}`, "references-view", record.relatedLabel ?? "");
    }
    const tags = Array.isArray(record.tags) ? record.tags : [];
    for (const tag of tags) {
      const lower = String(tag).toLowerCase();
      const weaponId = weaponNames.has(lower) ? lower : [...weaponNames.entries()].find(([, name]) => name.toLowerCase() === lower)?.[0];
      if (weaponId) {
        addNode({ id: `weapon:${weaponId}`, kind: "weapon", label: weaponNames.get(weaponId), detail: "catalogued weapon" });
        addEdge(`codex:${record.id}`, `weapon:${weaponId}`, "mentions-weapon", `tag: ${tag}`);
      }
    }
  }

  // Weapon nodes for every catalogued weapon (even without codex mentions).
  for (const weapon of weapons) {
    addNode({ id: `weapon:${weapon.id}`, kind: "weapon", label: weapon.name, detail: weapon.archetype ?? "catalogued weapon" });
  }

  // Glossary terms + their own related-term edges (by term title).
  for (const term of glossaryTerms) {
    addNode({ id: `glossary:${slug(term.term)}`, kind: "glossary-term", label: term.term, detail: term.simple ?? "" });
  }
  for (const term of glossaryTerms) {
    for (const related of term.related ?? []) {
      addEdge(`glossary:${slug(term.term)}`, `glossary:${slug(related)}`, "related-term", "glossary related");
    }
  }

  // Curriculum structure: domain -> subskill, subskill -> required subskill.
  for (const domain of pack.domains ?? []) {
    addNode({ id: `domain:${domain.id}`, kind: "domain", label: `${domain.letter} · ${domain.title}`, detail: domain.title });
    for (const subskill of domain.subskills ?? []) {
      addNode({ id: `subskill:${subskill.id}`, kind: "subskill", label: subskill.title, detail: subskill.id });
      addEdge(`domain:${domain.id}`, `subskill:${subskill.id}`, "contains-subskill", domain.title);
      for (const requirement of subskill.requires ?? []) {
        addEdge(`subskill:${subskill.id}`, `subskill:${requirement}`, "requires-subskill", "progression prereq");
      }
    }
  }

  const graph = {
    schema: GRAPH_SCHEMA,
    generatedAt: new Date().toISOString(),
    nodes: Object.freeze(nodes),
    edges: Object.freeze(edges),
    boundaries: GRAPH_BOUNDARIES,
    note: "Built from stored relation fields only. Dangling references are dropped silently at build time — the graph never invents a node to satisfy an edge."
  };
  return Object.freeze(graph);
}

function adjacency(graph) {
  const map = new Map();
  for (const node of graph.nodes) map.set(node.id, []);
  for (const edge of graph.edges) {
    map.get(edge.from)?.push({ to: edge.to, kind: edge.kind, label: edge.label });
    map.get(edge.to)?.push({ to: edge.from, kind: edge.kind, label: edge.label });
  }
  return map;
}

export function graphNeighbors(graph, nodeId) {
  if (!isRecord(graph) || graph.schema !== GRAPH_SCHEMA) throw new Error("graphNeighbors needs a built knowledge graph");
  return (adjacency(graph).get(nodeId) ?? []).map((link) => ({ ...link }));
}

/** BFS subgraph from a node, capped at GRAPH_HOPS_MAX hops / 200 nodes. */
export function queryGraph(graph, startId, { hops = 2 } = {}) {
  if (!isRecord(graph) || graph.schema !== GRAPH_SCHEMA) throw new Error("queryGraph needs a built knowledge graph");
  if (!Number.isInteger(hops) || hops < 1 || hops > GRAPH_HOPS_MAX) throw new Error(`hops must be 1-${GRAPH_HOPS_MAX}`);
  const map = adjacency(graph);
  if (!map.has(startId)) throw new Error(`unknown start node "${startId}"`);
  const visited = new Set([startId]);
  let frontier = [startId];
  const reachedAt = new Map([[startId, 0]]);
  for (let depth = 1; depth <= hops && frontier.length; depth += 1) {
    const next = [];
    for (const id of frontier) {
      for (const link of map.get(id) ?? []) {
        if (visited.size >= 200) break;
        if (!visited.has(link.to)) {
          visited.add(link.to);
          reachedAt.set(link.to, depth);
          next.push(link.to);
        }
      }
    }
    frontier = next;
  }
  return {
    startId,
    hops,
    nodeIds: [...visited],
    nodes: graph.nodes.filter((node) => visited.has(node.id)),
    edges: graph.edges.filter((edge) => visited.has(edge.from) && visited.has(edge.to) && (edge.from === startId || edge.to === startId || reachedAt.has(edge.from) && reachedAt.has(edge.to))),
    reachedAt: Object.fromEntries(reachedAt),
    boundaryNote: `Subgraph limited to ${hops} hop(s) and 200 nodes by design.`
  };
}

/** Shortest path between two nodes over undirected edges, or null. */
export function shortestPath(graph, fromId, toId) {
  if (!isRecord(graph) || graph.schema !== GRAPH_SCHEMA) throw new Error("shortestPath needs a built knowledge graph");
  const map = adjacency(graph);
  if (!map.has(fromId)) throw new Error(`unknown node "${fromId}"`);
  if (!map.has(toId)) throw new Error(`unknown node "${toId}"`);
  if (fromId === toId) return { path: [fromId], edges: [] };
  const previous = new Map([[fromId, null]]);
  const queue = [fromId];
  while (queue.length) {
    const current = queue.shift();
    for (const link of map.get(current) ?? []) {
      if (previous.has(link.to)) continue;
      previous.set(link.to, { node: current, edge: link });
      if (link.to === toId) {
        const path = [toId];
        const usedEdges = [];
        let cursor = toId;
        while (cursor !== fromId) {
          const step = previous.get(cursor);
          usedEdges.push(step.edge);
          cursor = step.node;
          path.push(cursor);
        }
        return { path: path.reverse(), edges: usedEdges.reverse() };
      }
      queue.push(link.to);
    }
  }
  return null;
}

export function graphStats(graph) {
  if (!isRecord(graph) || graph.schema !== GRAPH_SCHEMA) throw new Error("graphStats needs a built knowledge graph");
  const byKind = {};
  for (const node of graph.nodes) byKind[node.kind] = (byKind[node.kind] ?? 0) + 1;
  const degree = new Map();
  for (const edge of graph.edges) {
    degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1);
    degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1);
  }
  const connected = graph.nodes.filter((node) => degree.has(node.id)).length;
  const topConnected = [...degree.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([id, count]) => ({ id, label: graph.nodes.find((node) => node.id === id)?.label ?? id, count }));
  return { nodes: graph.nodes.length, edges: graph.edges.length, byKind, connectedNodes: connected, isolatedNodes: graph.nodes.length - connected, topConnected };
}

/**
 * Deterministic radial layout for the SVG study map: nodes grouped by kind on
 * concentric rings, angle spaced evenly by index — same input, same picture.
 */
export function radialLayout(graph, { width = 920, height = 620 } = {}) {
  if (!isRecord(graph) || graph.schema !== GRAPH_SCHEMA) throw new Error("radialLayout needs a built knowledge graph");
  const rings = ["view", "domain", "weapon", "codex", "glossary-term", "subskill"];
  const cx = width / 2;
  const cy = height / 2;
  const positions = new Map();
  for (const [ringIndex, kind] of rings.entries()) {
    const members = graph.nodes.filter((node) => node.kind === kind);
    if (!members.length) continue;
    const radius = 40 + ringIndex * Math.min(cx, cy) / rings.length;
    members.forEach((node, index) => {
      const angle = (2 * Math.PI * index) / members.length - Math.PI / 2;
      positions.set(node.id, {
        x: Math.round(cx + radius * Math.cos(angle)),
        y: Math.round(cy + radius * Math.sin(angle)),
        ring: ringIndex
      });
    });
  }
  return { width, height, cx, cy, positions: Object.fromEntries(positions) };
}
