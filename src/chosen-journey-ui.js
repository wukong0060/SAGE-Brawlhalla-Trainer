// SAGE FORGE v14.0.0 — The Chosen Path UI.
//
// Renders the full course inside #journey-root (view "journey", Training Lab
// destination): the five-act arc map with sixteen chapters, the ladder of
// six gates, the Attempt Desk, the Review Chamber, skill lanes, side quests,
// awards and the wellbeing strip — all over the same store as the v1 ladder.
// Every rendered number is a defined measurement (exited gates ÷ 6 for the
// ladder, completed chapters ÷ 16 for the course); every exit is the
// player's own recorded evidence; required-gate exits can only come from a
// stored clean-win attempt. The two handoffs reuse real surfaces: the
// Training Room simulator (Forge-calibrated dummy profiles) and the in-game
// training-environment presets.

import {
  JOURNEY_GATES, CHOSEN_JOURNEY_SCHEMA_VERSION,
  loadCourseState, saveCourseState, normalizeCourseState,
  startJourney, toggleJourneyStep, exitGate, journeySummary, describeGate, isGateUnlocked,
  chapterStatus, isChapterUnlocked, evaluateChapter,
  setCourseSettings, markChapterOpened, completeChapter,
  beginAttempt, updateOpenAttempt, completeAttempt, abandonAttempt,
  addObservationCard, addDebrief, linkDebriefRetest, saveReflection,
  addTransferRecord, addHabitRecord, addPatternRecord,
  setReadinessItem, acknowledgeReadiness, setChosenAvailability,
  setConsistencyTarget, setWellbeing, completeSideQuest, setSkillLaneStatus,
  courseSummary, consistencySummary
} from "./chosen-journey.js";
import {
  COURSE_TITLE, COURSE_REVISION, COURSE_ACTS, COURSE_CHAPTERS, CHAPTER_INDEX,
  SKILL_LANES, LANE_STATUSES, SIDE_QUESTS, COURSE_AWARDS, WELLBEING_RULES
} from "./chosen-course-content.js";
import { applyEnvironmentPreset, loadTrainingEnvironment, saveTrainingEnvironment, describeTrainingEnvironment } from "./brawlhalla-training-environment.js";

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

let courseState = loadCourseState();
let journeyNavigate = () => {};
let journeyTab = "course";
let activeChapterId = null;
const RING_CIRCUMFERENCE = 188.5;

function persist() {
  courseState = normalizeCourseState(courseState);
  saveCourseState(courseState);
}

/** Ring geometry shared with the coach rail (r=30). */
function ring(percent, label, sub) {
  const offset = RING_CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, percent)) / 100);
  return `
    <div class="journey-ring" role="img" aria-label="${esc(label)} ${percent} percent">
      <svg viewBox="0 0 72 72" aria-hidden="true">
        <circle class="ring-track" cx="36" cy="36" r="30"></circle>
        <circle class="ring-bar" cx="36" cy="36" r="30" stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="${offset}"></circle>
      </svg>
      <div class="coach-stat-ring-label"><strong>${percent}%</strong><small>${esc(sub)}</small></div>
    </div>`;
}

function statusLabel(status) {
  const map = {
    completed: ["label-green", "COMPLETED"],
    in_progress: ["label-orange", "IN PROGRESS"],
    available: ["label-cyan", "AVAILABLE"],
    locked: ["label-muted", "LOCKED"],
    blocked_by_game_availability: ["label-red", "BLOCKED · GAME AVAILABILITY"],
    not_started: ["label-muted", "NOT STARTED"]
  };
  return map[status] ?? map.not_started;
}

function gateState(gateId) {
  const summary = journeySummary(courseState);
  if (courseState.exits.some((exit) => exit.gateId === gateId)) return "done";
  if (summary.activeGate === gateId || (summary.activeGate && summary.activeGate.id === gateId)) return "active";
  return isGateUnlocked(courseState, gateId) ? "open" : "locked";
}

/* ------------------------------------------------------------------ *
 * COURSE TAB — hero, arc map, chapter view.                           *
 * ------------------------------------------------------------------ */

function renderCourseHero(summary, course) {
  const headline = summary.capstoneComplete
    ? "The Chosen Path is walked — the capstone is yours"
    : course.started
      ? `Chapter ${course.completedChapters} of ${course.totalChapters} complete${course.nextChapter ? ` — next: ${course.nextChapter.title}` : ""}`
      : "Five acts, sixteen chapters, one honest ladder";
  const pausedBadge = course.paused ? `<span class="label label-orange">PAUSED — RESUME ANY TIME</span>` : "";
  const breakBadge = course.breakDue ? `<span class="label label-orange">BLOCK COMPLETE — REVIEW OR TAKE A BREAK</span>` : "";
  const orientation = CHAPTER_INDEX.ch0 && chapterStatus(courseState, "ch0") !== "completed"
    ? `<article class="panel journey-orientation">
        <div class="panel-heading"><div><div class="eyebrow">CHAPTER 0 · THE GATE OPENS</div><h3>Orient first — then the arc unlocks</h3></div><span class="label label-cyan">NO GAME RESULT REQUIRED</span></div>
        <div class="journey-report-grid">
          <label>Primary Legend <input type="text" maxlength="60" placeholder="e.g. Hattori" data-action-input="orient-legend"></label>
          <label>Preferred offline mode <input type="text" maxlength="60" placeholder="e.g. Bot Match" data-action-input="orient-mode"></label>
          <label class="journey-report-wide">Practice focus <small>(pick at least one — the course's honest starting point)</small>
            <input type="text" maxlength="120" placeholder="e.g. spacing, dodge discipline, patience" data-action-input="orient-focus">
          </label>
        </div>
        <div class="journey-exit-foot">
          <small>Acknowledging stores your choices locally and completes the orientation — the rules card lives in the chapter page.</small>
          <button type="button" class="button button-primary" data-action="ack-orientation">Acknowledge &amp; open the arc <span>→</span></button>
        </div>
        <p class="journey-exit-status" data-role="orientation-status" role="status"></p>
      </article>`
    : "";
  return `
    <div class="journey-headline">
      ${ring(summary.coursePercent, "Course progress", "chapters done")}
      <div>
        <strong>${esc(headline)}</strong>
        <p>${summary.capstoneComplete
          ? "The Chosen Clear is recorded with your own provenance. The consistency endorsement and the transfer review remain open."
          : course.started
            ? `Ladder ${summary.exitedCount}/${summary.total} · chapters ${course.completedChapters}/${course.totalChapters}. Every exit is your dated evidence — nothing auto-passes.`
            : "The course wraps the clean-win challenge in a learning arc: observe, decide deliberately, control space, test patterns, clear Hard → Extreme → Chosen, and check what transferred."}</p>
        <div class="journey-hero-badges">${pausedBadge}${breakBadge}</div>
      </div>
      ${ring(summary.percent, "Ladder progress", "gates exited")}
    </div>
    ${orientation}`;
}

function renderArcMap() {
  return COURSE_ACTS.map((act) => {
    const chapters = act.chapters.map((chapterId) => CHAPTER_INDEX[chapterId]);
    const doneCount = chapters.filter((chapter) => chapterStatus(courseState, chapter.id) === "completed").length;
    return `
      <article class="journey-act" data-act="${esc(act.id)}">
        <div class="journey-act-head">
          <strong>${esc(act.name)}</strong>
          <span class="label ${doneCount === chapters.length ? "label-green" : "label-muted"}">${doneCount} / ${chapters.length}</span>
        </div>
        <p class="journey-act-milestone">${esc(act.milestone)}</p>
        <ul class="journey-act-chapters">
          ${chapters.map((chapter) => {
            const status = chapterStatus(courseState, chapter.id);
            const mark = status === "completed" ? "✓" : status === "in_progress" ? "▶" : status === "available" ? "○" : status === "blocked_by_game_availability" ? "⊗" : "🔒";
            const [labelClass, labelText] = statusLabel(status);
            return `<li>
              <button type="button" class="journey-chapter-link" data-action="open-chapter" data-chapter="${esc(chapter.id)}">
                <i aria-hidden="true">${mark}</i>
                <span>${esc(chapter.title)}</span>
                <span class="label ${labelClass}">${labelText}</span>
              </button>
            </li>`;
          }).join("")}
        </ul>
      </article>`;
  }).join("");
}

function renderChapterView(chapterId) {
  const chapter = CHAPTER_INDEX[chapterId];
  const status = chapterStatus(courseState, chapterId);
  const evaluation = evaluateChapter(courseState, chapterId);
  const unlocked = isChapterUnlocked(courseState, chapterId);
  const [labelClass, labelText] = statusLabel(status);
  const act = COURSE_ACTS.find((row) => row.id === chapter.act);
  const award = COURSE_AWARDS.find((row) => row.id === chapter.reward);
  const lesson = chapter.lesson.map((paragraph) => `<p>${esc(paragraph)}</p>`).join("");
  const drills = chapter.drills.map((drill) => `<li>${esc(drill)}</li>`).join("");
  const concepts = chapter.concepts.map((concept) => `<span class="journey-term">${esc(concept)}</span>`).join("");
  const review = chapter.reviewPrompts.map((prompt) => `<li>${esc(prompt)}</li>`).join("");
  const recovery = chapter.recoveryPath.map((row) => `<li>${esc(row)}</li>`).join("");
  const missing = evaluation.missing.length
    ? `<ul class="journey-missing">${evaluation.missing.map((row) => `<li>${esc(row)}</li>`).join("")}</ul>`
    : `<p class="journey-pass-ready">The pass rule is satisfied — record the completion below.</p>`;
  const dose = chapter.practiceDose;
  const actions = [];
  if (unlocked && status !== "completed") {
    actions.push(`<button type="button" class="button button-quiet button-small" data-action="open-chapter-course" data-chapter="${esc(chapter.id)}">Mark as in progress</button>`);
    if (evaluation.satisfied) {
      actions.push(`<button type="button" class="button button-primary" data-action="complete-chapter" data-chapter="${esc(chapter.id)}">Record completion${chapter.gate ? " &amp; check the gate" : ""} <span>→</span></button>`);
    }
    if (chapter.gate) {
      actions.push(`<button type="button" class="button button-quiet button-small" data-action="goto-desk" data-difficulty="${esc(chapter.gate)}">Open the Attempt Desk → ${esc(chapter.gate)}</button>`);
    }
  }
  actions.push(`<button type="button" class="button button-quiet button-small" data-action="ask-hattori" data-chapter="${esc(chapter.id)}">Ask Hattori</button>`);
  if (chapter.id === "ch1" || chapter.id === "ch8" || chapter.id === "ch10" || chapter.id === "ch12") {
    actions.push(`<button type="button" class="button button-quiet button-small" data-action="goto-desk" data-difficulty="${esc(chapter.gate ?? "hard")}">Attempt Desk</button>`);
  }
  if (chapter.id === "ch11") {
    actions.push(`<button type="button" class="button button-quiet button-small" data-action="goto-tab" data-tab="readiness">Readiness checklist</button>`);
  }
  if (chapter.id === "ch13") {
    actions.push(`<button type="button" class="button button-quiet button-small" data-action="goto-tab" data-tab="review">Review Chamber</button>`);
  }
  if (chapter.id === "ch15") {
    actions.push(`<button type="button" class="button button-quiet button-small" data-action="goto-tab" data-tab="review">Transfer review</button>`);
  }
  return `
    <article class="panel journey-chapter-panel">
      <div class="panel-heading">
        <div>
          <div class="eyebrow">THE CHOSEN PATH · ${esc(act?.name ?? "").toUpperCase()}</div>
          <h3>${esc(chapter.title)}</h3>
        </div>
        <span class="label ${labelClass}">${labelText}</span>
      </div>
      <p class="journey-chapter-objective"><strong>Objective.</strong> ${esc(chapter.objective)}</p>
      <div class="journey-chapter-grid">
        <div class="journey-chapter-col">
          <h4>Lesson <small>(${esc(String(dose.minutesEstimate))} min estimate — a planning suggestion, not an optimal dose)</small></h4>
          ${lesson}
          <h4>Key terms</h4>
          <div class="journey-terms">${concepts}</div>
          <h4>Drills</h4>
          <ul class="journey-drills">${drills}</ul>
          <h4>Review prompts</h4>
          <ul class="journey-review-prompts">${review}</ul>
        </div>
        <div class="journey-chapter-col">
          <h4>Pass rule</h4>
          ${missing}
          <h4>Recovery path</h4>
          <ul class="journey-recovery">${recovery}</ul>
          <h4>Reward</h4>
          <p class="journey-reward"><strong>${esc(award?.name ?? "")}</strong> — ${esc(award?.for ?? "")}. Course awards are FORGE milestones, not official Brawlhalla ranks.</p>
          <div class="journey-actions">${actions.join("")}</div>
          <p class="journey-exit-status" data-role="chapter-status" role="status"></p>
        </div>
      </div>
    </article>`;
}

/* ------------------------------------------------------------------ *
 * LADDER TAB — the six gates (v1 surface, v2 rules).                  *
 * ------------------------------------------------------------------ */

function renderLadder() {
  return JOURNEY_GATES.map((gate) => {
    const state = gateState(gate.id);
    const detail = describeGate(gate.id);
    const mark = state === "done" ? "✓" : state === "active" ? "▶" : state === "open" ? "○" : "🔒";
    const tierTag = gate.optionalTier ? `<span class="label label-muted">OPTIONAL CALIBRATION</span>` : `<span class="label label-cyan">REQUIRED GATE</span>`;
    return `
      <div class="journey-gate is-${state}" data-gate-state="${state}">
        <span class="journey-gate-mark" aria-hidden="true">${mark}</span>
        <div class="journey-gate-body">
          <div class="journey-gate-top"><strong>${esc(detail.title)}</strong>${tierTag}<span class="label ${state === "done" ? "label-green" : state === "active" ? "label-orange" : "label-muted"}">${state === "done" ? "EXITED" : state === "active" ? "ACTIVE GATE" : state === "open" ? "READY" : "LOCKED"}</span></div>
          <p>${esc(detail.goal)} <em>${esc(detail.difficultyLabel)} — ${esc(detail.difficultyTier)}.</em></p>
        </div>
      </div>`;
  }).join("");
}

function renderActiveGatePanel() {
  const summary = journeySummary(courseState);
  if (summary.complete) {
    return `
      <article class="panel journey-active-panel journey-complete">
        <div class="panel-heading"><div><div class="eyebrow">ROAD TO CHOSEN · COMPLETE</div><h3>The full ladder is exited</h3></div><span class="label label-green">USER-RECORDED 6 / 6</span></div>
        <p>Every gate carries your own dated note. Chosen certified the journey's ladder — never a claim about ranked equivalence. Keep the stack warm: the queue-warmup preset and the Daily Dojo stay your pre-session routine.</p>
      </article>`;
  }
  if (!summary.started || !summary.activeGate) {
    return `
      <article class="panel journey-active-panel journey-start">
        <div class="panel-heading"><div><div class="eyebrow">ROAD TO CHOSEN · START</div><h3>Six gates, one ladder, your evidence</h3></div><span class="label label-muted">0 / 6 EXITED</span></div>
        <p>The ladder follows the game's documented bot settings: Pushover, Easy, Medium, Hard, Extreme, Chosen. The lower three are optional calibration — the required sequence is Hard → Extreme → Chosen. Required gates can only be cleared by a clean-win attempt recorded in the Attempt Desk (win + a KNOWN zero-hit count). Practice happens in the Training Room (Forge calibrations, never extracted game data); the in-game result is yours to record.</p>
        <div class="journey-actions"><button class="button button-primary" data-action="start-course" type="button">Begin the course <span>→</span></button></div>
        <p class="journey-exit-status" data-role="ladder-status" role="status"></p>
      </article>`;
  }
  const gate = describeGate(summary.activeGate.id);
  const doneSteps = new Set(summary.activeSteps);
  const required = !gate.optionalTier;
  const steps = gate.steps.map((step) => `
    <li>
      <button type="button" class="journey-step ${doneSteps.has(step.id) ? "is-done" : ""}" data-action="toggle-step" data-step="${esc(step.id)}" aria-pressed="${doneSteps.has(step.id)}">
        <i aria-hidden="true">${doneSteps.has(step.id) ? "✓" : "○"}</i>${esc(step.label)}
      </button>
    </li>`).join("");
  const drills = gate.drills.map((drill) => `<li>${esc(drill)}</li>`).join("");
  const env = describeTrainingEnvironment(applyEnvironmentPreset(loadTrainingEnvironment(), gate.preset.id));
  const stepProgress = Math.round((doneSteps.size / gate.steps.length) * 100);
  const exitForm = required
    ? `<div class="journey-exit-rule">${esc(gate.exitCriterion)}</div>
       <div class="journey-required-exit">
         <p><strong>Required gate.</strong> A note alone cannot clear it. Record the run in the <button type="button" class="text-link" data-action="goto-desk" data-difficulty="${esc(gate.id)}">Attempt Desk</button>: when a clean win (result win + hit count <strong>0</strong> + a source that knows it) is saved, this gate exits automatically with the attempt attached.</p>
         ${summary.chosenAvailability !== "available" && gate.id === "chosen" ? `<p class="journey-blocked-note">Chosen availability is <strong>${esc(summary.chosenAvailability)}</strong> — confirm it on the readiness checklist (Chapter 11) before the capstone can unlock.</p>` : ""}
       </div>`
    : `<form data-action-form="gate-exit">
         <label class="sr-only" for="journey-exit-note">Exit evidence note</label>
         <textarea id="journey-exit-note" rows="3" maxlength="600" placeholder="What happened in the game? Record the run honestly — Forge stores your words with today's date." required></textarea>
         <div class="journey-exit-foot">
           <small>Exits are USER_RECORDED evidence — Forge never verifies play for you.</small>
           <button class="button button-primary" type="submit">Record exit <span>→</span></button>
         </div>
         <p class="journey-exit-status" data-role="ladder-status" role="status"></p>
       </form>
       <h4>Exit criterion</h4>
       <div class="journey-exit-rule">${esc(gate.exitCriterion)}</div>`;
  return `
    <article class="panel journey-active-panel">
      <div class="panel-heading">
        <div><div class="eyebrow">ROAD TO CHOSEN · ${esc(gate.theme.toUpperCase())}</div><h3>${esc(gate.title)}</h3></div>
        <div class="journey-ring-small">${ring(stepProgress, "Gate checklist", "steps done")}</div>
      </div>
      <div class="journey-gate-grid">
        <div class="journey-gate-col">
          <h4>Checklist</h4>
          <ul class="journey-steps">${steps}</ul>
          <h4>Drills</h4>
          <ul class="journey-drills">${drills}</ul>
        </div>
        <div class="journey-gate-col">
          <h4>Practice setup</h4>
          <div class="journey-setup-cards">
            <div class="journey-setup-card">
              <div class="eyebrow">TRAINING ROOM (IN-FORGE)</div>
              <p><strong>${esc(gate.roomProfile.label)} profile</strong> — reaction ${gate.roomProfile.reactionDelay[0]}–${gate.roomProfile.reactionDelay[1]} frames, aggression ${(gate.roomProfile.aggression * 100).toFixed(0)}%, move speed ×${gate.roomProfile.moveSpeed}.</p>
              <small>${esc(summary.boundary)}</small>
              <button class="button button-quiet button-small" data-action="apply-room" type="button">Apply to the Training Room</button>
            </div>
            <div class="journey-setup-card">
              <div class="eyebrow">IN-GAME ENVIRONMENT</div>
              <p><strong>${esc(gate.preset.title)}</strong> — ${esc(gate.preset.description)}</p>
              <small>${esc(env.modeLabel)} · ${esc(env.modePath)} · bot ${esc(env.difficultyLabel)} · behaviour ${esc(env.behaviourLabel)}</small>
              <button class="button button-quiet button-small" data-action="apply-preset" type="button">Load into the environment config</button>
            </div>
          </div>
          ${exitForm}
        </div>
      </div>
    </article>`;
}

function renderEvidenceLog() {
  const exits = courseState.exits;
  return `
    <article class="panel journey-evidence-panel">
      <div class="panel-heading"><div><div class="eyebrow">EXIT EVIDENCE · USER-RECORDED</div><h3>Your dated gate notes</h3></div><span class="label label-muted">${exits.length} / ${JOURNEY_GATES.length} RECORDED</span></div>
      ${exits.length
        ? `<ul class="journey-evidence-list">${[...exits].reverse().map((exit) => {
            const gate = describeGate(exit.gateId);
            const source = exit.source === "attempt" ? `<span class="label label-green">ATTEMPT-BACKED</span>` : `<span class="label label-muted">CALIBRATION NOTE</span>`;
            return `<li><span class="journey-evidence-gate">${esc(gate.difficultyLabel)}</span><div><strong>${esc(gate.theme)}</strong> ${source}<p>${esc(exit.note)}</p></div><time>${exit.exitedAt ? esc(exit.exitedAt.slice(0, 10)) : "date unavailable"}</time></li>`;
          }).join("")}</ul>`
        : `<div class="journey-evidence-empty">No exits recorded yet. Finish a gate's run in the game, then record it — this ledger is the journey's only proof.</div>`}
    </article>`;
}

/* ------------------------------------------------------------------ *
 * ATTEMPT DESK TAB.                                                   *
 * ------------------------------------------------------------------ */

const SETUP_TEMPLATE = [
  { id: "mode", label: "Offline mode / Training mode opened manually in Brawlhalla" },
  { id: "players", label: "1v1 setup with two participants (where the mode allows)" },
  { id: "difficulty", label: "Native bot difficulty selected (this tier's label)" },
  { id: "stocks", label: "One life/stock setting (where supported)" },
  { id: "gadgets", label: "Gadgets disabled (where supported)" },
  { id: "map", label: "Map & rules stable for comparable attempts" },
  { id: "legend", label: "Legend & loadout recorded" },
  { id: "version", label: "Game version/patch noted (if known)" }
];

function checklistEditor(difficulty) {
  const open = courseState.attempts.find((attempt) => attempt.botDifficultyId === difficulty && (attempt.attemptState === "draft" || attempt.attemptState === "in_progress"));
  const stored = new Map((open?.setupChecklist ?? []).map((item) => [item.id, item]));
  return `
    <p class="journey-desk-hint">Confirm each item, mark what the mode does not offer (<em>unavailable</em>) and what you did not check (<em>unknown</em>) — a complete baseline records every row in one of the three states.</p>
    <ul class="journey-checklist">${SETUP_TEMPLATE.map((item) => {
      const status = stored.get(item.id)?.status ?? "";
      const note = stored.get(item.id)?.note ?? "";
      return `<li>
        <div class="journey-checklist-row">
          <span>${esc(item.label)}</span>
          <span class="journey-checklist-status" role="group" aria-label="Checklist status for ${esc(item.label)}">
            ${["confirmed", "unavailable", "unknown"].map((option) => `
              <button type="button" class="journey-check-btn ${status === option ? "is-" + option : ""}" data-action="check-item" data-item="${esc(item.id)}" data-status="${option}" aria-pressed="${status === option}">${option}</button>`).join("")}
          </span>
        </div>
        ${status === "unavailable" || status === "unknown" ? `<input type="text" class="journey-check-note" data-action-input="check-note" data-item="${esc(item.id)}" maxlength="120" placeholder="Note (optional)" value="${esc(note)}">` : ""}
      </li>`;
    }).join("")}</ul>`;
}

function reportForm(difficulty) {
  const gate = describeGate(difficulty);
  return `
    <div class="journey-report-grid">
      <label>Result
        <select data-action-input="report-result">
          <option value="unknown">Unknown — I did not finish or could not tell</option>
          <option value="win">Win</option>
          <option value="loss">Loss</option>
          <option value="abandoned">Abandoned — ended the record early</option>
        </select>
      </label>
      <label>Received hits <small>(leave blank for unknown — unknown can never become zero)</small>
        <input type="number" min="0" max="999" step="1" inputmode="numeric" placeholder="e.g. 0, 2, blank = unknown" data-action-input="report-hits">
      </label>
      <label>Where does the count come from?
        <select data-action-input="report-source">
          <option value="unknown">Unknown — I am not sure</option>
          <option value="player_confirmed">I watched and confirm it</option>
          <option value="video_reviewed_player_confirmed">I reviewed video of the match</option>
          <option value="supported_telemetry">Supported telemetry (a real measurement)</option>
        </select>
      </label>
      <label>Match length in seconds <small>(optional, honest value only)</small>
        <input type="number" min="0" max="86400" step="1" inputmode="numeric" placeholder="e.g. 240" data-action-input="report-duration">
      </label>
      <label class="journey-report-wide">What happened? <small>(required — the honest sentence)</small>
        <textarea rows="2" maxlength="600" placeholder="What happened in the game? Forge stores your words with today's date." data-action-input="report-note"></textarea>
      </label>
      <label class="journey-report-wide">One adjustment you carried <small>(optional)</small>
        <input type="text" maxlength="300" placeholder="e.g. waited for visible recovery before punishing" data-action-input="report-adjustment">
      </label>
      <label>Comparable attempt? <small>(same tier + rules — enables the retest comparisons)</small>
        <select data-action-input="report-comparable">
          <option value="">Not declared</option>
          <option value="yes">Comparable</option>
        </select>
      </label>
      <label>Confidence <small>(kept separate from evidence)</small>
        <select data-action-input="report-confidence">
          <option value="">Not stated</option>
          <option value="sure">Sure</option>
          <option value="fairly-sure">Fairly sure</option>
          <option value="not-sure">Not sure</option>
        </select>
      </label>
    </div>
    <div class="journey-exit-foot">
      <small>${esc(gate.difficultyLabel)} is a native Training AI label — a clean win here is a <strong>player-confirmed result</strong>, never telemetry-verified and never a rank claim.</small>
      <button type="button" class="button button-primary" data-action="save-attempt">Save the record</button>
    </div>
    <p class="journey-exit-status" data-role="desk-status" role="status"></p>`;
}

function renderAttemptDesk() {
  const attempts = courseState.attempts;
  const open = attempts.filter((attempt) => attempt.attemptState === "draft" || attempt.attemptState === "in_progress");
  const closed = [...attempts.filter((attempt) => attempt.attemptState !== "draft" && attempt.attemptState !== "in_progress")].reverse();
  const deskDifficulty = open[0]?.botDifficultyId ?? (journeyDeskDifficulty ?? "hard");
  const openForDesk = open.find((attempt) => attempt.botDifficultyId === deskDifficulty);
  const provenance = (attempt) => {
    if (attempt.cleanWin) return `<span class="label label-green">CLEAN WIN · ${esc(attempt.hitCountSource.replace(/_/g, " "))}</span>`;
    if (attempt.result === "win") return attempt.hitCountSource === "unknown" ? `<span class="label label-orange">WIN · HITS UNKNOWN</span>` : `<span class="label label-cyan">WIN · ${esc(String(attempt.hitCount ?? "?"))} HITS</span>`;
    if (attempt.result === "loss") return `<span class="label label-muted">LOSS${attempt.hitCount !== null ? ` · ${attempt.hitCount} HITS` : " · HITS UNKNOWN"}</span>`;
    if (attempt.result === "abandoned") return `<span class="label label-muted">ABANDONED</span>`;
    return `<span class="label label-muted">UNKNOWN RESULT</span>`;
  };
  return `
    <div class="journey-desk-grid">
      <article class="panel journey-desk-new">
        <div class="panel-heading"><div><div class="eyebrow">ATTEMPT DESK · BEGIN FORGE RECORD</div><h3>Record a native bot attempt</h3></div><span class="label label-cyan">FORGE RECORDS — THE GAME LAUNCHES YOURSELF</span></div>
        <label>Tier
          <select data-action-input="desk-difficulty">
            ${JOURNEY_GATES.map((gate) => `<option value="${esc(gate.id)}" ${gate.id === deskDifficulty ? "selected" : ""}>${esc(describeGate(gate.id).difficultyLabel)}${gate.optionalTier ? " — optional calibration" : " — required gate"}</option>`).join("")}
          </select>
        </label>
        <label>Chapter <small>(optional link)</small>
          <select data-action-input="desk-chapter">
            <option value="">— unlinked practice attempt —</option>
            ${COURSE_CHAPTERS.filter((chapter) => isChapterUnlocked(courseState, chapter.id)).map((chapter) => `<option value="${esc(chapter.id)}">${esc(chapter.title)}</option>`).join("")}
          </select>
        </label>
        ${checklistEditor(deskDifficulty)}
        ${openForDesk
          ? `<div class="journey-desk-open">
               <p><strong>Open record ${esc(openForDesk.attemptId)}</strong> — play the match in Brawlhalla, then report honestly below. Begin FORGE Record creates a record, never a game launch.</p>
               ${reportForm(deskDifficulty)}
               <button type="button" class="button button-quiet button-small" data-action="abandon-attempt" data-attempt="${esc(openForDesk.attemptId)}">Abandon this record</button>
             </div>`
          : `<div class="journey-actions"><button type="button" class="button button-primary" data-action="begin-attempt">Begin FORGE Record <span>→</span></button></div>
             <p class="journey-exit-status" data-role="desk-status" role="status"></p>`}
      </article>
      <article class="panel journey-desk-history">
        <div class="panel-heading"><div><div class="eyebrow">ATTEMPT HISTORY · FULL PROVENANCE</div><h3>Every record you kept</h3></div><span class="label label-muted">${attempts.length} RECORDED</span></div>
        ${closed.length
          ? `<ul class="journey-attempt-list">${closed.map((attempt) => `
              <li>
                <div class="journey-attempt-row">
                  <strong>${esc(describeGate(attempt.botDifficultyId).difficultyLabel)}</strong>
                  ${provenance(attempt)}
                  ${attempt.comparable ? `<span class="label label-cyan">COMPARABLE</span>` : ""}
                  ${attempt.chapterId ? `<span class="label label-muted">${esc(CHAPTER_INDEX[attempt.chapterId]?.title ?? attempt.chapterId)}</span>` : ""}
                  <time>${attempt.completedAt ? esc(attempt.completedAt.slice(0, 10)) : ""}</time>
                </div>
                ${attempt.reviewNote ? `<p class="journey-attempt-note">${esc(attempt.reviewNote)}</p>` : ""}
                ${attempt.editHistory.length ? `<p class="journey-attempt-audit">Corrected ${attempt.editHistory.length}× — audit history kept (${esc(attempt.editHistory.map((edit) => edit.reason).join("; ").slice(0, 120))})</p>` : ""}
              </li>`).join("")}</ul>`
          : `<div class="journey-evidence-empty">No closed attempts yet. Begin a record, play the native match, and report the honest result.</div>`}
      </article>
    </div>`;
}

/* ------------------------------------------------------------------ *
 * REVIEW CHAMBER TAB — debriefs, reflection, transfer.                *
 * ------------------------------------------------------------------ */

function renderReviewChamber() {
  const completedAttempts = courseState.attempts.filter((attempt) => attempt.attemptState === "completed");
  const lastFailed = [...completedAttempts].reverse().find((attempt) => attempt.result === "loss" || attempt.result === "abandoned");
  const debriefs = [...courseState.debriefs].reverse();
  const reflections = [...courseState.reflections].reverse();
  const transfers = [...courseState.transfers].reverse();
  return `
    <div class="journey-desk-grid">
      <article class="panel">
        <div class="panel-heading"><div><div class="eyebrow">REVIEW CHAMBER · FAILED-ATTEMPT ARCHAEOLOGY</div><h3>The seven-question debrief</h3></div><span class="label label-muted">REVIEW COMPLETES CHAPTER 9</span></div>
        ${lastFailed ? `<p class="journey-desk-hint">Suggested target: <strong>${esc(describeGate(lastFailed.botDifficultyId).difficultyLabel)} attempt ${esc(lastFailed.attemptId)}</strong> (${esc(lastFailed.completedAt?.slice(0, 10) ?? "")}).</p>` : `<p class="journey-desk-hint">No failed attempt recorded yet — a documented clean-run review (what contributed, what nearly failed) satisfies the same chapter.</p>`}
        <form data-action-form="debrief">
          <label>Attempt link <small>(optional)</small>
            <select data-action-input="debrief-attempt">
              <option value="">— no specific attempt —</option>
              ${completedAttempts.map((attempt) => `<option value="${esc(attempt.attemptId)}">${esc(attempt.attemptId)} · ${esc(describeGate(attempt.botDifficultyId).difficultyLabel)} · ${esc(attempt.result)}</option>`).join("")}
            </select>
          </label>
          <label>Kind
            <select data-action-input="debrief-kind">
              <option value="failed-attempt">Failed-attempt debrief</option>
              <option value="clean-run-review">Clean-run review (no failure available)</option>
            </select>
          </label>
          <label>What happened immediately before the hit? <small>(or: what contributed on the clean run)</small>
            <textarea rows="2" maxlength="400" data-action-input="debrief-before" required></textarea>
          </label>
          <label>What did you observe?
            <textarea rows="2" maxlength="400" data-action-input="debrief-observed"></textarea>
          </label>
          <label>What did you decide?
            <input type="text" maxlength="400" data-action-input="debrief-decided">
          </label>
          <label>What did you not know at the time?
            <input type="text" maxlength="300" data-action-input="debrief-unknown">
          </label>
          <label>The decision was…
            <select data-action-input="debrief-quality">
              <option value="uncertain">uncertain</option>
              <option value="early">early</option>
              <option value="late">late</option>
              <option value="repeated">repeated</option>
              <option value="deliberate">deliberate</option>
              <option value="external-uncertain">external / uncertain context (inputs, frame drops, view)</option>
            </select>
          </label>
          <label>One plausible adjustment
            <input type="text" maxlength="300" data-action-input="debrief-adjustment">
          </label>
          <label>What evidence would show whether it helped?
            <input type="text" maxlength="300" data-action-input="debrief-evidence">
          </label>
          <div class="journey-exit-foot"><small>Debriefs never claim the game's internals — only what you saw and chose.</small><button type="submit" class="button button-primary">Save debrief</button></div>
          <p class="journey-exit-status" data-role="review-status" role="status"></p>
        </form>
        ${debriefs.length ? `<ul class="journey-debrief-list">${debriefs.map((debrief) => `
          <li>
            <div class="journey-attempt-row"><strong>${esc(debrief.kind)}</strong>${debrief.attemptId ? `<span class="label label-muted">→ ${esc(debrief.attemptId)}</span>` : ""}<time>${esc(debrief.createdAt?.slice(0, 10) ?? "")}</time></div>
            <p>${esc(debrief.beforeHit)}</p>
            <p class="journey-attempt-note">decision: ${esc(debrief.decisionQuality)}${debrief.adjustment ? ` · adjustment: ${esc(debrief.adjustment)}` : ""}</p>
            ${debrief.retestAttemptId
              ? `<p class="journey-attempt-note">retest linked: ${esc(debrief.retestAttemptId)}</p>`
              : `<div class="journey-retest-link"><label>Link the retest
                   <select data-action-input="retest-select" data-debrief="${esc(debrief.debriefId)}">
                     <option value="">— choose the later attempt —</option>
                     ${completedAttempts.filter((attempt) => attempt.createdAt >= debrief.createdAt).map((attempt) => `<option value="${esc(attempt.attemptId)}">${esc(attempt.attemptId)} · ${esc(describeGate(attempt.botDifficultyId).difficultyLabel)}</option>`).join("")}
                   </select></label>
                 </div>`}
          </li>`).join("")}</ul>` : ""}
      </article>
      <div class="journey-review-col">
        <article class="panel">
          <div class="panel-heading"><div><div class="eyebrow">REVIEW CHAMBER · FIRST VS FINAL</div><h3>The structured reflection</h3></div><span class="label label-muted">COMPLETES CHAPTER 13</span></div>
          <form data-action-form="reflection">
            <label>One retained lesson <textarea rows="2" maxlength="400" data-action-input="refl-lesson" required></textarea></label>
            <label>One unresolved growth area <textarea rows="2" maxlength="400" data-action-input="refl-growth" required></textarea></label>
            <label>Comparison note <small>(non-equivalent settings are labelled, never averaged)</small>
              <input type="text" maxlength="400" placeholder="e.g. baseline Hard loss vs capstone Chosen clean win — comparable setup" data-action-input="refl-comparison">
            </label>
            <label>Self-rated confidence <small>(kept separate from evidence)</small>
              <select data-action-input="refl-confidence">
                <option value="">Not stated</option>
                <option value="higher">Higher than baseline</option>
                <option value="same">About the same</option>
                <option value="lower">Lower — conditions changed</option>
              </select>
            </label>
            <div class="journey-exit-foot"><small>The course never computes a fake improvement percentage — counts, statuses and your words only.</small><button type="submit" class="button button-primary">Save reflection</button></div>
            <p class="journey-exit-status" data-role="reflection-status" role="status"></p>
          </form>
          ${reflections.length ? `<ul class="journey-debrief-list">${reflections.map((reflection) => `<li><p><strong>${esc(reflection.retainedLesson)}</strong></p><p class="journey-attempt-note">growth area: ${esc(reflection.growthArea)}</p></li>`).join("")}</ul>` : ""}
        </article>
        <article class="panel">
          <div class="panel-heading"><div><div class="eyebrow">RETURN PATH · TRANSFER REVIEW</div><h3>Did it carry into a human match?</h3></div><span class="label label-muted">COMPLETES CHAPTER 15</span></div>
          <form data-action-form="transfer">
            <label>Skill lane
              <select data-action-input="transfer-lane">
                ${SKILL_LANES.map((lane) => `<option value="${esc(lane.id)}">${esc(lane.name)}</option>`).join("")}
              </select>
            </label>
            <label>Match reference <small>(replay, video or a written note)</small>
              <input type="text" maxlength="200" placeholder="e.g. ranked match 2026-11-25 / replay file / my written reflection" data-action-input="transfer-ref">
            </label>
            <label>Source
              <select data-action-input="transfer-source">
                <option value="self-report">My own reflection (self-report)</option>
                <option value="replay">Replay review</option>
                <option value="video">Video observation</option>
              </select>
            </label>
            <label>Outcome
              <select data-action-input="transfer-outcome">
                <option value="insufficient">Not enough evidence (honest default)</option>
                <option value="supporting">Supporting example found</option>
                <option value="counter">Counterexample found</option>
              </select>
            </label>
            <label>Supporting example <textarea rows="2" maxlength="400" data-action-input="transfer-supporting"></textarea></label>
            <label>Counterexample <textarea rows="2" maxlength="400" data-action-input="transfer-counter"></textarea></label>
            <label>Not-enough-evidence note <input type="text" maxlength="300" placeholder="why the evidence is not there yet" data-action-input="transfer-insufficient"></label>
            <label>Next Training Dojo objective <input type="text" maxlength="300" data-action-input="transfer-next" required></label>
            <div class="journey-exit-foot"><small>Only evidence that genuinely supports transfer earns Transfer Confirmed — otherwise the chapter completes as Transfer Review Complete.</small><button type="submit" class="button button-primary">Save transfer review</button></div>
            <p class="journey-exit-status" data-role="transfer-status" role="status"></p>
          </form>
          ${transfers.length ? `<ul class="journey-debrief-list">${transfers.map((transfer) => `<li><div class="journey-attempt-row"><strong>${esc(SKILL_LANES.find((lane) => lane.id === transfer.lane)?.name ?? transfer.lane)}</strong><span class="label ${transfer.outcome === "supporting" ? "label-green" : transfer.outcome === "counter" ? "label-orange" : "label-muted"}">${esc(transfer.outcome.toUpperCase().replace("-", " "))}</span><time>${esc(transfer.createdAt?.slice(0, 10) ?? "")}</time></div>${transfer.nextObjective ? `<p class="journey-attempt-note">next: ${esc(transfer.nextObjective)}</p>` : ""}</li>`).join("")}</ul>` : ""}
        </article>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ *
 * OBSERVE TAB — observation cards, habits, patterns, readiness,       *
 * lanes, quests, consistency, wellbeing, awards.                      *
 * ------------------------------------------------------------------ */

function renderObserveTab() {
  const cards = [...courseState.observationCards].reverse().slice(0, 12);
  const openAttempts = courseState.attempts.filter((attempt) => attempt.attemptState === "completed" || attempt.attemptState === "abandoned");
  const summary = journeySummary(courseState);
  const quests = SIDE_QUESTS.map((quest) => {
    const done = courseState.questCompletions[quest.id];
    return `<li>
      <div class="journey-quest-row">
        <strong>${esc(quest.name)}</strong>
        ${done ? `<span class="label label-green">DONE</span>` : `<button type="button" class="button button-quiet button-small" data-action="complete-quest" data-quest="${esc(quest.id)}">Mark done</button>`}
      </div>
      <p>${esc(quest.blurb)} <em>Pass: ${esc(quest.pass)}</em></p>
    </li>`;
  }).join("");
  const lanes = SKILL_LANES.map((lane) => {
    const row = courseState.skillLanes[lane.id];
    return `<li>
      <div class="journey-lane-row">
        <strong>${esc(lane.name)}</strong>
        <select data-action-input="lane-status" data-lane="${esc(lane.id)}" aria-label="Status for ${esc(lane.name)}">
          ${LANE_STATUSES.map((status) => `<option value="${esc(status)}" ${row?.status === status ? "selected" : ""}>${esc(status)}</option>`).join("")}
        </select>
      </div>
      <p>${esc(lane.blurb)}${row?.lastReviewedAt ? ` <em>last reviewed ${esc(row.lastReviewedAt.slice(0, 10))}</em>` : ""}</p>
    </li>`;
  }).join("");
  const awards = COURSE_AWARDS.map((award) => {
    const earned = courseState.awards.some((row) => row.id === award.id);
    return `<li class="journey-award ${earned ? "is-earned" : ""}"><strong>${esc(award.name)}</strong><small>${esc(award.for)}</small></li>`;
  }).join("");
  const consistency = consistencySummary(courseState);
  const wellbeing = courseState.wellbeing;
  return `
    <div class="journey-desk-grid">
      <article class="panel">
        <div class="panel-heading"><div><div class="eyebrow">OBSERVATION HALL · CARDS</div><h3>What you actually saw</h3></div><span class="label label-muted">${courseState.observationCards.length} CARDS</span></div>
        <form data-action-form="observation">
          <div class="journey-report-grid">
            <label>Attach to attempt
              <select data-action-input="obs-attempt">
                <option value="">— no link —</option>
                ${openAttempts.map((attempt) => `<option value="${esc(attempt.attemptId)}">${esc(attempt.attemptId)} · ${esc(describeGate(attempt.botDifficultyId).difficultyLabel)}</option>`).join("")}
              </select>
            </label>
            <label>Card kind
              <select data-action-input="obs-kind">
                <option value="general">General observation</option>
                <option value="neutral">Neutral (Chapter 5)</option>
                <option value="spacing">Spacing (Chapter 6)</option>
              </select>
            </label>
            <label class="journey-report-wide">Situation <input type="text" maxlength="400" data-action-input="obs-situation" placeholder="where on stage, what moment"></label>
            <label class="journey-report-wide">Bot's visible behaviour <textarea rows="2" maxlength="400" data-action-input="obs-bot"></textarea></label>
            <label class="journey-report-wide">Your movement / choice <textarea rows="2" maxlength="400" data-action-input="obs-player"></textarea></label>
            <label class="journey-report-wide">What happened next <input type="text" maxlength="300" data-action-input="obs-outcome"></label>
            <label class="journey-report-wide">Fact vs interpretation <input type="text" maxlength="400" data-action-input="obs-fact" placeholder="fact: … / story: …"></label>
            <label>Evidence source <input type="text" maxlength="120" placeholder="self-report / video / replay" data-action-input="obs-source"></label>
            <label>Confidence
              <select data-action-input="obs-confidence">
                <option value="">Not stated</option>
                <option value="saw-it-clearly">Saw it clearly</option>
                <option value="mostly-sure">Mostly sure</option>
                <option value="hazy">Hazy</option>
              </select>
            </label>
          </div>
          <div class="journey-exit-foot"><small>Cards keep observation and interpretation in separate fields — Chapter 2's whole skill.</small><button type="submit" class="button button-primary">Save card</button></div>
          <p class="journey-exit-status" data-role="obs-status" role="status"></p>
        </form>
        ${cards.length ? `<ul class="journey-debrief-list">${cards.map((card) => `<li><div class="journey-attempt-row"><strong>${esc(card.kind)}</strong>${card.attemptId ? `<span class="label label-muted">→ ${esc(card.attemptId)}</span>` : ""}<time>${esc(card.createdAt?.slice(0, 10) ?? "")}</time></div><p>${esc(card.situation || card.botBehaviour)}</p>${card.factVsInterpretation ? `<p class="journey-attempt-note">${esc(card.factVsInterpretation)}</p>` : ""}</li>`).join("")}</ul>` : ""}
      </article>
      <div class="journey-review-col">
        <article class="panel">
          <div class="panel-heading"><div><div class="eyebrow">SKILL LANES · QUALITATIVE ONLY</div><h3>Eight lanes, honest bands</h3></div></div>
          <ul class="journey-lane-list">${lanes}</ul>
          <p class="journey-desk-hint">Lane statuses are qualitative bands with evidence refs — never a percentage. Sparse self-reported data stays honest by design.</p>
        </article>
        <article class="panel">
          <div class="panel-heading"><div><div class="eyebrow">SIDE QUESTS · OPTIONAL</div><h3>Evidence-based extras</h3></div><span class="label label-muted">NEVER GATE PROGRESSION</span></div>
          <ul class="journey-quest-list">${quests}</ul>
        </article>
        <article class="panel">
          <div class="panel-heading"><div><div class="eyebrow">CONSISTENCY · CHAPTER 14</div><h3>The repeatability endorsement</h3></div><span class="label ${consistency.satisfied ? "label-green" : "label-muted"}">${consistency.cleanWinsInWindow} / ${consistency.targetWins} IN WINDOW</span></div>
          <p>Default standard: ${consistency.targetWins} clean wins within ${consistency.windowAttempts} recorded Chosen attempts under comparable settings. A single Chosen clear already completes the core arc — consistency never blocks. ${consistency.custom ? "Custom target active." : ""}</p>
          <form data-action-form="consistency">
            <label>Target clean wins <input type="number" min="1" max="20" step="1" value="${consistency.targetWins}" data-action-input="consistency-target"></label>
            <label>Window attempts <input type="number" min="1" max="50" step="1" value="${consistency.windowAttempts}" data-action-input="consistency-window"></label>
            <div class="journey-exit-foot"><small>Recorded Chosen attempts so far: ${consistency.totalChosenAttempts}.</small><button type="submit" class="button button-quiet button-small">Set target</button></div>
          </form>
        </article>
        <article class="panel">
          <div class="panel-heading"><div><div class="eyebrow">SESSION WELLBEING</div><h3>Short blocks, no grind walls</h3></div><span class="label label-muted">${WELLBEING_RULES.sessionMinutesSuggestion[0]}–${WELLBEING_RULES.sessionMinutesSuggestion[1]} MIN SUGGESTION</span></div>
          <p>${esc(WELLBEING_RULES.breakPolicy)} Attempts since the last break: <strong>${wellbeing.attemptsSinceBreak}</strong> / block ${wellbeing.blockSize}. Failed attempts never cost progress — no XP loss, no streaks, no shame language, ever.</p>
          <div class="journey-actions">
            <button type="button" class="button button-quiet button-small" data-action="take-break">I took a break — reset the counter</button>
            <button type="button" class="button button-quiet button-small" data-action="toggle-pause">${wellbeing.paused ? "Resume the course" : "Pause the course"}</button>
          </div>
        </article>
        <article class="panel">
          <div class="panel-heading"><div><div class="eyebrow">COURSE AWARDS · MILESTONES ONLY</div><h3>What you have earned</h3></div><span class="label label-muted">${courseState.awards.length} / ${COURSE_AWARDS.length}</span></div>
          <ul class="journey-award-list">${awards}</ul>
          <p class="journey-desk-hint">Awards come from completed milestones — never playtime, retries or guessed ability. They are FORGE course awards, not official Brawlhalla ranks.</p>
        </article>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ *
 * READINESS TAB — Chapter 11 checklist + availability.                *
 * ------------------------------------------------------------------ */

const READINESS_ITEMS = [
  { id: "game-version", label: "Current game version/patch and selected mode recorded" },
  { id: "chosen-available", label: "Chosen availability confirmed in this mode and platform" },
  { id: "legend-loadout", label: "Legend / loadout noted" },
  { id: "rules-gadgets", label: "Match rules and gadget setting reviewed" },
  { id: "one-stock", label: "One-stock/life setting confirmed (if available)" },
  { id: "notes-visible", label: "Hard/Extreme learning notes re-read and visible" }
];

function renderReadinessTab() {
  const summary = journeySummary(courseState);
  const stored = new Map(Object.entries(courseState.readiness).map(([key, item]) => [key, item]));
  return `
    <div class="journey-desk-grid">
      <article class="panel">
        <div class="panel-heading"><div><div class="eyebrow">FINAL PREPARATION · READINESS CHECK</div><h3>Chapter 11 — confirm before the capstone</h3></div><span class="label ${summary.chosenAvailability === "available" ? "label-green" : "label-orange"}">CHOSEN: ${esc(summary.chosenAvailability.toUpperCase())}</span></div>
        <ul class="journey-checklist">${READINESS_ITEMS.map((item) => {
          const status = stored.get(item.id)?.status ?? "";
          return `<li><div class="journey-checklist-row">
            <span>${esc(item.label)}</span>
            <span class="journey-checklist-status" role="group" aria-label="Status for ${esc(item.label)}">
              ${["confirmed", "unavailable", "unknown"].map((option) => `<button type="button" class="journey-check-btn ${status === option ? "is-" + option : ""}" data-action="readiness-item" data-item="${esc(item.id)}" data-status="${option}" aria-pressed="${status === option}">${option}</button>`).join("")}
            </span>
          </div></li>`;
        }).join("")}</ul>
        <form data-action-form="availability">
          <label>Chosen availability in your selected mode
            <select data-action-input="availability-value">
              <option value="unknown" ${summary.chosenAvailability === "unknown" ? "selected" : ""}>Unknown — not checked yet</option>
              <option value="available" ${summary.chosenAvailability === "available" ? "selected" : ""}>Available — verified in the installed game</option>
              <option value="unavailable" ${summary.chosenAvailability === "unavailable" ? "selected" : ""}>Unavailable in this mode/platform</option>
            </select>
          </label>
          <label>Mode + verification note <input type="text" maxlength="300" placeholder="e.g. Bot Match — confirmed in the installed client today" data-action-input="availability-note"></label>
          <div class="journey-exit-foot"><small>If Chosen is unavailable, the course records the block honestly — a Forge simulator can never substitute the capstone.</small><button type="submit" class="button button-quiet button-small">Record availability</button></div>
          <p class="journey-exit-status" data-role="availability-status" role="status"></p>
        </form>
      </article>
      <article class="panel">
        <div class="panel-heading"><div><div class="eyebrow">THE TERMS · ACKNOWLEDGE</div><h3>The challenge, in one card</h3></div></div>
        <ul class="journey-terms-list">
          <li>Bot difficulty is not a rank — Chosen is the game's highest named Training AI setting.</li>
          <li>The no-hit challenge is a learning tool, not a tournament or a rank proof.</li>
          <li>A warm-up is optional practice and never counts as a Chosen attempt.</li>
        </ul>
        <div class="journey-actions">
          ${courseState.readinessAck.includes("challenge-terms")
            ? `<span class="label label-green">TERMS ACKNOWLEDGED</span>`
            : `<button type="button" class="button button-primary" data-action="ack-terms">I understand the terms</button>`}
        </div>
        <p class="journey-desk-hint">Completing the readiness checklist and the availability check completes Chapter 11 from its chapter page.</p>
      </article>
    </div>`;
}

/* ------------------------------------------------------------------ *
 * Shell.                                                              *
 * ------------------------------------------------------------------ */

const JOURNEY_TABS = [
  { id: "course", label: "Course" },
  { id: "ladder", label: "The Ladder" },
  { id: "desk", label: "Attempt Desk" },
  { id: "review", label: "Review Chamber" },
  { id: "observe", label: "Observe & Progress" },
  { id: "readiness", label: "Readiness" }
];

let journeyDeskDifficulty = "hard";

export function renderChosenJourney(deps = {}) {
  const root = document.querySelector("#journey-root");
  if (!root) return;
  if (typeof deps.navigate === "function") journeyNavigate = deps.navigate;
  if (typeof deps.tab === "string" && JOURNEY_TABS.some((tab) => tab.id === deps.tab)) journeyTab = deps.tab;
  if (typeof deps.chapter === "string") activeChapterId = deps.chapter;
  courseState = loadCourseState();
  const summary = journeySummary(courseState);
  const course = courseSummary(courseState);
  const tabs = JOURNEY_TABS.map((tab) => `<button class="dest-tab" type="button" data-action="goto-tab" data-tab="${esc(tab.id)}" aria-pressed="${journeyTab === tab.id}">${esc(tab.label)}</button>`).join("");
  let body = "";
  if (journeyTab === "course") {
    body = `${renderCourseHero(summary, course)}
      ${activeChapterId ? renderChapterView(activeChapterId) : ""}
      <div class="journey-arc-map" aria-label="The five acts and sixteen chapters">${renderArcMap()}</div>`;
  } else if (journeyTab === "ladder") {
    body = `
      <div class="journey-ladder" aria-label="The six gates">${renderLadder()}</div>
      ${renderActiveGatePanel()}
      ${renderEvidenceLog()}`;
  } else if (journeyTab === "desk") {
    body = renderAttemptDesk();
  } else if (journeyTab === "review") {
    body = renderReviewChamber();
  } else if (journeyTab === "observe") {
    body = renderObserveTab();
  } else if (journeyTab === "readiness") {
    body = renderReadinessTab();
  }
  root.innerHTML = `
    <nav class="dest-tabs journey-tabs" aria-label="Chosen Path sections"><span class="dest-tabs-label">THE CHOSEN PATH</span>${tabs}</nav>
    ${body}
    <p class="journey-boundary">${esc("Bot labels describe native Training AI only. Chosen is the highest named bot setting, not a player-rank equivalent. Required gates exit only through attempt-backed clean wins. Course schema v" + CHOSEN_JOURNEY_SCHEMA_VERSION + " (revision " + COURSE_REVISION + ") · all state local.")}</p>
  `;
  bindEvents(root);
}

function status(root, role, message) {
  const node = root.querySelector(`[data-role="${role}"]`);
  if (node) node.textContent = message;
}

function collectForm(root, form) {
  const data = {};
  form.querySelectorAll("[data-action-input]").forEach((input) => { data[input.dataset.actionInput] = input; });
  return data;
}

function bindEvents(root) {
  root.querySelectorAll("[data-action]").forEach((node) => {
    node.addEventListener("click", (event) => {
      const action = node.dataset.action;
      try {
        if (action === "goto-tab") {
          journeyTab = node.dataset.tab;
          if (journeyTab === "desk" && node.dataset.difficulty) journeyDeskDifficulty = node.dataset.difficulty;
          renderChosenJourney();
          return;
        }
        if (action === "open-chapter") {
          activeChapterId = node.dataset.chapter;
          journeyTab = "course";
          renderChosenJourney();
          return;
        }
        if (action === "open-chapter-course") {
          courseState = markChapterOpened(courseState, node.dataset.chapter);
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "complete-chapter") {
          courseState = completeChapter(courseState, node.dataset.chapter);
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "ask-hattori") {
          const chapter = CHAPTER_INDEX[node.dataset.chapter];
          const question = `Explain "${chapter.title}" — ${chapter.coachContext.summary}`;
          window.dispatchEvent(new CustomEvent("forge:coach-course-context", { detail: { chapterId: chapter.id, title: chapter.title, summary: chapter.coachContext.summary, question } }));
          journeyNavigate("ai");
          return;
        }
        if (action === "goto-desk") {
          journeyTab = "desk";
          journeyDeskDifficulty = node.dataset.difficulty ?? journeyDeskDifficulty;
          renderChosenJourney();
          return;
        }
        if (action === "ack-orientation") {
          const legend = root.querySelector('[data-action-input="orient-legend"]')?.value ?? "";
          const mode = root.querySelector('[data-action-input="orient-mode"]')?.value ?? "";
          const focus = (root.querySelector('[data-action-input="orient-focus"]')?.value ?? "").split(/[,;]/).map((row) => row.trim()).filter(Boolean);
          try {
            courseState = setCourseSettings(courseState, { orientationAck: true, primaryLegend: legend, gameMode: mode, focus: focus.length ? focus : ["general clean-win practice"] });
            courseState = completeChapter(courseState, "ch0");
            persist();
            renderChosenJourney();
          } catch (error) {
            status(root, "orientation-status", error.message);
          }
          return;
        }
        if (action === "start-course") {
          courseState = startJourney(courseState, "hard");
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "toggle-step") {
          const summary = journeySummary(courseState);
          if (summary.activeGate) {
            courseState = toggleJourneyStep(courseState, summary.activeGate.id, node.dataset.step);
            persist();
            renderChosenJourney();
          }
          return;
        }
        if (action === "apply-room") {
          const summary = journeySummary(courseState);
          if (summary.activeGate) {
            const gate = describeGate(summary.activeGate.id);
            window.dispatchEvent(new CustomEvent("forge:journey-room-apply", { detail: gate.trainingRoom }));
            journeyNavigate("simulator");
          }
          return;
        }
        if (action === "apply-preset") {
          const summary = journeySummary(courseState);
          if (summary.activeGate) {
            const gate = describeGate(summary.activeGate.id);
            saveTrainingEnvironment(applyEnvironmentPreset(loadTrainingEnvironment(), gate.preset.id));
            journeyNavigate("library");
          }
          return;
        }
        if (action === "check-item") {
          const input = root.querySelector(`[data-action-input="desk-difficulty"]`);
          const difficulty = input?.value ?? journeyDeskDifficulty;
          const open = courseState.attempts.find((attempt) => attempt.botDifficultyId === difficulty && (attempt.attemptState === "draft" || attempt.attemptState === "in_progress"));
          if (!open) { journeyDeskDifficulty = difficulty; renderChosenJourney(); return; }
          const checklist = open.setupChecklist.filter((item) => item.id !== node.dataset.item);
          checklist.push({ id: node.dataset.item, status: node.dataset.status, note: "", verifiedAt: new Date().toISOString() });
          courseState = updateOpenAttempt(courseState, open.attemptId, { setupChecklist: checklist });
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "begin-attempt") {
          const difficulty = root.querySelector('[data-action-input="desk-difficulty"]')?.value ?? "hard";
          const chapterId = root.querySelector('[data-action-input="desk-chapter"]')?.value ?? null;
          const template = SETUP_TEMPLATE.map((item) => {
            const existing = (courseState.attempts.find((attempt) => attempt.botDifficultyId === difficulty && (attempt.attemptState === "draft" || attempt.attemptState === "in_progress")))?.setupChecklist ?? [];
            const prior = existing.find((row) => row.id === item.id);
            return prior ? { id: item.id, status: prior.status, note: prior.note, verifiedAt: prior.verifiedAt } : { id: item.id, status: "unknown", note: "", verifiedAt: null };
          });
          courseState = beginAttempt(courseState, { botDifficultyId: difficulty, chapterId: chapterId || null, setupChecklist: template });
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "abandon-attempt") {
          courseState = abandonAttempt(courseState, node.dataset.attempt, { note: "Abandoned from the Attempt Desk." });
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "save-attempt") {
          const read = (name) => root.querySelector(`[data-action-input="${name}"]`);
          const open = courseState.attempts.find((attempt) => (attempt.attemptState === "draft" || attempt.attemptState === "in_progress") && (attempt.botDifficultyId === (read("desk-difficulty")?.value ?? "")));
          if (!open) { status(root, "desk-status", "No open record — begin one first."); return; }
          const hitsRaw = read("report-hits")?.value?.trim() ?? "";
          const hits = hitsRaw === "" ? null : Number(hitsRaw);
          courseState = completeAttempt(courseState, open.attemptId, {
            result: read("report-result")?.value ?? "unknown",
            hitCount: hits,
            hitCountSource: read("report-source")?.value ?? "unknown",
            durationSeconds: read("report-duration")?.value ? Number(read("report-duration").value) : null,
            note: read("report-note")?.value ?? "",
            selectedAdjustment: read("report-adjustment")?.value ?? "",
            comparable: read("report-comparable")?.value === "yes",
            confidence: read("report-confidence")?.value ?? ""
          });
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "complete-quest") {
          courseState = completeSideQuest(courseState, node.dataset.quest);
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "take-break") {
          courseState = setWellbeing(courseState, { breakTaken: true });
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "toggle-pause") {
          courseState = setWellbeing(courseState, { paused: !courseState.wellbeing.paused });
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "readiness-item") {
          courseState = setReadinessItem(courseState, node.dataset.item, node.dataset.status, { note: "" });
          persist();
          renderChosenJourney();
          return;
        }
        if (action === "ack-terms") {
          courseState = acknowledgeReadiness(courseState, "challenge-terms");
          persist();
          renderChosenJourney();
          return;
        }
      } catch (error) {
        const statusNode = node.closest("form, article, div")?.querySelector("[data-role]");
        if (statusNode) statusNode.textContent = error.message;
      }
    });
  });

  root.querySelectorAll("[data-action-form]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const kind = form.dataset.actionForm;
      const data = collectForm(root, form);
      try {
        if (kind === "gate-exit") {
          const summary = journeySummary(courseState);
          if (!summary.activeGate) throw new Error("No gate is active — start the course first.");
          courseState = exitGate(courseState, { gateId: summary.activeGate.id, note: data["journey-exit-note"]?.value ?? "" });
          persist();
          renderChosenJourney();
        } else if (kind === "debrief") {
          courseState = addDebrief(courseState, {
            attemptId: data["debrief-attempt"]?.value || null,
            kind: data["debrief-kind"]?.value ?? "failed-attempt",
            beforeHit: data["debrief-before"]?.value ?? "",
            observed: data["debrief-observed"]?.value ?? "",
            decided: data["debrief-decided"]?.value ?? "",
            notKnownAtTime: data["debrief-unknown"]?.value ?? "",
            decisionQuality: data["debrief-quality"]?.value ?? "uncertain",
            adjustment: data["debrief-adjustment"]?.value ?? "",
            evidenceQuestion: data["debrief-evidence"]?.value ?? ""
          });
          persist();
          renderChosenJourney();
        } else if (kind === "reflection") {
          courseState = saveReflection(courseState, {
            retainedLesson: data["refl-lesson"]?.value ?? "",
            growthArea: data["refl-growth"]?.value ?? "",
            comparisonNote: data["refl-comparison"]?.value ?? "",
            confidenceSelfRating: data["refl-confidence"]?.value ?? ""
          });
          persist();
          renderChosenJourney();
        } else if (kind === "transfer") {
          courseState = addTransferRecord(courseState, {
            lane: data["transfer-lane"]?.value ?? null,
            matchRef: data["transfer-ref"]?.value ?? "",
            sourceKind: data["transfer-source"]?.value ?? "self-report",
            outcome: data["transfer-outcome"]?.value ?? "insufficient",
            supportingExample: data["transfer-supporting"]?.value ?? "",
            counterExample: data["transfer-counter"]?.value ?? "",
            notEnoughEvidenceNote: data["transfer-insufficient"]?.value ?? "",
            nextObjective: data["transfer-next"]?.value ?? ""
          });
          persist();
          renderChosenJourney();
        } else if (kind === "observation") {
          courseState = addObservationCard(courseState, {
            attemptId: data["obs-attempt"]?.value || null,
            kind: data["obs-kind"]?.value ?? "general",
            situation: data["obs-situation"]?.value ?? "",
            botBehaviour: data["obs-bot"]?.value ?? "",
            playerChoice: data["obs-player"]?.value ?? "",
            outcome: data["obs-outcome"]?.value ?? "",
            factVsInterpretation: data["obs-fact"]?.value ?? "",
            evidenceSource: data["obs-source"]?.value ?? "",
            confidence: data["obs-confidence"]?.value ?? ""
          });
          persist();
          renderChosenJourney();
        } else if (kind === "consistency") {
          courseState = setConsistencyTarget(courseState, {
            targetWins: Number(data["consistency-target"]?.value ?? 3),
            windowAttempts: Number(data["consistency-window"]?.value ?? 5),
            custom: true
          });
          persist();
          renderChosenJourney();
        } else if (kind === "availability") {
          courseState = setChosenAvailability(courseState, data["availability-value"]?.value ?? "unknown", { note: data["availability-note"]?.value ?? "" });
          persist();
          renderChosenJourney();
        }
      } catch (error) {
        status(root, form.dataset.actionForm === "gate-exit" ? "ladder-status" : `${kind === "availability" ? "availability" : kind}-status`, error.message);
      }
    });
    form.addEventListener("change", (event) => {
      const target = event.target;
      if (target?.dataset?.actionInput === "lane-status") {
        try {
          courseState = setSkillLaneStatus(courseState, target.dataset.lane, target.value);
          persist();
        } catch (error) {
          status(root, "obs-status", error.message);
        }
      }
    });
    form.addEventListener("input", (event) => {
      const target = event.target;
      if (target?.dataset?.actionInput === "check-note") {
        // notes are committed with the status click; typing is kept in-field only
      }
      if (target?.dataset?.actionInput === "retest-select" && target.value) {
        try {
          courseState = linkDebriefRetest(courseState, target.dataset.debrief, target.value);
          persist();
          renderChosenJourney();
        } catch (error) {
          status(root, "review-status", error.message);
        }
      }
    });
  });
}
