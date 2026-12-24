import { localKey } from './drills';
import { clamp, round1 } from './ids';
import type { EndReason, RankedSession, RankedSet, StoppingRule } from './types';

export const DEFAULT_STOPPING_RULE: StoppingRule = {
  maxSets: 8,
  maxConsecutiveLosses: 2,
  maxMinutes: 75,
};

export function sanitizeStoppingRule(input: Partial<StoppingRule> | undefined): StoppingRule {
  return {
    maxSets: clamp(Math.round(input?.maxSets ?? DEFAULT_STOPPING_RULE.maxSets), 1, 30),
    maxConsecutiveLosses: clamp(
      Math.round(input?.maxConsecutiveLosses ?? DEFAULT_STOPPING_RULE.maxConsecutiveLosses),
      1,
      10,
    ),
    maxMinutes: clamp(Math.round(input?.maxMinutes ?? DEFAULT_STOPPING_RULE.maxMinutes), 10, 300),
  };
}

export function sessionSets(sets: readonly RankedSet[], sessionId: string): RankedSet[] {
  return sets.filter((s) => s.sessionId === sessionId).sort((a, b) => a.playedAt.localeCompare(b.playedAt));
}

export interface RankedStatus {
  setsPlayed: number;
  wins: number;
  losses: number;
  lossStreak: number;
  minutes: number;
  shouldStop: null | { reason: EndReason; message: string };
  /** The rule that fires first, or null if none has fired yet. */
}

/**
 * Evaluate a ranked session against its stopping rule.
 * `now` is the current time (or the time of the last set when evaluating a finished session).
 */
export function rankedStatus(session: RankedSession, sets: readonly RankedSet[], now: Date): RankedStatus {
  const mine = sessionSets(sets, session.id);
  const wins = mine.filter((s) => s.result === 'win').length;
  const losses = mine.length - wins;

  let lossStreak = 0;
  for (let i = mine.length - 1; i >= 0; i -= 1) {
    if (mine[i]!.result === 'loss') lossStreak += 1;
    else break;
  }

  const end = session.endedAt ? new Date(session.endedAt) : now;
  const minutes = Math.max(0, Math.round((end.getTime() - new Date(session.startedAt).getTime()) / 60_000));

  let shouldStop: RankedStatus['shouldStop'] = null;
  if (mine.length >= session.rule.maxSets) {
    shouldStop = {
      reason: 'max-sets',
      message: `You have played ${mine.length} sets — that is the limit you set (${session.rule.maxSets}). End the session and log one note.`,
    };
  } else if (lossStreak >= session.rule.maxConsecutiveLosses) {
    shouldStop = {
      reason: 'loss-streak',
      message: `${lossStreak} losses in a row — your stopping rule says step away. Take a break, then write one replay note.`,
    };
  } else if (!session.endedAt && minutes >= session.rule.maxMinutes) {
    shouldStop = {
      reason: 'max-minutes',
      message: `You have been playing for ${minutes} minutes (limit ${session.rule.maxMinutes}). Wrap up after this set.`,
    };
  }
  return { setsPlayed: mine.length, wins, losses, lossStreak, minutes, shouldStop };
}

export interface RuleTiming {
  /** Sets played when the rule first fired, or null if the player stopped in time. */
  firedAtSet: number | null;
  reason: EndReason | null;
  /** Sets played beyond the moment the rule fired. */
  setsPastRule: number;
  /** True when the session was ended by the user after the rule had already fired. */
  ruleIgnored: boolean;
}

/** Reconstruct when a session's stopping rule fired, using the final set time for the minutes check. */
export function ruleTiming(session: RankedSession, sets: readonly RankedSet[]): RuleTiming {
  const mine = sessionSets(sets, session.id);
  if (mine.length === 0) return { firedAtSet: null, reason: null, setsPastRule: 0, ruleIgnored: false };

  // Walk forward to find the first set index at which any rule fires.
  // (Checking only the final state would miss a loss-streak stop that a later win broke.)
  let streak = 0;
  for (let i = 0; i < mine.length; i += 1) {
    const set = mine[i]!;
    streak = set.result === 'loss' ? streak + 1 : 0;
    const played = i + 1;
    let reason: EndReason | null = null;
    if (played >= session.rule.maxSets) reason = 'max-sets';
    else if (streak >= session.rule.maxConsecutiveLosses) reason = 'loss-streak';
    else {
      const mins = (new Date(set.playedAt).getTime() - new Date(session.startedAt).getTime()) / 60_000;
      if (mins >= session.rule.maxMinutes) reason = 'max-minutes';
    }
    if (reason) {
      const setsPastRule = mine.length - played;
      return {
        firedAtSet: played,
        reason,
        setsPastRule,
        ruleIgnored: (session.endedReason === 'manual' || session.endedReason === null) && setsPastRule > 0,
      };
    }
  }
  return { firedAtSet: null, reason: null, setsPastRule: 0, ruleIgnored: false };
}

export interface RankedRecord {
  sets: number;
  wins: number;
  losses: number;
  winRate: number | null;
  /** Win rate in sets played right after a 2-set losing run within the same session. */
  afterLossRun: { sets: number; winRate: number | null };
  /** Win rate in sets logged inside a session that set an intention. */
  withIntention: { sets: number; winRate: number | null };
  /** Sessions where the player kept playing past a fired stopping rule. */
  ruleIgnoredSessions: number;
  /** Win rate in sets played after the rule had already fired. */
  pastRule: { sets: number; winRate: number | null };
}

/** Aggregate ranked statistics since `sinceDays` ago (inclusive of today). */
export function rankedRecord(state: { rankedSessions: readonly RankedSession[]; rankedSets: readonly RankedSet[] }, now: Date, sinceDays = 14): RankedRecord {
  const since = now.getTime() - sinceDays * 86_400_000;
  const sets = state.rankedSets.filter((s) => new Date(s.playedAt).getTime() >= since);
  const sessionById = new Map(state.rankedSessions.map((s) => [s.id, s]));

  const wins = sets.filter((s) => s.result === 'win').length;
  let afterLossRunSets = 0;
  let afterLossRunWins = 0;
  let pastRuleSets = 0;
  let pastRuleWins = 0;
  let ruleIgnoredSessions = 0;

  const sessionsWithSets = new Set(sets.map((s) => s.sessionId));
  for (const sessionId of sessionsWithSets) {
    const mine = sessionSets(sets, sessionId);
    const session = sessionById.get(sessionId);
    let streak = 0;
    for (const set of mine) {
      if (streak >= 2) {
        afterLossRunSets += 1;
        if (set.result === 'win') afterLossRunWins += 1;
      }
      streak = set.result === 'loss' ? streak + 1 : 0;
    }
    if (session) {
      const timing = ruleTiming(session, sets);
      if (timing.firedAtSet !== null) {
        for (const set of mine.slice(timing.firedAtSet)) {
          pastRuleSets += 1;
          if (set.result === 'win') pastRuleWins += 1;
        }
        if (timing.ruleIgnored) ruleIgnoredSessions += 1;
      }
    }
  }

  let withIntentionSets = 0;
  let withIntentionWins = 0;
  for (const set of sets) {
    const session = sessionById.get(set.sessionId);
    if (session && session.intention.trim().length > 0) {
      withIntentionSets += 1;
      if (set.result === 'win') withIntentionWins += 1;
    }
  }

  return {
    sets: sets.length,
    wins,
    losses: sets.length - wins,
    winRate: sets.length > 0 ? round1(wins / sets.length) : null,
    afterLossRun: {
      sets: afterLossRunSets,
      winRate: afterLossRunSets > 0 ? round1(afterLossRunWins / afterLossRunSets) : null,
    },
    withIntention: {
      sets: withIntentionSets,
      winRate: withIntentionSets > 0 ? round1(withIntentionWins / withIntentionSets) : null,
    },
    ruleIgnoredSessions,
    pastRule: {
      sets: pastRuleSets,
      winRate: pastRuleSets > 0 ? round1(pastRuleWins / pastRuleSets) : null,
    },
  };
}

/** Find the open ranked session (endedAt === null), if any. */
export function openRankedSession(sessions: readonly RankedSession[]): RankedSession | null {
  return sessions.find((s) => s.endedAt === null) ?? null;
}

/** Count of ranked sets per local date key, for the heat strip. */
export function rankedSetsByDay(sets: readonly RankedSet[]): Map<string, { sets: number; wins: number }> {
  const map = new Map<string, { sets: number; wins: number }>();
  for (const set of sets) {
    const key = localKey(set.playedAt);
    const entry = map.get(key) ?? { sets: 0, wins: 0 };
    entry.sets += 1;
    if (set.result === 'win') entry.wins += 1;
    map.set(key, entry);
  }
  return map;
}
