/**
 * v16.0.0 Named-pro sourced profiles — the specified-only backlog row that
 * shipped as a personal, sourced study-dossier engine. The tests pin the
 * provenance discipline: ten documented targets seeded EMPTY, external
 * evidence classes demand a source URL, unknown rows are dropped at
 * load-time, and the panel summary never invents a filled profile.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ATLAS_ESPORT_RECORDS } from "../src/atlas-reference-data.js";
import {
  PRO_PROFILES_STORAGE_KEY, PRO_PROFILES_SCHEMA_VERSION, PROFILE_EVIDENCE_CLASSES,
  PRO_PROFILE_TARGETS, validateProfileSource, validateProfileObservation,
  defaultProProfilesState, normalizeProProfilesState, loadProProfiles, saveProProfiles,
  addProfileSource, addProfileObservation, setProfileWeapons, deleteProfile, proProfilesSummary
} from "../src/pro-profiles.js";

const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const ui = readFileSync(new URL("../src/pro-profiles-ui.js", import.meta.url), "utf8");

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

test("the ten documented study targets mirror the Atlas esports records and seed EMPTY", () => {
  assert.equal(PRO_PROFILE_TARGETS.length, 10);
  const atlasIds = new Set(ATLAS_ESPORT_RECORDS.map((record) => record.id));
  for (const target of PRO_PROFILE_TARGETS) {
    assert.ok(atlasIds.has(target.atlasRecordId), `${target.atlasRecordId} exists in the Atlas esports records`);
  }
  const fresh = normalizeProProfilesState(defaultProProfilesState());
  assert.equal(fresh.profiles.length, 0, "no profile is filled by assumption");
  const summary = proProfilesSummary(fresh);
  assert.equal(summary.startedCount, 0);
  assert.equal(summary.totalTargets, 10);
  assert.match(summary.boundary, /never fills a profile by assumption/);
});

test("source validation: real http(s) URLs only, kinds are the documented set", () => {
  assert.throws(() => validateProfileSource({ url: "not-a-url" }), /real http\(s\) URL/);
  assert.throws(() => validateProfileSource({ url: "ftp://example.com/vod" }), /real http\(s\) URL/);
  assert.throws(() => validateProfileSource({ url: "https://example.com/v", kind: "mystery" }), /Unknown source kind/);
  const row = validateProfileSource({ url: "https://www.youtube.com/watch?v=x", label: "", kind: "vod" });
  assert.equal(row.kind, "vod");
  assert.equal(row.label, "www.youtube.com", "the hostname becomes the label when none is given");
});

test("observation validation: provenance is enforced, not suggested", () => {
  assert.throws(() => validateProfileObservation({ statement: "short" }), /at least 10 characters/);
  assert.throws(() => validateProfileObservation({ statement: "a real observation sentence here", evidenceClass: "MADE_UP" }), /Unknown evidence class/);
  assert.throws(() => validateProfileObservation({ statement: "won a set at a major event", evidenceClass: "VIDEO_OBSERVATION" }), /source URL that carries it/);
  assert.throws(() => validateProfileObservation({ statement: "won a set at a major event", evidenceClass: "RECORDED_FACT" }), /source URL that carries it/);
  assert.throws(() => validateProfileObservation({ statement: "won a set at a major event", evidenceClass: "OFFICIAL_REFERENCE" }), /source URL that carries it/);
  const ok = validateProfileObservation({
    statement: "Placed top-eight at the documented event.",
    evidenceClass: "VIDEO_OBSERVATION",
    sourceUrl: "https://example.com/vod"
  });
  assert.equal(ok.evidenceClass, "VIDEO_OBSERVATION");
  // internal classes (self-reported analysis) need no external source
  const internal = validateProfileObservation({ statement: "A hypothesis worth testing against my own replays.", evidenceClass: "HYPOTHESIS" });
  assert.equal(internal.sourceUrl, "");
  assert.equal(PROFILE_EVIDENCE_CLASSES.length, 8, "the documented eight-class vocabulary");
});

test("the profile workflow: sources, observations, weapons, delete — bounded and honest", () => {
  let state = normalizeProProfilesState(defaultProProfilesState());
  assert.throws(() => addProfileSource(state, "not-a-pro", { url: "https://example.com/a" }), /Unknown profile target/);
  state = addProfileSource(state, "sandstorm", { url: "https://example.com/vod-1", kind: "vod", label: "Grand finals VOD" }, { now: new Date("2026-11-25T10:00Z") });
  state = addProfileObservation(state, "sandstorm", {
    statement: "Openers favour fast dash-in strings on tournament VOD.",
    evidenceClass: "VIDEO_OBSERVATION",
    sourceUrl: "https://example.com/vod-1"
  }, { now: new Date("2026-11-25T10:05Z") });
  state = setProfileWeapons(state, "sandstorm", ["Scythe", "Greatsword"]);
  const profile = state.profiles.find((row) => row.playerId === "sandstorm");
  assert.equal(profile.sources.length, 1);
  assert.equal(profile.observations.length, 1);
  assert.deepEqual(profile.weapons, ["Scythe", "Greatsword"]);
  assert.throws(() => addProfileSource(state, "sandstorm", { url: "https://example.com/vod-1" }), /already on this profile/);
  const summary = proProfilesSummary(state);
  assert.equal(summary.startedCount, 1);
  assert.equal(summary.sourceCount, 1);
  assert.equal(summary.observationCount, 1);
  assert.equal(summary.externalEvidenceCount, 1, "the VIDEO_OBSERVATION counts as external evidence");
  state = deleteProfile(state, "sandstorm");
  assert.equal(proProfilesSummary(state).startedCount, 0, "delete clears the dossier");
});

test("normalize drops unknown targets, invalid URLs and rows that no longer pass provenance", () => {
  const state = normalizeProProfilesState({
    schemaVersion: 99,
    profiles: [
      { playerId: "sandstorm", sources: [{ url: "https://ok.example/a", kind: "vod", addedAt: "2026-11-25T10:00Z" }, { url: "bad", kind: "vod" }], observations: [{ statement: "a valid observation sentence", evidenceClass: "USER_REPORTED" }, { statement: "external without a source", evidenceClass: "VIDEO_OBSERVATION" }, "junk" ] },
      { playerId: "made-up-player", sources: [], observations: [] },
      "junk-row"
    ]
  });
  assert.equal(state.schemaVersion, PRO_PROFILES_SCHEMA_VERSION);
  assert.equal(state.profiles.length, 1, "unknown targets and junk rows dropped");
  const profile = state.profiles[0];
  assert.equal(profile.sources.length, 1, "invalid URLs dropped at load");
  assert.equal(profile.observations.length, 1, "a row that fails provenance is dropped, not silently kept");
});

test("the storage round-trip preserves the dossier through the bounded key", () => {
  const storage = memoryStorage();
  let state = loadProProfiles(storage);
  assert.equal(state.profiles.length, 0);
  state = addProfileSource(state, "boomie", { url: "https://example.com/interview", kind: "article" }, { now: new Date("2026-11-25T11:00Z") });
  assert.equal(saveProProfiles(state, storage), true);
  const reloaded = loadProProfiles(storage);
  assert.equal(reloaded.profiles[0].playerId, "boomie");
  assert.equal(reloaded.profiles[0].sources[0].url, "https://example.com/interview");
});

test("the panel is wired into the Pro Academy view with the honest boundary printed", () => {
  assert.match(html, /id="pro-profiles-panel"/);
  assert.match(app, /renderProProfilesPanel\(\)/);
  assert.match(ui, /never fills a dossier by assumption|personal study dossier/, "the honest boundary prints on the panel");
  assert.match(ui, /VIDEO_OBSERVATION|evidenceClass/, "the evidence vocabulary drives the form");
});
