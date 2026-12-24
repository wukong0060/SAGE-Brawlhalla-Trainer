// Ghost Studio (v9.3.0) — ghost types, library persistence, timelines,
// comparisons, overlay alignment and the live-ghost boundary.
import test from "node:test";
import assert from "node:assert/strict";
import {
  GHOST_TYPES, GHOST_BOUNDARY, GHOST_OVERLAY_NOTE, GHOST_STORE_FORMAT,
  validateGhost, validateGhostEvent, loadGhostLibrary, saveGhostLibrary,
  filterGhosts, ghostTimeline, ghostComparison, ghostOverlayAlignment
} from "../src/ghost-study.js";

const GHOST = { id: "g1", type: "replay", subject: "SmallWasteland ladder set", sourceKind: "replay", sourceRef: "replay-271-sample" };

test("ghost types and boundaries are documented", () => {
  assert.deepEqual(GHOST_TYPES, ["replay", "pro-study", "past-self", "rival", "session"]);
  assert.match(GHOST_BOUNDARY, /no documented interface for inserting a recorded player into a live match/);
  assert.match(GHOST_OVERLAY_NOTE, /experimental/i);
});

test("ghost validation is fail-closed", () => {
  assert.equal(validateGhost({ type: "dream", subject: "x", sourceKind: "replay", sourceRef: "r" }).ok, false);
  assert.equal(validateGhost({ type: "rival", subject: "", sourceKind: "replay", sourceRef: "r" }).ok, false);
  assert.equal(validateGhost({ type: "rival", subject: "x", sourceKind: "memory", sourceRef: "r" }).ok, false);
  assert.equal(validateGhost({ type: "rival", subject: "x", sourceKind: "video", sourceRef: "" }).ok, false);
  const result = validateGhost(GHOST);
  assert.equal(result.ok, true);
  assert.equal(result.value.habitProvenance, "none");
});

test("observed habits are stamped self-report, never inferred", () => {
  const result = validateGhost({ ...GHOST, observedHabits: ["Dodge-in after every dash-up", " "], tags: ["dodge", "neutral"] });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.observedHabits, ["Dodge-in after every dash-up"]);
  assert.equal(result.value.habitProvenance, "self-report");
  assert.deepEqual(result.value.tags, ["dodge", "neutral"]);
});

test("library persistence round-trips and drops invalid rows on load", () => {
  const storage = {
    data: {},
    getItem(key) { return this.data[key] ?? null; },
    setItem(key, value) { this.data[key] = value; }
  };
  const library = { ghosts: [GHOST], events: [] };
  assert.equal(saveGhostLibrary(library, storage).saved, true);
  const loaded = loadGhostLibrary(storage);
  assert.equal(loaded.ghosts.length, 1);
  assert.equal(loaded.ghosts[0].id, "g1");
  const corrupt = { ghosts: [{ type: "bogus" }, GHOST] };
  assert.equal(saveGhostLibrary(corrupt, storage).saved, false);
  storage.data[GHOST_STORE_FORMAT] = "{not json";
  assert.equal(loadGhostLibrary(storage).ghosts.length, 0);
});

test("ghost events validate their ghost reference and timestamps", () => {
  assert.equal(validateGhostEvent({ label: "no ghost", timestampMs: 100 }).ok, false);
  assert.equal(validateGhostEvent({ ghostId: "g1", label: "dodge read at ledge", timestampMs: 61200 }).ok, true);
  assert.equal(validateGhostEvent({ ghostId: "g1", label: "x", timestampMs: -5 }).ok, false);
  const event = validateGhostEvent({ ghostId: "g1", label: "ai peek", timestampMs: 1500, kind: "ai-observation" });
  assert.equal(event.value.provenance, "ai-observation");
});

test("ghost timeline merges two tracks sorted by timecode", () => {
  const library = {
    ghosts: [GHOST, { id: "g2", type: "past-self", subject: "Myset last season", sourceKind: "video", sourceRef: "file.mp4" }],
    events: [
      validateGhostEvent({ ghostId: "g2", label: "old approach", timestampMs: 30000 }).value,
      validateGhostEvent({ ghostId: "g1", label: "new approach", timestampMs: 12000 }).value,
      validateGhostEvent({ ghostId: "g1", label: "edgeguard call", timestampMs: 45000 }).value
    ]
  };
  const timeline = ghostTimeline(library, "g1", "g2");
  assert.deepEqual(timeline.events.map((event) => event.track), ["primary", "secondary", "primary"]);
  assert.deepEqual(timeline.events.map((event) => event.timestampMs), [12000, 30000, 45000]);
});

test("ghost comparison pairs verified ghosts and carries the boundary", () => {
  const library = { ghosts: [GHOST, { id: "g2", type: "pro-study", subject: "Pro footsies set", sourceKind: "video", sourceRef: "pro-vod" }], events: [] };
  const comparison = ghostComparison(library, "g1", "g2");
  assert.equal(comparison.alignment.status, "manual");
  assert.match(comparison.boundary, /not a live ghost opponent/);
  assert.ok(comparison.checklist.some((item) => item.includes("frame stepping")));
  assert.throws(() => ghostComparison(library, "g1", "g1"), /cannot be compared with itself/);
  assert.throws(() => ghostComparison(library, "g1", "missing"), /unknown ghost/);
});

test("overlay alignment is experimental and honest about anchor quality", () => {
  assert.equal(ghostOverlayAlignment([{ primaryMs: 1000, secondaryMs: 900 }]).status, "insufficient-anchors");
  const stable = ghostOverlayAlignment([
    { primaryMs: 1000, secondaryMs: 900 },
    { primaryMs: 2000, secondaryMs: 1900 },
    { primaryMs: 3000, secondaryMs: 2900 }
  ]);
  assert.equal(stable.status, "stable");
  assert.equal(stable.offsetMs, 100);
  assert.equal(stable.experimental, true);
  const unstable = ghostOverlayAlignment([
    { primaryMs: 1000, secondaryMs: 900 },
    { primaryMs: 2000, secondaryMs: 500 }
  ]);
  assert.equal(unstable.status, "unstable");
  assert.match(unstable.note, /not stable enough to trust/);
  assert.throws(() => ghostOverlayAlignment([{ primaryMs: "x", secondaryMs: 5 }, { primaryMs: 1, secondaryMs: 1 }]), /numeric primaryMs/);
});

test("rival ghosts filter by type and tag", () => {
  const library = {
    ghosts: [
      GHOST,
      { id: "g3", type: "rival", subject: "Wavelength", sourceKind: "note", sourceRef: "note-42", tags: ["dodge"] }
    ],
    events: []
  };
  assert.deepEqual(filterGhosts(library, { type: "rival" }).map((ghost) => ghost.id), ["g3"]);
  assert.deepEqual(filterGhosts(library, { tag: "dodge" }).map((ghost) => ghost.id), ["g3"]);
  assert.equal(filterGhosts(library, { subject: "smallwasteland" }).length, 1);
});
