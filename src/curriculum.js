// Curriculum engine (R3) — validated curriculum packs, assessment rubrics,
// progression links and the consolidated player profile.
//
// Design contracts honoured here (Master Product Spec §3, §10, §11 + R3 exit
// criteria):
//   - Progress hierarchy Foundation → Subskill → Objective → Lesson → Practice
//     → Session → Evidence/review → Assessment → Next objective.
//   - Assessment types stay distinct (knowledge check, simulator assessment,
//     training checklist, replay review, video review, match-transfer review).
//     v9.1.0 closes the authored-rubric gap: video review and match-transfer
//     review now have authored rubrics, validators and UI forms, each with an
//     honest boundary note (video review is human-graded — automated video
//     understanding is never claimed; match-transfer records are self-reported).
//   - Progress is expressed as domain-specific bands with the calculation
//     method and sample coverage shown; there is deliberately no single
//     numeric skill rating (false precision is a spec violation).
//   - One review sample is an incident, not a habit: a replay-review result
//     can never exceed "developing" on its own; "consistent" needs three
//     completed samples of the same subskill.
//   - Simulator assessments only consume real stored Forge simulator results
//     and always carry the Forge model signature; they are labelled
//     approximations, never game telemetry.
//   - The pack is frame-data-free and damage-free. Lessons may describe
//     documented boundaries; rubric criteria, objectives and practice goals
//     may not contain frame/damage/combo-truth claims at all.
//   - The recommendation bridge emits forge.recommendation.v1 and
//     self-validates; invalid proposals throw (fail-closed).

import { FOUNDATION_IDS, RECOMMENDATION_SCHEMA, validateRecommendation } from "./contracts.js";
import { MOVEMENT_CHALLENGES } from "./movement-challenges.js";
import { CURRICULUM_PACKS_CL } from "./data/curriculum-packs-cl.js";

export const CURRICULUM_SCHEMA = "forge.curriculum.v1";
export const CURRICULUM_PACK_VERSION = "1.1.0";
export const CURRICULUM_RESULT_SCHEMA = "forge.curriculum-result.v1";
export const PLAYER_PROFILE_SCHEMA = "forge.player-profile.v1";
export const CURRICULUM_RESULTS_STORAGE_KEY = "forge.curriculum-results.v1";
export const CURRICULUM_RESULTS_CAP = 500;

export const CURRICULUM_ASSESSMENT_TYPES = Object.freeze([
  "knowledge-check",
  "training-checklist",
  "simulator-assessment",
  "replay-review",
  "video-review",
  "match-transfer-review",
]);

// Interpretive observation samples: a single completed review is an incident,
// not a habit, so the band caps at 'developing' (three earn 'consistent') and
// review-only progress never reaches 'transfer-ready'. Match-transfer reviews
// are deliberately NOT in this class: they are the workspace's real-match
// transfer observation (Master Spec §11.2 type 6) — self-reported, printed as
// such, but they observe the actual transfer event.
export const CURRICULUM_REVIEW_TYPES = Object.freeze(["replay-review", "video-review"]);

export const CURRICULUM_BANDS = Object.freeze([
  "not-started",
  "emerging",
  "developing",
  "consistent",
  "transfer-ready",
]);

export const CURRICULUM_SOURCE_KINDS = Object.freeze([
  "Official patch notes",
  "Official Brawlhalla API",
  "Community-maintained wiki",
  "User-authored (hypothesis)",
]);

export const CURRICULUM_PRACTICE_KINDS = Object.freeze([
  "simulator-challenge",
  "training-checklist",
  "replay-review",
  "video-review",
  "match-transfer-review",
  "scenario-lab",
  "codex-reading",
  "native-training",
]);

// Views a practice item may deep-link to. Anything else is a wiring bug.
// R4 additions: the Weapon Lab, Daily Dojo and Live Companion are real
// destinations in the R4 React workspace.
export const CURRICULUM_PRACTICE_VIEWS = Object.freeze([
  "simulator", "scenario", "library", "pro", "watch", "replays", "codex", "knowledge", "notebook", "competitive",
  "weapon-lab", "daily-dojo", "live-companion", "profile",
]);

const BANNED_CLAIM_PATTERN = /\b(\d{1,2}\s*(?:frames?|dmg|damage)|startup\s*\d|true\s*combo\s*into\s*\d|reaction\s*time\s*of\s*\d|kill\s*confirm\s*at\s*\d)/i;
// Claim language that input-only replay data can never support. Applied to
// rubric criteria, objectives, practice goals and success criteria — lesson
// bodies are exempt because they must be able to state the boundary itself.
const REPLAY_OVERCLAIM_PATTERN = /\b(count\s+of\s+)?(attack\s+hits?|confirmed?\s+(?:hits?|damage)|hit\s*confirms?\b|player\s+positions?\s+(?:at|during)|opponent\s+positions?\s+(?:at|during))/i;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CHALLENGE_IDS = new Set(MOVEMENT_CHALLENGES.map((challenge) => challenge.id));

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, max = 600) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}

function bandIndex(band) {
  return CURRICULUM_BANDS.indexOf(band);
}

// ---------------------------------------------------------------------------
// Pack validator — fail-closed. The UI renders exclusively from validated
// packs, so every structural defect here is a shipped defect.
// ---------------------------------------------------------------------------

export function validateCurriculumPack(pack) {
  const errors = [];
  const seenIds = new Set();
  const subskillIds = new Set();

  const claim = (id, text, field) => {
    if (BANNED_CLAIM_PATTERN.test(text)) errors.push(`${id}: ${field} contains a frame/damage/combo-truth claim (banned by the Codex evidence bar)`);
    if (REPLAY_OVERCLAIM_PATTERN.test(text)) errors.push(`${id}: ${field} claims information input-only replay data cannot provide`);
  };

  if (!isRecord(pack)) return { ok: false, errors: ["curriculum pack must be an object"] };
  if (pack.schema !== CURRICULUM_SCHEMA) errors.push(`pack.schema must be "${CURRICULUM_SCHEMA}"`);
  if (!/^\d+\.\d+\.\d+$/.test(String(pack.version ?? ""))) errors.push("pack.version must be semver");
  if (!ISO_DATE.test(String(pack.generated ?? ""))) errors.push("pack.generated must be an YYYY-MM-DD date");
  if (!Array.isArray(pack.boundaries) || pack.boundaries.length < 2) errors.push("pack.boundaries must list at least the replay and simulator boundaries");
  if (!Array.isArray(pack.domains) || pack.domains.length < 1) errors.push("pack.domains must be a non-empty array");

  for (const boundary of Array.isArray(pack.boundaries) ? pack.boundaries : []) {
    if (!cleanText(boundary, 300)) errors.push("pack.boundaries entries must be non-empty strings");
  }

  const domains = Array.isArray(pack.domains) ? pack.domains : [];
  for (const domain of domains) {
    if (!isRecord(domain)) { errors.push("domain must be an object"); continue; }
    const domainId = cleanText(domain.id, 100);
    if (!domainId) errors.push("domain.id is required");
    if (seenIds.has(domainId)) errors.push(`duplicate domain id "${domainId}"`);
    seenIds.add(domainId);
    if (!FOUNDATION_IDS.includes(domain.foundationId)) errors.push(`${domainId}: domain.foundationId must be one of ${FOUNDATION_IDS.join(", ")}`);
    if (!cleanText(domain.title, 120)) errors.push(`${domainId}: domain.title is required`);
    if (!cleanText(domain.registerRange, 60)) errors.push(`${domainId}: domain.registerRange documents the covered register rows`);
    if (!Array.isArray(domain.subskills) || domain.subskills.length < 1) errors.push(`${domainId}: domain.subskills must be a non-empty array`);

    for (const subskill of Array.isArray(domain.subskills) ? domain.subskills : []) {
      if (!isRecord(subskill)) { errors.push(`${domainId}: subskill must be an object`); continue; }
      const sid = cleanText(subskill.id, 100);
      if (!sid) { errors.push(`${domainId}: subskill.id is required`); continue; }
      if (seenIds.has(sid)) errors.push(`duplicate id "${sid}"`);
      seenIds.add(sid);
      subskillIds.add(sid);
      if (!/^FND-\d{3}$/.test(String(subskill.registerId ?? ""))) errors.push(`${sid}: registerId must be an FND-xxx register row`);
      if (!FOUNDATION_IDS.includes(subskill.foundationId)) errors.push(`${sid}: foundationId must be one of ${FOUNDATION_IDS.join(", ")}`);
      if (subskill.foundationId !== domain.foundationId) errors.push(`${sid}: foundationId must match its domain`);
      if (!cleanText(subskill.title, 120)) errors.push(`${sid}: title is required`);

      const objectives = Array.isArray(subskill.objectives) ? subskill.objectives : [];
      if (objectives.length < 1) errors.push(`${sid}: at least one objective is required`);
      for (const objective of objectives) {
        const oid = cleanText(objective?.id, 100);
        if (!oid || seenIds.has(oid)) errors.push(`${sid}: objective ids must exist and be unique`);
        if (oid) seenIds.add(oid);
        const text = cleanText(objective?.text, 300);
        if (!text) errors.push(`${oid || sid}: objective text is required`);
        else claim(oid || sid, text, "objective");
      }

      const lessons = Array.isArray(subskill.lessons) ? subskill.lessons : [];
      if (lessons.length < 1) errors.push(`${sid}: at least one sourced lesson is required`);
      for (const lesson of lessons) {
        const lid = cleanText(lesson?.id, 100);
        if (!lid || seenIds.has(lid)) errors.push(`${sid}: lesson ids must exist and be unique`);
        if (lid) seenIds.add(lid);
        if (!cleanText(lesson?.title, 160)) errors.push(`${lid || sid}: lesson title is required`);
        if (!cleanText(lesson?.body, 1200)) errors.push(`${lid || sid}: lesson body is required`);
        if (!Number.isFinite(lesson?.minutes) || lesson.minutes < 1 || lesson.minutes > 45) errors.push(`${lid || sid}: lesson.minutes must be 1–45`);
        const source = lesson?.source;
        if (!isRecord(source) || !CURRICULUM_SOURCE_KINDS.includes(source.kind)) {
          errors.push(`${lid || sid}: lesson source.kind must be one of ${CURRICULUM_SOURCE_KINDS.join(", ")}`);
        }
        if (!isRecord(source) || !cleanText(source.title, 200)) errors.push(`${lid || sid}: lesson source.title is required`);
        if (!isRecord(source) || !ISO_DATE.test(String(source.checked ?? ""))) errors.push(`${lid || sid}: lesson source.checked must be YYYY-MM-DD`);
      }

      const practice = Array.isArray(subskill.practice) ? subskill.practice : [];
      if (practice.length < 1) errors.push(`${sid}: at least one practice item is required`);
      for (const item of practice) {
        const pid = cleanText(item?.id, 100);
        if (!pid || seenIds.has(pid)) errors.push(`${sid}: practice ids must exist and be unique`);
        if (pid) seenIds.add(pid);
        if (!CURRICULUM_PRACTICE_KINDS.includes(item?.kind)) errors.push(`${pid || sid}: practice.kind must be one of ${CURRICULUM_PRACTICE_KINDS.join(", ")}`);
        if (!cleanText(item?.title, 160)) errors.push(`${pid || sid}: practice title is required`);
        if (!cleanText(item?.detail, 400)) errors.push(`${pid || sid}: practice detail is required`);
        else claim(pid || sid, cleanText(item?.detail, 400), "practice detail");
        if (item?.kind === "simulator-challenge") {
          if (!CHALLENGE_IDS.has(item.refId)) errors.push(`${pid}: simulator-challenge refId must be a real movement challenge id`);
          if (item.view && item.view !== "simulator") errors.push(`${pid}: simulator-challenge deep-links to the simulator view`);
        }
        if (item.view && !CURRICULUM_PRACTICE_VIEWS.includes(item.view)) errors.push(`${pid || sid}: practice.view must be an existing workspace view`);
      }

      const assessment = subskill.assessment;
      if (!isRecord(assessment)) { errors.push(`${sid}: assessment is required`); continue; }
      const aid = cleanText(assessment.id, 100);
      if (!aid || seenIds.has(aid)) errors.push(`${sid}: assessment id must exist and be unique`);
      if (aid) seenIds.add(aid);
      if (!CURRICULUM_ASSESSMENT_TYPES.includes(assessment.type)) errors.push(`${aid}: assessment.type must be one of ${CURRICULUM_ASSESSMENT_TYPES.join(", ")}`);
      if (!cleanText(assessment.title, 160)) errors.push(`${aid}: assessment title is required`);
      if (!cleanText(assessment.passRule, 300)) errors.push(`${aid}: passRule must describe, in words, what a completed attempt means`);

      const rubric = Array.isArray(assessment.rubric) ? assessment.rubric : [];
      if (rubric.length < 1 || rubric.length > 6) errors.push(`${aid}: rubric must hold 1–6 criteria`);
      let weightSum = 0;
      for (const criterion of rubric) {
        const cid = cleanText(criterion?.id, 100);
        if (!cid || seenIds.has(cid)) errors.push(`${aid}: rubric ids must exist and be unique`);
        if (cid) seenIds.add(cid);
        const text = cleanText(criterion?.criterion, 240);
        if (!text) errors.push(`${cid || aid}: rubric criterion text is required`);
        else claim(cid || aid, text, "rubric criterion");
        const weight = Number(criterion?.weight);
        if (!Number.isFinite(weight) || weight <= 0 || weight > 1) errors.push(`${cid || aid}: rubric weight must be > 0 and <= 1`);
        else weightSum += weight;
      }
      if (rubric.length && Math.abs(weightSum - 1) > 0.02) errors.push(`${aid}: rubric weights must sum to 1 (±0.02), got ${weightSum.toFixed(2)}`);

      if (assessment.type === "knowledge-check") {
        const questions = Array.isArray(assessment.questions) ? assessment.questions : [];
        if (questions.length < 2 || questions.length > 8) errors.push(`${aid}: knowledge-check needs 2–8 questions`);
        for (const question of questions) {
          const qid = cleanText(question?.id, 100);
          if (!qid || seenIds.has(qid)) errors.push(`${aid}: question ids must exist and be unique`);
          if (qid) seenIds.add(qid);
          if (!cleanText(question?.prompt, 400)) errors.push(`${qid || aid}: question prompt is required`);
          const options = Array.isArray(question?.options) ? question.options : [];
          if (options.length < 2 || options.length > 4) errors.push(`${qid || aid}: questions need 2–4 options`);
          if (options.length >= 2 && options.some((option) => !cleanText(option, 200))) errors.push(`${qid || aid}: every option needs text`);
          if (!Number.isInteger(question?.correctIndex) || question.correctIndex < 0 || question.correctIndex >= options.length) errors.push(`${qid || aid}: correctIndex must point at a real option`);
          if (!cleanText(question?.explanation, 400)) errors.push(`${qid || aid}: explanation is required (teach the answer)`);
        }
      }
      if (assessment.type === "training-checklist") {
        const steps = Array.isArray(assessment.checklist) ? assessment.checklist : [];
        if (steps.length < 2 || steps.length > 8) errors.push(`${aid}: training-checklist needs 2–8 steps`);
        for (const step of steps) {
          const stepId = cleanText(step?.id, 100);
          if (!stepId || seenIds.has(stepId)) errors.push(`${aid}: checklist ids must exist and be unique`);
          if (stepId) seenIds.add(stepId);
          const text = cleanText(step?.step, 240);
          if (!text) errors.push(`${stepId || aid}: checklist step text is required`);
          else claim(stepId || aid, text, "checklist step");
        }
      }
      if (assessment.type === "simulator-assessment") {
        if (!CHALLENGE_IDS.has(assessment.challengeRef)) errors.push(`${aid}: simulator-assessment challengeRef must be a real movement challenge id`);
        if (!cleanText(assessment.boundaryNote, 300) || !/approximat/i.test(String(assessment.boundaryNote ?? ""))) {
          errors.push(`${aid}: simulator-assessment must carry a boundaryNote saying the sandbox is a Forge approximation`);
        }
      }
      if (assessment.type === "replay-review") {
        if (!cleanText(assessment.boundaryNote, 300) || !/input[- ]state/i.test(String(assessment.boundaryNote ?? ""))) {
          errors.push(`${aid}: replay-review must carry a boundaryNote saying replays are input-state records`);
        }
      }
      if (assessment.type === "video-review") {
        const note = String(assessment.boundaryNote ?? "");
        if (!cleanText(assessment.boundaryNote, 300) || !/video/i.test(note) || !/human|not autom|manual/i.test(note)) {
          errors.push(`${aid}: video-review must carry a boundaryNote saying the video is graded by a human — automated video understanding is never claimed`);
        }
        if (!cleanText(assessment.captureGuide, 300)) {
          errors.push(`${aid}: video-review must carry a captureGuide describing which visible game-state observations to record`);
        }
      }
      if (assessment.type === "match-transfer-review") {
        if (!cleanText(assessment.boundaryNote, 300) || !/self-report/i.test(String(assessment.boundaryNote ?? ""))) {
          errors.push(`${aid}: match-transfer-review must carry a boundaryNote saying transfer records are self-reported`);
        }
      }
    }
  }

  // Progression links: targets must exist and the graph must stay acyclic.
  for (const domain of domains) {
    for (const subskill of Array.isArray(domain?.subskills) ? domain.subskills : []) {
      const sid = cleanText(subskill?.id, 100);
      const requires = Array.isArray(subskill?.requires) ? subskill.requires : [];
      if (requires.length > 4) errors.push(`${sid}: at most 4 prerequisites`);
      for (const requirement of requires) {
        if (!subskillIds.has(requirement)) errors.push(`${sid}: prerequisite "${requirement}" is not a subskill in this pack`);
        if (requirement === sid) errors.push(`${sid}: a subskill cannot require itself`);
      }
    }
  }
  const visiting = new Set();
  const visited = new Set();
  const visit = (sid) => {
    if (visited.has(sid)) return;
    if (visiting.has(sid)) { errors.push(`progression cycle detected at "${sid}"`); return; }
    visiting.add(sid);
    const subskill = findSubskillIn(pack, sid);
    for (const requirement of Array.isArray(subskill?.requires) ? subskill.requires : []) visit(requirement);
    visiting.delete(sid);
    visited.add(sid);
  };
  if (!errors.length) for (const domain of domains) for (const subskill of domain.subskills) visit(subskill.id);

  return { ok: errors.length === 0, errors };
}

function findSubskillIn(pack, sid) {
  for (const domain of pack?.domains ?? []) {
    for (const subskill of domain?.subskills ?? []) {
      if (subskill.id === sid) return subskill;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// The authored pack — domains A (inputs), B (movement), I (replay literacy).
// Register rows: FND-001..006, FND-007..012, FND-050..054. Practice items
// reference real existing capabilities only (movement challenges, the replay
// data player, the training environment, the scenario lab, the Codex).
// ---------------------------------------------------------------------------

const WIKI_MOVEMENT = { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Movement", url: "https://brawlhalla.wiki.gg/wiki/Movement", checked: "2026-11-07" };
const WIKI_CONTROLS = { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Controls", url: "https://brawlhalla.wiki.gg/wiki/Controls", checked: "2026-11-07" };
const WIKI_TRAINING = { kind: "Community-maintained wiki", title: "Brawlhalla Wiki — Training", url: "https://brawlhalla.wiki.gg/wiki/Training", checked: "2026-11-07" };
const PATCH_FRAME_STEP = { kind: "Official patch notes", title: "Brawlhalla patch notes — Frame Step (Patch 4.04)", url: "https://www.brawlhalla.com/news/patch-4-04/", checked: "2026-11-07" };
const PATCH_1100 = { kind: "Official patch notes", title: "Brawlhalla official patch notes — Patch 11.00 (13 Oct 2026)", url: "https://www.brawlhalla.com/news/patch-1100", checked: "2026-11-07" };

export const CURRICULUM_PACK = Object.freeze({
  schema: CURRICULUM_SCHEMA,
  version: CURRICULUM_PACK_VERSION,
  generated: "2026-11-12",
  boundaries: Object.freeze([
    "Replay work in this curriculum reads input-state records only: timestamps, input flags and events. Positions, hitboxes, damage and confirmed hits do not exist in that data.",
    "Simulator practice produces Forge approximation results with a model signature — useful for repetition, never game telemetry.",
    "No lesson or rubric records frame data, damage or combo truth. Those facts wait for the evidence bar in docs/COMBAT_MECHANICS_DATABASE_SPEC.md.",
  ]),
  domains: Object.freeze([
    {
      id: "dom-inputs",
      letter: "A",
      title: "Inputs, controls and execution",
      foundationId: "F01",
      registerRange: "FND-001..FND-006",
      subskills: Object.freeze([
        {
          id: "sub-input-vocabulary",
          registerId: "FND-001",
          title: "Input vocabulary",
          foundationId: "F01",
          objectives: [{ id: "obj-iv-1", text: "Name every action you perform in Training Mode (dash, backdash, dash-jump, fast drop, chase dodge) without looking at the keybinds." }],
          lessons: [{
            id: "lesson-iv-1",
            title: "Speak the inputs before drilling them",
            minutes: 6,
            body: "Brawlhalla's Training Mode exposes frame stepping, hitbox display, bot behaviours and reaction settings; the public controls reference names each action. A drill only transfers if you can say what you pressed and why — vague repetition trains vagueness. Use the native names from the start so later lessons, replay reviews and coach notes all use the same words.",
            source: WIKI_CONTROLS,
          }],
          practice: [
            { id: "prac-iv-native-audit", kind: "training-checklist", title: "Native Training Mode control audit", detail: "Open Training Mode and perform each named action once while saying its name aloud: dash, backdash, dash-jump, fast drop, chase dodge. This is a manual checklist — Forge cannot see your game.", view: "library", dose: "one pass" },
            { id: "prac-iv-codex", kind: "codex-reading", title: "Read the controls and movement references", detail: "Skim the Codex movement records so the vocabulary matches what the rest of Forge uses.", view: "codex", dose: "one pass" },
          ],
          assessment: {
            id: "assess-input-vocabulary",
            type: "knowledge-check",
            title: "Input vocabulary check",
            passRule: "Answer the questions below; a completed attempt records what you could name today, it is not a game measurement.",
            rubric: [
              { id: "rub-iv-recall", criterion: "Correctly names the standard movement actions", weight: 0.5 },
              { id: "rub-iv-boundary", criterion: "Distinguishes documented mechanics from Forge approximations", weight: 0.5 },
            ],
            questions: [
              { id: "q-iv-1", prompt: "Which Training Mode tool steps the game forward one frame at a time?", options: ["Frame Step", "Show Force", "Weapon spawn viewer", "Damage reset"], correctIndex: 0, explanation: "Frame Step was added to Training Mode in Patch 4.04 and steps one frame per press." },
              { id: "q-iv-2", prompt: "What does the dash-jump input window describe?", options: ["A documented nine-frame window after a dash starts", "A Forge-invented speed value", "A damage property", "A ranked rating"], correctIndex: 0, explanation: "The public movement reference documents a nine-frame input window; Forge's simulator only approximates the speed around it." },
              { id: "q-iv-3", prompt: "Show Force in Training Mode displays…", options: ["Attack visuals/impulse overlays", "Your opponent's inputs", "Rank points", "Replay files"], correctIndex: 0, explanation: "Show Force (renamed from Show Impulse in Patch 10.03) overlays attack visuals so you can learn what you are seeing." },
            ],
          },
          requires: [],
        },
        {
          id: "sub-input-consistency",
          registerId: "FND-002",
          title: "Input consistency",
          foundationId: "F01",
          objectives: [{ id: "obj-ic-1", text: "Repeat a chosen movement action a fixed number of times in a row inside Training Mode before moving on." }],
          lessons: [{
            id: "lesson-ic-1",
            title: "Consistency is a reps habit, not a mood",
            minutes: 5,
            body: "Execution practice in the native game is deliberately boring: pick one action, one direction, one count, and restart whenever it breaks. Forge tracks that you completed the checklist honestly; it cannot see the game, so the honest confirmation is the evidence.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-ic-reps", kind: "training-checklist", title: "Consistency reps block", detail: "Ten clean reps each of dash, backdash and dash-jump in Training Mode; restart the count on any fumble. Confirm the block only after the full count.", view: "library", dose: "10 reps × 3 actions" },
          ],
          assessment: {
            id: "assess-input-consistency",
            type: "training-checklist",
            title: "Consistency block checklist",
            passRule: "Every step confirmed by you after doing it in the real game — Forge records the confirmation, not the gameplay.",
            rubric: [
              { id: "rub-ic-full", criterion: "All rep blocks completed in one sitting", weight: 0.6 },
              { id: "rub-ic-restart", criterion: "Restart rule applied honestly on fumbles", weight: 0.4 },
            ],
            checklist: [
              { id: "step-ic-1", step: "10 clean forward dashes (restart count on any fumble)" },
              { id: "step-ic-2", step: "10 clean backdashes (restart count on any fumble)" },
              { id: "step-ic-3", step: "10 clean dash-jumps (restart count on any fumble)" },
              { id: "step-ic-4", step: "Write down which action needed the most restarts" },
            ],
          },
          requires: ["sub-input-vocabulary"],
        },
        {
          id: "sub-timing-windows",
          registerId: "FND-003",
          title: "Timing windows",
          foundationId: "F01",
          objectives: [{ id: "obj-tw-1", text: "Complete the dash-jump landing challenge and describe the documented input window in your own words." }],
          lessons: [{
            id: "lesson-tw-1",
            title: "The documented window vs the Forge approximation",
            minutes: 5,
            body: "The movement reference documents a nine-frame input window for dash-jumping; that fact is documented. The speeds Forge's sandbox uses around that window are calibration estimates with a model signature — treat simulator timings as practice structure, not game truth.",
            source: WIKI_MOVEMENT,
          }],
          practice: [
            { id: "prac-tw-sandbox", kind: "simulator-challenge", refId: "dash-jump-landing", title: "Dash-Jump Landing challenge", detail: "Run the sandbox challenge until the completion marker fires, then compare attempts on the same physics profile.", view: "simulator", dose: "3 attempts" },
          ],
          assessment: {
            id: "assess-timing-windows",
            type: "simulator-assessment",
            challengeRef: "dash-jump-landing",
            title: "Dash-jump completion assessment",
            passRule: "A stored completed Forge simulator run of Dash-Jump Landing is the evidence; the grade says nothing about real-game timing.",
            boundaryNote: "The movement sandbox is a Forge approximation with a physics/model signature — simulator results are never game telemetry.",
            rubric: [
              { id: "rub-tw-complete", criterion: "A stored completed run exists for the challenge", weight: 0.7 },
              { id: "rub-tw-profile", criterion: "Compared against the same physics profile", weight: 0.3 },
            ],
          },
          requires: ["sub-input-consistency"],
        },
        {
          id: "sub-action-state-awareness",
          registerId: "FND-004",
          title: "Action-state awareness",
          foundationId: "F01",
          objectives: [{ id: "obj-as-1", text: "Read your own replay input log and label which action each recorded sample represents." }],
          lessons: [{
            id: "lesson-as-1",
            title: "Reading action states from input-state records",
            minutes: 6,
            body: "A replay's input-state samples record which controls were active at each timestamp. That is enough to label what you were doing (dashing, dodging, jumping) — and it is not enough to know where characters stood or whether an attack connected. Keep your labels about inputs, and say 'unknown' wherever the record stops.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-as-log", kind: "replay-review", title: "Label five recorded samples", detail: "In the Replay Data Player, pick five recorded samples and label each with the action the input flags show. Mark anything unclear as unknown instead of guessing.", view: "watch", dose: "5 samples" },
          ],
          assessment: {
            id: "assess-action-state",
            type: "replay-review",
            title: "Action-state labelling review",
            passRule: "A structured review note with five labelled samples; one completed review is an incident, not a habit.",
            boundaryNote: "Replays are input-state records: labels describe recorded controls, never positions, damage or confirmed hits.",
            rubric: [
              { id: "rub-as-labels", criterion: "Five samples labelled with the action their input flags show", weight: 0.6 },
              { id: "rub-as-unknown", criterion: "Unclear samples marked unknown, not guessed", weight: 0.4 },
            ],
          },
          requires: ["sub-input-vocabulary"],
        },
        {
          id: "sub-control-ergonomics",
          registerId: "FND-005",
          title: "Control ergonomics",
          foundationId: "F01",
          objectives: [{ id: "obj-ce-1", text: "Audit your keybinds and posture once, and record one change you will keep for two weeks." }],
          lessons: [{
            id: "lesson-ce-1",
            title: "Comfort is a measurable input habit",
            minutes: 4,
            body: "The controls reference lists remappable actions; discomfort during long sessions usually comes from reachable-by-default binds or posture, not from lacking skill. Change one thing at a time and hold it for two weeks before judging it — simultaneous changes cannot be compared.",
            source: WIKI_CONTROLS,
          }],
          practice: [
            { id: "prac-ce-audit", kind: "training-checklist", title: "Keybind and posture audit", detail: "Work through the audit steps in one sitting and keep the resulting change for two weeks before reviewing it.", view: "library", dose: "one sitting" },
          ],
          assessment: {
            id: "assess-control-ergonomics",
            type: "training-checklist",
            title: "Ergonomics audit checklist",
            passRule: "All audit steps confirmed; the outcome is a kept change, not a skill score.",
            rubric: [
              { id: "rub-ce-steps", criterion: "Audit completed end to end", weight: 0.5 },
              { id: "rub-ce-change", criterion: "Exactly one change chosen to keep for two weeks", weight: 0.5 },
            ],
            checklist: [
              { id: "step-ce-1", step: "Play one Training Mode round noting any hand strain or missed presses" },
              { id: "step-ce-2", step: "Rebind at most one action that strained or missed" },
              { id: "step-ce-3", step: "Check chair/desk height and wrist angle; adjust one factor" },
              { id: "step-ce-4", step: "Write the single change you will keep for two weeks" },
            ],
          },
          requires: [],
        },
        {
          id: "sub-execution-under-pressure",
          registerId: "FND-006",
          title: "Execution under pressure",
          foundationId: "F01",
          objectives: [{ id: "obj-ep-1", text: "Repeat the consistency block inside bot matches and compare restart counts against the calm version." }],
          lessons: [{
            id: "lesson-ep-1",
            title: "Pressure changes execution, measurably",
            minutes: 5,
            body: "Brawlhalla's Training Mode offers named bot difficulty settings you configure manually. Running the same reps with a bot active gives you a personal comparison — restart counts with pressure versus without. Forge records your comparison; the bot labels stay native game labels, never Forge difficulty claims.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-ep-block", kind: "training-checklist", title: "Pressure reps block", detail: "Repeat the consistency block with a Medium bot set in Training Mode and record restart counts per action.", view: "library", dose: "10 reps × 3 actions" },
          ],
          assessment: {
            id: "assess-execution-pressure",
            type: "training-checklist",
            title: "Pressure comparison checklist",
            passRule: "All steps confirmed after the with-bot and without-bot blocks; the comparison is self-recorded.",
            rubric: [
              { id: "rub-ep-blocks", criterion: "Both blocks (calm and with bot) completed", weight: 0.5 },
              { id: "rub-ep-record", criterion: "Restart counts recorded per action for both blocks", weight: 0.5 },
            ],
            checklist: [
              { id: "step-ep-1", step: "Run the calm consistency block; note restart counts" },
              { id: "step-ep-2", step: "Set a Medium bot in Training Mode (manual setup)" },
              { id: "step-ep-3", step: "Run the same block with the bot; note restart counts" },
              { id: "step-ep-4", step: "Write which actions degraded under pressure" },
            ],
          },
          requires: ["sub-input-consistency", "sub-timing-windows"],
        },
      ]),
    },
    {
      id: "dom-movement",
      letter: "B",
      title: "Movement and spatial control",
      foundationId: "F02",
      registerRange: "FND-007..FND-012",
      subskills: Object.freeze([
        {
          id: "sub-ground-movement",
          registerId: "FND-007",
          title: "Ground movement",
          foundationId: "F02",
          objectives: [{ id: "obj-gm-1", text: "Complete the dash-jump landing challenge on one physics profile and describe the route you used." }],
          lessons: [{
            id: "lesson-gm-1",
            title: "Ground movement is route planning at speed",
            minutes: 5,
            body: "Dash, backdash and dash-jump are the documented ground verbs. What makes them skill is the route: where you start, where you stop and what the stopping point lets you do next. The sandbox drills the route deterministically; its speeds are Forge approximations with a model signature.",
            source: WIKI_MOVEMENT,
          }],
          practice: [
            { id: "prac-gm-dashjump", kind: "simulator-challenge", refId: "dash-jump-landing", title: "Dash-Jump Landing", detail: "Three attempts on the same profile; note where each attempt stopped relative to the target.", view: "simulator", dose: "3 attempts" },
          ],
          assessment: {
            id: "assess-ground-movement",
            type: "simulator-assessment",
            challengeRef: "dash-jump-landing",
            title: "Ground movement completion",
            passRule: "A stored completed Forge simulator run; the completion is a sandbox event, not a game measurement.",
            boundaryNote: "Sandbox physics are a Forge approximation — every result carries the active model signature.",
            rubric: [
              { id: "rub-gm-complete", criterion: "Completed run stored for the challenge", weight: 0.7 },
              { id: "rub-gm-route", criterion: "Route described after the run", weight: 0.3 },
            ],
          },
          requires: ["sub-input-vocabulary"],
        },
        {
          id: "sub-aerial-control",
          registerId: "FND-008",
          title: "Aerial control",
          foundationId: "F02",
          objectives: [{ id: "obj-ac-1", text: "Complete the Platform Circuit and correct drift before landing instead of at the last moment." }],
          lessons: [{
            id: "lesson-ac-1",
            title: "Steer early, land late",
            minutes: 5,
            body: "Air steering corrections compound: a small drift correction mid-flight costs less than a hard correction at the platform. The Platform Circuit makes the correction visible — every missed platform is a correction that came late.",
            source: WIKI_MOVEMENT,
          }],
          practice: [
            { id: "prac-ac-circuit", kind: "simulator-challenge", refId: "platform-circuit", title: "Platform Circuit", detail: "Land on every platform in order; note which transition needed the largest correction.", view: "simulator", dose: "2 circuits" },
          ],
          assessment: {
            id: "assess-aerial-control",
            type: "simulator-assessment",
            challengeRef: "platform-circuit",
            title: "Aerial control completion",
            passRule: "A stored completed Circuit run on the same profile; falls and missed checkpoints are sandbox metrics.",
            boundaryNote: "Circuit metrics come from the Forge approximation sandbox, labelled with the model signature — not game telemetry.",
            rubric: [
              { id: "rub-ac-complete", criterion: "Completed Circuit run stored", weight: 0.7 },
              { id: "rub-ac-correction", criterion: "Largest-correction transition named", weight: 0.3 },
            ],
          },
          requires: ["sub-ground-movement"],
        },
        {
          id: "sub-vertical-spacing",
          registerId: "FND-009",
          title: "Vertical spacing",
          foundationId: "F02",
          objectives: [{ id: "obj-vs-1", text: "From a replay's death/KO markers, describe your recorded height-related inputs around those moments without claiming positions." }],
          lessons: [{
            id: "lesson-vs-1",
            title: "Height decisions leave input traces, not coordinates",
            minutes: 6,
            body: "Vertical spacing is choosing your height band relative to the threat. A replay shows the input trace around each recorded death — jump/dodge flags and their timestamps — but not altitude. Ask 'what did I input, and would I repeat it?' and leave the geometry at 'unknown'.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-vs-review", kind: "replay-review", title: "Death-marker input review", detail: "At each recorded death marker, write the inputs you see in the surrounding samples and one height question you cannot answer from the data.", view: "watch", dose: "all markers in one replay" },
          ],
          assessment: {
            id: "assess-vertical-spacing",
            type: "replay-review",
            title: "Vertical spacing review",
            passRule: "A structured note per death marker: recorded inputs plus explicitly unknown items; three completed samples earn 'consistent'.",
            boundaryNote: "Replays are input-state records — no altitude, positions or hitboxes exist in them; unknowns stay unknown.",
            rubric: [
              { id: "rub-vs-inputs", criterion: "Recorded inputs described around each marker", weight: 0.6 },
              { id: "rub-vs-unknown", criterion: "At least one honest 'cannot know from this data' item", weight: 0.4 },
            ],
          },
          requires: ["sub-aerial-control"],
        },
        {
          id: "sub-horizontal-spacing",
          registerId: "FND-010",
          title: "Horizontal spacing",
          foundationId: "F02",
          objectives: [{ id: "obj-hs-1", text: "Compare approach inputs across two of your replays and state one repeatable horizontal habit you can test in Training Mode." }],
          lessons: [{
            id: "lesson-hs-1",
            title: "Approach habits show up as repeated input shapes",
            minutes: 6,
            body: "Horizontal spacing is the ground-level version of the same idea: when do you commit forward, when do you hold. Two replays of the same matchup give you a like-for-like input comparison — same format, same participant count. Any conclusion stays a hypothesis to test in the real game.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-hs-compare", kind: "replay-review", title: "Two-replay approach comparison", detail: "Use Match Comparison on two replays of the same queue type; note repeated approach input shapes and one testable habit.", view: "replays", dose: "2 replays" },
          ],
          assessment: {
            id: "assess-horizontal-spacing",
            type: "replay-review",
            title: "Horizontal spacing comparison",
            passRule: "A comparison note over two like-for-like replays ending in one testable hypothesis; single samples cap at 'developing'.",
            boundaryNote: "Input-state comparison only — the data cannot show distances, positions or confirmed engagements.",
            rubric: [
              { id: "rub-hs-likeforlike", criterion: "The two replays are comparable (same queue/format)", weight: 0.4 },
              { id: "rub-hs-shape", criterion: "Repeated input shapes described", weight: 0.3 },
              { id: "rub-hs-hypothesis", criterion: "One testable hypothesis written", weight: 0.3 },
            ],
          },
          requires: ["sub-ground-movement"],
        },
        {
          id: "sub-momentum-management",
          registerId: "FND-011",
          title: "Momentum management",
          foundationId: "F02",
          objectives: [{ id: "obj-mm-1", text: "Complete Wall Return and describe when you stopped steering before the landing." }],
          lessons: [{
            id: "lesson-mm-1",
            title: "Momentum is spent on turns",
            minutes: 5,
            body: "Every direction change trades momentum for position. The calibration view shows dash carry/boost as Forge estimates; the skill drilled here is deciding earlier so fewer corrections are needed — the Wall Return challenge fails you loudly when steering stops too late.",
            source: WIKI_MOVEMENT,
          }],
          practice: [
            { id: "prac-mm-wall", kind: "simulator-challenge", refId: "wall-return", title: "Wall Return", detail: "Use the wall jump, steer inward early, land on the main platform; repeat on the same profile.", view: "simulator", dose: "3 attempts" },
          ],
          assessment: {
            id: "assess-momentum-management",
            type: "simulator-assessment",
            challengeRef: "wall-return",
            title: "Momentum management completion",
            passRule: "A stored completed Wall Return run; the sandbox grade is a Forge approximation with its model signature.",
            boundaryNote: "Wall-return physics in the sandbox are Forge approximations — results never represent game telemetry.",
            rubric: [
              { id: "rub-mm-complete", criterion: "Completed Wall Return run stored", weight: 0.7 },
              { id: "rub-mm-stop", criterion: "Stop-steering moment described", weight: 0.3 },
            ],
          },
          requires: ["sub-aerial-control"],
        },
        {
          id: "sub-landing-discipline",
          registerId: "FND-012",
          title: "Landing discipline",
          foundationId: "F02",
          objectives: [{ id: "obj-ld-1", text: "Complete Precision Landing while reducing directional input before the target rather than correcting at the end." }],
          lessons: [{
            id: "lesson-ld-1",
            title: "Land on purpose",
            minutes: 5,
            body: "The Precision Landing challenge rewards reducing directional input before the target. That habit — commit, then stop steering — is what makes landings predictable enough to plan the next action around.",
            source: WIKI_MOVEMENT,
          }],
          practice: [
            { id: "prac-ld-precision", kind: "simulator-challenge", refId: "precision-landing", title: "Precision Landing", detail: "Three attempts; note the attempt where you stopped steering earliest and whether it landed.", view: "simulator", dose: "3 attempts" },
          ],
          assessment: {
            id: "assess-landing-discipline",
            type: "simulator-assessment",
            challengeRef: "precision-landing",
            title: "Landing discipline completion",
            passRule: "A stored completed Precision Landing run on one profile; sandbox result, Forge approximation, model signature attached.",
            boundaryNote: "Landing metrics are Forge approximation outputs — they describe the sandbox, not the game.",
            rubric: [
              { id: "rub-ld-complete", criterion: "Completed Precision Landing run stored", weight: 0.7 },
              { id: "rub-ld-early", criterion: "Earliest stop-steering attempt identified", weight: 0.3 },
            ],
          },
          requires: ["sub-aerial-control"],
        },
      ]),
    },
    {
      id: "dom-replay-literacy",
      letter: "I",
      title: "Replay and evidence literacy",
      foundationId: "F10",
      registerRange: "FND-050..FND-054",
      subskills: Object.freeze([
        {
          id: "sub-timeline-literacy",
          registerId: "FND-050",
          title: "Timeline literacy",
          foundationId: "F10",
          objectives: [{ id: "obj-tl-1", text: "Explain how the viewer derives duration from metadata, input samples and death markers, and locate two markers on a real timeline." }],
          lessons: [{
            id: "lesson-tl-1",
            title: "The replay clock is made of records",
            minutes: 6,
            body: "Forge derives a replay's duration as the maximum of the declared match length, the latest recorded input timestamp and the latest death timestamp — the clock is only as long as its longest record. Scrubbing selects the latest recorded sample at or before each moment, so gaps show the honest label instead of a substituted zero.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-tl-scrub", kind: "replay-review", title: "Marker tour", detail: "In the Replay Data Player, jump between two recorded markers and note their timestamps and what the samples around them show.", view: "watch", dose: "2 markers" },
          ],
          assessment: {
            id: "assess-timeline-literacy",
            type: "knowledge-check",
            title: "Replay clock check",
            passRule: "Answer the questions; this checks understanding of the viewer contract, not gameplay.",
            rubric: [
              { id: "rub-tl-clock", criterion: "Can explain the duration invariant", weight: 0.5 },
              { id: "rub-tl-samples", criterion: "Can explain sample selection at a scrub position", weight: 0.5 },
            ],
            questions: [
              { id: "q-tl-1", prompt: "How does Forge compute the replay duration shown in the viewer?", options: ["Max of declared length, latest input timestamp and latest death timestamp", "A fixed five minutes", "The file's byte size", "The number of inputs"], correctIndex: 0, explanation: "The clock is the maximum of the three recorded bounds — nothing is invented beyond the records." },
              { id: "q-tl-2", prompt: "You scrub to a time with no preceding recorded sample for a participant. What does the viewer show?", options: ["'No sample yet'", "Zeros", "The next later sample", "An estimated position"], correctIndex: 0, explanation: "Missing values stay missing — substituting zeros would fabricate records." },
              { id: "q-tl-3", prompt: "The scrubber's clock unit is…", options: ["Milliseconds", "Frames", "Seconds rounded to 10s", "Percentages"], correctIndex: 0, explanation: "The timeline stays in milliseconds unless a source explicitly supplies frame indices." },
            ],
          },
          requires: [],
        },
        {
          id: "sub-input-log-literacy",
          registerId: "FND-051",
          title: "Input-log literacy",
          foundationId: "F10",
          objectives: [{ id: "obj-il-1", text: "Distinguish recorded samples, event markers and annotations in the Replay Studio lanes, and read one input lane end to end." }],
          lessons: [{
            id: "lesson-il-1",
            title: "Four kinds of marks, one lane",
            minutes: 6,
            body: "The Replay Studio draws one input lane per participant over the recorded samples, marks recorded KO/death events, and keeps your annotations visually separate. Recorded data, event markers, user annotations and (optionally) companion video frames are four different kinds of evidence — the viewer distinguishes them so you can cite them accurately.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-il-lanes", kind: "replay-review", title: "Lane read-through", detail: "Pick one participant lane and describe it from left to right: where samples cluster, where the KO marker sits, where your annotation sits.", view: "watch", dose: "one lane" },
          ],
          assessment: {
            id: "assess-input-log-literacy",
            type: "replay-review",
            title: "Input-lane review",
            passRule: "A structured lane description; one completed review is an incident, not a habit.",
            boundaryNote: "Lanes show recorded input-state flags and events only — never positions, hitboxes or damage.",
            rubric: [
              { id: "rub-il-clusters", criterion: "Sample clusters described", weight: 0.4 },
              { id: "rub-il-marker", criterion: "Recorded KO marker located and cited by timestamp", weight: 0.3 },
              { id: "rub-il-separate", criterion: "Annotations kept separate from recorded data", weight: 0.3 },
            ],
          },
          requires: ["sub-timeline-literacy"],
        },
        {
          id: "sub-evidence-confidence",
          registerId: "FND-052",
          title: "Evidence confidence",
          foundationId: "F10",
          objectives: [{ id: "obj-ec-1", text: "Assign high/medium/low/insufficient confidence to three claims from your own notes and justify each assignment." }],
          lessons: [{
            id: "lesson-ec-1",
            title: "Confidence is a contract, not a vibe",
            minutes: 6,
            body: "Forge's recommendation contract carries high, medium, low or insufficient confidence. 'Insufficient' is reserved for claims with no evidence at all — and such recommendations must not cite evidence. One match is an incident; a repeated observation needs two or more independent records. A counterexample can always reopen a hypothesis.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-ec-label", kind: "replay-review", title: "Confidence labels on your own notes", detail: "Take three claims from your match notebook and assign each a confidence with a one-line justification.", view: "notebook", dose: "3 claims" },
          ],
          assessment: {
            id: "assess-evidence-confidence",
            type: "knowledge-check",
            title: "Confidence semantics check",
            passRule: "Answer the questions; the check covers Forge's evidence contract.",
            rubric: [
              { id: "rub-ec-levels", criterion: "Knows the four confidence levels and their rules", weight: 0.5 },
              { id: "rub-ec-habit", criterion: "Knows the incident-versus-habit rule", weight: 0.5 },
            ],
            questions: [
              { id: "q-ec-1", prompt: "A recommendation cites evidence but claims 'insufficient' confidence. What is wrong?", options: ["'Insufficient' requires empty evidence", "Nothing", "It needs more evidence", "It must be high"], correctIndex: 0, explanation: "Confidence 'insufficient' is only valid with no cited evidence; evidence-backed claims need high, medium or low." },
              { id: "q-ec-2", prompt: "One replay shows your opponent dodging down twice. What may you claim?", options: ["An incident, worth recording — not a habit", "A confirmed habit", "Always dodges down", "A rank predictor"], correctIndex: 0, explanation: "One event is an incident; a 'repeated observation' label needs two or more independent matching records." },
              { id: "q-ec-3", prompt: "Your notebook says a player 'always does X', but you find a counterexample. What now?", options: ["The hypothesis is challenged and can be reopened or downgraded", "Delete the counterexample", "Keep 'always'", "Promote to certainty"], correctIndex: 0, explanation: "Counterexamples exist to challenge hypotheses; 'likely tendency' must never harden into 'always'." },
            ],
          },
          requires: ["sub-timeline-literacy"],
        },
        {
          id: "sub-clip-selection",
          registerId: "FND-053",
          title: "Clip selection",
          foundationId: "F10",
          objectives: [{ id: "obj-cs-1", text: "Save two replay-clock clips with a written reason each, one showing a mistake and one showing a correct read." }],
          lessons: [{
            id: "lesson-cs-1",
            title: "A clip is evidence only with a reason",
            minutes: 5,
            body: "The Clip Book stores replay-clock intervals; a clip without a stated reason is a bookmark, not evidence. Write why the moment matters — what the recorded inputs show and what question it answers — so future reviews can cite it honestly.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-cs-clips", kind: "replay-review", title: "Two reasoned clips", detail: "Save one mistake clip and one correct-read clip from any imported replay, each with a reason.", view: "watch", dose: "2 clips" },
          ],
          assessment: {
            id: "assess-clip-selection",
            type: "replay-review",
            title: "Clip selection review",
            passRule: "Two clips exist with written reasons; single sample caps at 'developing'.",
            boundaryNote: "Clips cite replay-clock times over input-state records — they never assert positions or damage.",
            rubric: [
              { id: "rub-cs-two", criterion: "Two clips saved on the replay clock", weight: 0.4 },
              { id: "rub-cs-reason", criterion: "Each clip has a written reason", weight: 0.4 },
              { id: "rub-cs-mix", criterion: "One mistake and one correct read", weight: 0.2 },
            ],
          },
          requires: ["sub-input-log-literacy"],
        },
        {
          id: "sub-longitudinal-review",
          registerId: "FND-054",
          title: "Longitudinal review",
          foundationId: "F10",
          objectives: [{ id: "obj-lr-1", text: "Set up like-for-like snapshots of your ranked account and describe what a fair before/after comparison requires." }],
          lessons: [{
            id: "lesson-lr-1",
            title: "Compare like with like, across time",
            minutes: 6,
            body: "Progress claims need comparable samples: same queue, similar period, enough games. Forge's ranked snapshots store retrieval time and source so a later 'you improved' claim can point at two dated records — and stays silent when the samples do not actually match.",
            source: WIKI_TRAINING,
          }],
          practice: [
            { id: "prac-lr-snapshot", kind: "replay-review", title: "Snapshot + fairness note", detail: "Take a ranked snapshot (or record your current rank manually if no API key is set) and write what a fair comparison in two weeks needs.", view: "competitive", dose: "1 snapshot" },
          ],
          assessment: {
            id: "assess-longitudinal-review",
            type: "knowledge-check",
            title: "Like-for-like check",
            passRule: "Answer the questions about fair comparison rules.",
            rubric: [
              { id: "rub-lr-fair", criterion: "Knows what makes two periods comparable", weight: 0.6 },
              { id: "rub-lr-silence", criterion: "Knows when Forge must stay silent about progress", weight: 0.4 },
            ],
            questions: [
              { id: "q-lr-1", prompt: "Which comparison is like-for-like?", options: ["Same queue, similar season period, adequate game count", "Ranked 1v1 vs casual 3v3", "One game vs fifty", "Different legends with no note"], correctIndex: 0, explanation: "Fair comparison needs the same conditions and enough sample; otherwise the honest answer is 'not comparable yet'." },
              { id: "q-lr-2", prompt: "Your two snapshots differ in queue type. What does Forge report?", options: ["That the samples are not comparable", "A win-rate trend anyway", "A skill score", "A rank prediction"], correctIndex: 0, explanation: "Mismatched samples get 'not comparable' — no fabricated trend fills the gap." },
            ],
          },
          requires: ["sub-evidence-confidence"],
        },
      ]),
    },
  ]),
});

// ---------------------------------------------------------------------------
// Results store — append-only, fail-closed, capped.
// ---------------------------------------------------------------------------

function safeArray(storage, key) {
  try {
    const parsed = JSON.parse(storage?.getItem(key) ?? "null");
    return Array.isArray(parsed) ? parsed.filter(isRecord) : [];
  } catch {
    return [];
  }
}

export function loadCurriculumResults(storage = globalThis.localStorage) {
  return safeArray(storage, CURRICULUM_RESULTS_STORAGE_KEY);
}

export function saveCurriculumResults(results, storage = globalThis.localStorage) {
  if (!Array.isArray(results)) return { saved: false, reason: "Results must be an array." };
  try {
    storage?.setItem(CURRICULUM_RESULTS_STORAGE_KEY, JSON.stringify(results.slice(0, CURRICULUM_RESULTS_CAP)));
    return { saved: true };
  } catch (error) {
    return { saved: false, reason: error?.message ?? "storage unavailable" };
  }
}

function makeResultId(now) {
  return `cr-${now.getTime().toString(36)}-${Math.floor(Math.random() * 1296).toString(36).padStart(2, "0")}`;
}

/** Band earned by a single result record, by assessment type. */
export function bandForResult(type, input) {
  if (type === "knowledge-check") {
    const total = Math.max(0, Number(input?.questionCount) || 0);
    const correct = Math.max(0, Math.min(total, Number(input?.correctCount) || 0));
    const score = total ? correct / total : 0;
    if (score >= 0.85) return "consistent";
    if (score >= 0.6) return "developing";
    if (total > 0) return "emerging";
    return null;
  }
  if (type === "training-checklist") {
    const total = Math.max(0, Number(input?.checklistTotal) || 0);
    const confirmed = Math.max(0, Math.min(total, Number(input?.checklistConfirmed) || 0));
    if (!total) return null;
    return confirmed === total ? "consistent" : "emerging";
  }
  if (type === "simulator-assessment") {
    return input?.attemptRef?.complete === true ? "consistent" : "emerging";
  }
  if (type === "replay-review") {
    return input?.completed === true ? "developing" : null;
  }
  if (type === "video-review") {
    return input?.completed === true ? "developing" : null;
  }
  if (type === "match-transfer-review") {
    if (input?.completed !== true) return null;
    return input?.applied === true ? "consistent" : "emerging";
  }
  return null;
}

export function validateCurriculumResult(input, pack = CURRICULUM_PACK) {
  const errors = [];
  if (!isRecord(input)) return { ok: false, errors: ["result must be an object"] };
  const subskill = findSubskillIn(pack, String(input.subskillId ?? ""));
  if (!subskill) errors.push("subskillId must exist in the curriculum pack");
  const assessment = subskill?.assessment;
  if (assessment && assessment.id !== input.assessmentId) errors.push("assessmentId must match the subskill's assessment");
  if (assessment && assessment.type !== input.type) errors.push("type must match the assessment type");
  if (!CURRICULUM_ASSESSMENT_TYPES.includes(input.type)) errors.push(`type must be one of ${CURRICULUM_ASSESSMENT_TYPES.join(", ")}`);
  const band = bandForResult(input.type, input);
  if (!band) errors.push("the record carries no completable evidence (nothing to append)");
  if (input.type === "simulator-assessment") {
    const ref = input.attemptRef;
    if (!isRecord(ref) || !CHALLENGE_IDS.has(ref.challengeId) || ref.challengeId !== assessment?.challengeRef) {
      errors.push("simulator results must cite a stored run of the assessment's challenge");
    }
    if (ref && !Number.isFinite(ref.elapsedSeconds)) errors.push("attemptRef.elapsedSeconds is required");
    if (ref && !cleanText(ref.physicsSignature, 200)) errors.push("attemptRef.physicsSignature (the Forge model signature) is required");
  }
  if (input.type === "knowledge-check") {
    const total = Math.max(0, Number(input.questionCount) || 0);
    const correct = Math.max(0, Number(input.correctCount) || 0);
    if (!total || correct > total) errors.push("knowledge-check needs questionCount and correctCount within range");
  }
  if (input.type === "video-review") {
    if (input.completed !== true) errors.push("video-review needs completed: true");
    if (!cleanText(input.vodRef, 200)) errors.push("video-review needs vodRef — a short source label for the video you graded (e.g. \"Twitch VOD 2026-11-01 ranked set\")");
    if (!cleanText(input.observations, 600)) errors.push("video-review needs observations — the visible game-state notes you recorded while watching");
  }
  if (input.type === "match-transfer-review") {
    if (input.completed !== true) errors.push("match-transfer-review needs completed: true");
    if (!cleanText(input.intention, 200)) errors.push("match-transfer-review needs intention — the practice intention being checked");
    if (typeof input.applied !== "boolean") errors.push("match-transfer-review needs applied: true or false");
    if (!cleanText(input.evidenceNote, 400)) errors.push("match-transfer-review needs evidenceNote — what happened in the later matches");
    const matchCount = Number(input.matchCount);
    if (!Number.isInteger(matchCount) || matchCount < 1 || matchCount > 50) errors.push("match-transfer-review needs matchCount: an integer between 1 and 50");
  }
  if (typeof input.boundariesAcknowledged !== "boolean" || input.boundariesAcknowledged !== true) {
    errors.push("boundariesAcknowledged must be true (the record affirms the honest boundary)");
  }
  if (input.note !== undefined && input.note !== null && !cleanText(input.note, 300) && String(input.note ?? "").trim()) {
    errors.push("note must be a short string");
  }
  return { ok: errors.length === 0, errors, band };
}

export function recordAssessmentResult(store, input, now = new Date(), pack = CURRICULUM_PACK) {
  const check = validateCurriculumResult(input, pack);
  if (!check.ok) return { ok: false, errors: check.errors };
  // Progression gate: a subskill's prerequisites must hold progress in the
  // store being appended to — links are enforced, not decorative.
  const subskill = findSubskillIn(pack, String(input.subskillId ?? ""));
  const current = Array.isArray(store) ? store : [];
  const blockers = (subskill?.requires ?? []).filter((requirement) =>
    bandIndex(computeSubskillProgress(current, requirement).band) < bandIndex("emerging"));
  if (blockers.length) return { ok: false, errors: [`progression gate: complete an attempt of "${blockers.map((requirement) => findSubskillIn(pack, requirement)?.title ?? requirement).join(", ")}" first`] };
  const record = {
    schema: CURRICULUM_RESULT_SCHEMA,
    id: makeResultId(now),
    subskillId: String(input.subskillId),
    assessmentId: String(input.assessmentId),
    type: input.type,
    recordedAt: now.toISOString(),
    band: check.band,
    boundariesAcknowledged: true,
  };
  if (input.type === "knowledge-check") {
    record.questionCount = Number(input.questionCount);
    record.correctCount = Number(input.correctCount);
    record.score = record.correctCount / record.questionCount;
  }
  if (input.type === "training-checklist") {
    record.checklistTotal = Number(input.checklistTotal);
    record.checklistConfirmed = Number(input.checklistConfirmed);
  }
  if (input.type === "simulator-assessment") {
    record.attemptRef = {
      challengeId: String(input.attemptRef.challengeId),
      complete: true,
      elapsedSeconds: Number(input.attemptRef.elapsedSeconds),
      physicsSignature: String(input.attemptRef.physicsSignature).slice(0, 200),
      executionGrade: cleanText(input.attemptRef.executionGrade, 60) || null,
    };
  }
  if (input.type === "replay-review") {
    record.completed = true;
    record.reviewFields = cleanText(input.reviewFields, 200) || null;
  }
  if (input.type === "video-review") {
    record.completed = true;
    record.vodRef = cleanText(input.vodRef, 200);
    record.observations = cleanText(input.observations, 600);
  }
  if (input.type === "match-transfer-review") {
    record.completed = true;
    record.intention = cleanText(input.intention, 200);
    record.applied = input.applied === true;
    record.evidenceNote = cleanText(input.evidenceNote, 400);
    record.matchCount = Number(input.matchCount);
    record.source = "self-report";
  }
  if (input.note) record.note = cleanText(input.note, 300);
  const next = [...current, record];
  return { ok: true, value: record, results: next.slice(0, CURRICULUM_RESULTS_CAP) };
}

// ---------------------------------------------------------------------------
// Progress computation — bands with an explicit, printed calculation method.
// ---------------------------------------------------------------------------

function resultsForSubskill(results, sid) {
  return (Array.isArray(results) ? results : [])
    .filter((entry) => entry?.subskillId === sid)
    .sort((a, b) => String(a.recordedAt).localeCompare(String(b.recordedAt)));
}

export function computeSubskillProgress(results, sid) {
  const attempts = resultsForSubskill(results, sid);
  if (!attempts.length) {
    return {
      subskillId: sid, band: "not-started", attempts: 0, lastAt: null, transferReady: false,
      method: "No completed assessment yet — 'No sample yet' is shown rather than a zero.",
    };
  }
  const bands = attempts.map((entry) => bandIndex(entry.band)).filter((index) => index >= 0);
  let band = CURRICULUM_BANDS[Math.max(...bands)];
  const reviewAttempts = attempts.filter((entry) => CURRICULUM_REVIEW_TYPES.includes(entry.type));
  const nonReviewAttempts = attempts.filter((entry) => !CURRICULUM_REVIEW_TYPES.includes(entry.type));
  const reviewOnly = nonReviewAttempts.length === 0;
  if (reviewOnly) {
    // Structured reviews (replay or video) are interpretive samples: a single
    // completed review caps at 'developing'; three completed reviews of the
    // same subskill earn 'consistent' (one review is an incident, not a
    // habit). Review-only progress never reaches 'transfer-ready' — no
    // in-game transfer has been observed by definition.
    band = reviewAttempts.length >= 3 ? "consistent" : "developing";
  }
  const last3 = attempts.slice(-3);
  const transferReady = !reviewOnly && attempts.length >= 3 && last3.length === 3 &&
    last3.every((entry) => bandIndex(entry.band) >= bandIndex("developing"));
  const effectiveBand = transferReady ? "transfer-ready" : band;
  const cappedNote = reviewOnly
    ? " Review samples (replay or video) are interpretive: one completed review caps at 'developing'; three completed reviews of this subskill earn 'consistent'; review-only progress never reaches 'transfer-ready' (one review is an incident, not a habit)."
    : "";
  const matchTransferNote = attempts.some((entry) => entry.type === "match-transfer-review")
    ? " Match-transfer records are self-reported observations of real matches — printed as such, never verified by the workspace."
    : "";
  const method = `Best band across ${attempts.length} attempt${attempts.length === 1 ? "" : "s"} of this subskill's own assessment type.${cappedNote}${matchTransferNote} Transfer-ready requires three attempts with the last three at 'developing' or better, at least one of which is not a review.`;
  return {
    subskillId: sid, band: effectiveBand, attempts: attempts.length,
    lastAt: attempts[attempts.length - 1]?.recordedAt ?? null,
    transferReady, method,
  };
}

export function subskillAvailability(pack, results, sid) {
  const subskill = findSubskillIn(pack, sid);
  if (!subskill) return { available: false, reason: "unknown subskill" };
  const blockers = [];
  for (const requirement of subskill.requires ?? []) {
    const progress = computeSubskillProgress(results, requirement);
    if (bandIndex(progress.band) < bandIndex("emerging")) {
      blockers.push(findSubskillIn(pack, requirement)?.title ?? requirement);
    }
  }
  return {
    available: blockers.length === 0,
    reason: blockers.length ? `Requires progress first: ${blockers.join(", ")}` : "Available",
  };
}

export function computeDomainProgress(pack, results, domainId) {
  const domain = (pack?.domains ?? []).find((entry) => entry.id === domainId);
  if (!domain) return null;
  const rows = domain.subskills.map((subskill) => ({
    id: subskill.id,
    title: subskill.title,
    registerId: subskill.registerId,
    ...computeSubskillProgress(results, subskill.id),
    ...subskillAvailability(pack, results, subskill.id),
  }));
  const assessed = rows.filter((row) => row.attempts > 0);
  const band = assessed.length
    ? CURRICULUM_BANDS[Math.min(...assessed.map((row) => bandIndex(row.band)))]
    : "not-started";
  const attempts = rows.reduce((sum, row) => sum + row.attempts, 0);
  return {
    id: domain.id, letter: domain.letter, title: domain.title, foundationId: domain.foundationId,
    registerRange: domain.registerRange, band,
    calculation: `Weakest assessed subskill band across ${domain.subskills.length} subskills (${assessed.length} assessed, ${attempts} total attempts). A domain is only as strong as its least-progressed assessed subskill.`,
    sampleCoverage: { subskills: domain.subskills.length, assessed: assessed.length, attempts },
    transferReady: rows.filter((row) => row.transferReady).length,
    subskills: rows,
  };
}

export function buildCurriculumPlayerProfile({ pack = CURRICULUM_PACK, results = [], focusStore = null, now = new Date() } = {}) {
  const cleanResults = Array.isArray(results) ? results : [];
  const domains = pack.domains.map((domain) => computeDomainProgress(pack, cleanResults, domain.id));
  const totalAttempts = domains.reduce((sum, domain) => sum + domain.sampleCoverage.attempts, 0);
  const assessed = domains.reduce((sum, domain) => sum + domain.sampleCoverage.assessed, 0);
  const totalSubskills = domains.reduce((sum, domain) => sum + domain.sampleCoverage.subskills, 0);
  const activeFocus = focusStore?.activeFocus?.recommendation?.focus ?? null;
  return {
    schema: PLAYER_PROFILE_SCHEMA,
    generatedAt: now.toISOString(),
    packVersion: pack.version,
    domains,
    activeFocus,
    totals: { domains: domains.length, subskills: totalSubskills, assessed, attempts: totalAttempts },
    methodNote: "Bands come from completed assessment attempts only (knowledge checks, checklists, stored Forge simulator runs, structured replay reviews). Every band prints its calculation method and sample coverage; no overall numeric rating is computed, by design.",
  };
}

// ---------------------------------------------------------------------------
// Recommendation bridge — an authored foundation drives the coaching loop.
// Emits forge.recommendation.v1 and self-validates (fail-closed).
// ---------------------------------------------------------------------------

export function proposeNextFocus({ pack = CURRICULUM_PACK, results = [], now = new Date() } = {}) {
  const cleanResults = Array.isArray(results) ? results : [];
  const candidates = [];
  for (const domain of pack.domains) {
    for (const subskill of domain.subskills) {
      const availability = subskillAvailability(pack, cleanResults, subskill.id);
      if (!availability.available) continue;
      const progress = computeSubskillProgress(cleanResults, subskill.id);
      if (bandIndex(progress.band) >= bandIndex("consistent")) continue;
      candidates.push({ domain, subskill, progress, availability });
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) =>
    (bandIndex(a.progress.band) - bandIndex(b.progress.band)) ||
    (a.progress.attempts - b.progress.attempts) ||
    (a.domain.letter + a.subskill.id).localeCompare(b.domain.letter + b.subskill.id));
  const pick = candidates[0];
  const attempts = resultsForSubskill(cleanResults, pick.subskill.id);
  const practice = pick.subskill.practice[0];
  const hasEvidence = attempts.length > 0;
  const observation = hasEvidence
    ? `${attempts.length} completed assessment attempt${attempts.length === 1 ? "" : "s"} for "${pick.subskill.title}" (domain ${pick.domain.letter}) — current band "${pick.progress.band}".`
    : `No completed assessment yet for "${pick.subskill.title}" (domain ${pick.domain.letter}) — this is the entry point of its domain, not a measured weakness.`;
  const interpretation = hasEvidence
    ? `Interpretation (labelled): the band suggests this subskill is the least-progressed available one in its domain; practising it once may not move the band — the assessment type decides what counts.`
    : `Interpretation (labelled): with no local assessment data Forge picks a curriculum entry point rather than claiming a weakness.`;
  const recommendation = {
    schema: RECOMMENDATION_SCHEMA,
    id: `curriculum-${pick.subskill.id}-${now.getTime().toString(36)}`,
    createdAt: now.toISOString(),
    observation,
    interpretation,
    evidence: hasEvidence
      ? attempts.slice(-2).map((entry) => ({ id: entry.id, kind: "observation", label: `Curriculum result · ${entry.assessmentId}` }))
      : [],
    confidence: hasEvidence ? "medium" : "low",
    generalLesson: !hasEvidence,
    focus: {
      statement: `Work the "${pick.subskill.title}" subskill, then complete its ${pick.subskill.assessment.title}`,
      category: pick.domain.foundationId,
      drillRef: practice?.id ?? null,
    },
    successCriterion: `A new completed ${pick.subskill.assessment.type} result for ${pick.subskill.id} exists in the curriculum results, reviewed against this focus.`,
    reviewTrigger: { kind: "next-sessions", value: 3 },
    source: "rule",
    sampleSize: attempts.length,
  };
  const check = validateRecommendation(recommendation);
  if (!check.ok) throw new Error(`Curriculum recommendation failed contract validation: ${check.errors.join("; ")}`);
  return {
    recommendation: check.value ?? recommendation,
    subskill: pick.subskill,
    domain: pick.domain,
    progress: pick.progress,
    rationale: pick.availability.reason === "Available"
      ? `Selected as the weakest available subskill (band "${pick.progress.band}", ${pick.progress.attempts} attempt${pick.progress.attempts === 1 ? "" : "s"}) across the authored domains.`
      : pick.availability.reason,
  };
}

// Convenience lookups used by the UI.
export function getDomain(pack, domainId) {
  return (pack?.domains ?? []).find((domain) => domain.id === domainId) ?? null;
}

export function getSubskill(pack, sid) {
  return findSubskillIn(pack, sid);
}

export function listAuthoredDomains(pack = CURRICULUM_PACK) {
  return pack.domains.map((domain) => ({ id: domain.id, letter: domain.letter, title: domain.title, registerRange: domain.registerRange, subskills: domain.subskills.length }));
}

// ---------------------------------------------------------------------------
// The full pack: domains A/B/I (v7.1.0) + the R4-authored domains C–L. The
// merge is validated fail-closed at import time — a defective pack throws
// instead of shipping. The UI may render either pack; profile and focus
// engines accept any validated pack parameter.
// ---------------------------------------------------------------------------

const MERGED_DOMAINS = Object.freeze([...CURRICULUM_PACK.domains, ...CURRICULUM_PACKS_CL.domains]);
const MERGED_BOUNDARIES = Object.freeze([
  ...CURRICULUM_PACK.boundaries,
  ...CURRICULUM_PACKS_CL.boundaries.filter((boundary) => !CURRICULUM_PACK.boundaries.includes(boundary)),
]);

export const CURRICULUM_FULL_PACK = (() => {
  const candidate = Object.freeze({
    schema: CURRICULUM_SCHEMA,
    version: CURRICULUM_PACK_VERSION,
    generated: CURRICULUM_PACK.generated,
    boundaries: MERGED_BOUNDARIES,
    domains: MERGED_DOMAINS,
  });
  const check = validateCurriculumPack(candidate);
  if (!check.ok) {
    throw new Error(`Curriculum full pack failed fail-closed validation: ${check.errors.join("; ")}`);
  }
  return candidate;
})();

export function curriculumPackStats(pack = CURRICULUM_FULL_PACK) {
  return {
    domains: pack.domains.length,
    domainLetters: pack.domains.map((domain) => domain.letter).join(", "),
    subskills: pack.domains.reduce((sum, domain) => sum + domain.subskills.length, 0),
    lessons: pack.domains.reduce((sum, domain) => sum + domain.subskills.reduce((inner, subskill) => inner + subskill.lessons.length, 0), 0),
    practiceItems: pack.domains.reduce((sum, domain) => sum + domain.subskills.reduce((inner, subskill) => inner + subskill.practice.length, 0), 0),
  };
}
