// SAGE FORGE v14.0.0 — Sourced pro profiles panel (Pro Study workspace).
// Renders into #pro-profiles-panel. The ten documented study targets start
// EMPTY; the player sources them (URL + notes) and records observations with
// the standing evidence vocabulary. Video/official/recorded claims REQUIRE a
// source URL — the engine rejects the row otherwise, and this panel prints
// the engine's rejection reason verbatim.

import {
  PRO_PROFILE_TARGETS, PROFILE_EVIDENCE_CLASSES,
  loadProProfiles, saveProProfiles, addProfileSource, addProfileObservation,
  proProfilesSummary, normalizeProProfilesState
} from "./pro-profiles.js";

let deps = {
  storage: null,
  escapeHtml: (value) => String(value),
  onChanged: () => {}
};

export function initProProfilesUi(customDeps = {}) {
  deps = { ...deps, ...customDeps };
}

function esc(value) {
  return deps.escapeHtml(value);
}

let selectedTargetId = null;

function renderProfileEditor(state) {
  const target = PRO_PROFILE_TARGETS.find((entry) => entry.id === selectedTargetId);
  if (!target) {
    return `<div class="coach-sub-empty">Select a study player above to open their dossier. Every dossier starts empty — this desk stores what YOU source, nothing else.</div>`;
  }
  const profile = state.profiles.find((entry) => entry.playerId === target.id) ?? null;
  const sources = profile?.sources ?? [];
  const observations = profile?.observations ?? [];
  return `
    <div class="proprofile-editor">
      <div class="proprofile-block">
        <div class="eyebrow">SOURCES (${sources.length}) — URL REQUIRED</div>
        <form id="proprofile-source-form" class="proprofile-form">
          <input id="proprofile-source-url" type="url" required placeholder="https://…  (VOD, article, ranking page, clip)" aria-label="Source URL">
          <input id="proprofile-source-label" type="text" maxlength="120" placeholder="Label (optional — defaults to the hostname)" aria-label="Source label">
          <select id="proprofile-source-kind" aria-label="Source kind">
            <option value="vod">VOD</option><option value="article">Article</option><option value="ranking-page">Ranking page</option>
            <option value="stream-clip">Stream clip</option><option value="tournament-page">Tournament page</option><option value="other">Other</option>
          </select>
          <button class="button button-quiet" type="submit">Add source</button>
        </form>
        ${sources.length
          ? `<ul class="proprofile-list">${[...sources].reverse().map((row) => `<li><span class="label label-muted">${esc(row.kind)}</span><div><a href="${esc(row.url)}" target="_blank" rel="noreferrer noopener">${esc(row.label || row.url)}</a></div><time>${row.addedAt ? esc(row.addedAt.slice(0, 10)) : "—"}</time></li>`).join("")}</ul>`
          : `<div class="coach-sub-empty">No sources yet. Add the VOD or page you actually studied — the dossier cites your links, never invented ones.</div>`}
      </div>
      <div class="proprofile-block">
        <div class="eyebrow">OBSERVATIONS (${observations.length}) — EVIDENCE CLASSED</div>
        <form id="proprofile-observation-form" class="proprofile-form proprofile-form-col">
          <input id="proprofile-observation-statement" type="text" maxlength="400" required placeholder="What you saw, in one honest sentence" aria-label="Observation">
          <div class="proprofile-form-row">
            <select id="proprofile-observation-class" aria-label="Evidence class">
              ${PROFILE_EVIDENCE_CLASSES.map((klass) => `<option value="${esc(klass)}">${esc(klass)}</option>`).join("")}
            </select>
            <input id="proprofile-observation-url" type="url" placeholder="Source URL — required for VIDEO_OBSERVATION / OFFICIAL_REFERENCE / RECORDED_FACT" aria-label="Observation source URL">
          </div>
          <input id="proprofile-observation-timestamp" type="text" maxlength="40" placeholder="Timestamp in the source, e.g. 12:41 (optional)" aria-label="Timestamp">
          <button class="button button-quiet" type="submit">Add observation</button>
        </form>
        ${observations.length
          ? `<ul class="proprofile-list proprofile-observations">${[...observations].reverse().map((row) => `<li><span class="label ${row.evidenceClass === "HYPOTHESIS" || row.evidenceClass === "INFERENCE" ? "label-orange" : "label-cyan"}">${esc(row.evidenceClass)}</span><div><p>${esc(row.statement)}</p>${row.timestamp ? `<small>at ${esc(row.timestamp)}</small>` : ""}${row.sourceUrl ? `<small><a href="${esc(row.sourceUrl)}" target="_blank" rel="noreferrer noopener">source ↗</a></small>` : ""}</div><time>${row.addedAt ? esc(row.addedAt.slice(0, 10)) : "—"}</time></li>`).join("")}</ul>`
          : `<div class="coach-sub-empty">No observations yet. Class each row honestly — HYPOTHESIS and INFERENCE stay labelled, and claims about the world must carry their source link.</div>`}
      </div>
    </div>`;
}

export function renderProProfilesPanel() {
  const root = document.querySelector("#pro-profiles-panel");
  if (!root) return;
  const state = loadProProfiles(deps.storage);
  const summary = proProfilesSummary(state);
  root.innerHTML = `
    <div class="study-org-heading">
      <div>
        <div class="eyebrow">SOURCED PRO PROFILES · v14.0.0</div>
        <h2>Named-pro study <em>dossiers</em></h2>
        <p>The ten documented study players, as profiles you build from your own sources: add the link you studied, then record observations under the evidence vocabulary. Forge stores links and notes — it never downloads the media, never verifies it, and never fills a dossier by assumption.</p>
      </div>
      <span class="label label-muted">${summary.startedCount}/${summary.totalTargets} STARTED · ${summary.sourceCount} SOURCES · ${summary.observationCount} OBSERVATIONS</span>
    </div>
    <div class="proprofile-targets">
      ${summary.targets.map((target) => `
        <button type="button" class="proprofile-target ${target.id === selectedTargetId ? "is-active" : ""} ${target.started ? "is-started" : ""}" data-proprofile-target="${esc(target.id)}" title="${esc(target.displayName)}">
          <strong>${esc(target.displayName)}</strong>
          <small>${target.started ? `${target.sources} src · ${target.observations} obs` : "empty — source it"}</small>
        </button>`).join("")}
    </div>
    ${renderProfileEditor(state)}
    <p class="builder-note">${esc(summary.boundary)}</p>
    <p id="proprofile-status" class="builder-agg" role="status"></p>
  `;
  wire(root);
}

function wire(root) {
  const status = () => root.querySelector("#proprofile-status");
  root.querySelectorAll("[data-proprofile-target]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedTargetId = button.dataset.proprofileTarget;
      renderProProfilesPanel();
    });
  });
  root.querySelector("#proprofile-source-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!selectedTargetId) return;
    try {
      const next = addProfileSource(loadProProfiles(deps.storage), selectedTargetId, {
        url: root.querySelector("#proprofile-source-url")?.value ?? "",
        label: root.querySelector("#proprofile-source-label")?.value ?? "",
        kind: root.querySelector("#proprofile-source-kind")?.value ?? "other"
      });
      saveProProfiles(next, deps.storage);
      deps.onChanged();
      renderProProfilesPanel();
    } catch (error) {
      const node = status();
      if (node) node.textContent = `Rejected: ${error.message}`;
    }
  });
  root.querySelector("#proprofile-observation-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!selectedTargetId) return;
    try {
      const next = addProfileObservation(loadProProfiles(deps.storage), selectedTargetId, {
        statement: root.querySelector("#proprofile-observation-statement")?.value ?? "",
        evidenceClass: root.querySelector("#proprofile-observation-class")?.value ?? "USER_REPORTED",
        sourceUrl: root.querySelector("#proprofile-observation-url")?.value ?? "",
        timestamp: root.querySelector("#proprofile-observation-timestamp")?.value ?? ""
      });
      saveProProfiles(next, deps.storage);
      deps.onChanged();
      renderProProfilesPanel();
    } catch (error) {
      const node = status();
      if (node) node.textContent = `Rejected: ${error.message}`;
    }
  });
}

/** Round-trip helper for tests/exports. */
export const __internals = { normalizeProProfilesState };
