export const PROGRESS_STORAGE_KEY = "forge.training-progress.v2";
export const PROGRESS_SCHEMA_VERSION = 3;

export const PRACTICE_FOCUSES = [
  "Balanced review",
  "Replay observation",
  "Movement awareness",
  "Stage awareness",
  "Input rhythm",
  "Decision reflection",
  "Mechanics vocabulary"
];

// Guided, non-weapon-specific practice programmes. Each block is an observable
// task that can be completed in Training Mode or during a replay review.
export const TRAINING_PROGRAMS = [
  {
    id: "movement-control",
    title: "Movement control",
    track: "Movement & Recovery",
    academyTrack: "movement-recovery",
    focus: "Movement awareness",
    durationMinutes: 12,
    level: "Foundation",
    objective: "Build deliberate movement habits and recognise when extra inputs are not helping your position.",
    environment: "Standard Training or a short recorded match",
    blocks: [
      "Use a consistent starting position and move between the centre and both sides of the stage at a comfortable pace.",
      "Repeat the route while focusing on clean direction changes and returning to a neutral input when you have reached your intended position.",
      "Review one short section and identify a movement choice that clearly improved or reduced your available space."
    ],
    reflection: "Which movement choice felt most deliberate, and what visible result supports that observation?"
  },
  {
    id: "stage-space",
    title: "Stage-space awareness",
    track: "Neutral & Spacing",
    academyTrack: "spacing-positioning",
    focus: "Stage awareness",
    durationMinutes: 12,
    level: "Foundation",
    objective: "Notice distance, centre position and boundary pressure without relying on guesses about hidden game state.",
    environment: "Standard Training with a stationary bot, or a match recording",
    blocks: [
      "Choose three moments at different distances from the centre and describe your position relative to the opponent and nearest edge.",
      "Move between a central position and a boundary position, then pause to compare the space available in each location.",
      "Review a match moment where your available space changed and record the visible cue that signalled the change."
    ],
    reflection: "When did your position give you the most room to respond, and what evidence shows that?"
  },
  {
    id: "defensive-awareness",
    title: "Defensive awareness",
    track: "Game Sense & Match Reading",
    academyTrack: "game-sense",
    focus: "Decision reflection",
    durationMinutes: 14,
    level: "Intermediate",
    objective: "Review defensive choices in context and avoid repeating an input automatically when the situation changes.",
    environment: "Standard Training bot settings or replay plus companion video",
    blocks: [
      "Review three pressure moments and pause before your defensive movement input where the recording allows it.",
      "For each moment, describe the visible position and direction of movement before recording what you chose.",
      "Compare the outcomes and identify whether the same choice was useful in every situation or only in one context."
    ],
    reflection: "What cue could help you vary your response instead of repeating the same choice?"
  },
  {
    id: "recovery-awareness",
    title: "Recovery awareness",
    track: "Movement & Recovery",
    academyTrack: "movement-recovery",
    focus: "Stage awareness",
    durationMinutes: 12,
    level: "Intermediate",
    objective: "Improve awareness of off-stage position, remaining space and the route back to the platform.",
    environment: "Standard Training or replay footage",
    blocks: [
      "In Training Mode, observe how your position changes as you move away from the main platform and return to it.",
      "Repeat from a different starting position and notice how the available route and remaining space differ.",
      "Review one off-stage moment from a match and write down the earliest visible cue that mattered to your return."
    ],
    reflection: "Which position cue would you like to notice earlier next time?"
  },
  {
    id: "replay-review",
    title: "Replay evidence review",
    track: "Fundamentals",
    academyTrack: "fundamentals",
    focus: "Replay observation",
    durationMinutes: 15,
    level: "Foundation",
    objective: "Turn a replay into a reliable observation while keeping recorded inputs separate from visible game outcomes.",
    environment: "Forge Replay Data Viewer; companion video when available",
    blocks: [
      "Choose one short exchange and record two facts that are directly visible in the video or explicitly stored in the replay.",
      "Write one interpretation separately and label anything the available sources cannot verify as uncertain.",
      "Choose one behaviour to observe in your next match and state what evidence would confirm or challenge your idea."
    ],
    reflection: "Which statement was directly observed, and which one was an interpretation?"
  },
  {
    id: "match-transfer",
    title: "Focused match transfer",
    track: "Tournament IQ",
    academyTrack: "tournament-iq",
    focus: "Balanced review",
    durationMinutes: 20,
    level: "Intermediate",
    objective: "Carry one practice intention into a short set, then review whether you remembered to apply it.",
    environment: "A short set of matches and a post-match note",
    blocks: [
      "Choose one controllable focus, such as checking stage position before moving or varying a repeated defensive response.",
      "Play a short set while monitoring only that focus; do not try to change several habits at once.",
      "After the set, record one example where you remembered the focus and one situation that still needs review."
    ],
    reflection: "Did your chosen focus appear in real matches, and what is one useful next adjustment?"
  }
];

export const TRAINING_DRILLS = [
  {
    id: "observe-first",
    title: "Observe before concluding",
    category: "Decision awareness",
    duration: "3 min",
    level: "Foundation",
    objective: "Separate what the recording proves from what you are assuming.",
    steps: [
      "Watch one short exchange without pausing.",
      "Watch again and write down only visible positions, movement and timing cues.",
      "Add one uncertainty that the footage does not resolve."
    ],
    reflection: "Which conclusion did you initially make before checking the footage?"
  },
  {
    id: "space-awareness",
    title: "Stage-space awareness",
    category: "Positioning",
    duration: "4 min",
    level: "Foundation",
    objective: "Notice stage position and the amount of visible space available.",
    steps: [
      "Pause at three moments in a match recording.",
      "Describe each player's visible location relative to the centre and nearest edge.",
      "Compare how the available space changes between moments."
    ],
    reflection: "At which moment did the visible stage space change most noticeably?"
  },
  {
    id: "movement-review",
    title: "Movement consistency review",
    category: "Movement",
    duration: "4 min",
    level: "Foundation",
    objective: "Review directional input as a pattern without treating frequency as skill.",
    steps: [
      "Review a short section of your recording at normal speed.",
      "Note when directional input changes or returns to neutral.",
      "Check the video to see what was visibly happening at those moments."
    ],
    reflection: "Which movement change had a clear visible context?"
  },
  {
    id: "defence-review",
    title: "Defensive movement review",
    category: "Awareness",
    duration: "4 min",
    level: "Intermediate",
    objective: "Connect a defensive-movement input to the situation visible in the recording.",
    steps: [
      "Choose three defensive-movement moments from a replay and video.",
      "Pause just before each input and describe the visible situation.",
      "Watch the result and record what changed; do not infer intent from the input alone."
    ],
    reflection: "What visible cue was easiest to verify?"
  },
  {
    id: "recovery-review",
    title: "Return-to-stage awareness",
    category: "Positioning",
    duration: "5 min",
    level: "Intermediate",
    objective: "Understand how visible position and remaining space affect a return to the stage.",
    steps: [
      "Find one moment where your character is away from the main stage.",
      "Describe the visible position and available space without guessing hidden state.",
      "Review the outcome and note one cue you could identify earlier."
    ],
    reflection: "Which visible position cue mattered most in this sequence?"
  },
  {
    id: "post-match-review",
    title: "One-match learning loop",
    category: "Reflection",
    duration: "5 min",
    level: "Foundation",
    objective: "Turn one replay into a small, testable observation goal.",
    steps: [
      "Choose one KO or important momentum change.",
      "Write down two observations and one uncertainty.",
      "Choose one behaviour to observe in your next match."
    ],
    reflection: "What single behaviour will you observe in your next match?"
  },
  {
    id: "sample-size-check",
    title: "Sample-size reality check",
    category: "Decision awareness",
    duration: "3 min",
    level: "Foundation",
    objective: "Avoid treating a small number of repeated observations as a rule.",
    steps: [
      "Find a pattern you noticed more than once.",
      "Count how many comparable examples actually support it.",
      "Write an alternative explanation and what evidence would distinguish it."
    ],
    reflection: "How strong is your evidence: early clue, repeated pattern or well-supported finding?"
  },
  {
    id: "input-rhythm",
    title: "Input-rhythm awareness",
    category: "Timing",
    duration: "4 min",
    level: "Intermediate",
    objective: "Understand timestamp spacing and state changes without confusing them with reaction speed.",
    steps: [
      "Open the input timeline for a replay with timestamped samples.",
      "Compare a steady section with a section containing larger timestamp gaps.",
      "Check the matching video before deciding whether the gap reflects missing samples or a visible pause."
    ],
    reflection: "What can the timestamps prove, and what can only the video show?"
  },
  {
    id: "timeline-calibration",
    title: "Timeline calibration",
    category: "Timing",
    duration: "4 min",
    level: "Intermediate",
    objective: "Get comfortable translating replay timestamps into video time.",
    steps: [
      "Choose one recorded event with a timestamp in milliseconds.",
      "Convert milliseconds to seconds and locate the same moment in Watch Lab.",
      "Adjust the video offset only when the recording starts later than the replay."
    ],
    reflection: "Was the replay and video alignment exact, approximate or still uncertain?"
  },
  {
    id: "confidence-ladder",
    title: "Confidence calibration",
    category: "Reflection",
    duration: "3 min",
    level: "Intermediate",
    objective: "Label findings with a confidence level that matches the available evidence.",
    steps: [
      "Write one claim about a match moment.",
      "Label it observed, supported interpretation or hypothesis.",
      "Lower the confidence label when the source does not directly show the detail."
    ],
    reflection: "Which claim needed a lower confidence label after review?"
  },
  {
    id: "one-variable-practice",
    title: "One-variable practice block",
    category: "Practice planning",
    duration: "5 min",
    level: "Foundation",
    objective: "Keep a practice block focused so the result is easier to evaluate.",
    steps: [
      "Choose one observable habit to monitor.",
      "Use a short set of matches or a replay segment as your sample.",
      "Review only that habit before choosing the next practice focus."
    ],
    reflection: "What did you keep constant, and what did you learn?"
  },
  {
    id: "evidence-vs-inference",
    title: "Evidence versus inference",
    category: "Replay literacy",
    duration: "4 min",
    level: "Intermediate",
    objective: "Recognise the limits of replay input data and avoid inventing unseen game state.",
    steps: [
      "Choose one replay input event and note its timestamp and stored state.",
      "Write what the event directly records.",
      "List what it cannot reveal without video or additional game-state data."
    ],
    reflection: "What did you avoid claiming because the replay did not contain that evidence?"
  }
];

function emptyProgress() {
  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    grades: [],
    drills: {},
    sessions: [],
    updatedAt: null
  };
}

function safeText(value, max = 500) {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function safeDate(value) {
  if (typeof value !== "string" || !Number.isFinite(new Date(value).getTime())) return "";
  return value.slice(0, 40);
}

export function normalizeProgress(input) {
  const clean = emptyProgress();
  if (!input || typeof input !== "object" || ![1, 2, PROGRESS_SCHEMA_VERSION].includes(input.schemaVersion)) return clean;

  if (Array.isArray(input.grades)) {
    clean.grades = input.grades.slice(-500).filter((item) => item && typeof item === "object")
      .map((item, index) => ({
        id: safeText(item.id, 80) || `grade-import-${index + 1}`,
        createdAt: safeDate(item.createdAt),
        label: safeText(item.label, 120),
        grade: safeText(item.grade, 40),
        score: Number.isFinite(item.score) ? Math.max(0, Math.min(100, Math.round(item.score))) : 0,
        habit: safeText(item.habit, 500),
        next: safeText(item.next, 500)
      }));
  }

  if (input.drills && typeof input.drills === "object" && !Array.isArray(input.drills)) {
    for (const drill of TRAINING_DRILLS) {
      const record = input.drills[drill.id];
      if (!record || typeof record !== "object") continue;
      clean.drills[drill.id] = {
        completedCount: Number.isInteger(record.completedCount) ? Math.max(0, Math.min(10000, record.completedCount)) : 0,
        lastCompletedAt: safeDate(record.lastCompletedAt),
        reflection: safeText(record.reflection, 1000),
        academyAssignmentId: safeText(record.academyAssignmentId, 100)
      };
    }
  }

  if (Array.isArray(input.sessions)) {
    clean.sessions = input.sessions.slice(-500).filter((item) => item && typeof item === "object")
      .map((item, index) => ({
        id: safeText(item.id, 80) || `session-import-${index + 1}`,
        createdAt: safeDate(item.createdAt),
        focus: PRACTICE_FOCUSES.includes(item.focus) ? item.focus : "Balanced review",
        minutes: Number.isFinite(item.minutes) ? Math.max(1, Math.min(180, Math.round(item.minutes))) : 1,
        note: safeText(item.note, 500),
        programId: TRAINING_PROGRAMS.some((program) => program.id === item.programId) ? item.programId : "",
        completedBlocks: Number.isInteger(item.completedBlocks) ? Math.max(0, Math.min(10, item.completedBlocks)) : 0,
        totalBlocks: Number.isInteger(item.totalBlocks) ? Math.max(0, Math.min(10, item.totalBlocks)) : 0,
        focusBefore: Number.isInteger(item.focusBefore) && item.focusBefore >= 1 && item.focusBefore <= 5 ? item.focusBefore : null,
        focusAfter: Number.isInteger(item.focusAfter) && item.focusAfter >= 1 && item.focusAfter <= 5 ? item.focusAfter : null
      })).filter((item) => item.createdAt);
  }

  clean.updatedAt = safeDate(input.updatedAt) || null;
  return clean;
}

export function loadProgress(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") return emptyProgress();
  try {
    const raw = storage.getItem(PROGRESS_STORAGE_KEY) ?? storage.getItem("forge.training-progress.v1");
    return raw ? normalizeProgress(JSON.parse(raw)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const normalized = normalizeProgress(progress);
    normalized.updatedAt = new Date().toISOString();
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function addScenarioGrade(progress, result, now = new Date()) {
  const next = normalizeProgress(progress);
  next.grades.push({
    id: `grade-${now.getTime()}-${next.grades.length + 1}`,
    createdAt: now.toISOString(),
    label: safeText(result?.label, 120),
    grade: safeText(result?.grade, 40),
    score: Number.isFinite(result?.score) ? Math.max(0, Math.min(100, Math.round(result.score))) : 0,
    habit: safeText(result?.habit, 500),
    next: safeText(result?.next, 500)
  });
  next.grades = next.grades.slice(-500);
  next.updatedAt = now.toISOString();
  return next;
}

export function completeTrainingDrill(progress, drillId, reflection = "", now = new Date()) {
  if (!TRAINING_DRILLS.some((drill) => drill.id === drillId)) throw new Error("Unknown training drill.");
  const next = normalizeProgress(progress);
  const existing = next.drills[drillId] ?? { completedCount: 0, lastCompletedAt: "", reflection: "" };
  next.drills[drillId] = {
    completedCount: Math.min(10000, existing.completedCount + 1),
    lastCompletedAt: now.toISOString(),
    reflection: safeText(reflection, 1000),
    academyAssignmentId: existing.academyAssignmentId ?? ""
  };
  next.updatedAt = now.toISOString();
  return next;
}

export function linkTrainingDrillAssignment(progress, drillId, assignmentId) {
  if (!TRAINING_DRILLS.some((drill) => drill.id === drillId)) throw new Error("Unknown training drill.");
  const cleanId = safeText(assignmentId, 100);
  if (!cleanId) throw new Error("Choose a valid Academy assignment.");
  const next = normalizeProgress(progress);
  const existing = next.drills[drillId] ?? { completedCount: 0, lastCompletedAt: "", reflection: "", academyAssignmentId: "" };
  next.drills[drillId] = { ...existing, academyAssignmentId: cleanId };
  next.updatedAt = new Date().toISOString();
  return next;
}

export function logPracticeSession(progress, session, now = new Date()) {
  const focus = PRACTICE_FOCUSES.includes(session?.focus) ? session.focus : "Balanced review";
  const minutes = Number(session?.minutes);
  if (!Number.isFinite(minutes) || !Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
    throw new Error("Practice duration must be a whole number from 1 to 180 minutes.");
  }
  const programId = safeText(session?.programId, 80);
  const program = programId ? TRAINING_PROGRAMS.find((item) => item.id === programId) : null;
  if (programId && !program) throw new Error("Choose a valid Training Dojo programme.");
  const completedBlocks = Number.isInteger(session?.completedBlocks) ? session.completedBlocks : 0;
  const totalBlocks = Number.isInteger(session?.totalBlocks) ? session.totalBlocks : 0;
  if (program && (totalBlocks !== program.blocks.length || completedBlocks !== totalBlocks)) {
    throw new Error("Complete every programme block before logging this guided session.");
  }
  const cleanRating = (value) => Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
  const next = normalizeProgress(progress);
  next.sessions.push({
    id: `session-${now.getTime()}-${next.sessions.length + 1}`,
    createdAt: now.toISOString(),
    focus,
    minutes,
    note: safeText(session?.note, 500),
    programId: program?.id ?? "",
    completedBlocks: program ? completedBlocks : 0,
    totalBlocks: program ? totalBlocks : 0,
    focusBefore: cleanRating(session?.focusBefore),
    focusAfter: cleanRating(session?.focusAfter)
  });
  next.sessions = next.sessions.slice(-500);
  next.updatedAt = now.toISOString();
  return next;
}

function dateKey(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function summarizeProgress(progress, now = new Date()) {
  const normalized = normalizeProgress(progress);
  const gradeCount = normalized.grades.length;
  const averageScore = gradeCount
    ? Math.round(normalized.grades.reduce((sum, item) => sum + item.score, 0) / gradeCount)
    : null;
  const drillCounts = Object.values(normalized.drills).reduce((sum, item) => sum + item.completedCount, 0);
  const mostRecentGrade = normalized.grades.at(-1) ?? null;
  const sessionDays = [...new Set(normalized.sessions.map((item) => dateKey(item.createdAt)).filter(Boolean))].sort();
  const today = new Date(now);
  const todayKey = dateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = dateKey(yesterday);
  let streakCursor = sessionDays.includes(todayKey) ? todayKey : sessionDays.includes(yesterdayKey) ? yesterdayKey : null;
  let currentStreak = 0;
  while (streakCursor && sessionDays.includes(streakCursor)) {
    currentStreak++;
    const previous = new Date(`${streakCursor}T00:00:00`);
    previous.setDate(previous.getDate() - 1);
    streakCursor = dateKey(previous);
  }
  let bestStreak = 0;
  let run = 0;
  let prior = null;
  for (const day of sessionDays) {
    const current = new Date(`${day}T00:00:00`);
    if (prior) {
      const nextDay = new Date(prior);
      nextDay.setDate(nextDay.getDate() + 1);
      run = current.getTime() === nextDay.getTime() ? run + 1 : 1;
    } else run = 1;
    bestStreak = Math.max(bestStreak, run);
    prior = current;
  }
  const cutoff = new Date(today);
  cutoff.setDate(cutoff.getDate() - 6);
  const weeklyMinutes = normalized.sessions
    .filter((item) => new Date(item.createdAt) >= cutoff && new Date(item.createdAt) <= today)
    .reduce((sum, item) => sum + item.minutes, 0);
  const previousFive = normalized.grades.slice(-10, -5);
  const latestFive = normalized.grades.slice(-5);
  const priorAverage = previousFive.length ? previousFive.reduce((sum, item) => sum + item.score, 0) / previousFive.length : null;
  const recentAverage = latestFive.length ? latestFive.reduce((sum, item) => sum + item.score, 0) / latestFive.length : null;
  return {
    gradeCount,
    averageScore,
    drillCompletions: drillCounts,
    mostRecentGrade,
    sessionCount: normalized.sessions.length,
    totalMinutes: normalized.sessions.reduce((sum, item) => sum + item.minutes, 0),
    programSessionCount: normalized.sessions.filter((item) => item.programId).length,
    programMinutes: normalized.sessions.filter((item) => item.programId).reduce((sum, item) => sum + item.minutes, 0),
    averageFocusShift: (() => {
      const rated = normalized.sessions.filter((item) => item.focusBefore !== null && item.focusAfter !== null);
      return rated.length ? Math.round((rated.reduce((sum, item) => sum + (item.focusAfter - item.focusBefore), 0) / rated.length) * 10) / 10 : null;
    })(),
    activeDays: sessionDays.length,
    currentStreak,
    bestStreak,
    weeklyMinutes,
    recentAverage: recentAverage === null ? null : Math.round(recentAverage),
    recentChange: priorAverage === null ? null : Math.round(recentAverage - priorAverage)
  };
}

export function recommendNextDrill(progress) {
  const normalized = normalizeProgress(progress);
  const ranked = TRAINING_DRILLS.map((drill, index) => {
    const record = normalized.drills[drill.id];
    return {
      drill,
      count: record?.completedCount ?? 0,
      lastCompletedAt: record?.lastCompletedAt ? new Date(record.lastCompletedAt).getTime() : 0,
      index
    };
  }).sort((a, b) => a.count - b.count || a.lastCompletedAt - b.lastCompletedAt || a.index - b.index);
  const next = ranked[0];
  return {
    drill: next.drill,
    reason: next.count === 0
      ? "This module has not been completed yet, so it is a useful next step."
      : "This is currently one of your least-practised modules."
  };
}

export function getTrainingProgramStats(progress, programId) {
  if (!TRAINING_PROGRAMS.some((program) => program.id === programId)) throw new Error("Unknown Training Dojo programme.");
  const sessions = normalizeProgress(progress).sessions.filter((item) => item.programId === programId);
  const rated = sessions.filter((item) => item.focusBefore !== null && item.focusAfter !== null);
  return {
    sessionCount: sessions.length,
    totalMinutes: sessions.reduce((sum, item) => sum + item.minutes, 0),
    lastCompletedAt: sessions.at(-1)?.createdAt ?? null,
    averageFocusShift: rated.length
      ? Math.round((rated.reduce((sum, item) => sum + item.focusAfter - item.focusBefore, 0) / rated.length) * 10) / 10
      : null
  };
}

export function recommendTrainingProgram(progress) {
  const normalized = normalizeProgress(progress);
  const ranked = TRAINING_PROGRAMS.map((program, index) => {
    const sessions = normalized.sessions.filter((item) => item.programId === program.id);
    return { program, count: sessions.length, lastCompletedAt: sessions.at(-1)?.createdAt ? new Date(sessions.at(-1).createdAt).getTime() : 0, index };
  }).sort((a, b) => a.count - b.count || a.lastCompletedAt - b.lastCompletedAt || a.index - b.index);
  const next = ranked[0];
  return {
    program: next.program,
    reason: next.count === 0 ? "This programme has not been logged yet, so it is a useful place to begin." : "This is currently one of your least-practised Training Dojo programmes."
  };
}

export function calculateSyntheticTiming({ startup = 8, active = 3, recovery = 12 } = {}) {
  const clamp = (value) => Number.isFinite(Number(value)) ? Math.max(1, Math.min(60, Math.round(Number(value)))) : 1;
  const phases = { startup: clamp(startup), active: clamp(active), recovery: clamp(recovery) };
  const total = phases.startup + phases.active + phases.recovery;
  return {
    phases,
    total,
    activeSharePercent: Math.round((phases.active / total) * 100),
    recoverySharePercent: Math.round((phases.recovery / total) * 100),
    firstActiveTick: phases.startup + 1,
    lastActiveTick: phases.startup + phases.active,
    endTick: total
  };
}

export function describeSyntheticTick(model, tick) {
  const safeTick = Number.isFinite(Number(tick)) ? Math.max(1, Math.min(model.total, Math.round(Number(tick)))) : 1;
  let phase;
  let phaseStart;
  let phaseLength;
  if (safeTick <= model.phases.startup) {
    phase = "Startup";
    phaseStart = 1;
    phaseLength = model.phases.startup;
  } else if (safeTick <= model.phases.startup + model.phases.active) {
    phase = "Active window";
    phaseStart = model.phases.startup + 1;
    phaseLength = model.phases.active;
  } else {
    phase = "Recovery";
    phaseStart = model.phases.startup + model.phases.active + 1;
    phaseLength = model.phases.recovery;
  }
  return {
    tick: safeTick,
    phase,
    phaseTick: safeTick - phaseStart + 1,
    phaseLength,
    ticksRemaining: phaseLength - (safeTick - phaseStart + 1)
  };
}
