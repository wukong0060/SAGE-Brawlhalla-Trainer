/**
 * Global workspace search (PROD-004) — content search across the local
 * knowledge stores, powering the command palette beyond view navigation.
 *
 * The index is built from plain data the shell passes in (no DOM access
 * here), and matching is a strict, scored substring search: title matches
 * outrank detail matches, prefix matches outrank infix ones. Nothing is
 * fetched from the network and nothing is stored.
 */

export const SEARCH_LIMIT = 14;

function normalize(value) {
  return String(value ?? "").toLowerCase();
}

function scoreEntry(entry, query) {
  const title = normalize(entry.title);
  const detail = normalize(entry.detail);
  if (!title && !detail) return -1;
  if (title === query) return 100;
  if (title.startsWith(query)) return 80;
  const titleWord = title.split(/\s+/).some((word) => word.startsWith(query));
  if (titleWord) return 70;
  if (title.includes(query)) return 55;
  if (detail.startsWith(query)) return 40;
  if (detail.includes(query)) return 30;
  return -1;
}

/**
 * Build the searchable index. Every input is optional; empty stores simply
 * contribute no entries. Expected shapes (all already normalized by their
 * owning modules):
 *  - views: [{title, detail, view}]
 *  - codex: [{id, title, category}]            (game-codex records)
 *  - techniques: [{id, title, category}]       (technique library)
 *  - reports: [{id, title, opponent}]          (match vault reports)
 *  - replays: [{id, label, filename}]          (replay library entries)
 *  - knowledge: [{id, title, topic}]           (knowledge base items)
 *  - drills: [{id, title, category}]           (training drills)
 *  - routes: [{id, title, detail}]             (saved combo routes)
 *  - graphNodes: [{id, title, detail}]         (knowledge graph nodes, capped)
 */
export function buildGlobalSearchIndex(inputs = {}) {
  const entries = [];
  const push = (kind, view, rows, fields) => {
    for (const row of Array.isArray(rows) ? rows : []) {
      if (!row || typeof row !== "object") continue;
      const title = String(fields.title(row) ?? "").trim();
      if (!title) continue;
      entries.push({
        kind,
        view,
        id: String(row.id ?? ""),
        title,
        detail: String(fields.detail(row) ?? "").trim()
      });
    }
  };
  push("view", null, inputs.views, { title: (row) => row.title, detail: (row) => row.detail });
  for (const [kind, view, key, detailKey] of [
    ["codex", "codex", "codex", "category"],
    ["technique", "pro", "techniques", "category"],
    ["report", "notebook", "reports", "opponent"],
    ["replay", "replays", "replays", "filename"],
    ["knowledge", "knowledge", "knowledge", "topic"],
    ["drill", "pro", "drills", "category"],
    ["route", "combo-routes", "routes", "detail"],
    ["graph-node", "graph", "graphNodes", "detail"]
  ]) {
    push(kind, view, inputs[key], {
      title: {
        codex: (row) => row.title,
        technique: (row) => row.title,
        report: (row) => row.title,
        replay: (row) => row.label,
        knowledge: (row) => row.title,
        drill: (row) => row.title,
        route: (row) => row.title,
        "graph-node": (row) => row.title
      }[kind],
      detail: (row) => row[detailKey]
    });
  }
  return entries;
}

/** Search the index. Returns up to `limit` entries scored and sorted. */
export function searchGlobalIndex(index, query, limit = SEARCH_LIMIT) {
  const clean = normalize(query).trim();
  if (!clean || !Array.isArray(index)) return [];
  const results = [];
  for (const entry of index) {
    const score = scoreEntry(entry, clean);
    if (score > 0) results.push({ ...entry, score });
  }
  results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  return results.slice(0, limit);
}
