import { latestAssessment } from './assessment';
import { botLadderProgress, nextBotTier } from './bots';
import { allResults, localKey } from './drills';
import { addDays, localDateKey } from './ids';
import { dimensionTrend, type Trend } from './progress';
import { rankedRecord, ruleTiming, sessionSets } from './ranked';
import {
  DIMENSION_LABELS,
  type BotTier,
  type Dimension,
  type Drill,
  type PersistedState,
} from './types';

/**
 * Evidence labels used by insights.
 * - observed: counted directly from logged events
 * - reported: based on the player's self-ratings
 * - inferred: a pattern derived from logged data; not a proven cause
 */
export type InsightConfidence = 'observed' | 'reported' | 'inferred';

export type InsightTone = 'next' | 'watch' | 'strength';

export type InsightGo = 'today' | 'train' | 'ranked' | 'review' | 'progress' | 'library' | 'settings';

export interface EvidenceRef {
  kind: 'session' | 'drill' | 'ranked' | 'review' | 'assessment' | 'content' | 'bot';
  id: string;
  label: string;
}

export interface InsightAction {
  label: string;
  go: InsightGo;
  drillId?: string;
}

export interface Insight {
  id: string;
  tone: InsightTone;
  confidence: InsightConfidence;
  title: string;
  body: string;
  evidence: EvidenceRef[];
  action: InsightAction | null;
}

export interface CoachContent {
  drills: readonly Drill[];
  botTiers?: readonly BotTier[];
}

const TONE_ORDER: Record<InsightTone, number> = { next: 0, watch: 1, strength: 2 };
const MAX_INSIGHTS = 5;

const pct = (value: number): string => `${Math.round(value * 100)}%`;

function trendPhrase(label: string, trend: Trend): string {
  const dir = (trend.delta ?? 0) > 0 ? 'up' : 'down';
  return `${label} self-ratings are ${dir} from ${trend.previous}/5 to ${trend.current}/5 over the last two weeks`;
}

/**
 * Deterministic coaching rules.
 *
 * Every insight cites the logged items it was built from and labels how confident it is.
 * The coach only reasons about what the player logged (drills, ranked sets, review notes,
 * assessment answers) — it never claims to have watched gameplay it has not been given.
 */
export function buildInsights(state: PersistedState, content: CoachContent, now: Date): Insight[] {
  const insights: Insight[] = [];
  const results = allResults(state.sessions);
  const nowKey = localDateKey(now);
  const weekAgoKey = localDateKey(addDays(now, -7));
  const twoWeeksAgoKey = localDateKey(addDays(now, -14));
  const drillById = new Map(content.drills.map((d) => [d.id, d]));
  const assessment = latestAssessment(state.assessments);

  const resultsLast7 = results.filter((r) => localKey(r.at) >= weekAgoKey && localKey(r.at) <= nowKey);
  const rankedLast14 = state.rankedSets.filter((s) => localKey(s.playedAt) >= twoWeeksAgoKey && localKey(s.playedAt) <= nowKey);
  const notesLast14 = state.replayNotes.filter((n) => localKey(n.createdAt) >= twoWeeksAgoKey && localKey(n.createdAt) <= nowKey);

  /* 1. Nothing logged this week at all ---------------------------------- */
  if (resultsLast7.length === 0 && rankedLast14.length === 0 && notesLast14.length === 0) {
    const starter = drillById.get('cs-ten-minute-block') ?? content.drills.find((d) => d.tier === 1);
    insights.push({
      id: 'start-block',
      tone: 'next',
      confidence: 'observed',
      title: state.sessions.length === 0 && state.rankedSets.length === 0 ? 'Log your first block' : 'Nothing logged in the last 7 days',
      body:
        state.sessions.length === 0 && state.rankedSets.length === 0
          ? 'Forge works from what you log. One ten-minute block is enough to give the coach something to work with.'
          : 'No drills, ranked sets or review notes were logged in the last 7 days. A single short block restarts the loop.',
      evidence: [{ kind: 'session', id: 'recent', label: 'Logged activity, last 7 days' }],
      action: starter ? { label: 'Open the starter drill', go: 'train', drillId: starter.id } : { label: 'Go to Today', go: 'today' },
    });
  }

  /* 2. Assessment focus area has not been trained ----------------------- */
  if (assessment) {
    const focus = assessment.priority;
    const focusResults = resultsLast7.filter((r) => r.dimension === focus);
    if (focusResults.length === 0) {
      const suggestion =
        content.drills.find((d) => d.dimension === focus && d.tier === 1) ??
        content.drills.find((d) => d.dimension === focus);
      insights.push({
        id: 'untrained-focus',
        tone: 'next',
        confidence: 'observed',
        title: `${DIMENSION_LABELS[focus]} is your focus area — and it has no logged work this week`,
        body: `Your assessment on ${localDateKey(new Date(assessment.takenAt))} rated ${DIMENSION_LABELS[focus]} ${assessment.scores[focus]}/5, the lowest of the six areas. No ${DIMENSION_LABELS[focus].toLowerCase()} drill has been logged in the last 7 days.`,
        evidence: [{ kind: 'assessment', id: assessment.id, label: `Self-assessment (${DIMENSION_LABELS[focus]} ${assessment.scores[focus]}/5)` }],
        action: suggestion
          ? { label: `Try “${suggestion.title}”`, go: 'train', drillId: suggestion.id }
          : { label: 'Open Today', go: 'today' },
      });
    }
  }

  /* 3. Ranked stopping rule ignored ------------------------------------- */
  const record = rankedRecord(state, now, 14);
  const ignoredSession = state.rankedSessions.find((session) => {
    if (localKey(session.startedAt) < twoWeeksAgoKey) return false;
    return ruleTiming(session, state.rankedSets).ruleIgnored;
  });
  if (record.ruleIgnoredSessions > 0 && ignoredSession) {
    const past = record.pastRule;
    insights.push({
      id: 'rule-ignored',
      tone: 'watch',
      confidence: 'observed',
      title: 'You kept playing after your stopping rule fired',
      body: `In ${record.ruleIgnoredSessions} ranked ${record.ruleIgnoredSessions === 1 ? 'session' : 'sessions'} in the last 14 days you played on past your own stop point: ${past.sets} extra ${past.sets === 1 ? 'set' : 'sets'}${past.winRate !== null ? `, winning ${pct(past.winRate)} of them` : ''}. The rule only helps if it ends the session.`,
      evidence: [{ kind: 'ranked', id: ignoredSession.id, label: 'Ranked session played past its stopping rule' }],
      action: { label: 'Review ranked rules', go: 'ranked' },
    });
  }

  /* 4. Tilt window: sets played right after two losses in a row -------- */
  if (record.afterLossRun.sets >= 6 && record.afterLossRun.winRate !== null && record.afterLossRun.winRate < 0.35) {
    insights.push({
      id: 'tilt-window',
      tone: 'watch',
      confidence: 'inferred',
      title: 'Sets right after a two-loss run go badly',
      body: `Across ${record.afterLossRun.sets} sets played immediately after two straight losses, you won ${pct(record.afterLossRun.winRate)} (your overall rate in the same period was ${record.winRate !== null ? pct(record.winRate) : 'n/a'}). This is a pattern in the log, not proof of cause — but it is where a break would help most.`,
      evidence: [{ kind: 'ranked', id: 'after-loss-run', label: `Ranked sets, last 14 days (${record.sets} logged)` }],
      action: { label: 'Set a stopping rule', go: 'ranked' },
    });
  }

  /* 5. Strongest movement in self-rated quality (priority area first) -- */
  const trendCandidates: Dimension[] = assessment ? [assessment.priority, ...assessment.order.filter((d) => d !== assessment.priority)] : [];
  const dimensionScan: Dimension[] = trendCandidates.length > 0 ? trendCandidates : (['movement', 'recovery', 'neutral', 'composure', 'review', 'consistency'] as const);
  let bestUp: { dimension: Dimension; trend: Trend } | null = null;
  let worstDown: { dimension: Dimension; trend: Trend } | null = null;
  for (const dimension of dimensionScan) {
    const trend = dimensionTrend(state, dimension, now, 14);
    if (trend.currentCount < 3 || trend.previousCount < 3 || trend.delta === null) continue;
    if (trend.delta >= 0.5 && (!bestUp || trend.delta > bestUp.trend.delta!)) bestUp = { dimension, trend };
    if (trend.delta <= -0.5 && (!worstDown || trend.delta < worstDown.trend.delta!)) worstDown = { dimension, trend };
  }
  if (bestUp) {
    insights.push({
      id: `trend-up-${bestUp.dimension}`,
      tone: 'strength',
      confidence: 'reported',
      title: `${DIMENSION_LABELS[bestUp.dimension]} is trending up`,
      body: `${trendPhrase(DIMENSION_LABELS[bestUp.dimension], bestUp.trend)}. Based on your own quality ratings (${bestUp.trend.currentCount} recent results).`,
      evidence: [{ kind: 'drill', id: bestUp.dimension, label: `Drill results rated ${DIMENSION_LABELS[bestUp.dimension]}, last 28 days` }],
      action: { label: 'See progress', go: 'progress' },
    });
  }
  if (worstDown) {
    insights.push({
      id: `trend-down-${worstDown.dimension}`,
      tone: 'watch',
      confidence: 'reported',
      title: `${DIMENSION_LABELS[worstDown.dimension]} ratings slipped`,
      body: `${trendPhrase(DIMENSION_LABELS[worstDown.dimension], worstDown.trend)}. Consider bringing a ${DIMENSION_LABELS[worstDown.dimension].toLowerCase()} block back into the plan.`,
      evidence: [{ kind: 'drill', id: worstDown.dimension, label: `Drill results rated ${DIMENSION_LABELS[worstDown.dimension]}, last 28 days` }],
      action: { label: 'See progress', go: 'progress' },
    });
  }

  /* 6. Review habit ----------------------------------------------------- */
  if (notesLast14.length === 0 && resultsLast7.length + rankedLast14.length >= 2) {
    const noteDrill = drillById.get('rv-note-three');
    insights.push({
      id: 'review-empty',
      tone: 'next',
      confidence: 'observed',
      title: 'You practised, but wrote no review notes',
      body: `You logged ${resultsLast7.length + rankedLast14.length} training or ranked entries in the last two weeks and no replay notes. One note with three specific markers is enough to start.`,
      evidence: [{ kind: 'review', id: 'recent', label: 'Replay notes, last 14 days (0)' }],
      action: noteDrill ? { label: `Try “${noteDrill.title}”`, go: 'train', drillId: noteDrill.id } : { label: 'Open Review', go: 'review' },
    });
  } else if (notesLast14.length >= 3) {
    insights.push({
      id: 'review-strong',
      tone: 'strength',
      confidence: 'observed',
      title: 'Review habit is holding',
      body: `${notesLast14.length} replay notes in the last 14 days. That is the single habit most players skip.`,
      evidence: [{ kind: 'review', id: 'recent', label: `Replay notes, last 14 days (${notesLast14.length})` }],
      action: { label: 'Open Review', go: 'review' },
    });
  }

  /* 7. Ranked sessions without an intention ----------------------------- */
  const rankedSessionsLast14 = state.rankedSessions.filter(
    (s) => localKey(s.startedAt) >= twoWeeksAgoKey && localKey(s.startedAt) <= nowKey && sessionSets(state.rankedSets, s.id).length > 0,
  );
  if (rankedSessionsLast14.length >= 2 && record.withIntention.sets < record.sets / 2) {
    const cp = drillById.get('cp-intention-set');
    insights.push({
      id: 'intention-missing',
      tone: 'next',
      confidence: 'observed',
      title: 'Most ranked sets were played without an intention',
      body: `${record.withIntention.sets} of your ${record.sets} ranked sets in the last 14 days were logged in a session with a written intention.`,
      evidence: [{ kind: 'ranked', id: 'intention', label: `Ranked sets, last 14 days (${record.sets})` }],
      action: cp ? { label: `Try “${cp.title}”`, go: 'train', drillId: cp.id } : { label: 'Open Ranked', go: 'ranked' },
    });
  }

  /* 8. Bot ladder: next tier sitting untouched -------------------------- */
  if (content.botTiers && content.botTiers.length > 0) {
    const progress = botLadderProgress(state.botAttempts, content.botTiers);
    const next = nextBotTier(progress);
    if (next) {
      const lastAt = next.lastAttemptAt;
      const stale = lastAt === null || localKey(lastAt) < weekAgoKey;
      if (stale) {
        const first = next.tier.criteria[0] ?? next.tier.summary;
        insights.push({
          id: 'bot-next',
          tone: 'next',
          confidence: 'observed',
          title: `Bot gate waiting: ${next.tier.name}`,
          body: `${lastAt === null ? 'Not attempted yet' : `Last attempted ${localDateKey(new Date(lastAt))}`}. Gate: ${first} (${next.passes}/${next.tier.passesRequired} passes so far).`,
          evidence: [{ kind: 'bot', id: next.tier.id, label: `Bot gate “${next.tier.name}”` }],
          action: { label: 'Open the bot ladder', go: 'train' },
        });
      }
    }
  }

  return insights
    .map((insight, index) => ({ insight, index }))
    .sort((a, b) => TONE_ORDER[a.insight.tone] - TONE_ORDER[b.insight.tone] || a.index - b.index)
    .slice(0, MAX_INSIGHTS)
    .map((entry) => entry.insight);
}

export const CONFIDENCE_LABELS: Record<InsightConfidence, string> = {
  observed: 'Observed · counted from your log',
  reported: 'Self-reported · from your own ratings',
  inferred: 'Inferred · a pattern, not a proven cause',
};
