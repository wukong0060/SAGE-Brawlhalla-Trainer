// SAGE FORGE — Competitive tools UI (v9.0.0): stage striking board, 2v2
// synergy tracker, replay video render wiring and the mentor report renderer.
// Every number on screen comes from validated local stores or the deterministic
// engines in src/stage-striking.js / src/team-synergy.js / src/mentor-engine.js /
// src/replay-renderer.js. Sample data is always labelled as sample.
import {
  getRankedMapSet, SAMPLE_STAGE_PROFILE, validateStageEntry, loadStageNotes,
  saveStageNotes, computeStageStats, simulateStageStriking, STAGE_STORE_FORMAT
} from "./stage-striking.js";
import {
  validateSynergyEntry, loadSynergyEntries, saveSynergyEntries, aggregateSynergy,
  SYNERGY_STORE_FORMAT
} from "./team-synergy.js";
import { buildMentorReport, MENTOR_BOUNDARY } from "./mentor-engine.js";
import {
  checkVideoCaptureSupport, buildReplayVideoPlan, drawReplayVideoFrame,
  buildReplayVideoFilename, REPLAY_VIDEO_WATERMARK
} from "./replay-renderer.js";

let deps = {
  storage: null, escapeHtml: (v) => String(v), navigate: () => {},
  getReplay: () => null, getSelectedEntityId: () => null, sendToCompanionVideo: () => {},
  onChanged: () => {}
};

export function initCompetitiveToolsUi(customDeps = {}) {
  deps = { ...deps, ...customDeps };
}

function esc(value) {
  return deps.escapeHtml(value);
}

/* ============================================================ striking. */
let strikingState = { shortlist: [], bestOf: 3, seed: 20261113, opponentStyle: "noisy", result: null, sampleLoaded: false };

function stageStatsOrSample() {
  const notes = loadStageNotes(deps.storage);
  if (notes.length) return { stats: computeStageStats(notes), sample: false };
  return { stats: [], sample: true };
}

function shortlistFrom(stats, stage, size = 5) {
  const mapSet = getRankedMapSet();
  const known = new Map(stats.map((row) => [row.stage, row.winRate]));
  const pool = mapSet.map((name) => ({ stage: name, winRate: known.has(name) ? known.get(name) : null }));
  if (stage && mapSet.includes(stage)) return pool.filter((row) => row.stage === stage);
  const rankedKnown = pool.filter((row) => row.winRate !== null).sort((a, b) => b.winRate - a.winRate);
  const chosen = rankedKnown.slice(0, size);
  for (const row of pool) {
    if (chosen.length >= size) break;
    if (!chosen.includes(row)) chosen.push(row);
  }
  return chosen;
}

export function renderStrikingPage() {
  const root = document.querySelector("#striking-root");
  if (!root) return;
  const { stats, sample } = stageStatsOrSample();
  const knownByStage = new Map(stats.map((row) => [row.stage, row]));
  const mapSet = getRankedMapSet();
  const shortlist = strikingState.shortlist.length ? strikingState.shortlist : shortlistFrom(stats);
  const result = strikingState.result;

  root.innerHTML = `
    <div class="striking-grid">
      <article class="panel striking-notes-panel">
        <div class="panel-heading"><div><div class="eyebrow">YOUR STAGE NOTES</div><h3>Per-stage record</h3><p>Logged locally under <code>${esc(STAGE_STORE_FORMAT)}</code>. Win rates feed the striking model.</p></div><span class="label label-muted">${stats.length} stage(s) with data</span></div>
        ${sample ? `<div class="striking-sample-callout"><strong>No stage notes yet.</strong><span>Record matches per stage yourself (Match Intelligence → Match vault works well for this), or load the clearly-labelled sample profile to see how the board behaves.</span><button type="button" class="button button-quiet" id="striking-load-sample">Load SAMPLE profile (not your data)</button></div>` : ""}
        ${strikingState.sampleLoaded ? `<p class="striking-sample-flag">SAMPLE PROFILE ACTIVE — demonstration numbers, not your matches. Saved stage notes override them once they exist.</p>` : ""}
        <div class="striking-stage-list">${mapSet.map((stage) => {
          const row = knownByStage.get(stage);
          const wr = row ? `${Math.round(row.winRate * 100)}% · ${row.matches}m` : "no data";
          return `<label class="striking-stage-row"><input type="checkbox" data-striking-stage="${esc(stage)}" ${shortlist.some((item) => item.stage === stage) ? "checked" : ""}><span>${esc(stage)}</span><small>${esc(wr)}</small></label>`;
        }).join("")}</div>
        <form id="striking-note-form" class="striking-note-form">
          <div class="eyebrow">LOG A STAGE RESULT</div>
          <label>Stage<select id="striking-note-stage">${mapSet.map((stage) => `<option value="${esc(stage)}">${esc(stage)}</option>`).join("")}</select></label>
          <div class="striking-note-pair"><label>Matches<input id="striking-note-matches" type="number" min="0" max="10000" value="1"></label><label>Wins<input id="striking-note-wins" type="number" min="0" max="10000" value="0"></label></div>
          <button class="button button-primary" type="submit">Save stage note</button>
          <p class="form-status" id="striking-note-status" role="status"></p>
        </form>
      </article>
      <article class="panel striking-board-panel">
        <div class="panel-heading"><div><div class="eyebrow">STRIKING BOARD</div><h3>Simulate the bans</h3><p>Protocol and opponent model are printed with the result — nothing is hidden.</p></div><span class="label label-muted">SHORTLIST ${shortlist.length}</span></div>
        <div class="striking-controls">
          <label>Best of<select id="striking-bestof"><option value="3" ${strikingState.bestOf === 3 ? "selected" : ""}>3 (1–2–1)</option><option value="5" ${strikingState.bestOf === 5 ? "selected" : ""}>5</option></select></label>
          <label>Seed<input id="striking-seed" type="number" value="${esc(String(strikingState.seed))}" step="1"></label>
          <label>Opponent model<select id="striking-style"><option value="noisy" ${strikingState.opponentStyle === "noisy" ? "selected" : ""}>Seeded noise (bans among your best)</option><option value="ban-your-best" ${strikingState.opponentStyle === "ban-your-best" ? "selected" : ""}>Always bans your best stage</option></select></label>
          <button type="button" class="button button-primary" id="striking-simulate">Simulate striking ↻</button>
        </div>
        ${result ? `
          <div class="striking-result">
            <div class="striking-ban-row"><span class="ban-key you">YOUR BANS</span>${result.bans.you.map((ban) => `<span class="ban-chip">${esc(ban.stage)}${ban.winRate !== null ? ` · ${Math.round(ban.winRate * 100)}%` : ""}</span>`).join("")}</div>
            <div class="striking-ban-row"><span class="ban-key opp">OPPONENT BANS</span>${result.bans.opponent.map((ban) => `<span class="ban-chip opp">${esc(ban.stage)}${ban.winRate !== null ? ` · ${Math.round(ban.winRate * 100)}%` : ""}</span>`).join("")}</div>
            <div class="striking-games">${result.games.map((game) => `<div class="striking-game"><span class="striking-game-num">G${game.game}</span><strong>${esc(game.stage)}</strong><small>${esc(game.picker)}${game.winRate !== null ? ` · ${Math.round(game.winRate * 100)}% WR` : " · no WR data"}</small></div>`).join("")}</div>
            <p class="striking-protocol"><strong>Protocol:</strong> ${esc(result.protocol)}</p>
            <p class="striking-note-line"><strong>Model note:</strong> ${esc(result.note)}</p>
            ${result.unknownStages.length ? `<p class="striking-unknown"><strong>Stages simulated at neutral 50% (no notes):</strong> ${esc(result.unknownStages.join(", "))}</p>` : ""}
          </div>` : `<div class="watch-empty-state">Tick 3–8 stages and run the simulation. With no notes of your own, everything runs at neutral 50% — the board still shows the protocol.</div>`}
      </article>
    </div>`;

  root.querySelectorAll("[data-striking-stage]").forEach((box) => {
    box.addEventListener("change", () => {
      const stage = box.getAttribute("data-striking-stage");
      const row = shortlistFrom(stats).find((item) => item.stage === stage);
      const known = knownByStage.get(stage);
      if (box.checked) {
        if (!strikingState.shortlist.some((item) => item.stage === stage)) {
          strikingState.shortlist.push({ stage, winRate: strikingState.sampleLoaded && SAMPLE_STAGE_PROFILE.stats[stage] != null ? SAMPLE_STAGE_PROFILE.stats[stage] : known?.winRate ?? null });
        }
      } else {
        strikingState.shortlist = strikingState.shortlist.filter((item) => item.stage !== stage);
      }
      renderStrikingPage();
    });
  });
  root.querySelector("#striking-load-sample")?.addEventListener("click", () => {
    strikingState.sampleLoaded = true;
    strikingState.shortlist = shortlistFrom(Object.entries(SAMPLE_STAGE_PROFILE.stats).map(([stage, winRate]) => ({ stage, winRate, matches: 0 })));
    strikingState.result = null;
    renderStrikingPage();
  });
  root.querySelector("#striking-bestof")?.addEventListener("change", (event) => { strikingState.bestOf = event.target.value === "5" ? 5 : 3; });
  root.querySelector("#striking-seed")?.addEventListener("input", (event) => { strikingState.seed = Number.parseInt(event.target.value, 10) || 20261113; });
  root.querySelector("#striking-style")?.addEventListener("change", (event) => { strikingState.opponentStyle = event.target.value; });
  root.querySelector("#striking-simulate")?.addEventListener("click", () => {
    const list = strikingState.shortlist.length >= 3 ? strikingState.shortlist : shortlistFrom(stats);
    strikingState.result = simulateStageStriking(list, { bestOf: strikingState.bestOf, seed: strikingState.seed, opponentStyle: strikingState.opponentStyle });
    renderStrikingPage();
  });
  root.querySelector("#striking-note-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = root.querySelector("#striking-note-status");
    try {
      const entries = loadStageNotes(deps.storage);
      const stage = root.querySelector("#striking-note-stage").value;
      const matches = Number.parseInt(root.querySelector("#striking-note-matches").value, 10);
      const wins = Number.parseInt(root.querySelector("#striking-note-wins").value, 10);
      const existing = entries.find((entry) => entry.stage === stage);
      const merged = existing
        ? validateStageEntry({ ...existing, matches: existing.matches + matches, wins: existing.wins + wins })
        : validateStageEntry({ stage, matches, wins });
      const next = existing ? entries.map((entry) => (entry.stage === stage ? merged : entry)) : [...entries, merged];
      const save = saveStageNotes(next, deps.storage);
      if (!save.saved) throw new Error(save.reason ?? "Could not save.");
      strikingState.sampleLoaded = false;
      strikingState.result = null;
      deps.onChanged();
      renderStrikingPage();
    } catch (error) {
      if (status) status.textContent = `Rejected: ${error.message}`;
    }
  });
}

/* ============================================================= synergy. */
export function renderSynergyPage() {
  const root = document.querySelector("#synergy-root");
  if (!root) return;
  const entries = loadSynergyEntries(deps.storage);
  const aggregate = aggregateSynergy(entries);

  root.innerHTML = `
    <div class="synergy-grid">
      <article class="panel synergy-board">
        <div class="panel-heading"><div><div class="eyebrow">SYNERGY BOARD</div><h3>Aggregated duo profile</h3><p>Every aggregate prints its method. Nothing here is inferred from replays — these are your session entries.</p></div><span class="label label-muted">${aggregate.entries} session(s)</span></div>
        ${aggregate.entries ? `
          <div class="synergy-rating ${aggregate.rating === "S" ? "rating-s" : aggregate.rating === "A" ? "rating-a" : aggregate.rating === "B" ? "rating-b" : "rating-c"}"><span class="rating-letter">${esc(aggregate.rating)}</span><span class="rating-label">SYNC RATING</span></div>
          <div class="synergy-stats">
            <div class="synergy-stat"><strong>${aggregate.matches}</strong><span>matches logged</span></div>
            <div class="synergy-stat"><strong>${aggregate.winRate === null ? "—" : `${Math.round(aggregate.winRate * 100)}%`}</strong><span>win rate</span></div>
            <div class="synergy-stat"><strong>${aggregate.avgDamageShareSelf}%</strong><span>your avg damage share</span></div>
            <div class="synergy-stat"><strong>${aggregate.avgTeamHits}</strong><span>avg team hits / match</span></div>
            <div class="synergy-stat ${aggregate.avgFriendlyFire >= 2 ? "warn" : ""}"><strong>${aggregate.avgFriendlyFire}</strong><span>avg friendly fire / match</span></div>
            <div class="synergy-stat"><strong>${esc(aggregate.trend)}</strong><span>friendly-fire trend</span></div>
          </div>
          <p class="synergy-method"><strong>Method:</strong> ${esc(aggregate.ratingMethod)}. ${esc(aggregate.methodNote)}</p>` : `
          <div class="watch-empty-state">No synergy entries yet. Log your first duo session below — the board prints its rating method as soon as data exists.</div>`}
        <div class="synergy-entry-list">${entries.slice().reverse().map((entry) => `
          <div class="synergy-entry"><strong>${esc(entry.partner)}</strong><small>${esc(entry.playedAt)} · ${entry.matches}m · ${entry.wins}W · share ${entry.damageShareSelf}% · ff ${entry.friendlyFirePerMatch}/match</small><span>${esc(entry.note || "")}</span><button type="button" class="button button-quiet" data-synergy-remove="${esc(entry.id)}">Remove</button></div>`).join("")}</div>
      </article>
      <form class="panel synergy-form" id="synergy-entry-form">
        <div class="eyebrow">LOG A DUO SESSION</div>
        <h3>New session entry</h3>
        <label>Partner<input id="synergy-partner" maxlength="40" required placeholder="e.g. Val"></label>
        <label>Partner legend<input id="synergy-partner-legend" maxlength="40" placeholder="e.g. Mordex (optional)"></label>
        <div class="synergy-form-pair"><label>Date<input id="synergy-date" type="date"></label><div class="synergy-form-pair-inner"><label>Matches<input id="synergy-matches" type="number" min="0" max="200" value="3"></label><label>Wins<input id="synergy-wins" type="number" min="0" max="200" value="0"></label></div></div>
        <div class="synergy-form-pair"><label>Your damage share %<input id="synergy-share" type="number" min="0" max="100" value="50" step="0.1"></label><div class="synergy-form-pair-inner"><label>Team hits / match<input id="synergy-teamhits" type="number" min="0" max="50" value="0" step="0.1"></label><label>Friendly fire / match<input id="synergy-ff" type="number" min="0" max="50" value="0" step="0.1"></label></div></div>
        <label>Note<input id="synergy-note" maxlength="300" placeholder="What clicked, what didn't?"></label>
        <button class="button button-primary" type="submit">Save session entry</button>
        <p class="form-status" id="synergy-form-status" role="status"></p>
        <p class="synergy-privacy">Entries stay in <code>${esc(SYNERGY_STORE_FORMAT)}</code> on this device. Replays cannot supply these numbers — Brawlhalla records input states, not team damage events.</p>
      </form>
    </div>`;

  root.querySelectorAll("[data-synergy-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-synergy-remove");
      saveSynergyEntries(loadSynergyEntries(deps.storage).filter((entry) => entry.id !== id), deps.storage);
      deps.onChanged();
      renderSynergyPage();
    });
  });
  root.querySelector("#synergy-entry-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = root.querySelector("#synergy-form-status");
    try {
      const entry = validateSynergyEntry({
        partner: root.querySelector("#synergy-partner").value,
        partnerLegend: root.querySelector("#synergy-partner-legend").value,
        matches: root.querySelector("#synergy-matches").value,
        wins: root.querySelector("#synergy-wins").value,
        damageShareSelf: root.querySelector("#synergy-share").value,
        teamHitsPerMatch: root.querySelector("#synergy-teamhits").value,
        friendlyFirePerMatch: root.querySelector("#synergy-ff").value,
        note: root.querySelector("#synergy-note").value,
        playedAt: root.querySelector("#synergy-date").value || undefined
      });
      const save = saveSynergyEntries([...loadSynergyEntries(deps.storage), entry], deps.storage);
      if (!save.saved) throw new Error(save.reason ?? "Could not save.");
      deps.onChanged();
      renderSynergyPage();
    } catch (error) {
      if (status) status.textContent = `Rejected: ${error.message}`;
    }
  });
}

/* ====================================================== mentor report. */
export function renderMentorReport() {
  const container = document.querySelector("#mentor-report");
  if (!container) return;
  const replay = deps.getReplay();
  if (!replay) {
    container.innerHTML = `<div class="watch-empty-state">Import a replay to generate an evidence-cited mentor debrief.</div>`;
    return;
  }
  const entityId = deps.getSelectedEntityId();
  let report;
  try {
    report = buildMentorReport(replay, entityId);
  } catch (error) {
    container.innerHTML = `<div class="watch-empty-state">Mentor report unavailable: ${esc(error.message)}</div>`;
    return;
  }
  const section = (title, items, tone) => items.length ? `
    <div class="mentor-section mentor-${tone}">
      <div class="mentor-section-head">${esc(title)}<span>${items.length}</span></div>
      ${items.map((item) => `<div class="mentor-card"><strong>${esc(item.title)}</strong><p>${esc(item.body)}</p>${item.drill ? `<button type="button" class="text-link" data-mentor-drill-view="${esc(item.drill.view)}">${esc(item.drill.label)} <span>→</span></button>` : ""}</div>`).join("")}
    </div>` : "";

  container.innerHTML = `
    <div class="mentor-head"><span class="eyebrow">FORGE MENTOR · EVIDENCE-CITED DEBRIEF</span><span class="label label-cyan">${esc(report.format)}</span></div>
    <p class="mentor-overview">${esc(report.overview)}</p>
    ${section("STRENGTH SIGNALS", report.strengths, "strength")}
    ${section("FOCUS AREAS", report.focusAreas, "focus")}
    <div class="mentor-section mentor-drills">
      <div class="mentor-section-head">HAND-PICKED DRILLS<span>${report.drills.length}</span></div>
      ${report.drills.map((drill) => `<button type="button" class="text-link" data-mentor-drill-view="${esc(drill.view)}">${esc(drill.label)} <span>→</span></button>`).join("")}
    </div>
    <details class="mentor-citations"><summary>Evidence citations (${report.citations.length})</summary><ul>${report.citations.map((citation) => `<li>${esc(citation.label)}${citation.sampleCount !== undefined ? ` — ${citation.sampleCount} recorded sample(s)` : ""}</li>`).join("")}</ul></details>
    <p class="mentor-boundary">${esc(MENTOR_BOUNDARY)}</p>`;

  container.querySelectorAll("[data-mentor-drill-view]").forEach((button) => {
    button.addEventListener("click", () => deps.navigate(button.getAttribute("data-mentor-drill-view")));
  });
}

/* ================================================= video render wiring. */
let renderLoop = null;

export function initReplayVideoRender() {
  const startButton = document.querySelector("#replay-render-start");
  const cancelButton = document.querySelector("#replay-render-cancel");
  const speedSelect = document.querySelector("#replay-render-speed");
  const statusLine = document.querySelector("#replay-render-status");
  const progressLine = document.querySelector("#replay-render-progress");
  const supportLabel = document.querySelector("#replay-render-support");
  const outputBox = document.querySelector("#replay-render-output");
  const video = document.querySelector("#replay-render-video");
  const downloadLink = document.querySelector("#replay-render-download");
  const sendButton = document.querySelector("#replay-render-send");
  const stageCanvas = document.querySelector("#replay-stage-canvas");
  if (!startButton) return;

  const support = checkVideoCaptureSupport();
  supportLabel.textContent = support.supported ? "VIDEO RENDER READY" : "RENDER UNAVAILABLE";
  supportLabel.className = `label ${support.supported ? "label-cyan" : "label-muted"}`;

  const resetUi = () => {
    startButton.disabled = false;
    cancelButton.disabled = true;
    progressLine.textContent = "No render running";
  };

  const stopRender = () => {
    if (renderLoop) {
      cancelAnimationFrame(renderLoop.handle);
      renderLoop = null;
      return true;
    }
    return false;
  };

  startButton.addEventListener("click", () => {
    const replay = deps.getReplay();
    if (!replay) {
      statusLine.textContent = "Load a replay first — the renderer needs a replay duration and input lanes to draw.";
      return;
    }
    if (!support.supported) {
      statusLine.textContent = support.reason;
      return;
    }
    stopRender();
    const plan = buildReplayVideoPlan(replay, { speed: Number.parseFloat(speedSelect.value) || 1 });
    if (!plan.valid) {
      statusLine.textContent = plan.reason;
      return;
    }
    const stream = stageCanvas.captureStream(plan.fps);
    const recorder = new MediaRecorder(stream, { mimeType: support.mimeType });
    const chunks = [];
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      video.src = url;
      outputBox.hidden = false;
      downloadLink.href = url;
      downloadLink.setAttribute("download", buildReplayVideoFilename(plan.speed));
      statusLine.textContent = `Render complete: a ${(blob.size / 1024 / 1024).toFixed(1)} MB WebM built from ${plan.watermark ? "the recorded input-state visualization" : "the visualization"}. Play it here, download it, or send it to the companion player below.`;
      resetUi();
    };
    statusLine.textContent = plan.note;
    startButton.disabled = true;
    cancelButton.disabled = false;
    let positionMs = 0;
    let lastTs = null;
    const step = (timestamp) => {
      if (!renderLoop) return;
      if (lastTs === null) lastTs = timestamp;
      const deltaMs = Math.min(100, timestamp - lastTs);
      lastTs = timestamp;
      positionMs += deltaMs * plan.speed;
      if (positionMs >= plan.durationMs) positionMs = plan.durationMs;
      drawReplayVideoFrame(stageCanvas.getContext("2d"), replay, positionMs, {
        width: stageCanvas.width, height: stageCanvas.height
      });
      progressLine.textContent = `${Math.round((positionMs / plan.durationMs) * 100)}% · ${Math.round(positionMs / 1000)}s / ${Math.round(plan.durationMs / 1000)}s of replay`;
      if (positionMs >= plan.durationMs) {
        renderLoop = null;
        setTimeout(() => recorder.state !== "inactive" && recorder.stop(), 200);
        return;
      }
      renderLoop.handle = requestAnimationFrame(step);
    };
    renderLoop = { handle: requestAnimationFrame(step) };
    recorder.start(1000);
  });

  cancelButton.addEventListener("click", () => {
    if (stopRender()) {
      statusLine.textContent = "Render stopped. No video file was produced from the partial capture.";
      resetUi();
    }
  });

  sendButton?.addEventListener("click", () => {
    if (video.src) deps.sendToCompanionVideo(video.src, buildReplayVideoFilename(0));
  });
}
