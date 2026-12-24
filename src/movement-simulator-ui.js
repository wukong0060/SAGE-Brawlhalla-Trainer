import {
  DEFAULT_MOVEMENT_PHYSICS, DEFAULT_STAGE_ID, MOVEMENT_PRESETS, MOVEMENT_SCENARIOS,
  MOVEMENT_STAGES, WORLD, createMovementState, getLegendMovementReference,
  deriveStancePhysics,
  getMovementSummary, getStagePlatforms, normalizeMovementPhysics, stepMovementFrame
} from "./movement-simulator.js";
import {
  MOVEMENT_COMPARISON_SAMPLES, compareMovementTrials, loadCalibrationProfile,
  loadMovementComparisons, saveCalibrationProfile, saveMovementComparison
} from "./movement-calibration.js";
import {
  MOVEMENT_CHALLENGES, createMovementChallengeAttempt, getMovementChallenge,
  getMovementChallengeHistorySummary, loadMovementChallengeResults,
  saveMovementChallengeResult, updateMovementChallengeAttempt
} from "./movement-challenges.js";
import { drawDebugOverlay, formatDebugLines } from "./movement-debug.js";
import {
  ATTACK_REACTIONS, DIFFICULTY_PROFILES, DODGE_REACTIONS, DUMMY_BEHAVIOURS,
  TRAINING_ROOM_BOUNDARY_LINE, applyDamageReset, applyPositionReset,
  createTrainingDummy, describeTrainingRoom, loadTrainingRoomConfig,
  resolvePlayerSwing, saveTrainingRoomConfig, spacingBandFor,
  stepTrainingDummy, summarizeTrainingRoom, normalizeTrainingRoomConfig
} from "./training-room.js";
import { isFlagEnabled, loadFeatureFlags, saveFeatureFlags, setFeatureFlag } from "./feature-flags.js";

const SIM_MODEL_SIGNATURE = "FORGE SANDBOX · 60 HZ FIXED-STEP · APPROXIMATED";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function initMovementSimulator({ onLogSession = () => false } = {}) {
  const canvas = document.querySelector("#movement-sim-canvas");
  if (!canvas) return { destroy() {} };
  const ctx = canvas.getContext("2d");
  if (!ctx) return { destroy() {} };

  const $ = (id) => document.getElementById(id);
  const controls = {
    left: false, right: false, down: false, jump: false, dash: false, attack: false, dodge: false
  };
  // v13.0.0 Training Room state.
  let trainingRoomConfig = loadTrainingRoomConfig();
  let trainingDummy = null;
  let spacingSamples = [];
  let dummyEnabled = trainingRoomConfig.dummyEnabled !== false;
  let legendId = "hattori";
  let stanceId = "base";
  let stageId = DEFAULT_STAGE_ID;
  let profileLoad = loadCalibrationProfile(legendId, stanceId);
  let physics = profileLoad.physics;
  let scenario = "free";
  let simulation = createMovementState(scenario, { stageId, legendId, stanceId });
  let running = false;
  let speed = 1;
  let raf = 0;
  let lastStamp = 0;
  let accumulator = 0;
  let activeSince = 0;
  let activeElapsedMs = 0;
  let showTrail = true;
  let debugOverlayEnabled = isFlagEnabled(loadFeatureFlags(), "sim.debugOverlay");
  let lastLoggedSummary = null;
  let selectedChallengeId = MOVEMENT_CHALLENGES[0].id;
  let challengeAttempt = null;
  let challengeHistory = loadMovementChallengeResults();
  const frameDuration = 1000 / 60;

  const sliderMap = {
    "movement-ground-accel": ["groundAcceleration", 0.05, 1.5, 0.01, "movement-ground-accel-value"],
    "movement-air-accel": ["airAcceleration", 0.02, 1.2, 0.01, "movement-air-accel-value"],
    "movement-max-speed": ["maxRunSpeed", 1, 12, 0.1, "movement-max-speed-value"],
    "movement-gravity": ["gravity", 0.1, 1.2, 0.01, "movement-gravity-value"],
    "movement-jump": ["jumpImpulse", 3, 16, 0.1, "movement-jump-value"],
    "movement-fastfall": ["fastFallGravity", 0.1, 1.8, 0.01, "movement-fastfall-value"],
    "movement-dash-boost": ["dashBoostMultiplier", 1, 2, 0.01, "movement-dash-boost-value"],
    "movement-dash-carry": ["dashJumpCarryMultiplier", 1, 1.5, 0.01, "movement-dash-carry-value"]
  };

  function clearControls() {
    Object.keys(controls).forEach((key) => { controls[key] = false; });
    document.querySelectorAll("[data-move-hold]").forEach((button) => button.classList.remove("is-held"));
  }

  function loadPhysicsToForm() {
    Object.entries(sliderMap).forEach(([id, [key, , , , outputId]]) => {
      const input = $(id);
      if (!input) return;
      input.value = String(physics[key]);
      $(outputId).textContent = Number(physics[key]).toFixed(key === "maxRunSpeed" || key === "jumpImpulse" ? 1 : 2);
    });
  }

  function readPhysicsFromForm() {
    const next = { ...physics };
    Object.entries(sliderMap).forEach(([id, [key]]) => {
      const value = Number($(id)?.value);
      if (Number.isFinite(value)) next[key] = value;
    });
    physics = normalizeMovementPhysics(next);
    return physics;
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const cssWidth = Math.max(320, Math.floor(rect.width || 960));
    const cssHeight = Math.round(cssWidth * WORLD.height / WORLD.width);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(canvas.width / WORLD.width, 0, 0, canvas.height / WORLD.height, 0, 0);
    draw();
  }

  function roundedRect(x, y, width, height, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    gradient.addColorStop(0, "#172536");
    gradient.addColorStop(0.64, "#243a4b");
    gradient.addColorStop(1, "#15202b");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    ctx.save();
    ctx.globalAlpha = 0.15;
    ctx.fillStyle = "#8ba5b8";
    for (let i = 0; i < 10; i++) {
      const x = i * 132 - 22;
      const h = 60 + (i % 4) * 25;
      ctx.beginPath();
      ctx.moveTo(x, WORLD.groundY);
      ctx.lineTo(x + 66, WORLD.groundY - h);
      ctx.lineTo(x + 132, WORLD.groundY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(196,218,232,.075)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD.width; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.height); ctx.stroke();
    }
    for (let y = 0; y <= WORLD.height; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.width, y); ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = "rgba(235,243,249,.75)";
    ctx.font = "600 11px system-ui";
    ctx.fillText(`FORGE MOVEMENT SANDBOX · ${MOVEMENT_STAGES.find((item) => item.id === stageId)?.label ?? "Training Grid"} · 60 HZ`, 24, 28);
    ctx.strokeStyle = "rgba(192,220,237,.65)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(WORLD.left - 42, 70); ctx.lineTo(WORLD.left - 42, WORLD.groundY);
    ctx.moveTo(WORLD.right + 42, 70); ctx.lineTo(WORLD.right + 42, WORLD.groundY);
    ctx.stroke();
    ctx.fillStyle = "rgba(192,220,237,.7)";
    ctx.font = "600 10px system-ui";
    ctx.fillText("WALL", WORLD.left - 60, 62);
    ctx.fillText("WALL", WORLD.right + 24, 62);
  }

  function drawPlatforms() {
    for (const platform of getStagePlatforms(stageId, simulation.frame)) {
      const main = platform.kind === "solid";
      roundedRect(platform.x, platform.y, platform.width, platform.height, 7, main ? "#3c5263" : "#536b7c", "rgba(216,232,244,.65)");
      ctx.fillStyle = main ? "#a2b4c1" : "#c5d6df";
      ctx.fillRect(platform.x + 6, platform.y + 2, platform.width - 12, 3);
      ctx.fillStyle = "rgba(12,23,32,.25)";
      ctx.fillRect(platform.x + 8, platform.y + platform.height - 5, platform.width - 16, 3);
    }
    ctx.save();
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = "rgba(246,184,95,.7)";
    ctx.beginPath(); ctx.moveTo(560, 45); ctx.lineTo(560, WORLD.groundY); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(246,184,95,.8)";
    ctx.font = "600 11px system-ui";
    ctx.fillText("CENTERLINE", 572, 58);

    if (scenario === "precision-landing") {
      roundedRect(500, WORLD.groundY - 8, 120, 8, 4, "rgba(99,210,165,.75)", "#8be4c0");
      ctx.fillStyle = "#c4ffe5"; ctx.font = "600 11px system-ui"; ctx.fillText("LANDING TARGET", 510, WORLD.groundY - 16);
    }
    if (scenario === "platform-tour") {
      const targets = simulation.circuit.order;
      targets.forEach((id, index) => {
        const platform = getStagePlatforms(stageId, simulation.frame).find((item) => item.id === id);
        if (!platform) return;
        const done = index < simulation.circuit.completed;
        ctx.beginPath(); ctx.arc(platform.x + platform.width / 2, platform.y - 16, 9, 0, Math.PI * 2);
        ctx.fillStyle = done ? "#63d2a5" : "#f6b85f"; ctx.fill();
        ctx.fillStyle = "#14212b"; ctx.font = "700 10px system-ui"; ctx.textAlign = "center"; ctx.fillText(String(index + 1), platform.x + platform.width / 2, platform.y - 12); ctx.textAlign = "left";
      });
    }
  }

  function drawTrail() {
    if (!showTrail || simulation.trail.length < 2) return;
    ctx.save();
    ctx.strokeStyle = "rgba(246,184,95,.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    simulation.trail.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
    ctx.stroke();
    ctx.restore();
  }

  function drawTrajectory() {
    const player = simulation.player;
    if (player.grounded || player.vy < -0.2) return;
    let x = player.x + player.width / 2;
    let y = player.y + player.height / 2;
    let vx = player.vx;
    let vy = player.vy;
    let framesSinceJump = player.framesSinceJump;
    let dashCarryFrames = player.dashCarryFrames;
    const direction = Number(controls.right) - Number(controls.left);
    const maximumDashCarrySpeed = physics.maxRunSpeed * physics.dashBoostMultiplier * physics.dashJumpCarryMultiplier;
    ctx.save();
    ctx.fillStyle = "rgba(141,195,255,.7)";
    for (let i = 0; i < 24; i++) {
      if (direction) vx += direction * physics.airAcceleration;
      else vx *= physics.airDrag;
      const carryProgress = physics.dashJumpCarryFrames > 0 ? dashCarryFrames / physics.dashJumpCarryFrames : 0;
      const speedLimit = dashCarryFrames > 0
        ? physics.maxRunSpeed + ((maximumDashCarrySpeed - physics.maxRunSpeed) * carryProgress)
        : physics.maxRunSpeed;
      vx = clamp(vx, -speedLimit, speedLimit);
      if (dashCarryFrames > 0) dashCarryFrames--;
      framesSinceJump++;
      const fastFallActive = controls.down && vy > 0 && framesSinceJump >= physics.fastFallDelayFrames;
      vy += fastFallActive ? physics.fastFallGravity : physics.gravity;
      vy = Math.min(vy, fastFallActive ? physics.fastFallMaxSpeed : physics.maxFallSpeed);
      x = clamp(x + vx, WORLD.left - 42 + player.width / 2, WORLD.right + 42 - player.width / 2);
      y += vy;
      if (i % 3 === 0) {
        ctx.beginPath(); ctx.arc(x, y, Math.max(2, 4 - i * .08), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPlayer() {
    const p = simulation.player;
    ctx.save();
    ctx.translate(p.x + p.width / 2, p.y + p.height / 2);
    if (p.facing < 0) ctx.scale(-1, 1);
    roundedRect(-14, -21, 28, 42, 10, "#f6b85f", "#ffe2ad");
    roundedRect(-11, -28, 22, 17, 7, "#d9e7f2", "#ffffff");
    ctx.fillStyle = "#1b2a38";
    ctx.beginPath(); ctx.arc(4, -20, 2, 0, Math.PI * 2); ctx.fill();
    roundedRect(-10, 5, 20, 8, 4, "#b77a37");
    // Practice swing arc while a swing is active (Forge geometry, not game data).
    if (p.swingFrames > 0 && !p.swingResolved) {
      ctx.save();
      ctx.strokeStyle = "rgba(246,184,95,.85)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -2, 46, -0.85, 0.85); ctx.stroke();
      ctx.restore();
    }
    if (p.spotDodgeFrames > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(141,195,255,.9)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(-18, -26, 36, 54);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawDummy() {
    if (!trainingDummy) return;
    const d = trainingDummy;
    const centerX = d.x + d.width / 2;
    const centerY = d.y + d.height / 2;
    const overlays = trainingRoomConfig.overlays ?? {};
    // Spacing reference bands (simulator-local geometry).
    ctx.save();
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = "rgba(99,210,165,.16)";
    ctx.beginPath(); ctx.moveTo(centerX - 118, 70); ctx.lineTo(centerX - 118, WORLD.groundY);
    ctx.moveTo(centerX + 118, 70); ctx.lineTo(centerX + 118, WORLD.groundY); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(centerX, centerY);
    if (d.facing < 0) ctx.scale(-1, 1);
    // Stun wobble.
    const wobble = d.stunFrames > 0 ? Math.sin(simulation.frame / 2) * 2 : 0;
    ctx.translate(wobble, 0);
    // Hurtbox overlay (simulator-local).
    if (overlays.hurtbox) {
      ctx.fillStyle = "rgba(255,59,92,.18)";
      ctx.fillRect(-d.width / 2, -d.height / 2, d.width, d.height);
      ctx.strokeStyle = "rgba(255,59,92,.8)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-d.width / 2, -d.height / 2, d.width, d.height);
    }
    // Dummy body: Hattori-inspired trainer figure (original Forge rendering,
    // provenance recorded in KNOWN_LIMITATIONS; not an official sprite).
    roundedRect(-15, -22, 30, 44, 10, d.stunFrames > 0 ? "#8f6f4a" : "#b8563e", "#ffd9c2");
    roundedRect(-12, -29, 24, 18, 7, "#2a1c14", "#4b382a");
    ctx.fillStyle = "#ffd9c2";
    ctx.fillRect(-8, -22, 16, 4);
    ctx.fillStyle = "#1b2a38";
    ctx.beginPath(); ctx.arc(-4, -20, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -20, 1.7, 0, Math.PI * 2); ctx.fill();
    roundedRect(-11, 4, 22, 9, 4, "#6e3a28");
    // Dummy swing arc during its attack window.
    if (d.attackState) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,59,92,.9)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -2, 44, -0.85, 0.85); ctx.stroke();
      ctx.restore();
    }
    // Hitbox overlay: the dummy's own active swing hit arc (Forge geometry).
    if (overlays.hitbox && d.attackState) {
      ctx.save();
      ctx.strokeStyle = "rgba(0,229,255,.9)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(0, -2, 44, -0.85, 0.85); ctx.stroke();
      ctx.restore();
    }
    if (d.invulnerableFrames > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(141,195,255,.9)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(-19, -27, 38, 56);
      ctx.restore();
    }
    ctx.restore();
    // Damage + stun bar (Forge calibration numbers).
    const barWidth = 56;
    const damageRatio = Math.min(1, d.damage / 300);
    ctx.fillStyle = "rgba(7,9,14,.72)";
    ctx.fillRect(centerX - barWidth / 2, d.y - 26, barWidth, 9);
    ctx.fillStyle = "#ff3b5c";
    ctx.fillRect(centerX - barWidth / 2 + 1, d.y - 25, (barWidth - 2) * damageRatio, 7);
    if (overlays.stun && d.stunFrames > 0) {
      const stunRatio = Math.min(1, d.stunFrames / 60);
      ctx.fillStyle = "#ffb800";
      ctx.fillRect(centerX - barWidth / 2 + 1, d.y - 15, (barWidth - 2) * stunRatio, 4);
    }
    ctx.fillStyle = "rgba(235,243,249,.85)";
    ctx.font = "600 10px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(`${Math.round(d.damage)} dmg`, centerX, d.y - 30);
    ctx.textAlign = "left";
  }

  function draw() {
    ctx.clearRect(0, 0, WORLD.width, WORLD.height);
    drawBackground();
    drawPlatforms();
    drawTrail();
    drawTrajectory();
    drawPlayer();
    drawDummy();
    if (debugOverlayEnabled) {
      drawDebugOverlay(
        ctx,
        formatDebugLines({ ...simulation.player, frame: simulation.frame, metrics: simulation.metrics }, physics, { modelSignature: SIM_MODEL_SIGNATURE }),
        WORLD,
      );
    }
  }

  function setDebugOverlay(enabled) {
    debugOverlayEnabled = Boolean(enabled);
    const flags = setFeatureFlag(loadFeatureFlags(), "sim.debugOverlay", debugOverlayEnabled);
    saveFeatureFlags(flags);
    const toggle = $("movement-debug-toggle");
    if (toggle) {
      toggle.setAttribute("aria-pressed", debugOverlayEnabled ? "true" : "false");
      toggle.textContent = debugOverlayEnabled ? "Debug overlay: on" : "Debug overlay: off";
    }
    $("movement-status").textContent = debugOverlayEnabled
      ? "Debug overlay on. Values describe the Forge approximation only — never game telemetry."
      : "Debug overlay off.";
    draw();
  }

  function updateMetrics() {
    const p = simulation.player;
    const m = simulation.metrics;
    $("movement-metric-frame").textContent = simulation.frame.toLocaleString();
    $("movement-metric-speed").textContent = Math.abs(p.vx).toFixed(2);
    $("movement-metric-jumps").textContent = `${m.jumps} (${p.airJumpsRemaining} air)`;
    $("movement-metric-wall-jumps").textContent = m.wallJumps.toLocaleString();
    $("movement-metric-dashes").textContent = `${m.dashes} (${m.dashJumps} jump)`;
    $("movement-metric-landings").textContent = m.landings.toLocaleString();
    $("movement-metric-falls").textContent = m.falls.toLocaleString();
    $("movement-metric-height").textContent = `${Math.round(m.maxHeight)} px`;
    $("movement-metric-attacks").textContent = `${m.attacks} (${m.attackHits} hit)`;
    $("movement-metric-dodges").textContent = String(m.dodges);
    $("movement-metric-gravity-cancels").textContent = String(m.gravityCancels);
    $("movement-metric-chase-dodges").textContent = String(m.chaseDodges);
    $("movement-metric-ledge-cancels").textContent = String(m.ledgeCancels);
    $("movement-event").textContent = simulation.lastEvent;
    updateTrainingRoomPanel();
    if (trainingDummy && simulation.frame % 12 === 0) updateSpacingPanel();
    $("movement-frame-readout").textContent = `Frame ${simulation.frame} · ${running ? "RUNNING" : "PAUSED"} · ${speed.toFixed(1)}×`;
    if (scenario === "platform-tour") $("movement-challenge-progress").textContent = `${simulation.circuit.completed}/${simulation.circuit.total} checkpoints`;
    else if (scenario === "precision-landing") $("movement-challenge-progress").textContent = simulation.lastEvent.includes("Precision landing") ? "Target reached" : "Land within the highlighted zone";
    else if (scenario === "recovery-route") $("movement-challenge-progress").textContent = p.grounded ? "Back on stage" : "Return to the main platform";
    else if (scenario === "wall-return") $("movement-challenge-progress").textContent = m.wallJumps > 0 ? "Wall jump recorded · return to the stage" : "Touch the side wall, then jump away";
    else $("movement-challenge-progress").textContent = "Free practice · no score";
  }

  function renderChallengeHistory() {
    const host = $("movement-challenge-history");
    if (!host) return;
    const challenge = getMovementChallenge(selectedChallengeId);
    const entries = challengeHistory.filter((entry) => entry.challengeId === challenge.id).slice(0, 5);
    host.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement("div");
      empty.className = "movement-sim-empty";
      empty.textContent = "No completed attempts for this challenge yet.";
      host.append(empty);
      return;
    }
    for (const entry of entries) {
      const row = document.createElement("article");
      row.className = "movement-sim-challenge-entry";
      const heading = document.createElement("strong");
      heading.textContent = `${entry.executionGrade} · ${(entry.elapsedFrames / 60).toFixed(2)}s`;
      const detail = document.createElement("small");
      detail.textContent = `${entry.legendId} · ${entry.stanceId} · ${entry.falls} resets · ${entry.personalBestLabel || "Saved attempt"}`;
      row.append(heading, detail);
      host.append(row);
    }
  }

  function setChallengeControlsLocked(locked) {
    [
      "movement-challenge-select", "movement-stage-select", "movement-scenario",
      "movement-legend-select", "movement-stance-select", "movement-save-calibration",
      "movement-reset-calibration", ...Object.keys(sliderMap),
    ].forEach((id) => {
      const control = $(id);
      if (control) control.disabled = locked;
    });
    document.querySelectorAll("[data-movement-preset]").forEach((button) => { button.disabled = locked; });
  }

  function updateChallengePanel(renderHistory = false) {
    const challenge = getMovementChallenge(selectedChallengeId);
    $("movement-challenge-description").textContent = challenge.goal;
    $("movement-challenge-hint").textContent = challenge.hint;
    const progress = challengeAttempt?.progress ?? 0;
    $("movement-challenge-progress-bar").value = progress;
    $("movement-challenge-progress-text").textContent = `${progress}% complete`;
    const summary = getMovementChallengeHistorySummary(challengeHistory, challenge.id);
    const best = summary.bestFrames === null ? "No saved clear yet" : `Fastest saved (all profiles): ${(summary.bestFrames / 60).toFixed(2)}s · ${summary.attempts} clear${summary.attempts === 1 ? "" : "s"}`;
    $("movement-challenge-best").textContent = best;
    const startButton = $("movement-challenge-start");
    startButton.disabled = challengeAttempt?.status === "running";
    startButton.textContent = challengeAttempt?.status === "complete" ? "Retry challenge" : "Start challenge";
    if (challengeAttempt?.status === "running") {
      $("movement-challenge-status").textContent = `In progress · ${(challengeAttempt.elapsedFrames / 60).toFixed(2)}s · ${challengeAttempt.falls} resets`;
      $("movement-challenge-result").textContent = "Complete the objective to record your result. Pause or reset at any time.";
    } else if (challengeAttempt?.status === "complete") {
      $("movement-challenge-status").textContent = `${challengeAttempt.executionGrade} · ${(challengeAttempt.elapsedFrames / 60).toFixed(2)} seconds`;
      $("movement-challenge-result").textContent = `${challengeAttempt.personalBestLabel || "Attempt complete"}. ${challengeAttempt.coachFeedback}`;
    } else {
      $("movement-challenge-status").textContent = "Ready · start the selected challenge when the stage is set.";
      $("movement-challenge-result").textContent = "Challenge results compare only against this local Forge profile. They are not Brawlhalla rank ratings.";
    }
    if (renderHistory) renderChallengeHistory();
  }

  function selectChallenge(challengeId) {
    selectedChallengeId = MOVEMENT_CHALLENGES.some((item) => item.id === challengeId) ? challengeId : MOVEMENT_CHALLENGES[0].id;
    challengeAttempt = null;
    updateChallengePanel(true);
  }

  function startChallenge() {
    const challenge = getMovementChallenge(selectedChallengeId);
    if (running) pause();
    clearControls();
    stageId = challenge.stageId;
    scenario = challenge.scenario;
    $("movement-stage-select").value = stageId;
    $("movement-scenario").value = scenario;
    $("movement-stage-description").textContent = MOVEMENT_STAGES.find((item) => item.id === stageId)?.description ?? "Original calibration grid.";
    $("movement-scenario-description").textContent = MOVEMENT_SCENARIOS.find((item) => item.id === scenario)?.description ?? "Movement challenge.";
    reset();
    challengeAttempt = createMovementChallengeAttempt(challenge.id, simulation, { physics, legendId, stanceId });
    setChallengeControlsLocked(true);
    lastLoggedSummary = null;
    $("movement-log").disabled = true;
    updateChallengePanel(true);
    $("movement-status").textContent = `Challenge started: ${challenge.label}. Use the movement controls to complete the objective.`;
    try { canvas.focus({ preventScroll: true }); } catch { canvas.focus(); }
    play();
  }

  function updateChallengeAfterFrame() {
    if (!challengeAttempt || challengeAttempt.status !== "running") return;
    challengeAttempt = updateMovementChallengeAttempt(challengeAttempt, simulation);
    updateChallengePanel();
    if (challengeAttempt?.status !== "complete") {
      if (challengeAttempt.elapsedFrames % 6 === 0) updateChallengePanel();
      return;
    }

    setChallengeControlsLocked(false);
    const saved = saveMovementChallengeResult(challengeAttempt);
    if (saved.record) {
      challengeAttempt = saved.record;
      challengeHistory = loadMovementChallengeResults();
    }
    if (running) pause();
    lastLoggedSummary = {
      ...getMovementSummary(simulation),
      wallClockSeconds: Math.max(1, Math.round(activeElapsedMs / 1000)),
      challenge: {
        challengeId: challengeAttempt.challengeId,
        challengeLabel: challengeAttempt.challengeLabel,
        elapsedSeconds: challengeAttempt.elapsedSeconds,
        executionGrade: challengeAttempt.executionGrade,
        falls: challengeAttempt.falls,
        missedCheckpoints: challengeAttempt.missedCheckpoints,
        personalBestLabel: challengeAttempt.personalBestLabel || "Not saved",
        coachFeedback: challengeAttempt.coachFeedback
      }
    };
    $("movement-log").disabled = false;
    $("movement-status").textContent = `${challengeAttempt.executionGrade}. ${saved.saved ? "Attempt saved locally." : saved.reason || "Attempt remains available on this page."} Log it to add the result to Progress.`;
    updateChallengePanel(true);
    updateMetrics();
    draw();
  }

  function spawnDummy() {
    const seed = (Date.now() % 100000) + 1;
    trainingDummy = createTrainingDummy(trainingRoomConfig, { seed, spawnX: 810 });
    spacingSamples = [];
  }

  function updateTrainingRoomPanel() {
    const damageNode = $("training-room-damage");
    if (!damageNode) return;
    if (!trainingDummy) {
      damageNode.textContent = "—";
      $("training-room-state").textContent = dummyEnabled ? "Ready" : "Off";
      $("training-room-habit-dodges").textContent = "—";
      $("training-room-habit-attacks").textContent = "—";
      return;
    }
    damageNode.textContent = String(Math.round(trainingDummy.damage));
    let stateLabel = trainingDummy.stunFrames > 0 ? "Stunned" : trainingDummy.attackState ? "Attacking" : trainingDummy.dodgeState ? "Dodging" : trainingDummy.pendingReaction ? "Reacting" : trainingDummy.grounded ? "Idle" : "Airborne";
    $("training-room-state").textContent = stateLabel;
    $("training-room-habit-dodges").textContent = String(trainingDummy.habits.dodgesTotal);
    $("training-room-habit-attacks").textContent = String(trainingDummy.habits.attacks);
  }

  function updateSpacingPanel() {
    const host = $("training-room-spacing");
    if (!host) return;
    const summary = summarizeTrainingRoom(
      spacingSamples,
      { ...simulation.metrics, minutes: Math.max(1, simulation.frame / 3600) },
      trainingDummy?.habits ?? null
    );
    $("training-room-spacing-samples").textContent = `${summary.sampledFrames} frames sampled`;
    $("training-room-spacing-close").value = summary.spacing.closePercent;
    $("training-room-spacing-mid").value = summary.spacing.midPercent;
    $("training-room-spacing-far").value = summary.spacing.farPercent;
    $("training-room-spacing-close-value").textContent = `${summary.spacing.closePercent}%`;
    $("training-room-spacing-mid-value").textContent = `${summary.spacing.midPercent}%`;
    $("training-room-spacing-far-value").textContent = `${summary.spacing.farPercent}%`;
    return summary;
  }

  function simulateOneFrame() {
    simulation = stepMovementFrame(simulation, controls, physics);
    if (trainingDummy) {
      const hitMessage = resolvePlayerSwing(trainingDummy, simulation.player);
      if (hitMessage) {
        simulation.metrics.attackHits++;
        simulation.lastEvent = hitMessage;
      }
      const result = stepTrainingDummy(trainingDummy, simulation.player, trainingRoomConfig, simulation.frame);
      trainingDummy = result.dummy;
      if (!hitMessage && result.events.length && simulation.frame % 2 === 0) {
        // Surface dummy events without drowning out player events.
        if (simulation.lastEvent === "Ready" || simulation.metrics.attacks === 0) simulation.lastEvent = result.events[result.events.length - 1];
      }
      const distance = Math.abs((trainingDummy.x + trainingDummy.width / 2) - (simulation.player.x + simulation.player.width / 2));
      if (simulation.frame % 6 === 0) spacingSamples.push({ frame: simulation.frame, distance });
      if (spacingSamples.length > 3600) spacingSamples.shift();
      // Dummy attack connects with the player (Forge calibration stun).
      if (trainingDummy.attackState && !trainingDummy.attackConsumedThisWindow &&
          trainingDummy.attackState.framesLeft <= 11 && trainingDummy.attackState.framesLeft >= 6) {
        const playerCenter = simulation.player.x + simulation.player.width / 2;
        const dummyCenter = trainingDummy.x + trainingDummy.width / 2;
        if (Math.abs(playerCenter - dummyCenter) < 52 && Math.abs(simulation.player.y - trainingDummy.y) < 56) {
          trainingDummy.attackConsumedThisWindow = true;
          trainingDummy.habits.hitsLanded++;
          simulation.lastEvent = "Dummy hit landed (simulator) — reset spacing";
        }
      }
    }
    updateChallengeAfterFrame();
    updateMetrics();
  }

  function frameLoop(timestamp) {
    if (!running) return;
    if (!lastStamp) lastStamp = timestamp;
    const delta = Math.min(250, timestamp - lastStamp);
    lastStamp = timestamp;
    accumulator += delta * speed;
    while (accumulator >= frameDuration && running) {
      simulateOneFrame();
      accumulator -= frameDuration;
    }
    if (!running) return;
    draw();
    raf = requestAnimationFrame(frameLoop);
  }

  function play() {
    if (running) return;
    running = true;
    lastStamp = 0;
    activeSince = performance.now();
    $("movement-play").textContent = "Pause";
    $("movement-play").setAttribute("aria-pressed", "true");
    $("movement-status").textContent = "Simulation running. Focus the stage and use the movement controls.";
    raf = requestAnimationFrame(frameLoop);
    updateMetrics();
  }

  function pause() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    lastStamp = 0;
    if (activeSince) { activeElapsedMs += performance.now() - activeSince; activeSince = 0; }
    if (activeElapsedMs >= 15000 && simulation.frame >= 180) {
      lastLoggedSummary = { ...getMovementSummary(simulation), wallClockSeconds: Math.round(activeElapsedMs / 1000) };
      if (trainingDummy) {
        // v13.0.0: honest local Training Room feed for the coach surfaces.
        lastLoggedSummary.trainingRoom = summarizeTrainingRoom(
          spacingSamples,
          { ...simulation.metrics, minutes: Math.max(1, simulation.frame / 3600) },
          trainingDummy.habits
        );
        lastLoggedSummary.trainingRoom.dummyConfig = {
          difficulty: trainingDummy.difficulty, behaviour: trainingDummy.behaviour,
          dodgeReaction: trainingDummy.dodgeReaction, attackReaction: trainingDummy.attackReaction
        };
      }
      $("movement-log").disabled = false;
    }
    $("movement-play").textContent = "Resume";
    $("movement-play").setAttribute("aria-pressed", "false");
    $("movement-status").textContent = "Paused. Use Frame +1 to inspect one simulation frame.";
    updateMetrics();
  }

  function reset() {
    pause();
    clearControls();
    simulation = createMovementState(scenario, { stageId, legendId, stanceId });
    if (dummyEnabled) spawnDummy();
    accumulator = 0;
    activeSince = 0;
    activeElapsedMs = 0;
    lastLoggedSummary = null;
    challengeAttempt = null;
    setChallengeControlsLocked(false);
    $("movement-log").disabled = true;
    $("movement-status").textContent = "Run reset. Start when ready.";
    updateChallengePanel();
    updateMetrics();
    draw();
  }

  function setScenario(nextScenario) {
    scenario = MOVEMENT_SCENARIOS.some((item) => item.id === nextScenario) ? nextScenario : "free";
    $("movement-scenario-description").textContent = MOVEMENT_SCENARIOS.find((item) => item.id === scenario)?.description ?? "Free practice.";
    reset();
  }

  function updatePhysics() {
    readPhysicsFromForm();
    Object.entries(sliderMap).forEach(([id, [key, , , , outputId]]) => {
      const decimals = key === "maxRunSpeed" || key === "jumpImpulse" ? 1 : 2;
      $(outputId).textContent = physics[key].toFixed(decimals);
    });
    $("movement-profile-status").textContent = `Custom ${legendId} · ${stanceId} calibration active. Save this profile to keep these values on this device.`;
    draw();
  }

  function updateProfileReference() {
    const reference = getLegendMovementReference(legendId, stanceId);
    $("movement-profile-reference").textContent = `STR ${reference.strength} · DEX ${reference.dexterity} · DEF ${reference.defense} · SPD ${reference.speed}`;
    const unlockNote = reference.unlockLevel > 0 ? ` · unlock Lv ${reference.unlockLevel}` : " · available by default";
    $("movement-profile-reference-note").textContent = `${reference.name} · ${reference.stanceCategory} · ${reference.stanceLabel}${unlockNote}. ${reference.stanceDescription}`;
    return reference;
  }

  function describeProfileSource(source) {
    if (source === "legend-profile") return "Saved Legend/stance calibration loaded.";
    if (source === "legacy-import") return "Your previous general v2.6 calibration was imported as a starting point. Save separately after calibrating this Legend and stance.";
    return "Fresh baseline loaded. This Legend/stance has not been individually measured yet.";
  }

  function clearComparisonInputs(message = "Enter at least three fresh in-game trials for this exact Legend, stance, stage and movement sample.") {
    ["movement-game-value", "movement-game-value-2", "movement-game-value-3", "movement-game-value-4", "movement-game-value-5"].forEach((id) => { $(id).value = ""; });
    $("movement-comparison-result").textContent = message;
  }

  function loadSelectedProfile() {
    profileLoad = loadCalibrationProfile(legendId, stanceId);
    physics = profileLoad.physics;
    clearComparisonInputs("Legend or stance changed. Enter fresh game trials for the newly selected configuration.");
    updateProfileReference();
    loadPhysicsToForm();
    $("movement-profile-status").textContent = `${legendId[0].toUpperCase()}${legendId.slice(1)} · ${stanceId} stance. ${describeProfileSource(profileLoad.source)}`;
    reset();
  }

  function saveCalibration() {
    const saved = saveCalibrationProfile(legendId, stanceId, physics);
    $("movement-profile-status").textContent = saved
      ? `Saved ${legendId[0].toUpperCase()}${legendId.slice(1)} · ${stanceId} stance calibration locally.`
      : "Local storage is unavailable; values remain active until this page closes.";
  }

  function setStage(nextStage) {
    stageId = MOVEMENT_STAGES.some((item) => item.id === nextStage) ? nextStage : DEFAULT_STAGE_ID;
    clearComparisonInputs("Stage changed. Enter fresh game trials on the selected stage before comparing.");
    const stage = MOVEMENT_STAGES.find((item) => item.id === stageId);
    $("movement-stage-description").textContent = stage?.description ?? "Original calibration grid.";
    reset();
  }

  function renderComparisonHistory() {
    const host = $("movement-comparison-history");
    const entries = loadMovementComparisons();
    $("movement-comparison-count").textContent = `${entries.length} saved`;
    host.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement("div");
      empty.className = "movement-sim-empty";
      empty.textContent = "No calibration comparisons saved yet.";
      host.append(empty);
      return;
    }
    entries.slice(0, 8).forEach((entry) => {
      const row = document.createElement("article");
      row.className = "movement-sim-comparison-entry";
      const head = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = `${entry.legendId} · ${entry.stanceId} · ${entry.label}`;
      const date = document.createElement("small");
      date.textContent = entry.comparedAt ? new Date(entry.comparedAt).toLocaleString() : "Saved comparison";
      head.append(title, date);
      const result = document.createElement("span");
      const trialLabel = entry.trialCount ? `${entry.trialCount} trials · ${entry.reliability} · CV ${entry.coefficientOfVariation}%` : "Single observation";
      result.textContent = `Median game ${entry.gameValue} ${entry.unit} · Forge ${entry.value} ${entry.unit} · ${entry.percentDifference > 0 ? "+" : ""}${entry.percentDifference}% · ${trialLabel}`;
      row.append(head, result);
      host.append(row);
    });
  }

  function updateComparisonSample() {
    const sample = MOVEMENT_COMPARISON_SAMPLES.find((item) => item.id === $("movement-comparison-sample").value) ?? MOVEMENT_COMPARISON_SAMPLES[0];
    clearComparisonInputs("Movement sample changed. Enter at least three fresh trials for the selected sample.");
    $("movement-game-value-label").textContent = sample.valueLabel;
    $("movement-game-value-unit").textContent = sample.unit;
    $("movement-comparison-instructions").textContent = sample.instructions;
  }

  function compareSelectedSample() {
    const sampleId = $("movement-comparison-sample").value;
    const rawValues = [1, 2, 3, 4, 5].map((index) => $(index === 1 ? "movement-game-value" : `movement-game-value-${index}`)?.value ?? "");
    try {
      const record = compareMovementTrials(sampleId, rawValues, physics, { stageId, legendId, stanceId });
      record.comparedAt = new Date().toISOString();
      const saved = saveMovementComparison(record);
      const delta = `${record.percentDifference > 0 ? "+" : ""}${record.percentDifference}%`;
      $("movement-comparison-result").textContent = `Median game result: ${record.gameValue} ${record.unit}; mean ${record.mean}; range ${record.minimum}–${record.maximum}. Forge: ${record.value} ${record.unit}. Difference: ${delta}. ${record.reliability} (coefficient of variation ${record.coefficientOfVariation}%). ${record.detail} ${saved ? "Comparison saved locally." : "Could not save comparison; result is shown only for this session."}`;
      renderComparisonHistory();
    } catch (error) {
      $("movement-comparison-result").textContent = error instanceof Error ? error.message : "Unable to compare this sample.";
    }
  }

  function applyPreset(id) {
    const preset = MOVEMENT_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    physics = normalizeMovementPhysics(preset.physics);
    loadPhysicsToForm();
    $("movement-profile-status").textContent = `${preset.label} loaded. ${preset.description}`;
    reset();
  }

  // v9.1.0 — stance-derived study physics: a documented linear mapping from
  // the published stance stat table to the sandbox's own constants. The
  // mapping is printed in full on the status line; Strength is reported as
  // deliberately unmapped rather than silently ignored.
  function applyStanceDerived() {
    const reference = getLegendMovementReference(legendId, stanceId);
    const derived = deriveStancePhysics(reference);
    physics = derived.physics;
    loadPhysicsToForm();
    const top = reference.name ? `${reference.name} · ${reference.stanceLabel}` : `${legendId} · ${stanceId}`;
    $("movement-profile-status").textContent = `${top} — stance-derived study physics applied. ${derived.mapping.join(" | ")}. ${derived.note}`;
    reset();
  }

  function handleKey(event, pressed) {
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
    const key = event.key.toLowerCase();
    const keyMap = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowdown: "down", s: "down", " ": "jump", w: "jump", arrowup: "jump", shift: "dash", j: "attack", k: "dodge" };
    const control = keyMap[key];
    if (!control) return;
    event.preventDefault();
    controls[control] = pressed;
  }

  canvas.addEventListener("keydown", (event) => handleKey(event, true));
  canvas.addEventListener("keyup", (event) => handleKey(event, false));
  canvas.addEventListener("blur", clearControls);
  canvas.addEventListener("pointerdown", () => canvas.focus());
  window.addEventListener("blur", clearControls);

  document.querySelectorAll("[data-move-hold]").forEach((button) => {
    const control = button.dataset.moveHold;
    const release = () => { controls[control] = false; button.classList.remove("is-held"); };
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      controls[control] = true;
      button.classList.add("is-held");
      button.setPointerCapture?.(event.pointerId);
    });
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("pointerleave", (event) => { if (event.buttons === 0) release(); });
  });

  $("movement-play").addEventListener("click", () => running ? pause() : play());
  $("movement-frame-step").addEventListener("click", () => {
    if (running) pause();
    simulateOneFrame();
    draw();
    $("movement-status").textContent = "Advanced exactly one fixed 60 Hz simulation frame.";
  });
  $("movement-reset").addEventListener("click", reset);
  $("movement-scenario").addEventListener("change", (event) => setScenario(event.target.value));
  $("movement-stage-select").addEventListener("change", (event) => setStage(event.target.value));
  $("movement-challenge-select").addEventListener("change", (event) => selectChallenge(event.target.value));
  $("movement-challenge-start").addEventListener("click", startChallenge);
  $("movement-legend-select").addEventListener("change", (event) => {
    legendId = event.target.value;
    loadSelectedProfile();
  });
  $("movement-stance-select").addEventListener("change", (event) => {
    stanceId = event.target.value;
    loadSelectedProfile();
  });
  $("movement-comparison-sample").addEventListener("change", updateComparisonSample);
  $("movement-compare-sample").addEventListener("click", compareSelectedSample);
  $("movement-speed").addEventListener("change", (event) => { speed = clamp(Number(event.target.value) || 1, 0.5, 2); updateMetrics(); });
  $("movement-trail").addEventListener("change", (event) => { showTrail = event.target.checked; draw(); });
  $("movement-debug-toggle")?.addEventListener("click", () => setDebugOverlay(!debugOverlayEnabled));

  // v13.0.0 Training Room controls.
  function fillTrainingRoomSelects() {
    const fill = (id, items, value) => {
      const node = $(id);
      if (!node) return;
      node.innerHTML = items.map((item) => `<option value="${item.id}">${item.label}</option>`).join("");
      node.value = value;
    };
    fill("training-room-difficulty", DIFFICULTY_PROFILES, trainingRoomConfig.difficulty);
    fill("training-room-behaviour", DUMMY_BEHAVIOURS, trainingRoomConfig.behaviour);
    fill("training-room-dodge", DODGE_REACTIONS, trainingRoomConfig.dodgeReaction);
    fill("training-room-attack", ATTACK_REACTIONS, trainingRoomConfig.attackReaction);
  }
  function persistTrainingRoomConfig() {
    trainingRoomConfig = normalizeTrainingRoomConfig({ ...trainingRoomConfig, dummyEnabled });
    saveTrainingRoomConfig(trainingRoomConfig);
  }
  function applyTrainingRoomControlChange() {
    const read = (id, fallback) => $(id)?.value ?? fallback;
    trainingRoomConfig = normalizeTrainingRoomConfig({
      ...trainingRoomConfig,
      difficulty: read("training-room-difficulty", trainingRoomConfig.difficulty),
      behaviour: read("training-room-behaviour", trainingRoomConfig.behaviour),
      dodgeReaction: read("training-room-dodge", trainingRoomConfig.dodgeReaction),
      attackReaction: read("training-room-attack", trainingRoomConfig.attackReaction),
      overlays: {
        hitbox: $("training-room-overlay-hitbox")?.checked === true,
        hurtbox: $("training-room-overlay-hurtbox")?.checked === true,
        stun: $("training-room-overlay-stun")?.checked === true
      }
    });
    persistTrainingRoomConfig();
    if (trainingDummy) {
      const carried = { ...structuredClone(trainingDummy), difficulty: trainingRoomConfig.difficulty, behaviour: trainingRoomConfig.behaviour, dodgeReaction: trainingRoomConfig.dodgeReaction, attackReaction: trainingRoomConfig.attackReaction, profile: createTrainingDummy(trainingRoomConfig, { seed: trainingDummy.seed }).profile };
      trainingDummy = carried;
    }
    $("training-room-status").textContent = describeTrainingRoom(trainingRoomConfig).boundaryLine;
    draw();
  }
  ["training-room-difficulty", "training-room-behaviour", "training-room-dodge", "training-room-attack",
   "training-room-overlay-hitbox", "training-room-overlay-hurtbox", "training-room-overlay-stun"
  ].forEach((id) => {
    const node = $(id);
    if (!node) return;
    node.addEventListener("change", applyTrainingRoomControlChange);
  });
  $("training-room-enabled")?.addEventListener("change", (event) => {
    dummyEnabled = event.target.checked === true;
    persistTrainingRoomConfig();
    if (dummyEnabled) {
      spawnDummy();
      $("training-room-status").textContent = "Dummy spawned. Practise punishment timing, chase dodges and spacing. All dummy numbers are Forge calibrations.";
    } else {
      trainingDummy = null;
      spacingSamples = [];
      $("training-room-status").textContent = "Dummy removed. Free-movement practice only.";
    }
    updateTrainingRoomPanel();
    updateSpacingPanel();
    draw();
  });
  $("training-room-position-reset")?.addEventListener("click", () => {
    if (!trainingDummy) return;
    trainingDummy = applyPositionReset(trainingDummy);
    $("training-room-status").textContent = "Position reset: dummy returned to spawn with states cleared (damage kept).";
    updateTrainingRoomPanel();
    draw();
  });
  $("training-room-damage-reset")?.addEventListener("click", () => {
    if (!trainingDummy) return;
    trainingDummy = applyDamageReset(trainingDummy);
    $("training-room-status").textContent = "Damage reset: dummy damage returned to zero (position kept).";
    updateTrainingRoomPanel();
    draw();
  });
  fillTrainingRoomSelects();
  $("training-room-enabled").checked = dummyEnabled;
  $("training-room-overlay-hitbox").checked = trainingRoomConfig.overlays.hitbox;
  $("training-room-overlay-hurtbox").checked = trainingRoomConfig.overlays.hurtbox;
  $("training-room-overlay-stun").checked = trainingRoomConfig.overlays.stun;
  if (dummyEnabled) spawnDummy();
  updateTrainingRoomPanel();
  updateSpacingPanel();
  $("training-room-status").textContent = TRAINING_ROOM_BOUNDARY_LINE;
  // v14.0.0 Road to Chosen handoff: the journey's gate card applies its
  // matching Training Room profile through the same control path a user
  // would — selects set, dummy enabled, config normalized and persisted.
  window.addEventListener("forge:journey-room-apply", (event) => {
    const apply = event.detail ?? {};
    const set = (id, value) => { const node = $(id); if (node) node.value = String(value); };
    set("training-room-difficulty", apply.difficulty);
    set("training-room-behaviour", apply.behaviour);
    set("training-room-dodge", apply.dodgeReaction);
    set("training-room-attack", apply.attackReaction);
    if (!dummyEnabled) {
      dummyEnabled = true;
      $("training-room-enabled").checked = true;
    }
    applyTrainingRoomControlChange();
    if (!trainingDummy) spawnDummy();
    updateTrainingRoomPanel();
    $("training-room-status").textContent = `Road to Chosen gate applied — ${describeTrainingRoom(trainingRoomConfig).boundaryLine}`;
  });
  $("movement-save-calibration").addEventListener("click", saveCalibration);
  $("movement-stance-derive")?.addEventListener("click", applyStanceDerived);
  $("movement-reset-calibration").addEventListener("click", () => { physics = normalizeMovementPhysics(DEFAULT_MOVEMENT_PHYSICS); loadPhysicsToForm(); saveCalibration(); reset(); });
  Object.keys(sliderMap).forEach((id) => $(id).addEventListener("input", updatePhysics));
  $("movement-presets").addEventListener("click", (event) => {
    const button = event.target.closest("[data-movement-preset]");
    if (button) applyPreset(button.dataset.movementPreset);
  });
  $("movement-log").addEventListener("click", () => {
    if (!lastLoggedSummary) return;
    const success = onLogSession(lastLoggedSummary);
    $("movement-status").textContent = success === false ? "Could not save this practice record. Check browser storage and try again." : "Movement sandbox session added to Forge Progress.";
    $("movement-log").disabled = true;
  });

  const visibilityHandler = () => { if (document.hidden) { pause(); clearControls(); } };
  document.addEventListener("visibilitychange", visibilityHandler);
  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(resizeCanvas) : null;
  resizeObserver?.observe(canvas);
  window.addEventListener("resize", resizeCanvas);
  loadPhysicsToForm();
  updateProfileReference();
  $("movement-stage-description").textContent = MOVEMENT_STAGES.find((item) => item.id === stageId)?.description ?? "Original calibration grid.";
  updateComparisonSample();
  renderComparisonHistory();
  updateChallengePanel(true);
  for (const preset of MOVEMENT_PRESETS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "movement-preset";
    button.dataset.movementPreset = preset.id;
    button.innerHTML = `<strong>${preset.label}</strong><small>${preset.description}</small>`;
    $("movement-presets").append(button);
  }
  resizeCanvas();
  updateMetrics();
  const debugToggle = $("movement-debug-toggle");
  if (debugToggle) {
    debugToggle.setAttribute("aria-pressed", debugOverlayEnabled ? "true" : "false");
    debugToggle.textContent = debugOverlayEnabled ? "Debug overlay: on" : "Debug overlay: off";
  }

  return {
    pause,
    resume: play,
    reset,
    resumeCanvas: resizeCanvas,
    getState: () => structuredClone(simulation),
    destroy() {
      pause();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("blur", clearControls);
      document.removeEventListener("visibilitychange", visibilityHandler);
      clearControls();
    }
  };
}
