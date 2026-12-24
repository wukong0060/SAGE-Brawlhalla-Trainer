/**
 * Dashboard placements engine (v11.0.0 "Bifrost Rebuild").
 *
 * The dashboard is organised into named bands (briefing, vitals, focus,
 * today, ai, actions, notices, director, activity, product-map). This module
 * is the single registry of those bands and owns their runtime placement:
 *
 * - the default order below IS the shipped v11.0.0 layout (vitals moved above
 *   the focus hero — a deliberate re-placement, not an accident);
 * - the user may reorder bands in the Settings hub ("Dashboard layout");
 *   the order persists locally in `forge.dashboard.placements.v1`;
 * - `applyPlacements()` reorders the band wrappers inside #view-overview.
 *
 * Fail-closed contract:
 * - unknown stored band ids are dropped, never rendered;
 * - bands missing from a stored order are re-appended in default order, so a
 *   stale or hand-edited preference can never delete a section;
 * - the §12 nine-destination registry is unaffected — placement is
 *   presentation only, it changes no store, contract or destination.
 */

export const PLACEMENTS_STORE_KEY = "forge.dashboard.placements.v1";
export const PLACEMENTS_SCHEMA_VERSION = 1;

/** Registry of dashboard bands: id → user-facing metadata. */
export const DASHBOARD_SECTIONS = Object.freeze([
  { id: "briefing", label: "Briefing bar", description: "Greeting, clock and session status chips" },
  { id: "vitals", label: "Training vitals", description: "Practice minutes, sessions, evidence checks, streak and week bars" },
  { id: "focus", label: "Today's focus", description: "One-focus hero panel and practice-cycle ring" },
  { id: "today", label: "Today's three-step plan", description: "Warm-up, core and evidence steps" },
  { id: "ai", label: "AI Coach strip", description: "Optional fail-closed AI entry point" },
  { id: "actions", label: "Action cards", description: "Next best step, practice cycle and Legend Atlas card" },
  { id: "notices", label: "Local reminders", description: "Dismissible notices computed on this device" },
  { id: "director", label: "Training Director", description: "One-focus director with accept/review actions" },
  { id: "activity", label: "Recent work & reliability", description: "Activity feed and the evidence-before-confidence card" },
  { id: "product-map", label: "Product map", description: "The nine destinations and the release lane" }
]);

const SECTION_IDS = DASHBOARD_SECTIONS.map((section) => section.id);

/** v11.0.0 shipped placement: vitals moved above the focus hero. */
export const DEFAULT_PLACEMENT_ORDER = Object.freeze([...SECTION_IDS]);

/**
 * Validate a placement order. Unknown ids are dropped; bands missing from the
 * input are re-appended in default order. Returns null when the input cannot
 * describe an order at all (caller should fall back to defaults).
 */
export function normalizePlacementOrder(input) {
  if (!Array.isArray(input)) return null;
  const seen = new Set();
  const ordered = [];
  for (const entry of input) {
    if (typeof entry !== "string") continue;
    if (!SECTION_IDS.includes(entry)) continue;
    if (seen.has(entry)) continue;
    seen.add(entry);
    ordered.push(entry);
  }
  for (const id of SECTION_IDS) {
    if (!seen.has(id)) ordered.push(id);
  }
  return ordered.length === SECTION_IDS.length ? ordered : null;
}

export function loadPlacements(storage) {
  if (!storage || typeof storage.getItem !== "function") return [...DEFAULT_PLACEMENT_ORDER];
  try {
    const raw = storage.getItem(PLACEMENTS_STORE_KEY);
    if (!raw) return [...DEFAULT_PLACEMENT_ORDER];
    const parsed = JSON.parse(raw);
    if (parsed?.schema !== PLACEMENTS_SCHEMA_VERSION) return [...DEFAULT_PLACEMENT_ORDER];
    return normalizePlacementOrder(parsed.order) ?? [...DEFAULT_PLACEMENT_ORDER];
  } catch {
    return [...DEFAULT_PLACEMENT_ORDER];
  }
}

export function savePlacements(storage, order) {
  const clean = normalizePlacementOrder(order);
  if (!clean) return [...DEFAULT_PLACEMENT_ORDER];
  try {
    storage?.setItem?.(PLACEMENTS_STORE_KEY, JSON.stringify({ schema: PLACEMENTS_SCHEMA_VERSION, order: clean }));
  } catch {
    // Storage unavailable (private mode): placements stay session-only.
  }
  return clean;
}

export function resetPlacements(storage) {
  try {
    storage?.removeItem?.(PLACEMENTS_STORE_KEY);
  } catch {
    // Ignore unavailable storage; the reset still returns defaults.
  }
  return [...DEFAULT_PLACEMENT_ORDER];
}

/** Move a band one slot up (-1) or down (+1) in the order. */
export function moveSection(order, sectionId, direction) {
  const clean = normalizePlacementOrder(order);
  if (!clean) return [...DEFAULT_PLACEMENT_ORDER];
  const index = clean.indexOf(sectionId);
  if (index === -1) return clean;
  const target = index + (direction < 0 ? -1 : 1);
  if (target < 0 || target >= clean.length) return clean;
  const next = [...clean];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

/**
 * Reorder the dashboard band wrappers inside `root` (defaults to
 * #view-overview). Band wrappers carry `data-band="<id>"`. Anything without a
 * data-band attribute (empty-state nodes, injected rails) keeps its position
 * relative to the band that follows it. Returns the applied order.
 */
export function applyPlacements(root, order) {
  const host = root && typeof root.querySelectorAll === "function"
    ? root
    : (typeof document !== "undefined" ? document.querySelector("#view-overview") : null);
  if (!host) return [...DEFAULT_PLACEMENT_ORDER];
  const clean = normalizePlacementOrder(order);
  if (!clean) return [...DEFAULT_PLACEMENT_ORDER];
  const bands = new Map();
  const loose = [];
  for (const node of Array.from(host.children)) {
    const bandId = node.getAttribute?.("data-band");
    if (bandId && SECTION_IDS.includes(bandId) && !bands.has(bandId)) bands.set(bandId, node);
    else loose.push(node);
  }
  // Loose (non-band) nodes stay attached to the first band that originally
  // followed them so dynamic injections never detach from their section.
  const afterBand = new Map();
  let currentBand = null;
  for (const node of Array.from(host.children)) {
    const bandId = node.getAttribute?.("data-band");
    if (bandId && bands.has(bandId) && bands.get(bandId) === node) {
      currentBand = bandId;
      continue;
    }
    if (currentBand && !afterBand.has(currentBand)) afterBand.set(currentBand, node);
  }
  host.textContent = "";
  for (const bandId of clean) {
    const node = bands.get(bandId);
    if (node) host.appendChild(node);
    const trailing = afterBand.get(bandId);
    if (trailing && !bands.has(trailing.getAttribute?.("data-band") ?? "")) host.appendChild(trailing);
  }
  return clean;
}
