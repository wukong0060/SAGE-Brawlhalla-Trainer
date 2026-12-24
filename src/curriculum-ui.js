// Curriculum UI (R3) — renders the authored curriculum pack and the
// consolidated player profile. Data-driven only: every row on screen comes
// from the validated pack in src/curriculum.js; nothing here hand-codes
// content. Fail-closed: a pack that fails validation renders an explicit
// error panel instead of a partial page.

import {
  CURRICULUM_FULL_PACK,
  validateCurriculumPack,
  loadCurriculumResults,
  saveCurriculumResults,
  recordAssessmentResult,
  computeDomainProgress,
  computeSubskillProgress,
  subskillAvailability,
  buildCurriculumPlayerProfile,
  proposeNextFocus,
  getSubskill,
  CURRICULUM_BANDS,
} from "./curriculum.js";
import { loadMovementChallengeResults } from "./movement-challenges.js";
import { CURRICULUM_BAND_LABELS } from "./curriculum-labels.js";

let deps = { storage: null, escapeHtml: (v) => String(v), navigate: () => {}, acceptFocus: null, onChanged: () => {} };
let selectedDomainId = null;
let selectedSubskillId = null;
let packCheck = null;

export function initCurriculumUi(customDeps = {}) {
  deps = { ...deps, ...customDeps };
  packCheck = validateCurriculumPack(CURRICULUM_FULL_PACK);
  if (!packCheck.ok) {
    console.error("Curriculum pack failed validation:", packCheck.errors);
  }
}

function bandClass(band) {
  return `band band-${String(band).replace(/[^a-z]/g, "")}`;
}

function results() {
  return loadCurriculumResults(deps.storage);
}

function persistResults(next) {
  const save = saveCurriculumResults(next, deps.storage);
  if (!save.saved) return save.reason ?? "Could not save results.";
  deps.onChanged?.();
  return null;
}

function domainCardsHtml(profile) {
  return profile.domains.map((domain) => `
    <button type="button" class="curriculum-domain-card ${selectedDomainId === domain.id ? "selected" : ""}" data-domain="${domain.id}">
      <span class="domain-letter">${domain.letter}</span>
      <span class="domain-body"><strong>${deps.escapeHtml(domain.title)}</strong>
        <small>${domain.registerRange} · ${domain.sampleCoverage.assessed}/${domain.sampleCoverage.subskills} assessed · ${domain.sampleCoverage.attempts} attempts</small>
      </span>
      <span class="${bandClass(domain.band)}">${CURRICULUM_BAND_LABELS[domain.band] ?? domain.band}</span>
    </button>`).join("");
}

function subskillRowsHtml(domain) {
  return domain.subskills.map((row) => {
    const locked = row.available === false;
    return `
      <button type="button" class="curriculum-subskill-row ${selectedSubskillId === row.id ? "selected" : ""}" data-subskill="${row.id}" ${locked ? "disabled data-locked=\"1\"" : ""}>
        <span class="subskill-status">${locked ? "🔒" : row.attempts ? "●" : "○"}</span>
        <span class="subskill-body"><strong>${deps.escapeHtml(row.title)}</strong>
          <small>${deps.escapeHtml(row.registerId)} · ${locked ? deps.escapeHtml(row.reason) : `${row.attempts} attempt${row.attempts === 1 ? "" : "s"}`}</small>
        </span>
        <span class="${bandClass(row.band)}">${CURRICULUM_BAND_LABELS[row.band] ?? row.band}</span>
      </button>`;
  }).join("");
}

function assessmentFormHtml(subskill) {
  const assessment = subskill.assessment;
  const acknowledge = `
    <label class="curriculum-ack"><input type="checkbox" data-role="boundary-ack" required>
      <span>${deps.escapeHtml(assessment.boundaryNote ?? "I understand this record's honest boundary.")}</span></label>`;
  if (assessment.type === "knowledge-check") {
    const questions = assessment.questions.map((question, qi) => `
      <fieldset class="curriculum-question" data-question="${question.id}">
        <legend>${qi + 1}. ${deps.escapeHtml(question.prompt)}</legend>
        ${question.options.map((option, oi) => `
          <label class="curriculum-option"><input type="radio" name="${question.id}" value="${oi}" required>
          <span>${deps.escapeHtml(option)}</span></label>`).join("")}
        <p class="curriculum-explanation" hidden data-explanation="${question.id}">${deps.escapeHtml(question.explanation)}</p>
      </fieldset>`).join("");
    return `<form data-form="knowledge-check">${questions}${acknowledge}
      <button class="button button-primary" type="submit">Submit answers</button></form>`;
  }
  if (assessment.type === "training-checklist") {
    const steps = assessment.checklist.map((step) => `
      <label class="curriculum-option"><input type="checkbox" data-checklist-step="${step.id}">
      <span>${deps.escapeHtml(step.step)}</span></label>`).join("");
    return `<form data-form="training-checklist">${steps}${acknowledge}
      <button class="button button-primary" type="submit">Confirm checklist</button></form>`;
  }
  if (assessment.type === "simulator-assessment") {
    const runs = loadMovementChallengeResults(deps.storage)
      .filter((entry) => entry.challengeId === assessment.challengeRef);
    if (!runs.length) {
      return `<div class="development-empty">No completed Forge simulator runs stored for this challenge yet. Complete it in the Movement simulator first — this assessment only consumes runs you actually recorded.</div>`;
    }
    const options = runs.map((run, index) => `
      <option value="${index}">${deps.escapeHtml(run.challengeLabel)} · ${Number(run.elapsedSeconds ?? 0).toFixed(2)}s · ${deps.escapeHtml(run.executionGrade ?? "grade n/a")} · ${(run.physicsSignature ?? "").slice(0, 40)}</option>`).join("");
    return `<form data-form="simulator-assessment">
      <label class="curriculum-run-select">Stored Forge simulator run<select data-role="run-select" required>${options}</select></label>
      <p class="subtle-note">Runs are Forge approximation results and carry the physics/model signature of the profile used.</p>
      ${acknowledge}<button class="button button-primary" type="submit">Record assessment</button></form>`;
  }
  if (assessment.type === "video-review") {
    return `<form data-form="video-review">
      <p class="subtle-note">${deps.escapeHtml(assessment.captureGuide)}</p>
      <label class="curriculum-review-field">Video source label<input type="text" data-role="vod-ref" maxlength="200" placeholder="e.g. Twitch VOD 2026-11-01 — ranked set vs b3ast_mode" required></label>
      <label class="curriculum-review-field">Visible-state observations<textarea data-role="vod-observations" rows="4" maxlength="600" placeholder="I saw … (stock counts, stage distance, dodge animations, HUD colour bands). Mark inferences as hypotheses." required></textarea></label>
      <label class="curriculum-ack"><input type="checkbox" data-role="vod-complete" required><span>I watched this video and graded it myself — these observations are mine, not an automated analysis.</span></label>
      ${acknowledge}<button class="button button-primary" type="submit">Record video review</button></form>`;
  }
  if (assessment.type === "match-transfer-review") {
    return `<form data-form="match-transfer-review">
      <label class="curriculum-review-field">Practice intention<input type="text" data-role="transfer-intention" maxlength="200" placeholder="e.g. dash-jump on every approach read" required></label>
      <label class="curriculum-review-field">Later matches played<input type="number" data-role="transfer-match-count" min="1" max="50" step="1" placeholder="1–50" required></label>
      <fieldset class="curriculum-question"><legend>Was the intention consciously applied?</legend>
        <label class="curriculum-option"><input type="radio" name="transfer-applied" value="yes" required><span>Yes — I applied it on purpose</span></label>
        <label class="curriculum-option"><input type="radio" name="transfer-applied" value="no" required><span>No — it did not carry into these matches</span></label>
      </fieldset>
      <label class="curriculum-review-field">What actually happened<textarea data-role="transfer-evidence" rows="4" maxlength="400" placeholder="What happened in those matches — wins, losses, moments the intention helped or was missed." required></textarea></label>
      <p class="subtle-note">Stored as a self-report and printed as one — the workspace cannot verify in-game behaviour.</p>
      ${acknowledge}<button class="button button-primary" type="submit">Record transfer review</button></form>`;
  }
  // replay-review
  return `<form data-form="replay-review">
    <label class="curriculum-review-field">Structured review note<textarea data-role="review-fields" rows="4" maxlength="600" placeholder="What do the recorded samples/markers/annotations show? What stays unknown?" required></textarea></label>
    <label class="curriculum-ack"><input type="checkbox" data-role="review-complete" required><span>I completed the structured review described above.</span></label>
    ${acknowledge}<button class="button button-primary" type="submit">Record review</button></form>`;
}

function subskillDetailHtml(subskill, pack) {
  const progress = computeSubskillProgress(results(), subskill.id);
  const availability = subskillAvailability(pack, results(), subskill.id);
  const assessment = subskill.assessment;
  return `
    <div class="curriculum-detail-head">
      <div><div class="eyebrow">SUBSKILL · ${deps.escapeHtml(subskill.registerId)}</div><h3>${deps.escapeHtml(subskill.title)}</h3></div>
      <span class="${bandClass(progress.band)}">${CURRICULUM_BAND_LABELS[progress.band] ?? progress.band}</span>
    </div>
    <p class="curriculum-method">${deps.escapeHtml(progress.method)}</p>
    <div class="curriculum-objectives">
      <h4>Learning objectives</h4>
      <ul>${subskill.objectives.map((objective) => `<li>${deps.escapeHtml(objective.text)}</li>`).join("")}</ul>
    </div>
    ${subskill.lessons.map((lesson) => `
      <article class="curriculum-lesson">
        <div class="curriculum-lesson-head"><h4>${deps.escapeHtml(lesson.title)}</h4><span class="subtle-note">${lesson.minutes} min · ${deps.escapeHtml(lesson.source.kind)} · checked ${deps.escapeHtml(lesson.source.checked)}</span></div>
        <p>${deps.escapeHtml(lesson.body)}</p>
        <a class="curriculum-source" href="${deps.escapeHtml(lesson.source.url)}" target="_blank" rel="noreferrer noopener">Source: ${deps.escapeHtml(lesson.source.title)}</a>
      </article>`).join("")}
    <div class="curriculum-practice">
      <h4>Practice</h4>
      ${subskill.practice.map((item) => `
        <div class="curriculum-practice-item">
          <div><strong>${deps.escapeHtml(item.title)}</strong><small>${deps.escapeHtml(item.kind)} · ${deps.escapeHtml(item.dose ?? "at your pace")}</small><p>${deps.escapeHtml(item.detail)}</p></div>
          ${item.view && !availability.available ? "" : item.view ? `<button type="button" class="button button-quiet" data-open-practice="${item.view}">Open workspace →</button>` : ""}
        </div>`).join("")}
    </div>
    <div class="curriculum-assessment">
      <div class="curriculum-assessment-head"><h4>Assessment · ${deps.escapeHtml(assessment.type)}</h4><span class="subtle-note">${deps.escapeHtml(assessment.passRule)}</span></div>
      <ul class="curriculum-rubric">${assessment.rubric.map((criterion) => `<li><span>${Math.round(criterion.weight * 100)}%</span> ${deps.escapeHtml(criterion.criterion)}</li>`).join("")}</ul>
      ${assessmentFormHtml(subskill)}
      <p class="curriculum-status" data-role="assessment-status" aria-live="polite"></p>
    </div>`;
}

export function renderCurriculumPage() {
  const root = document.querySelector("#curriculum-root");
  if (!root) return;
  if (packCheck && !packCheck.ok) {
    root.innerHTML = `<div class="development-empty"><strong>Curriculum pack failed validation.</strong><br>${deps.escapeHtml(packCheck.errors.join("<br>"))}</div>`;
    return;
  }
  const profile = buildCurriculumPlayerProfile({ results: results(), focusStore: readFocusStore(), pack: CURRICULUM_FULL_PACK });
  if (!selectedDomainId) selectedDomainId = profile.domains[0]?.id ?? null;
  const domain = profile.domains.find((entry) => entry.id === selectedDomainId) ?? profile.domains[0];
  if (!selectedSubskillId && domain) {
    const first = domain.subskills.find((row) => row.available) ?? domain.subskills[0];
    selectedSubskillId = first?.id ?? null;
  }
  if (selectedSubskillId && domain && !domain.subskills.some((row) => row.id === selectedSubskillId)) {
    selectedSubskillId = domain.subskills[0]?.id ?? null;
  }
  const subskill = getSubskill(CURRICULUM_FULL_PACK, selectedSubskillId);

  root.innerHTML = `
    <div class="section-heading"><div><div class="eyebrow">R3 CURRICULUM ENGINE</div><h2>Curriculum &amp; mastery</h2></div>
      <span class="subtle-note">Authored domains A–L (12) — validated full pack ${CURRICULUM_FULL_PACK.version}, rendered data-driven</span></div>
    <div class="curriculum-grid">
      <div class="curriculum-left">
        <div class="curriculum-domains">${domainCardsHtml(profile)}</div>
        <div class="curriculum-subskills" id="curriculum-subskills">${domain ? subskillRowsHtml(domain) : ""}</div>
      </div>
      <div class="curriculum-right" id="curriculum-detail">
        ${subskill ? subskillDetailHtml(subskill, CURRICULUM_FULL_PACK) : `<div class="development-empty">Select a subskill to see its lesson, practice and assessment.</div>`}
      </div>
    </div>`;

  root.querySelectorAll("[data-domain]").forEach((node) => node.addEventListener("click", () => {
    selectedDomainId = node.dataset.domain;
    selectedSubskillId = null;
    renderCurriculumPage();
  }));
  root.querySelectorAll("[data-subskill]").forEach((node) => node.addEventListener("click", () => {
    selectedSubskillId = node.dataset.subskill;
    renderCurriculumPage();
  }));
  root.querySelectorAll("[data-open-practice]").forEach((node) => node.addEventListener("click", () => {
    deps.navigate(node.dataset.openPractice);
  }));
  bindAssessmentForms(root, subskill);
}

function bindAssessmentForms(root, subskill) {
  if (!subskill) return;
  const assessment = subskill.assessment;
  const say = (message) => {
    const node = root.querySelector('[data-role="assessment-status"]');
    if (node) node.textContent = message;
  };

  const form = root.querySelector("[data-form]");
  if (!form) return;

  if (assessment.type === "knowledge-check") {
    form.querySelectorAll("fieldset").forEach((fieldset) => {
      fieldset.querySelectorAll("input[type=radio]").forEach((radio) => radio.addEventListener("change", () => {
        const explanation = fieldset.querySelector("[data-explanation]");
        if (explanation) explanation.hidden = false;
      }));
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const ack = form.querySelector('[data-role="boundary-ack"]');
      let correct = 0;
      for (const question of assessment.questions) {
        const chosen = form.querySelector(`input[name="${question.id}"]:checked`);
        if (!chosen) { say("Answer every question first."); return; }
        if (Number(chosen.value) === question.correctIndex) correct += 1;
      }
      if (!ack?.checked) { say("Please acknowledge the honest boundary note first."); return; }
      const outcome = recordAssessmentResult(results(), {
        subskillId: subskill.id, assessmentId: assessment.id, type: "knowledge-check",
        questionCount: assessment.questions.length, correctCount: correct, boundariesAcknowledged: true,
      }, new Date());
      if (!outcome.ok) { say(`Not recorded: ${outcome.errors.join("; ")}`); return; }
      const saveError = persistResults(outcome.results);
      if (saveError) { say(`Saved in this session only — storage refused the write: ${saveError}`); return; }
      renderCurriculumPage();
      say(`Recorded: ${correct}/${assessment.questions.length} correct · band "${outcome.value.band}". Rerun later to sample again — a band is built from attempts, not from one score.`);
    });
  }

  if (assessment.type === "training-checklist") {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const ack = form.querySelector('[data-role="boundary-ack"]');
      const confirmed = form.querySelectorAll("[data-checklist-step]:checked").length;
      if (!ack?.checked) { say("Please acknowledge the honest boundary note first."); return; }
      const outcome = recordAssessmentResult(results(), {
        subskillId: subskill.id, assessmentId: assessment.id, type: "training-checklist",
        checklistTotal: assessment.checklist.length, checklistConfirmed: confirmed, boundariesAcknowledged: true,
      }, new Date());
      if (!outcome.ok) { say(`Not recorded: ${outcome.errors.join("; ")}`); return; }
      const saveError = persistResults(outcome.results);
      if (saveError) { say(`Saved in this session only — storage refused the write: ${saveError}`); return; }
      renderCurriculumPage();
      say(confirmed === assessment.checklist.length
        ? "Recorded: all steps confirmed · band \"consistent\" for this attempt."
        : `Recorded: ${confirmed}/${assessment.checklist.length} steps confirmed · band "emerging" for this attempt.`);
    });
  }

  if (assessment.type === "simulator-assessment") {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const ack = form.querySelector('[data-role="boundary-ack"]');
      const select = form.querySelector('[data-role="run-select"]');
      const runs = loadMovementChallengeResults(deps.storage).filter((entry) => entry.challengeId === assessment.challengeRef);
      const run = runs[Number(select?.value ?? -1)];
      if (!run) { say("Select a stored run."); return; }
      if (!ack?.checked) { say("Please acknowledge the Forge-approximation boundary first."); return; }
      const outcome = recordAssessmentResult(results(), {
        subskillId: subskill.id, assessmentId: assessment.id, type: "simulator-assessment",
        attemptRef: { challengeId: run.challengeId, complete: true, elapsedSeconds: run.elapsedSeconds, physicsSignature: run.physicsSignature, executionGrade: run.executionGrade },
        boundariesAcknowledged: true,
      }, new Date());
      if (!outcome.ok) { say(`Not recorded: ${outcome.errors.join("; ")}`); return; }
      const saveError = persistResults(outcome.results);
      if (saveError) { say(`Saved in this session only — storage refused the write: ${saveError}`); return; }
      renderCurriculumPage();
      say("Recorded: stored Forge simulator run cited with its model signature · band \"consistent\" for this attempt (Forge approximation, not game telemetry).");
    });
  }

  if (assessment.type === "video-review") {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const ack = form.querySelector('[data-role="boundary-ack"]');
      const completed = form.querySelector('[data-role="vod-complete"]');
      const vodRef = form.querySelector('[data-role="vod-ref"]');
      const observations = form.querySelector('[data-role="vod-observations"]');
      if (!completed?.checked) { say("Confirm you watched and graded the video yourself."); return; }
      if (!ack?.checked) { say("Please acknowledge the human-graded boundary first."); return; }
      const outcome = recordAssessmentResult(results(), {
        subskillId: subskill.id, assessmentId: assessment.id, type: "video-review",
        completed: true, vodRef: vodRef?.value ?? "", observations: observations?.value ?? "", boundariesAcknowledged: true,
      }, new Date());
      if (!outcome.ok) { say(`Not recorded: ${outcome.errors.join("; ")}`); return; }
      const saveError = persistResults(outcome.results);
      if (saveError) { say(`Saved in this session only — storage refused the write: ${saveError}`); return; }
      renderCurriculumPage();
      say("Recorded · band \"developing\" for this sample. Video reviews are interpretive — three completed reviews earn \"consistent\"; one is an incident, not a habit.");
    });
  }

  if (assessment.type === "match-transfer-review") {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const ack = form.querySelector('[data-role="boundary-ack"]');
      const intention = form.querySelector('[data-role="transfer-intention"]');
      const matchCount = form.querySelector('[data-role="transfer-match-count"]');
      const evidence = form.querySelector('[data-role="transfer-evidence"]');
      const applied = form.querySelector('input[name="transfer-applied"]:checked');
      if (!applied) { say("Answer the applied / not-applied question first."); return; }
      if (!ack?.checked) { say("Please acknowledge the self-report boundary first."); return; }
      const outcome = recordAssessmentResult(results(), {
        subskillId: subskill.id, assessmentId: assessment.id, type: "match-transfer-review",
        completed: true, intention: intention?.value ?? "", matchCount: Number(matchCount?.value ?? 0),
        applied: applied.value === "yes", evidenceNote: evidence?.value ?? "", boundariesAcknowledged: true,
      }, new Date());
      if (!outcome.ok) { say(`Not recorded: ${outcome.errors.join("; ")}`); return; }
      const saveError = persistResults(outcome.results);
      if (saveError) { say(`Saved in this session only — storage refused the write: ${saveError}`); return; }
      renderCurriculumPage();
      say(applied.value === "yes"
        ? "Recorded as self-report · applied — band \"consistent\" for this attempt. The record stays labelled self-reported."
        : "Recorded as self-report · not applied — band \"emerging\" for this attempt. Honest negatives are data; keep the intention active.");
    });
  }

  if (assessment.type === "replay-review") {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const ack = form.querySelector('[data-role="boundary-ack"]');
      const completed = form.querySelector('[data-role="review-complete"]');
      const fields = form.querySelector('[data-role="review-fields"]');
      if (!completed?.checked) { say("Confirm you completed the structured review."); return; }
      if (!ack?.checked) { say("Please acknowledge the input-state boundary first."); return; }
      const outcome = recordAssessmentResult(results(), {
        subskillId: subskill.id, assessmentId: assessment.id, type: "replay-review",
        completed: true, reviewFields: fields?.value ?? "", boundariesAcknowledged: true,
      }, new Date());
      if (!outcome.ok) { say(`Not recorded: ${outcome.errors.join("; ")}`); return; }
      const saveError = persistResults(outcome.results);
      if (saveError) { say(`Saved in this session only — storage refused the write: ${saveError}`); return; }
      renderCurriculumPage();
      say("Recorded · band \"developing\" for this sample. Three completed reviews of this subskill earn \"consistent\" — one review is an incident, not a habit.");
    });
  }
}

function readFocusStore() {
  try {
    return JSON.parse(deps.storage?.getItem("forge.focus-store.v1") ?? "null");
  } catch {
    return null;
  }
}

function recentResultsHtml(results) {
  const rows = results.slice(-8).reverse();
  if (!rows.length) return `<div class="development-empty">No curriculum assessments recorded yet. Complete any subskill assessment to start the record.</div>`;
  return rows.map((entry) => `
    <div class="curriculum-result-row">
      <span class="${bandClass(entry.band)}">${CURRICULUM_BAND_LABELS[entry.band] ?? entry.band}</span>
      <span class="result-body"><strong>${deps.escapeHtml(getSubskill(CURRICULUM_FULL_PACK, entry.subskillId)?.title ?? entry.subskillId)}</strong>
        <small>${deps.escapeHtml(entry.assessmentId)} · ${deps.escapeHtml(String(entry.recordedAt).slice(0, 19).replace("T", " "))}</small></span>
    </div>`).join("");
}

export function renderPlayerProfilePage() {
  const root = document.querySelector("#profile-root");
  if (!root) return;
  const resultsAll = results();
  const profile = buildCurriculumPlayerProfile({ results: resultsAll, focusStore: readFocusStore(), pack: CURRICULUM_FULL_PACK });
  const proposal = proposeNextFocus({ results: resultsAll, pack: CURRICULUM_FULL_PACK });
  const activeFocus = profile.activeFocus;

  const proposalHtml = proposal ? `
    <div class="curriculum-proposal">
      <div class="curriculum-proposal-head"><h4>Suggested next focus (rule-based, from your curriculum record)</h4><span class="label label-orange">RULE</span></div>
      <p><strong>${deps.escapeHtml(proposal.rationale)}</strong></p>
      <dl class="curriculum-contract">
        <dt>Observation</dt><dd>${deps.escapeHtml(proposal.recommendation.observation)}</dd>
        <dt>Interpretation</dt><dd>${deps.escapeHtml(proposal.recommendation.interpretation)}</dd>
        <dt>Evidence</dt><dd>${proposal.recommendation.evidence.length ? proposal.recommendation.evidence.map((item) => deps.escapeHtml(`${item.id} (${item.kind})`)).join(", ") : "General lesson — no local evidence cited"}</dd>
        <dt>Confidence</dt><dd>${deps.escapeHtml(proposal.recommendation.confidence)}</dd>
        <dt>Success criterion</dt><dd>${deps.escapeHtml(proposal.recommendation.successCriterion)}</dd>
        <dt>Review trigger</dt><dd>${deps.escapeHtml(proposal.recommendation.reviewTrigger.kind)}${proposal.recommendation.reviewTrigger.value ? ` · ${deps.escapeHtml(String(proposal.recommendation.reviewTrigger.value))}` : ""}</dd>
      </dl>
      <button type="button" class="button button-primary" data-role="accept-proposal" ${activeFocus ? "disabled" : ""}>${activeFocus ? "A focus is already active — review it first" : "Accept as active focus"}</button>
      <p class="curriculum-status" data-role="proposal-status" aria-live="polite"></p>
    </div>` : `
    <div class="development-empty">Nothing to propose: every available subskill already sits at "consistent" or better, or prerequisites still lock the candidates. Keep sampling assessments.</div>`;

  root.innerHTML = `
    <div class="section-heading"><div><div class="eyebrow">CONSOLIDATED PLAYER PROFILE</div><h2>Player profile</h2></div>
      <span class="subtle-note">Bands with printed calculation methods · no overall numeric rating, by design</span></div>
    <div class="profile-totals">
      <article class="stat-card"><div class="stat-top"><span>AUTHORED DOMAINS</span></div><strong>${profile.totals.domains}</strong><div class="stat-foot">A · B · I of the register's foundation map</div></article>
      <article class="stat-card"><div class="stat-top"><span>SUBSKILLS ASSESSED</span></div><strong>${profile.totals.assessed}/${profile.totals.subskills}</strong><div class="stat-foot">${profile.totals.attempts} total attempts recorded</div></article>
      <article class="stat-card"><div class="stat-top"><span>TRANSFER-READY</span></div><strong>${profile.domains.reduce((sum, domain) => sum + domain.transferReady, 0)}</strong><div class="stat-foot">Last 3 attempts at "developing" or better</div></article>
      <article class="stat-card"><div class="stat-top"><span>ACTIVE FOCUS</span></div><strong>${activeFocus ? "SET" : "NONE"}</strong><div class="stat-foot">${activeFocus ? deps.escapeHtml(activeFocus.statement ?? "") : "Accept a proposal to start the loop"}</div></article>
    </div>
    <p class="curriculum-method profile-method">${deps.escapeHtml(profile.methodNote)}</p>
    ${proposalHtml}
    <div class="curriculum-profile-domains">
      ${profile.domains.map((domain) => `
        <article class="panel curriculum-profile-domain">
          <div class="curriculum-domain-head"><div><span class="domain-letter">${domain.letter}</span><h3>${deps.escapeHtml(domain.title)}</h3></div>
            <span class="${bandClass(domain.band)}">${CURRICULUM_BAND_LABELS[domain.band] ?? domain.band}</span></div>
          <p class="curriculum-method">${deps.escapeHtml(domain.calculation)} · Sample coverage: ${domain.sampleCoverage.assessed}/${domain.sampleCoverage.subskills} subskills, ${domain.sampleCoverage.attempts} attempts.</p>
          ${subskillRowsHtml({ subskills: domain.subskills })}
        </article>`).join("")}
    </div>
    <article class="panel curriculum-recent">
      <div class="curriculum-domain-head"><h3>Recent curriculum results</h3><span class="subtle-note">Append-only local record · forge.curriculum-results.v1</span></div>
      ${recentResultsHtml(resultsAll)}
    </article>`;

  root.querySelectorAll("[data-subskill]").forEach((node) => node.addEventListener("click", () => {
    const sid = node.dataset.subskill;
    const domain = profile.domains.find((entry) => entry.subskills.some((row) => row.id === sid));
    if (domain) { selectedDomainId = domain.id; selectedSubskillId = sid; }
    deps.navigate("curriculum");
  }));

  const acceptButton = root.querySelector("[data-role=accept-proposal]");
  acceptButton?.addEventListener("click", () => {
    try {
      deps.acceptFocus?.(proposal.recommendation);
      renderPlayerProfilePage();
      const node = root.querySelector("[data-role=proposal-status]");
      if (node) node.textContent = "Focus accepted — the Training Director's review gate now tracks it.";
    } catch (error) {
      const node = root.querySelector("[data-role=proposal-status]");
      if (node) node.textContent = `Could not accept focus: ${error.message}`;
    }
  });
}

export { CURRICULUM_BANDS };
