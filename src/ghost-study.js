// SAGE FORGE — Ghost Studio (v9.3.0).
// The FORGE 3.0 directive, Section 6: an evidence-linked study system for
// comparing your recorded matches, professional footage, your past self,
// recurring rivals and past sessions — side by side, with synchronized
// timelines and explicit boundaries.
//
// Honesty envelope (enforced, printed in UI):
//  - Ghost profiles hold only sourced observations and recording references
//    the user supplied. Forge never invents tendencies.
//  - Ghost Overlay (visual alignment) is an EXPERIMENTAL study aid: it aligns
//    two recordings by user-confirmed anchors, nothing more.
//  - Brawlhalla provides no documented interface for inserting a recorded
//    player into a live match as a controllable character. A .replay file
//    and a VOD are not a live ghost opponent. Native in-game replay playback
//    stays the authoritative way to watch an original match.

export const GHOST_STORE_FORMAT = "forge.ghost-library.v1";
export const GHOST_LIBRARY_CAP = 120;
export const GHOST_TIMELINE_CAP = 500;

export const GHOST_TYPES = Object.freeze([
  "replay",
  "pro-study",
  "past-self",
  "rival",
  "session"
]);

export const GHOST_SOURCE_KINDS = Object.freeze(["replay", "video", "note"]);

export const GHOST_BOUNDARY = "Brawlhalla provides no documented interface for inserting a recorded player into a live match as a controllable character. A replay file and a VOD are study material, not a live ghost opponent — native in-game replay playback stays the authoritative way to watch an original match.";

export const GHOST_OVERLAY_NOTE = "Ghost Overlay is experimental: it aligns two recordings through user-confirmed anchors (timestamps you confirm match visually) and displays their offset. It is a study aid, not a vision system, and claims no automatic scene understanding.";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, max) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}

function isoOrNull(value) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return null;
  return new Date(value).toISOString();
}

/** Validate one ghost record. Fail-closed: type, subject and source required. */
export function validateGhost(input) {
  const errors = [];
  if (!isRecord(input)) return { ok: false, errors: ["ghost record must be an object"] };
  if (!GHOST_TYPES.includes(input.type)) errors.push(`ghost.type must be one of: ${GHOST_TYPES.join(", ")}`);
  const subject = cleanText(input.subject, 80);
  if (!subject) errors.push("ghost.subject is required (who or what this ghost studies)");
  const sourceKind = input.sourceKind;
  if (!GHOST_SOURCE_KINDS.includes(sourceKind)) errors.push(`ghost.sourceKind must be one of: ${GHOST_SOURCE_KINDS.join(", ")}`);
  const sourceRef = cleanText(input.sourceRef, 200);
  if (!sourceRef) errors.push("ghost.sourceRef is required (the replay id, file path or note id this ghost studies)");
  if (errors.length) return { ok: false, errors };
  const observedHabits = Array.isArray(input.observedHabits)
    ? input.observedHabits.map((habit) => cleanText(habit, 200)).filter(Boolean).slice(0, 40)
    : [];
  return {
    ok: true,
    value: {
      id: cleanText(input.id, 80) || `ghost-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
      type: input.type,
      subject,
      sourceKind,
      sourceRef,
      createdAt: isoOrNull(input.createdAt) ?? new Date().toISOString(),
      note: cleanText(input.note, 400),
      tags: Array.isArray(input.tags) ? input.tags.map((tag) => cleanText(tag, 30)).filter(Boolean).slice(0, 12) : [],
      observedHabits,
      habitProvenance: observedHabits.length ? "self-report" : "none",
      syncOffsetMs: Number.isFinite(input.syncOffsetMs) && Math.abs(input.syncOffsetMs) <= 3_600_000 ? Math.round(input.syncOffsetMs) : 0
    },
    errors
  };
}

/** Validate one timeline event (bookmark/annotation) attached to a ghost. */
export function validateGhostEvent(input) {
  const errors = [];
  if (!isRecord(input)) return { ok: false, errors: ["ghost event must be an object"] };
  const ghostId = cleanText(input.ghostId, 80);
  if (!ghostId) errors.push("event.ghostId is required (which ghost this event belongs to)");
  const label = cleanText(input.label, 120);
  if (!label) errors.push("event.label is required");
  const timestampMs = Number(input.timestampMs);
  if (!Number.isFinite(timestampMs) || timestampMs < 0 || timestampMs > 7_200_000) {
    errors.push("event.timestampMs must be a match-time in milliseconds (0-7,200,000)");
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      id: cleanText(input.id, 80) || `event-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
      ghostId,
      label,
      timestampMs: Math.round(timestampMs),
      kind: cleanText(input.kind, 30) || "bookmark",
      note: cleanText(input.note, 300),
      provenance: input.kind === "ai-observation" ? "ai-observation" : "self-report"
    },
    errors
  };
}

function loadLibrary(storage) {
  try {
    const raw = storage?.getItem?.(GHOST_STORE_FORMAT);
    if (!raw) return { ghosts: [], events: [] };
    const parsed = JSON.parse(raw);
    if (parsed?.schema !== GHOST_STORE_FORMAT) return { ghosts: [], events: [] };
    const ghosts = [];
    for (const candidate of (Array.isArray(parsed.ghosts) ? parsed.ghosts : []).slice(0, GHOST_LIBRARY_CAP)) {
      const result = validateGhost(candidate);
      if (result.ok) ghosts.push(result.value);
    }
    const events = [];
    for (const candidate of (Array.isArray(parsed.events) ? parsed.events : []).slice(0, GHOST_TIMELINE_CAP)) {
      const result = validateGhostEvent(candidate);
      if (result.ok) events.push(result.value);
    }
    return { ghosts, events };
  } catch {
    return { ghosts: [], events: [] };
  }
}

/** Load + re-validate a persisted ghost library (invalid rows are dropped). */
export function loadGhostLibrary(storage) {
  return loadLibrary(storage);
}

/** Save a ghost library; invalid rows fail the whole save with reasons. */
export function saveGhostLibrary(library, storage) {
  if (!isRecord(library)) return { saved: false, reason: "ghost library must be an object" };
  const ghosts = [];
  for (const candidate of (library.ghosts ?? []).slice(0, GHOST_LIBRARY_CAP)) {
    const result = validateGhost(candidate);
    if (!result.ok) return { saved: false, reason: `ghost "${candidate?.id ?? "?"}": ${result.errors.join("; ")}` };
    ghosts.push(result.value);
  }
  const events = [];
  for (const candidate of (library.events ?? []).slice(0, GHOST_TIMELINE_CAP)) {
    const result = validateGhostEvent(candidate);
    if (!result.ok) return { saved: false, reason: `event "${candidate?.id ?? "?"}": ${result.errors.join("; ")}` };
    events.push(result.value);
  }
  try {
    storage?.setItem?.(GHOST_STORE_FORMAT, JSON.stringify({ schema: GHOST_STORE_FORMAT, ghosts, events }));
    return { saved: true };
  } catch (error) {
    return { saved: false, reason: error.message };
  }
}

/** Filter the library by ghost type and/or subject substring. */
export function filterGhosts(library, { type, subject, tag } = {}) {
  return (library.ghosts ?? []).filter((ghost) => {
    if (type && ghost.type !== type) return false;
    if (subject && !String(ghost.subject ?? "").toLowerCase().includes(String(subject).toLowerCase())) return false;
    if (tag && !(ghost.tags ?? []).includes(tag)) return false;
    return true;
  });
}

/** Ghost Timeline: a ghost's events merged with another ghost's, sorted. */
export function ghostTimeline(library, primaryId, secondaryId = null) {
  const events = (library.events ?? []);
  const own = events.filter((event) => event.ghostId === primaryId);
  const other = secondaryId ? events.filter((event) => event.ghostId === secondaryId) : [];
  const merged = [...own.map((event) => ({ ...event, track: "primary" })),
    ...other.map((event) => ({ ...event, track: "secondary" }))]
    .sort((a, b) => a.timestampMs - b.timestampMs || a.label.localeCompare(b.label))
    .slice(0, GHOST_TIMELINE_CAP);
  return {
    primaryId,
    secondaryId,
    events: merged,
    note: secondaryId
      ? "Two timelines aligned on the shared match timecode. Timestamps come from your bookmarks and annotations."
      : "Timeline events are your own bookmarks and annotations for this ghost."
  };
}

/**
 * Ghost Comparison: the side-by-side study plan for two ghosts. Verifies the
 * ghosts exist, reports the anchor alignment quality and prints the boundary.
 */
export function ghostComparison(library, primaryId, secondaryId) {
  if (primaryId === secondaryId) throw new Error("a ghost cannot be compared with itself");
  const primary = (library.ghosts ?? []).find((ghost) => ghost.id === primaryId);
  const secondary = (library.ghosts ?? []).find((ghost) => ghost.id === secondaryId);
  if (!primary) throw new Error(`unknown ghost: ${primaryId}`);
  if (!secondary) throw new Error(`unknown ghost: ${secondaryId}`);
  const primaryAnchors = (library.events ?? []).filter((event) => event.ghostId === primaryId);
  const secondaryAnchors = (library.events ?? []).filter((event) => event.ghostId === secondaryId);
  const alignment = primaryAnchors.length && secondaryAnchors.length
    ? { status: "anchor-supported", anchors: Math.min(primaryAnchors.length, secondaryAnchors.length) }
    : { status: "manual", anchors: 0 };
  return {
    primary: { id: primary.id, type: primary.type, subject: primary.subject, sourceKind: primary.sourceKind, sourceRef: primary.sourceRef },
    secondary: { id: secondary.id, type: secondary.type, subject: secondary.subject, sourceKind: secondary.sourceKind, sourceRef: secondary.sourceRef },
    alignment,
    checklist: [
      "Watch both recordings at the same playback speed before comparing.",
      "Use frame stepping at decision moments; note the exact timestamp of each difference.",
      "Record differences as observations on each ghost — habits you type are stamped self-report.",
      "Keep claims to what the footage shows; the overlay note and boundary below still apply."
    ],
    overlay: GHOST_OVERLAY_NOTE,
    boundary: GHOST_BOUNDARY
  };
}

/**
 * Ghost Overlay (experimental): align two ghosts by user-confirmed anchor
 * pairs [{primaryMs, secondaryMs}] and report the mean offset with spread.
 * No vision, no automatic alignment — anchors are confirmed by the user.
 */
export function ghostOverlayAlignment(anchorPairs = []) {
  if (!Array.isArray(anchorPairs) || anchorPairs.length < 2) {
    return { status: "insufficient-anchors", offsetMs: null, note: "At least two confirmed anchor pairs are needed for an offset estimate. " + GHOST_OVERLAY_NOTE };
  }
  const offsets = [];
  for (const pair of anchorPairs) {
    if (!isRecord(pair) || !Number.isFinite(pair.primaryMs) || !Number.isFinite(pair.secondaryMs)) {
      throw new Error("each anchor pair needs numeric primaryMs and secondaryMs");
    }
    offsets.push(pair.primaryMs - pair.secondaryMs);
  }
  const mean = offsets.reduce((sum, value) => sum + value, 0) / offsets.length;
  const spread = Math.max(...offsets) - Math.min(...offsets);
  return {
    status: spread <= 150 ? "stable" : "unstable",
    offsetMs: Math.round(mean),
    spreadMs: Math.round(spread),
    anchors: offsets.length,
    note: spread <= 150
      ? `Mean offset ${Math.round(mean)} ms with ${Math.round(spread)} ms spread across ${offsets.length} anchors. Apply the offset when scrubbing both timelines together.`
      : `Anchor spread is ${Math.round(spread)} ms (over 150 ms) — the offset is not stable enough to trust. Confirm more anchor pairs.`,
    experimental: true
  };
}
