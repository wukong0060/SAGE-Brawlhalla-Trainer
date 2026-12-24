export const ACADEMY_STORAGE_KEY = "forge.competitive-academy.v1";
export const ACADEMY_SCHEMA_VERSION = 1;

export const ACADEMY_TRACKS = Object.freeze([
  {
    id: "fundamentals", label: "Fundamentals",
    description: "Build consistent review habits, clear objectives and evidence-aware decisions.",
    focus: "Learning habits · evidence · consistency",
    outcomes: ["Separate observations from assumptions", "Use one controllable practice objective", "Compare similar samples fairly"]
  },
  {
    id: "game-sense", label: "Game Sense & Match Reading",
    description: "Read match context carefully, recognise patterns and keep alternative explanations visible.",
    focus: "Context · patterns · adaptation",
    outcomes: ["Describe what changed in a match", "Check patterns across comparable moments", "Record counterexamples and uncertainty"]
  },
  {
    id: "spacing-positioning", label: "Neutral & Spacing",
    description: "Understand relative position, stage space, approach distance and when to reset your position.",
    focus: "Stage space · distance · neutral movement",
    outcomes: ["Map centre, edge and available space", "Notice changes in relative distance", "Review positioning without guessing intent"]
  },
  {
    id: "movement-recovery", label: "Movement & Recovery",
    description: "Improve movement awareness, distinguish movement inputs from defensive inputs and study return-to-stage choices.",
    focus: "Movement · timing · recovery awareness",
    outcomes: ["Distinguish dash movement from dodge defence", "Recognise fast-fall timing in footage", "Track visible recovery resources and unknowns"]
  },
  {
    id: "tournament-iq", label: "Tournament IQ",
    description: "Prepare for a set, make one evidence-led adjustment and review how it carries into the next game.",
    focus: "Preparation · set review · adaptation",
    outcomes: ["Build a concise set plan", "Choose one adjustment at a time", "Capture useful between-game notes"]
  },
  {
    id: "mental-performance", label: "Mental Performance",
    description: "Develop sustainable focus routines, confidence calibration and healthy breaks.",
    focus: "Focus · composure · sustainable practice",
    outcomes: ["Set a controllable session intention", "Notice when focus is slipping", "Use reflection and breaks to keep practice sustainable"]
  }
]);

export const ACADEMY_ASSESSMENTS = Object.freeze({
  fundamentals: [
    { id: "fund-01", prompt: "A replay contains a timestamped input-state change, but you have no matching video. What can Forge safely report?", options: ["The recorded input state changed at that timestamp", "The character was definitely at the left edge", "The player intended a specific action", "The opponent was hit"], correct: 0, explanation: "The input timeline supports a statement about the recorded input state. Position, intent and hit confirmation need other evidence." },
    { id: "fund-02", prompt: "You notice the same behaviour in two moments. What is the strongest responsible conclusion?", options: ["It happens in every match", "It is a preliminary pattern worth checking in more examples", "It proves the player cannot adapt", "It establishes the cause of the match result"], correct: 1, explanation: "Two examples can suggest a pattern, but the sample is too small to establish a universal habit or cause." },
    { id: "fund-03", prompt: "A short highlight shows several excellent moments. What does it establish about consistency across a full set?", options: ["Consistency is proven", "The player never makes mistakes", "Very little without broader match context", "The player's rank is confirmed"], correct: 2, explanation: "A highlight is a selected sample. Full-match or multi-match evidence is needed to assess consistency." },
    { id: "fund-04", prompt: "You want to evaluate whether a practice change helped. Which approach gives the clearest comparison?", options: ["Change several habits at once", "Use one defined objective and compare similar review samples", "Only record the final result", "Choose the best-looking clip afterward"], correct: 1, explanation: "A focused objective and comparable samples make it easier to understand what changed without claiming more than the evidence supports." }
  ],
  "game-sense": [
    { id: "sense-01", prompt: "A video shows a repeated movement pattern in several comparable situations. What should you do first?", options: ["Record the examples and check whether the pattern repeats", "Assume it will happen in every match", "Ignore the match context", "Treat the pattern as proof of intent"], correct: 0, explanation: "Record comparable examples, context and exceptions before turning an observation into a stronger interpretation." },
    { id: "sense-02", prompt: "A replay ends before an important moment is visible. How should that event be labelled?", options: ["Confirmed outcome", "High-confidence movement read", "Unobserved or incomplete evidence", "Proof of a missed decision"], correct: 2, explanation: "When the relevant moment is missing, Forge should label the evidence incomplete rather than inventing an outcome." },
    { id: "sense-03", prompt: "Two possible explanations fit the same short clip. What is the best review practice?", options: ["Choose the more dramatic explanation", "Record both hypotheses and identify what extra evidence would distinguish them", "Treat both as facts", "Discard the clip"], correct: 1, explanation: "Keeping competing explanations visible helps prevent confirmation bias and clarifies what evidence is still needed." },
    { id: "sense-04", prompt: "A match situation changes after a stock is lost. What should a useful review include?", options: ["Only the final winner", "The new match context and the observations made after the change", "A conclusion based only on the previous phase", "An assumed explanation for the result"], correct: 1, explanation: "A change in stocks changes the context. Review should separate what happened before and after that point." }
  ],
  "spacing-positioning": [
    { id: "space-01", prompt: "You are reviewing three moments where the players move between centre stage and the edge. What is the most useful note?", options: ["Describe each player's visible position and how the available space changed", "Assume the player near the edge has already lost", "Record only who moved first", "Guess what each player intended"], correct: 0, explanation: "A position note should describe what is visible: relative location, stage area and how those changed. Outcome and intent require separate evidence." },
    { id: "space-02", prompt: "Two clips show similar movement, but one takes place near the centre and the other near an edge. How should you compare them?", options: ["Treat them as identical", "Keep the stage location as context because available space differs", "Ignore the location", "Assume the same result should occur"], correct: 1, explanation: "The stage area changes the amount of available space. Similar movement can have different context near the centre and near an edge." },
    { id: "space-03", prompt: "A player moves a long distance to follow an opponent who has left the main stage. What should your review check?", options: ["Only whether the pursuit succeeded", "The position they gave up, the space they retained and the visible return options", "The player's personality", "Whether the clip looks exciting"], correct: 1, explanation: "A useful positioning review considers both the space gained and the position or return options that were given up." },
    { id: "space-04", prompt: "You want to improve your awareness of spacing. Which practice record is most useful?", options: ["A single label saying good or bad", "Three timestamped distance/position observations with one uncertainty", "A prediction about every future exchange", "A rating based only on the final result"], correct: 1, explanation: "Several timestamped observations make the review repeatable. Keep estimates labelled as estimates when the footage does not show exact distance." }
  ],
  "movement-recovery": [
    { id: "move-01", prompt: "Which statement correctly separates a dash from a dodge in Brawlhalla?", options: ["A dash is a movement burst; a dodge is the action that grants brief invulnerability", "Both actions grant the same invulnerability", "A dash is only available in the air", "A dodge is simply a faster dash"], correct: 0, explanation: "The movement reference distinguishes dash movement from dodge invulnerability. Treating them as interchangeable leads to inaccurate review notes." },
    { id: "move-02", prompt: "What does fast-falling change?", options: ["It increases the rate of downward movement while airborne", "It restores all movement resources", "It pauses the match timer", "It changes the stage layout"], correct: 0, explanation: "Fast-fall is an airborne movement input that accelerates downward travel. The actual timing and result should be checked in the game rather than inferred from a replay input alone." },
    { id: "move-03", prompt: "A replay records directional inputs, but there is no video. What can it establish about a recovery route?", options: ["The exact world position throughout the route", "Whether the player definitely touched the wall", "The recorded inputs, but not the complete world-space route", "The exact amount of remaining air movement"], correct: 2, explanation: "Forge's replay data records input states, not a full world-position trace. A matching video is required to verify visible position and contact events." },
    { id: "move-04", prompt: "When reviewing a return-to-stage sequence, which set of details is most useful?", options: ["Visible position, available movement resources, wall/ground contact and remaining space", "Only the last input recorded", "A guess about the player's confidence", "Only the final stock count"], correct: 0, explanation: "A careful review combines visible position, the movement resources shown in footage and the space available. Keep any hidden or unclear state marked as unknown." }
  ],
  "tournament-iq": [
    { id: "tour-01", prompt: "In a best-of-five set, you lose the first game. What is the most useful first step before the next game?", options: ["Make several unrelated changes immediately", "Review a few concrete moments and choose one adjustment to test", "Assume the set is already decided", "Ignore the previous game entirely"], correct: 1, explanation: "A focused review creates a testable adjustment while avoiding rushed conclusions from one game." },
    { id: "tour-02", prompt: "Between tournament games, which note is most useful?", options: ["A clear observation, its context and one question to revisit", "A long list of every possible mistake", "A guess about the opponent's personality", "A rating of personal worth"], correct: 0, explanation: "A concise, evidence-linked note is easier to apply and revisit under time pressure." },
    { id: "tour-03", prompt: "Your preparation routine worked well at one event. What should you conclude before using it at every event?", options: ["It is guaranteed to work universally", "It is worth retaining and reviewing across more events", "It proves other routines are harmful", "It removes the need for rest"], correct: 1, explanation: "One successful event is useful evidence, but repeatability should be checked across different conditions." },
    { id: "tour-04", prompt: "A set has ended. Which review best supports future development?", options: ["Record only win or loss", "Separate preparation, observable decisions, match context and next practice objective", "Blame one moment for everything", "Compare yourself to a professional without matching context"], correct: 1, explanation: "A structured post-set review preserves context and turns the experience into a manageable next objective." }
  ],
  "mental-performance": [
    { id: "mental-01", prompt: "You notice frustration rising and your attention slipping during practice. What is a useful response?", options: ["Continue indefinitely to force improvement", "Take a planned short break and return with one clear objective", "Increase session length immediately", "Judge the entire session by one mistake"], correct: 1, explanation: "A planned break and a manageable focus can support sustainable practice. More time is not automatically better." },
    { id: "mental-02", prompt: "You feel very confident about an interpretation, but the clip is incomplete. What should you do?", options: ["Keep the conclusion as confirmed", "Lower the confidence label and note what is missing", "Ignore the missing section", "Replace evidence with intuition"], correct: 1, explanation: "Confidence should reflect the available evidence. An incomplete source requires a qualified conclusion." },
    { id: "mental-03", prompt: "Which goal is most useful for a single practice block?", options: ["Never make a mistake", "Reach a guaranteed rank by tonight", "Observe one specific behaviour and record what you learn", "Play until you are exhausted"], correct: 2, explanation: "A specific, controllable learning objective is more useful than an outcome that cannot be guaranteed." },
    { id: "mental-04", prompt: "Your self-rating says an exercise felt easy, but the assessment evidence is mixed. What is the best next step?", options: ["Increase difficulty dramatically", "Keep the result mixed and repeat a comparable assessment", "Delete the attempt", "Treat confidence as proof of mastery"], correct: 1, explanation: "Self-report and assessment evidence are different signals. A repeatable check helps calibrate confidence." }
  ]
});

export const ACADEMY_PRACTICE_BLOCKS = Object.freeze([
  { id: "foundation-review", track: "fundamentals", title: "Foundation review", minutes: 10, objective: "Practise separating direct observations from assumptions.", steps: ["Choose one replay or video segment.", "Write two observations supported by the source.", "Write one uncertainty that remains unresolved."] },
  { id: "input-observation", track: "fundamentals", title: "Input evidence check", minutes: 10, objective: "Understand what recorded input samples show and what they cannot establish.", steps: ["Choose a replay with input samples.", "Record one timestamp interval and one state change.", "Use matching video before making claims about visible movement."] },
  { id: "one-variable-review", track: "fundamentals", title: "One-variable review", minutes: 8, objective: "Make one learning objective clear enough to review consistently.", steps: ["Choose one observable habit to monitor.", "Keep the same objective across a short set of comparable samples.", "Record what changed and what did not."] },
  { id: "situation-study", track: "game-sense", title: "Situation study", minutes: 12, objective: "Review how match context changes across a short sequence.", steps: ["Choose two comparable match moments.", "Record visible context and what changed.", "List one alternative explanation."] },
  { id: "review-transfer", track: "game-sense", title: "Learning transfer review", minutes: 15, objective: "Check whether a previously studied idea is visible in a new sample.", steps: ["Select an earlier learning objective.", "Review a different match or video sample.", "Record supporting evidence, counterexamples and uncertainty."] },
  { id: "pattern-counterexample", track: "game-sense", title: "Pattern and counterexample check", minutes: 10, objective: "Test a suspected pattern without turning a few moments into a universal rule.", steps: ["Write one pattern as a question, not a conclusion.", "Find comparable examples and any counterexamples.", "Keep the confidence level proportional to the sample."] },
  { id: "stage-space-map", track: "spacing-positioning", title: "Stage-space map", minutes: 8, objective: "Improve awareness of centre, edge and available space.", steps: ["Pause at three moments in a match recording.", "Label each player's visible position relative to the centre and nearest edge.", "Describe how the available space changes between moments."] },
  { id: "distance-awareness", track: "spacing-positioning", title: "Relative-distance review", minutes: 10, objective: "Notice how relative distance changes during a match without guessing exact measurements.", steps: ["Choose a short continuous video segment.", "Mark three moments as near, middle or far using the same personal scale.", "Record one movement that changed the distance and one uncertainty."] },
  { id: "position-reset", track: "spacing-positioning", title: "Position reset review", minutes: 10, objective: "Review how a player regains useful stage position after moving toward an edge.", steps: ["Find a sequence where a player moves away from centre stage.", "Note the visible space they retain and the route back toward the stage.", "Compare the final position with the starting position."] },
  { id: "dash-dodge-recognition", track: "movement-recovery", title: "Dash and dodge recognition", minutes: 8, objective: "Separate ordinary movement bursts from the defensive dodge action.", steps: ["Use Training Mode to observe each input in a controlled setting.", "Record the input and the visible movement result separately.", "Write one sentence explaining why the two actions should not be labelled as the same thing."] },
  { id: "fast-fall-awareness", track: "movement-recovery", title: "Fast-fall awareness", minutes: 8, objective: "Recognise how downward movement changes when fast-fall is used.", steps: ["Use a short Training Mode session to observe airborne movement.", "Compare a normal descent with a fast-fall descent.", "Note timing differences without treating one repetition as a universal rule."] },
  { id: "recovery-resource-review", track: "movement-recovery", title: "Recovery resource review", minutes: 12, objective: "Build a careful picture of the visible movement resources used during a return to stage.", steps: ["Choose a video segment that shows a return-to-stage sequence.", "Note visible jumps, recovery action, wall contact and landing.", "Mark any state that the footage does not clearly show as unknown."] },
  { id: "set-prep", track: "tournament-iq", title: "Tournament set review", minutes: 12, objective: "Turn one set into a focused preparation note.", steps: ["Record the set format and available context.", "Choose one moment to review.", "Write one adjustment to test and one question to revisit."] },
  { id: "single-adjustment-plan", track: "tournament-iq", title: "Single-adjustment plan", minutes: 10, objective: "Make between-game changes deliberate and easy to evaluate.", steps: ["Write one observed issue from the previous game.", "Choose one adjustment that is within your control.", "After the next game, record whether the expected change was visible."] },
  { id: "set-notes-template", track: "tournament-iq", title: "Between-game notes", minutes: 8, objective: "Create a concise note you can revisit without overloading your attention.", steps: ["Write one observation and its timestamp or game context.", "Add one uncertainty or alternative explanation.", "Choose one question for the next game."] },
  { id: "focus-reset", track: "mental-performance", title: "Focus and reset routine", minutes: 8, objective: "Build a sustainable, repeatable start and finish to practice.", steps: ["Choose one controllable session objective.", "Check your focus before starting.", "Finish with a brief reflection and decide whether a break is due."] },
  { id: "session-boundary", track: "mental-performance", title: "Session boundary check", minutes: 6, objective: "Practise noticing when it is useful to pause or finish a session.", steps: ["Before starting, choose a reasonable end point.", "Notice whether attention or patience changes during the session.", "Take a break or finish when your planned boundary is reached."] },
  { id: "confidence-calibration", track: "mental-performance", title: "Confidence calibration", minutes: 8, objective: "Keep confidence aligned with the quality of the evidence.", steps: ["Write one conclusion from a match review.", "Label it as observed, interpretation or hypothesis.", "Lower the confidence label when important context is missing."] }
]);

function isRecord(value) { return value !== null && typeof value === "object" && !Array.isArray(value); }
function safeText(value, max = 240) { return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : ""; }
function safeDate(value) { return typeof value === "string" && Number.isFinite(new Date(value).getTime()) ? new Date(value).toISOString() : null; }
function safeInt(value, min, max) { if (value === null || value === undefined || value === "") return null; const n = Number(value); return Number.isInteger(n) && n >= min && n <= max ? n : null; }
function emptyState() { return { version: ACADEMY_SCHEMA_VERSION, goals: [], assessments: [], practices: [], readiness: [], assignments: [] }; }

export function loadAcademyState(storage) {
  if (!storage) return emptyState();
  try {
    const parsed = JSON.parse(storage.getItem(ACADEMY_STORAGE_KEY) || "null");
    if (!isRecord(parsed) || parsed.version !== ACADEMY_SCHEMA_VERSION) return emptyState();
    const goals = Array.isArray(parsed.goals) ? parsed.goals.slice(-30).filter(isRecord).map((item) => {
      const queue = ["1v1", "2v2", "3v3"].includes(item.queue) ? item.queue : null;
      const targetRating = safeInt(item.targetRating, 1, 10000);
      const id = safeText(item.id, 80);
      if (!queue || targetRating === null || !id) return null;
      const partnerId = typeof item.partnerId === "string" && /^\d{1,16}$/.test(item.partnerId) ? item.partnerId : "";
      return { id, queue, targetRating, baselineRating: safeInt(item.baselineRating, 0, 10000), profileId: safeText(item.profileId, 24), partnerId: queue === "2v2" ? partnerId : "", title: safeText(item.title, 100) || `${queue} rating goal`, createdAt: safeDate(item.createdAt), status: item.status === "paused" ? "paused" : "active" };
    }).filter(Boolean) : [];
    const assessments = Array.isArray(parsed.assessments) ? parsed.assessments.slice(-200).filter(isRecord).map((item) => {
      const track = ACADEMY_TRACKS.some((entry) => entry.id === item.track) ? item.track : null;
      const score = safeInt(item.score, 0, 100);
      const total = safeInt(item.total, 1, 100);
      const correct = safeInt(item.correct, 0, total ?? 0);
      const id = safeText(item.id, 80);
      const createdAt = safeDate(item.createdAt);
      if (!track || score === null || total === null || correct === null || !id || !createdAt) return null;
      return { id, track, score, total, correct, confidence: safeInt(item.confidence, 1, 5) ?? 3, createdAt, durationSeconds: safeInt(item.durationSeconds, 0, 86400) ?? 0 };
    }).filter(Boolean) : [];
    const practices = Array.isArray(parsed.practices) ? parsed.practices.slice(-300).filter(isRecord).map((item) => {
      const block = ACADEMY_PRACTICE_BLOCKS.find((entry) => entry.id === item.blockId);
      const minutes = safeInt(item.minutes, 1, 180);
      const id = safeText(item.id, 80);
      const createdAt = safeDate(item.createdAt);
      if (!block || minutes === null || !id || !createdAt) return null;
      return { id, blockId: block.id, track: block.track, minutes, reflection: safeText(item.reflection, 400), createdAt };
    }).filter(Boolean) : [];
    const readiness = Array.isArray(parsed.readiness) ? parsed.readiness.slice(-90).filter(isRecord).map((item) => ({
      id: safeText(item.id, 80), date: safeDate(item.date), focus: safeText(item.focus, 180), prepared: item.prepared === true
    })).filter((item) => item.id && item.date) : [];
    const assignments = Array.isArray(parsed.assignments) ? parsed.assignments.slice(-100).filter(isRecord).map((item) => {
      const id = safeText(item.id, 80);
      const track = ACADEMY_TRACKS.some((entry) => entry.id === item.track) ? item.track : null;
      const title = safeText(item.title, 120);
      const description = safeText(item.description, 700);
      const createdAt = safeDate(item.createdAt);
      if (!id || !track || !title || !description || !createdAt) return null;
      const sourceReportIds = Array.isArray(item.sourceReportIds) ? [...new Set(item.sourceReportIds.filter((value) => typeof value === "string").map((value) => safeText(value, 100)).filter(Boolean))].slice(0, 30) : [];
      const sourceEntryIds = Array.isArray(item.sourceEntryIds) ? [...new Set(item.sourceEntryIds.filter((value) => typeof value === "string").map((value) => safeText(value, 100)).filter(Boolean))].slice(0, 40) : [];
      const practiceCycleIds = Array.isArray(item.practiceCycleIds) ? [...new Set(item.practiceCycleIds.filter((value) => typeof value === "string").map((value) => safeText(value, 100)).filter(Boolean))].slice(0, 40) : [];
      return { id, track, title, description, sourceReportIds, sourceEntryIds, developmentGoalId: safeText(item.developmentGoalId, 100) || null, practiceCycleIds, createdAt, status: item.status === "completed" ? "completed" : "active" };
    }).filter(Boolean) : [];
    return { version: ACADEMY_SCHEMA_VERSION, goals, assessments, practices, readiness, assignments };
  } catch { return emptyState(); }
}

export function saveAcademyState(storage, state) {
  if (!storage) return false;
  try {
    const safe = loadAcademyState({ getItem: () => JSON.stringify(state) });
    storage.setItem(ACADEMY_STORAGE_KEY, JSON.stringify(safe));
    return true;
  } catch { return false; }
}

export function createRankGoal(state, input, now = new Date()) {
  const queue = ["1v1", "2v2", "3v3"].includes(input?.queue) ? input.queue : null;
  const targetRating = safeInt(input?.targetRating, 1, 10000);
  if (!queue || targetRating === null) throw new Error("Choose a ranked queue and enter a valid target rating.");
  if ((state.goals ?? []).filter((goal) => goal.status === "active" && goal.queue === queue).length >= 3) throw new Error("You can have up to three active goals for each queue.");
  const baselineRating = safeInt(input?.baselineRating, 0, 10000);
  if (baselineRating !== null && targetRating <= baselineRating) throw new Error("The target rating must be higher than the current saved rating.");
  const partnerId = typeof input?.partnerId === "string" && /^\d{1,16}$/.test(input.partnerId) ? input.partnerId : "";
  if (queue === "2v2" && !partnerId) throw new Error("Choose a specific ranked 2v2 partner before creating this goal.");
  const goal = { id: `rank-goal-${now.getTime()}-${(state.goals ?? []).length + 1}`, queue, targetRating, baselineRating, profileId: safeText(input?.profileId, 24), partnerId: queue === "2v2" ? partnerId : "", title: safeText(input?.title, 100) || `${queue} rating goal`, createdAt: now.toISOString(), status: "active" };
  return { ...loadAcademyState({ getItem: () => JSON.stringify(state) }), goals: [...(state.goals ?? []), goal].slice(-30) };
}

export function setRankGoalStatus(state, goalId, status) {
  if (!['active', 'paused'].includes(status)) throw new Error("Unsupported rank-goal status.");
  const normalized = loadAcademyState({ getItem: () => JSON.stringify(state) });
  if (!normalized.goals.some((goal) => goal.id === goalId)) throw new Error("Rank goal was not found.");
  return { ...normalized, goals: normalized.goals.map((goal) => goal.id === goalId ? { ...goal, status } : goal) };
}

export function removeRankGoal(state, goalId) {
  const normalized = loadAcademyState({ getItem: () => JSON.stringify(state) });
  return { ...normalized, goals: normalized.goals.filter((goal) => goal.id !== goalId) };
}

export function evaluateRankGoal(goal, snapshots = []) {
  const queueSnapshots = snapshots.filter((item) => item.queue === goal.queue && (!goal.profileId || item.brawlhallaId === goal.profileId) && (goal.queue !== "2v2" || (goal.partnerId && item.partnerId === goal.partnerId))).sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)));
  const latest = queueSnapshots.at(-1) ?? null;
  const currentRating = Number.isFinite(latest?.rating) ? latest.rating : null;
  const baseline = Number.isFinite(goal.baselineRating) ? goal.baselineRating : null;
  const span = baseline !== null ? goal.targetRating - baseline : null;
  const progressPercent = currentRating === null || span === null || span <= 0 ? null : Math.max(0, Math.min(100, Math.round(((currentRating - baseline) / span) * 100)));
  return { currentRating, baselineRating: baseline, targetRating: goal.targetRating, remaining: currentRating === null ? null : Math.max(0, goal.targetRating - currentRating), progressPercent, reached: currentRating !== null && currentRating >= goal.targetRating, latestSnapshotAt: latest?.capturedAt ?? null, snapshotCount: queueSnapshots.length, note: "Progress uses the most recently synced rating snapshot. It is not a prediction or match-by-match history." };
}

export function recordAssessment(state, input, now = new Date()) {
  const track = ACADEMY_TRACKS.find((item) => item.id === input?.track);
  const total = safeInt(input?.total, 1, 100);
  const correct = safeInt(input?.correct, 0, total ?? 0);
  if (!track || total === null || correct === null) throw new Error("Assessment result is invalid.");
  const confidence = safeInt(input?.confidence, 1, 5) ?? 3;
  const result = { id: `academy-assessment-${now.getTime()}-${(state.assessments ?? []).length + 1}`, track: track.id, correct, total, score: Math.round(correct / total * 100), confidence, durationSeconds: safeInt(input?.durationSeconds, 0, 86400) ?? 0, createdAt: now.toISOString() };
  const normalized = loadAcademyState({ getItem: () => JSON.stringify(state) });
  return { ...normalized, assessments: [...normalized.assessments, result].slice(-200) };
}

export function recordAcademyPractice(state, input, now = new Date()) {
  const block = ACADEMY_PRACTICE_BLOCKS.find((item) => item.id === input?.blockId);
  const minutes = safeInt(input?.minutes, 1, 180);
  if (!block || minutes === null) throw new Error("Choose a valid practice block and duration.");
  const record = { id: `academy-practice-${now.getTime()}-${(state.practices ?? []).length + 1}`, blockId: block.id, track: block.track, minutes, reflection: safeText(input?.reflection, 400), createdAt: now.toISOString() };
  const normalized = loadAcademyState({ getItem: () => JSON.stringify(state) });
  return { ...normalized, practices: [...normalized.practices, record].slice(-300) };
}

export function recordReadinessCheck(state, input = {}, now = new Date()) {
  const normalized = loadAcademyState({ getItem: () => JSON.stringify(state) });
  const date = now.toISOString().slice(0, 10);
  const record = { id: `readiness-${date}`, date: now.toISOString(), focus: safeText(input.focus, 180), prepared: input.prepared === true };
  const readiness = normalized.readiness.filter((item) => item.date.slice(0, 10) !== date);
  return { ...normalized, readiness: [...readiness, record].slice(-90) };
}

export function createAcademyAssignment(state, input = {}, now = new Date()) {
  const track = ACADEMY_TRACKS.find((item) => item.id === input.track);
  const title = safeText(input.title, 120);
  const description = safeText(input.description, 700);
  if (!track || !title || !description) throw new Error("A valid learning track, title and description are required.");
  const normalized = loadAcademyState({ getItem: () => JSON.stringify(state) });
  if (normalized.assignments.some((item) => item.status === "active" && item.title === title)) {
    throw new Error("An active assignment with this title already exists.");
  }
  const sourceReportIds = Array.isArray(input.sourceReportIds)
    ? [...new Set(input.sourceReportIds.filter((value) => typeof value === "string").map((value) => safeText(value, 100)).filter(Boolean))].slice(0, 30)
    : [];
  const assignment = {
    id: `academy-assignment-${now.getTime()}-${normalized.assignments.length + 1}`,
    track: track.id, title, description, sourceReportIds,
    sourceEntryIds: [], developmentGoalId: null, practiceCycleIds: [],
    createdAt: now.toISOString(), status: "active"
  };
  return { ...normalized, assignments: [...normalized.assignments, assignment].slice(-100) };
}

export function linkAcademyAssignment(state, assignmentId, links = {}) {
  const normalized = loadAcademyState({ getItem: () => JSON.stringify(state) });
  if (!normalized.assignments.some((item) => item.id === assignmentId)) throw new Error("Academy assignment was not found.");
  const cleanIds = (values, limit = 40) => Array.isArray(values)
    ? [...new Set(values.filter((value) => typeof value === "string").map((value) => safeText(value, 100)).filter(Boolean))].slice(0, limit)
    : [];
  const updated = normalized.assignments.map((item) => item.id !== assignmentId ? item : {
    ...item,
    developmentGoalId: item.developmentGoalId || safeText(links.developmentGoalId, 100) || null,
    sourceEntryIds: cleanIds([...(item.sourceEntryIds ?? []), ...(links.sourceEntryIds ?? [])]),
    practiceCycleIds: cleanIds([...(item.practiceCycleIds ?? []), ...(links.practiceCycleIds ?? [])]),
    sourceReportIds: cleanIds([...(item.sourceReportIds ?? []), ...(links.sourceReportIds ?? [])], 30)
  });
  return { ...normalized, assignments: updated };
}

export function setAcademyAssignmentStatus(state, assignmentId, status) {
  if (!["active", "completed"].includes(status)) throw new Error("Unsupported assignment status.");
  const normalized = loadAcademyState({ getItem: () => JSON.stringify(state) });
  if (!normalized.assignments.some((item) => item.id === assignmentId)) throw new Error("Academy assignment was not found.");
  return { ...normalized, assignments: normalized.assignments.map((item) => item.id === assignmentId ? { ...item, status } : item) };
}

export function getAcademySummary(state, now = new Date()) {
  const normalized = loadAcademyState({ getItem: () => JSON.stringify(state) });
  const since = now.getTime() - 7 * 86400000;
  const weekPractices = normalized.practices.filter((item) => new Date(item.createdAt).getTime() >= since);
  const weekAssessments = normalized.assessments.filter((item) => new Date(item.createdAt).getTime() >= since);
  const scoreTotal = normalized.assessments.reduce((sum, item) => sum + item.score, 0);
  return {
    activeGoals: normalized.goals.filter((goal) => goal.status === "active").length,
    assessments: normalized.assessments.length,
    averageAssessmentScore: normalized.assessments.length ? Math.round(scoreTotal / normalized.assessments.length) : null,
    practiceCount: normalized.practices.length,
    practiceMinutes: normalized.practices.reduce((sum, item) => sum + item.minutes, 0),
    weeklyMinutes: weekPractices.reduce((sum, item) => sum + item.minutes, 0),
    weeklyAssessments: weekAssessments.length,
    latestAssessment: normalized.assessments.at(-1) ?? null,
    latestPractice: normalized.practices.at(-1) ?? null
  };
}


export function createAcademyPack(state, exportedAt = new Date().toISOString()) {
  const data = loadAcademyState({ getItem: () => JSON.stringify(state) });
  return { format: "forge-competitive-academy", version: ACADEMY_SCHEMA_VERSION, exportedAt: safeDate(exportedAt), data };
}

export function parseAcademyPack(text, { maxBytes = 512 * 1024 } = {}) {
  if (typeof text !== "string" || text.length > maxBytes) throw new Error("Academy backup must be text smaller than 512 KB.");
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("Academy backup is not valid JSON."); }
  if (!isRecord(parsed) || parsed.format !== "forge-competitive-academy" || parsed.version !== ACADEMY_SCHEMA_VERSION || !isRecord(parsed.data) || parsed.data.version !== ACADEMY_SCHEMA_VERSION) {
    throw new Error("This is not a supported Forge Competitive Academy backup.");
  }
  return createAcademyPack(parsed.data, parsed.exportedAt).data;
}

export function previewAcademyImport(currentState, incomingState) {
  const current = loadAcademyState({ getItem: () => JSON.stringify(currentState) });
  const incoming = loadAcademyState({ getItem: () => JSON.stringify(incomingState) });
  const categories = ["goals", "assessments", "practices", "readiness", "assignments"];
  const additions = {};
  const duplicates = {};
  const conflicts = {};
  for (const key of categories) {
    const byId = new Map(current[key].map((item) => [item.id, item]));
    const seenIncoming = new Map();
    additions[key] = [];
    duplicates[key] = [];
    conflicts[key] = [];
    for (const item of incoming[key]) {
      if (byId.has(item.id)) {
        (JSON.stringify(byId.get(item.id)) === JSON.stringify(item) ? duplicates[key] : conflicts[key]).push(item);
        continue;
      }
      if (seenIncoming.has(item.id)) {
        (JSON.stringify(seenIncoming.get(item.id)) === JSON.stringify(item) ? duplicates[key] : conflicts[key]).push(item);
        continue;
      }
      seenIncoming.set(item.id, item);
      additions[key].push(item);
    }
  }
  return {
    additions, duplicates, conflicts,
    additionCount: categories.reduce((sum, key) => sum + additions[key].length, 0),
    duplicateCount: categories.reduce((sum, key) => sum + duplicates[key].length, 0),
    conflictCount: categories.reduce((sum, key) => sum + conflicts[key].length, 0)
  };
}

export function mergeAcademyImport(currentState, preview) {
  if (!preview || preview.conflictCount > 0) throw new Error("Resolve conflicting Academy record IDs before importing.");
  const current = loadAcademyState({ getItem: () => JSON.stringify(currentState) });
  const merge = (key, limit) => [...current[key], ...(preview.additions?.[key] ?? [])].slice(-limit);
  const merged = {
    version: ACADEMY_SCHEMA_VERSION,
    goals: merge("goals", 30),
    assessments: merge("assessments", 200),
    practices: merge("practices", 300),
    readiness: merge("readiness", 90),
    assignments: merge("assignments", 100)
  };
  return loadAcademyState({ getItem: () => JSON.stringify(merged) });
}
