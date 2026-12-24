// Movement programmes (MOVE-011 anti-passive, MOVE-013 edgeguard).
// A programme is a Forge practice construct: an ordered path through existing,
// deterministic simulator challenges plus self-review checkpoints. Programmes
// are NOT official Brawlhalla scoring, they confer no in-game benefit, and
// every anti-passive / edgeguard claim stays a self-checked observation.

import { MOVEMENT_CHALLENGES } from "./movement-challenges.js";

export const MOVEMENT_PROGRAMMES_STORAGE_KEY = "forge.movement-programmes.v1";
export const MAX_PROGRAMME_STATE_ENTRIES = 20;

const CHALLENGE_IDS = new Set(MOVEMENT_CHALLENGES.map((challenge) => challenge.id));

function session(id, title, challengeId, objective, checks) {
  if (!CHALLENGE_IDS.has(challengeId)) throw new Error(`Unknown challenge: ${challengeId}`);
  return Object.freeze({
    id,
    title,
    challengeId,
    objective,
    checks: Object.freeze(checks.map((check) => String(check))),
  });
}

export const MOVEMENT_PROGRAMMES = Object.freeze([
  {
    id: "anti-passive-initiative",
    conceptId: "MOVE-011",
    name: "Anti-passive initiative",
    focus: "Stay active between interactions",
    description:
      "A three-session path that trains continuous movement so waiting is a choice, not a habit. Each session pairs a simulator challenge with honest self-checks about full stops and idle drifting. Forge measures movement, not neutral play — the self-checks are where the anti-passive habit is actually reviewed.",
    boundary: "Forge practice construct. 'Passive' is self-reported from your own checklist answers; the simulator cannot see neutral decision-making.",
    sessions: [
      session("ap-1", "Circuit without stalls", "platform-circuit",
        "Complete the Platform Circuit while keeping full stops under two seconds.",
        ["I never held a full stop longer than two seconds.", "I can point to the two slowest moments and say why."]),
      session("ap-2", "Dash rhythm", "dash-jump-landing",
        "Ten dash-jump landings with even spacing between attempts — no restart spam, no long pauses.",
        ["My attempts stayed evenly spaced.", "I stopped only to reset deliberately, not from hesitation."]),
      session("ap-3", "Precision under motion", "precision-landing",
        "Precision Landing immediately after movement — enter the scenario already in motion.",
        ["I entered each attempt without a preparation pause.", "My landing accuracy did not collapse once I kept moving."]),
    ],
  },
  {
    id: "edgeguard-stage-return",
    conceptId: "MOVE-013",
    name: "Edgeguard & stage return",
    focus: "Offstage movement literacy",
    description:
      "A three-session path through the offstage challenges, ending with a written stage-space review. The simulator covers movement only: launches, hits and combat recovery are out of scope and are practised in the native Training Mode instead.",
    boundary: "Movement only. No combat, launches or ledge-trap claims; pair with Training Mode for the combat half.",
    sessions: [
      session("eg-1", "Stage return baseline", "stage-return",
        "Five clean Stage Return attempts from the default profile. Log your worst axis (height or drift).",
        ["I recovered from the worst position at least once.", "I can describe my default return route in one sentence."]),
      session("eg-2", "Wall return variation", "wall-return",
        "Alternate wall-return routes: three via the near wall, three refusing the wall.",
        ["I used both routes on purpose.", "I can say which route failed more and why."]),
      session("eg-3", "Offstage description review", "stage-return",
        "Run Stage Return once more, then write the stage-space review: describe each moment relative to the stage centre and nearest edge.",
        ["My description names positions, not intentions.", "I listed one route variety change to test next time."]),
    ],
  },
]);

export function createDefaultMovementProgrammeState() {
  return {
    enrolledProgrammeId: null,
    completedSessions: [],
    sessionNotes: {},
    startedAt: null,
    completedAt: null,
  };
}

export function getProgrammeById(programmeId) {
  return MOVEMENT_PROGRAMMES.find((programme) => programme.id === programmeId) ?? null;
}

export function enrolProgramme(state, programmeId) {
  const next = { ...createDefaultMovementProgrammeState(), ...normalizeProgrammeState(state) };
  if (!getProgrammeById(programmeId)) return next;
  if (next.enrolledProgrammeId === programmeId && !next.completedAt) return next;
  next.enrolledProgrammeId = programmeId;
  next.completedSessions = [];
  next.sessionNotes = {};
  next.startedAt = new Date().toISOString();
  next.completedAt = null;
  return next;
}

function normalizeProgrammeState(state) {
  const source = state && typeof state === "object" ? state : {};
  return {
    enrolledProgrammeId: typeof source.enrolledProgrammeId === "string" ? source.enrolledProgrammeId : null,
    completedSessions: Array.isArray(source.completedSessions) ? source.completedSessions.filter((id) => typeof id === "string") : [],
    sessionNotes: source.sessionNotes && typeof source.sessionNotes === "object" ? source.sessionNotes : {},
    startedAt: typeof source.startedAt === "string" ? source.startedAt : null,
    completedAt: typeof source.completedAt === "string" ? source.completedAt : null,
  };
}

/** Marks a session complete. Checkpoints must all be confirmed (honest gating). */
export function completeProgrammeSession(state, programmeId, sessionId, notes = {}) {
  const programme = getProgrammeById(programmeId);
  const next = { ...createDefaultMovementProgrammeState(), ...normalizeProgrammeState(state) };
  if (!programme) return { state: next, error: "Unknown programme." };
  if (next.enrolledProgrammeId !== programmeId) return { state: next, error: "Enrol in the programme first." };
  const sessionDef = programme.sessions.find((item) => item.id === sessionId);
  if (!sessionDef) return { state: next, error: "Unknown session." };
  if (next.completedSessions.includes(sessionId)) return { state: next, error: "Session already completed." };

  const confirmedChecks = sessionDef.checks.filter((check) => notes?.[check] === true);
  if (confirmedChecks.length !== sessionDef.checks.length) {
    return { state: next, error: "Confirm every self-check before marking the session done." };
  }
  next.completedSessions = [...next.completedSessions, sessionId];
  next.sessionNotes = { ...next.sessionNotes, [sessionId]: String(notes.note ?? "").slice(0, 400) };
  if (next.completedSessions.length === programme.sessions.length) {
    next.completedAt = new Date().toISOString();
  }
  return { state: next, error: null };
}

export function getProgrammeProgress(state, programmeId) {
  const programme = getProgrammeById(programmeId);
  const normalized = normalizeProgrammeState(state);
  if (!programme) return { total: 0, done: 0, complete: false, enrolled: false };
  return {
    total: programme.sessions.length,
    done: normalized.completedSessions.length,
    complete: normalized.completedAt !== null,
    enrolled: normalized.enrolledProgrammeId === programmeId,
  };
}

export function loadMovementProgrammeState(storage = globalThis.localStorage) {
  try {
    return normalizeProgrammeState(JSON.parse(storage?.getItem(MOVEMENT_PROGRAMMES_STORAGE_KEY) ?? "null"));
  } catch {
    return createDefaultMovementProgrammeState();
  }
}

export function saveMovementProgrammeState(state, storage = globalThis.localStorage) {
  if (!storage) return false;
  try {
    storage.setItem(MOVEMENT_PROGRAMMES_STORAGE_KEY, JSON.stringify(normalizeProgrammeState(state)));
    return true;
  } catch {
    return false;
  }
}
