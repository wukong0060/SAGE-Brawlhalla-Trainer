import { useMemo, useState, type CSSProperties } from 'react';
import {
  CONFIDENCE_LABELS,
  DIMENSION_LABELS,
  RANK_THRESHOLDS_NOTE,
  SEASONAL_NOTE,
  activityByDay,
  buildInsights,
  daysBetweenKeys,
  eloMilestones,
  eloTrend,
  generateDailyPlan,
  getRankTier,
  isPlanComplete,
  latestAssessment,
  latestSync,
  localDateKey,
  milestones,
  rampSuggestion,
  rankForRating,
  rankProgress,
  restWeekSummary,
  seasonalEventState,
  startOfWeek,
  tierIdFromApiName,
  trendGlyph,
  weeklyDigest,
  weeklySummary,
  whatsNewFor,
  type EloTrendRange,
  type RankTier,
} from '@sage-forge/core';
import { BOT_TIERS, DRILLS, minutesByDrill } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Button, Card, DoneMark, EmptyState, FoldCard, Pill, ProgressMeter, Stat } from '../shared/ui';
import { HelpLink } from '../shared/helpLink';
import { EloRangePicker, EloTrendChart, WeekBars } from '../shared/charts';
import { IconArrowRight, IconPlay, IconSpark } from '../shared/icons';
import { RANK_BADGE_NOTE, RankBadge, UNRANKED_TIER } from '../shared/rank';
import { clampText, dateKeyWithWeekday, formatMinutes, formatPercent, lastNDayKeys, pluralize, relativeDay, weekdayShort } from '../shared/format';
import { AssessmentForm } from './Assessment';
import { TodayReminders } from './WeekCalendarCard';

const MINUTES = minutesByDrill();

const TONE_PILL = { next: 'accent', watch: 'info', strength: 'good' } as const;
const TONE_LABEL = { next: 'Next', watch: 'Watch', strength: 'Strength' } as const;

/** How many coach insights Home shows; the rest stay out of the way. */
const COACH_LIMIT = 2;

/** Decorative wireframe lattice behind the Home hero (colour follows the active theme). */
function HeroLattice() {
  return (
    <svg className="hero-art" viewBox="0 0 420 320" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="today-hero-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <circle cx="300" cy="160" r="150" opacity="0.14" />
        <circle cx="300" cy="160" r="106" opacity="0.2" />
        <polygon points="300,34 400,96 400,224 300,286 200,224 200,96" opacity="0.5" />
        <polygon points="300,78 354,110 354,180 300,212 246,180 246,110" opacity="0.36" />
        <polygon points="300,122 320,134 320,158 300,170 280,158 280,134" opacity="0.5" fill="url(#today-hero-fill)" />
        <path d="M300 34V286M200 96L400 224M400 96L200 224" opacity="0.2" />
      </g>
      <g fill="var(--accent-2)">
        <circle cx="300" cy="34" r="2.6" />
        <circle cx="400" cy="224" r="2.6" />
        <circle cx="200" cy="224" r="2.6" />
        <circle cx="246" cy="110" r="2" />
        <circle cx="354" cy="180" r="2" />
        <circle cx="300" cy="160" r="3" />
      </g>
    </svg>
  );
}

export function Today({ go }: { go: Go }) {
  const { state, dismissWhatsNew, markWeeklyReviewSeen } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const [showAssessment, setShowAssessment] = useState(false);

  const plan = generateDailyPlan(state, DRILLS, now);
  const assessment = latestAssessment(state.assessments);
  const assessmentAge = assessment ? daysBetweenKeys(localDateKey(new Date(assessment.takenAt)), localDateKey(now)) : null;
  const assessmentDue = assessmentAge === null || assessmentAge >= 21;
  const insights = buildInsights(state, { drills: DRILLS, botTiers: BOT_TIERS }, now);
  const summary = weeklySummary(state, now, MINUTES);
  const digest = weeklyDigest(state, now, MINUTES);
  const restWeek = restWeekSummary(state, now);
  const ramp = rampSuggestion(state, now);
  const news = whatsNewFor(state.seenWhatsNew);
  const earnedMilestones = milestones(state).filter((m) => m.earned);
  const weekKey = localDateKey(startOfWeek(now));
  const reviewPromptDue = state.replayNotes.length > 0 && state.weeklyReviewSeen !== weekKey;
  const lastSession = useMemo(
    () =>
      [...state.sessions]
        .filter((s) => s.results.length > 0)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null,
    [state.sessions],
  );
  const lastSessionDrills = lastSession
    ? [...new Set(lastSession.results.map((r) => r.drillId))].filter((id) => DRILLS.some((d) => d.id === id))
    : [];

  const doneCount = plan.items.filter((i) => i.done).length;
  const nextItem = plan.items.find((i) => !i.done) ?? plan.items[0] ?? null;
  const complete = isPlanComplete(plan);

  const weekDays = lastNDayKeys(now, 7).map((key) => {
    const day = summaryActivity(state, key, MINUTES);
    return { key, label: weekdayShort(key), minutes: day.minutes, active: day.active, title: `${key}: ${formatMinutes(day.minutes)} of drills, ${day.rankedSets} ranked sets` };
  });

  return (
    <div className="bento view-enter">
      <Card hero className="span-8 today-hero">
        <HeroLattice />
        <span className="eyebrow">Home · {dateKeyWithWeekday(plan.date)}</span>
        <h1 style={{ margin: '8px 0 8px' }}>
          {plan.focusSource === 'assessment' ? `Focus: ${DIMENSION_LABELS[plan.focus]}` : 'Start with movement'}
        </h1>
        <p className="muted" style={{ maxWidth: '58ch' }}>
          {plan.focusReason}{' '}
          {complete
            ? 'Today’s plan is complete. Anything else you log is a bonus.'
            : plan.items.length > 0
              ? `${doneCount} of ${plan.items.length} blocks done.`
              : ''}
        </p>

        <div className="row" style={{ marginTop: 18 }}>
          {nextItem ? (
            <Button variant="primary" size="lg" onClick={() => go('train', nextItem.drillId)}>
              <IconPlay size={16} />
              {doneCount === 0 ? 'Start today’s session' : complete ? 'Repeat a block' : 'Continue session'}
            </Button>
          ) : (
            <Button variant="primary" size="lg" onClick={() => go('train')}>
              <IconPlay size={16} />
              Open Train
            </Button>
          )}
          <Button variant="ghost" onClick={() => go('progress')}>
            View progress
          </Button>
          {lastSession && lastSessionDrills.length > 0 && (
            <Button
              variant="ghost"
              onClick={() => go('train', lastSessionDrills[0]!)}
              title={`Last session: ${lastSessionDrills.map((id) => DRILLS.find((d) => d.id === id)?.title ?? id).join(', ')}`}
            >
              Repeat last session
            </Button>
          )}
          <HelpLink go={go} anchor="help-terms" label="What a plan block, a session and a streak mean" />
        </div>

        <div className="stat-grid" style={{ marginTop: 22 }}>
          <Stat label="Planned today" value={formatMinutes(plan.totalMinutes)} hint={pluralize(plan.items.length, 'block')} />
          <Stat label="Done today" value={`${doneCount}/${plan.items.length}`} />
          <Stat label="Day streak" value={summary.streak} hint={summary.streak === 1 ? 'day in a row' : 'days in a row'} />
        </div>
        {complete && (
          <div style={{ marginTop: 16 }}>
            <ProgressMeter value={1} max={1} good label="Today's plan completion" />
          </div>
        )}
      </Card>

      <RankedProfileCard go={go} now={now} />

      <SeasonalEventCard now={now} />

      {news && (
        <FoldCard
          className="span-12 whats-new-card"
          eyebrow={`Updated to ${news.version}`}
          title="What’s new in this build"
          summary={news.items[0] ?? 'Read what changed in this build.'}
          action={
            <div className="row">
              <Button variant="quiet" size="sm" onClick={() => go('help', 'help-whats-new')}>
                Open Help
              </Button>
              <Button variant="ghost" size="sm" onClick={dismissWhatsNew}>
                Dismiss
              </Button>
            </div>
          }
        >
          <ul className="list">
            {news.items.map((item, i) => (
              <li key={i} className="small" style={{ color: 'var(--text-2)' }}>
                {item}
              </li>
            ))}
          </ul>
        </FoldCard>
      )}

      {restWeek && (
        <Card className="span-12" eyebrow="Rest week" title="A quiet week is fine">
          <p style={{ color: 'var(--text-2)', marginBottom: 8 }}>{restWeek.message}</p>
          <div className="row">
            <Button variant="primary" size="sm" onClick={() => go('train')}>
              Start with one short block
            </Button>
          </div>
        </Card>
      )}

      {ramp && (
        <Card className="span-12" eyebrow="From your last 14 days" title={ramp.title}>
          <p style={{ color: 'var(--text-2)', marginBottom: 8 }}>{ramp.detail}</p>
          <p className="small muted">A suggestion only — it does not change your plan or open a drill.</p>
        </Card>
      )}

      {reviewPromptDue && (
        <Card
          className="span-12"
          eyebrow="Weekly review"
          title="A new week — time for a short review"
          action={
            <div className="row">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  markWeeklyReviewSeen(weekKey);
                  go('replays');
                }}
              >
                Open Replays
              </Button>
              <Button variant="quiet" size="sm" onClick={() => markWeeklyReviewSeen(weekKey)}>
                Not this week
              </Button>
            </div>
          }
        >
          <p className="small" style={{ color: 'var(--text-2)' }}>
            Look back at your last replay notes and pick one thing to practise this week.
          </p>
        </Card>
      )}

      {showAssessment ? (
        <Card className="span-12" eyebrow="Guided check-in" title="Rate six areas, two statements each" action={<Button variant="quiet" onClick={() => setShowAssessment(false)}>Close</Button>}>
          <AssessmentForm
            onDone={() => setShowAssessment(false)}
            onCancel={() => setShowAssessment(false)}
          />
        </Card>
      ) : (
        assessmentDue && (
          <Card className="span-12">
            <div className="row-between">
              <div style={{ maxWidth: '62ch' }}>
                <span className="eyebrow">{assessment ? 'Check-in due' : 'First step'}</span>
                <h2 style={{ margin: '6px 0' }}>
                  {assessment ? 'Your self-assessment is three weeks old — time for a fresh check-in' : 'A two-minute check-in personalises your plan'}
                </h2>
                <p className="muted">
                  Twelve statements across movement, recovery, neutral, composure, review and consistency. The lowest-rated area becomes your focus and
                  picks today’s drills.
                </p>
              </div>
              <Button variant="primary" onClick={() => setShowAssessment(true)}>
                <IconSpark size={16} />
                {assessment ? 'Retake check-in' : 'Take the check-in'}
              </Button>
            </div>
          </Card>
        )
      )}

      <Card
        className="span-7"
        eyebrow="Daily plan"
        title={complete ? 'Plan complete' : 'Today’s blocks'}
        action={<Pill tone="accent">{formatMinutes(plan.totalMinutes)}</Pill>}
      >
        {plan.items.length === 0 ? (
          <EmptyState title={plan.restDay ? 'Rest day today' : 'No blocks could be planned'}>
            {plan.restDay
              ? 'You marked today as a rest day, so no blocks were scheduled. Untick it on the weekly calendar in Tracker, or open Train to practise anyway.'
              : 'No drills matched today’s focus and tier. Open Train to pick a drill directly.'}
          </EmptyState>
        ) : (
          <ul className="list">
            {plan.items.map((item) => (
              <li key={item.id} className={`item ${item.done ? 'item-done' : ''}`}>
                <DoneMark done={item.done} />
                <div className="item-main">
                  <div className="row" style={{ gap: 8 }}>
                    <span className="item-title">{item.title}</span>
                    {item.role === 'focus' ? (
                      <Pill tone="accent">Focus</Pill>
                    ) : item.role === 'support' ? (
                      <Pill>Support</Pill>
                    ) : (
                      <Pill tone="info">{item.role === 'pinned' ? 'Pinned' : 'Moved'}</Pill>
                    )}
                  </div>
                  <div className="small muted" style={{ marginTop: 2 }}>
                    {DIMENSION_LABELS[item.dimension]} · {item.minutes} min · tier {item.tier}
                  </div>
                  <div className="small muted" style={{ marginTop: 4 }}>
                    {item.done ? 'Logged today. ' : ''}
                    {item.reason}
                  </div>
                </div>
                <Button variant={item.done ? 'quiet' : 'ghost'} size="sm" onClick={() => go('train', item.drillId)}>
                  {item.done ? 'Repeat' : 'Start'}
                  <IconArrowRight size={15} />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        className="span-5"
        eyebrow="Coach"
        title="What your log says"
        action={insights.length > 0 ? <Pill>{insights.length > COACH_LIMIT ? `Top ${COACH_LIMIT} of ${insights.length}` : pluralize(insights.length, 'insight')}</Pill> : undefined}
      >
        {insights.length === 0 ? (
          <EmptyState title="Nothing to report yet">Log a drill, a ranked set or a review note and the coach will start reading your log.</EmptyState>
        ) : (
          <ul className="list">
            {insights.slice(0, COACH_LIMIT).map((insight) => (
              <li key={insight.id} className="item" style={{ flexDirection: 'column', gap: 6 }}>
                <div className="row" style={{ gap: 6 }}>
                  <Pill tone={TONE_PILL[insight.tone]}>{TONE_LABEL[insight.tone]}</Pill>
                  <span className="small muted">{CONFIDENCE_LABELS[insight.confidence]}</span>
                </div>
                <div className="item-title">{insight.title}</div>
                <p className="small" style={{ color: 'var(--text-2)' }}>
                  {insight.body}
                </p>
                {insight.action && (
                  <div>
                    <Button variant="quiet" size="sm" onClick={() => go(insight.action!.go, insight.action!.drillId ?? null)}>
                      {insight.action.label}
                      <IconArrowRight size={14} />
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <TodayReminders onOpenCalendar={() => go('progress')} go={go} />

      <FoldCard className="span-12" eyebrow="Last 7 days" title="This week" summary="Practice bars, totals and your weekly target">
        <div className="week-layout">
          <WeekBars days={weekDays} />
          <div>
            <div className="stat-grid">
              <Stat label="Practice time" value={formatMinutes(summary.minutes)} />
              <Stat
                label="Ranked W–L"
                value={`${summary.wins}–${summary.losses}`}
                hint={summary.rankedSets > 0 ? `${formatPercent(summary.rankedSets > 0 ? summary.wins / summary.rankedSets : null)} win rate` : 'no sets logged'}
              />
              <Stat label="Review notes" value={summary.notes} />
              <Stat label="Active days" value={`${summary.activeDays}/7`} />
            </div>
            <div style={{ marginTop: 14 }}>
              <div className="row-between small" style={{ marginBottom: 6 }}>
                <span className="muted">Weekly session target</span>
                <span className="mono">
                  {summary.sessions}/{summary.weeklyTarget}
                </span>
              </div>
              <ProgressMeter value={summary.sessions} max={summary.weeklyTarget} good={summary.sessions >= summary.weeklyTarget} label="Weekly session target progress" />
            </div>
          </div>
        </div>
      </FoldCard>

      <FoldCard
        className="span-6"
        eyebrow="Weekly digest"
        title="Last 7 days vs the 7 before"
        summary={`${formatMinutes(digest.current.minutes)} practice · ${pluralize(digest.current.sessions, 'session')} · ${digest.current.activeDays}/7 active days`}
      >
        <div className="stat-grid">
          <Stat
            label="Practice time"
            value={formatMinutes(digest.current.minutes)}
            hint={`${trendGlyph(digest.delta.minutes)} ${digest.delta.minutes === 0 ? 'No change' : `${digest.delta.minutes > 0 ? '+' : ''}${formatMinutes(Math.abs(digest.delta.minutes))} vs before`}`}
          />
          <Stat
            label="Sessions"
            value={digest.current.sessions}
            hint={`${trendGlyph(digest.delta.sessions)} ${digest.delta.sessions === 0 ? 'No change' : `${digest.delta.sessions > 0 ? '+' : ''}${digest.delta.sessions} vs before`}`}
          />
          <Stat
            label="Active days"
            value={`${digest.current.activeDays}/7`}
            hint={`${trendGlyph(digest.delta.activeDays)} ${digest.delta.activeDays === 0 ? 'No change' : `${digest.delta.activeDays > 0 ? '+' : ''}${digest.delta.activeDays} vs before`}`}
          />
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          Counts only what you logged on this device. ▲ means more than the week before, ▼ means less.
        </p>
      </FoldCard>

      <FoldCard
        className="span-6"
        eyebrow="Milestones"
        title={`${earnedMilestones.length} earned`}
        summary={
          earnedMilestones.length === 0
            ? 'Nothing earned yet. Your first logged block is the first milestone.'
            : `Latest: ${earnedMilestones[earnedMilestones.length - 1]!.label}`
        }
      >
        <ul className="list">
          {earnedMilestones.slice(-4).reverse().map((m) => (
            <li key={m.id} className="item">
              <DoneMark done />
              <div className="item-main">
                <div className="item-title" style={{ fontSize: 14 }}>
                  {m.label}
                </div>
                <div className="small muted">{m.detail}</div>
              </div>
            </li>
          ))}
          {earnedMilestones.length === 0 && (
            <li className="small muted">Nothing earned yet. Your first logged block is the first milestone.</li>
          )}
        </ul>
      </FoldCard>
    </div>
  );
}

/** Authored Forge-calendar window on Home; absent between windows. Never a game schedule. */
function SeasonalEventCard({ now }: { now: Date }) {
  const active = seasonalEventState(now);
  if (!active) return null;
  const { event, day, totalDays, daysLeft } = active;
  return (
    <section className="card span-12 seasonal-card" aria-label={`Forge calendar: ${event.name}`}>
      <span className="seasonal-swatch" aria-hidden="true">
        {event.swatch.map((colour) => (
          <span key={colour} style={{ background: colour }} />
        ))}
      </span>
      <div className="seasonal-main">
        <span className="eyebrow">Forge calendar</span>
        <h2>{event.name}</h2>
        <p className="small" style={{ color: 'var(--text-2)', margin: '0 0 4px' }}>
          {event.blurb}
        </p>
        <p className="small" style={{ margin: 0 }}>
          <strong>Try today:</strong> {event.prompt}
        </p>
        <p className="small muted" style={{ margin: '4px 0 0' }}>
          {SEASONAL_NOTE}
        </p>
      </div>
      <div className="seasonal-meta">
        <Pill tone="accent">{daysLeft === 0 ? 'Last day' : `${pluralize(daysLeft, 'day')} left`}</Pill>
        <span className="small muted">
          Day {day} of {totalDays}
        </span>
      </div>
    </section>
  );
}

/** Banner height on the Home card: tall enough to read the real banner art, capped for the card. */
function roleHeight(tier: RankTier | null): number {
  return tier ? 104 : 92;
}

/**
 * Mini ranked profile: badge, current Elo, and how far the next rank is.
 * Built from the last synced Brawlhalla snapshot for ranked 1v1; when no
 * stats are synced yet it shrinks to a single "connect" prompt.
 */
function RankedProfileCard({ go, now }: { go: Go; now: Date }) {
  const { state } = useForge();
  const [range, setRange] = useState<EloTrendRange>('all');
  const id = state.settings.brawlhallaId;
  const last = id ? latestSync(state.statsSyncs, id, 'ranked_1v1') : null;
  const trend = id ? eloTrend(state.statsSyncs, id, 'ranked_1v1', { now, range }) : null;
  const eloMarks = id ? eloMilestones(state.statsSyncs, id) : [];

  if (!last) {
    return (
      <Card className="span-4" eyebrow="Ranked profile" title="Your rank, right here" action={<Pill>Not synced</Pill>}>
        <p className="small" style={{ color: 'var(--text-2)' }}>
          Connect your Brawlhalla ID and this card shows your rank badge, current Elo and how close the next rank is.
        </p>
        <div className="row" style={{ marginTop: 12 }}>
          <Button variant="ghost" size="sm" onClick={() => go('settings')}>
            Connect Brawlhalla stats
            <IconArrowRight size={15} />
          </Button>
        </div>
        <p className="small muted" style={{ marginTop: 10 }}>
          Only the Brawlhalla API is asked, and only when you press Sync.
        </p>
      </Card>
    );
  }

  const snapshot = last.snapshot;
  const rating = snapshot.rating;
  const apiTierId = tierIdFromApiName(snapshot.tier);
  const tier: RankTier | null =
    rating === null ? (apiTierId ? getRankTier(apiTierId) : null) : apiTierId && apiTierId !== 'valhallan' ? getRankTier(apiTierId) : rankForRating(rating);
  const isValhallan = tier?.id === 'valhallan';
  const progress = rating !== null && tier && !isValhallan ? rankProgress(rating) : null;
  const pct = progress ? Math.round(progress.progress * 100) : 0;

  return (
    <Card
      className="span-4 rank-card"
      eyebrow={`Ranked 1v1 · ${clampText(snapshot.name, 22)}`}
      title={tier ? tier.name : 'Unranked'}
      action={<Pill>Synced {relativeDay(last.at, now).toLowerCase()}</Pill>}
    >
      <div className="rank-profile" style={tier ? ({ '--tier': tier.color } as CSSProperties) : undefined}>
        <RankBadge tier={tier ?? UNRANKED_TIER} height={roleHeight(tier)} />
        <div className="rank-main">
          {rating !== null ? (
            <>
              <div className="rank-elo" style={tier ? { color: tier.color } : undefined}>
                {rating}
                <span className="rank-elo-unit">ELO</span>
              </div>
              {progress?.next && progress.pointsToNext !== null ? (
                <div className="rank-next">
                  <strong>{progress.pointsToNext} ELO</strong> to {progress.next.name}
                  <span className="small muted"> · {progress.nextFloor}</span>
                </div>
              ) : (
                <div className="small muted">
                  {isValhallan
                    ? 'Valhallan is a regional leaderboard position — there is no Elo rank above it.'
                    : 'Top of the Elo ladder. Valhallan is a regional leaderboard spot, not an Elo cutoff.'}
                </div>
              )}
            </>
          ) : (
            <div className="small muted">No ranked rating in this sync yet. Play a ranked 1v1 set, then Sync again.</div>
          )}
        </div>
      </div>

      {progress?.next && rating !== null && (
        <div
          className="rank-bar"
          role="progressbar"
          aria-label={`Progress through ${progress.current.name} towards ${progress.next.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <span style={{ width: `${pct}%`, background: tier?.color }} />
        </div>
      )}

      <div className="rank-meta small muted">
        {snapshot.peakRating !== null && <span>Peak {snapshot.peakRating}</span>}
        {snapshot.globalRank !== null && <span>Global rank #{snapshot.globalRank.toLocaleString('en-US')}</span>}
        <span>
          {snapshot.wins}–{Math.max(0, snapshot.games - snapshot.wins)} W–L
        </span>
      </div>

      <div className="rank-trend">
        <div className="rank-trend-head">
          <span className="eyebrow" style={{ margin: 0 }}>
            Elo trend
          </span>
          <EloRangePicker value={range} onChange={setRange} />
        </div>
        {trend && (
          <div className="elo-summary small" style={{ marginBottom: 6 }}>
            <strong className={trend.delta > 0 ? 'elo-up-text' : trend.delta < 0 ? 'elo-down-text' : 'muted'}>
              {trend.delta < 0 ? '▼' : '▲'} {trend.delta > 0 ? '+' : ''}
              {trend.delta} Elo
            </strong>
            <span className="muted">
              {' '}
              {range === 'all' ? 'since first sync' : `in the last ${range} days`} · {pluralize(trend.gains, 'gain')}, {pluralize(trend.drops, 'drop')}
            </span>
          </div>
        )}
        {trend ? (
          <>
            <EloTrendChart
              points={trend.points}
              milestones={eloMarks}
              ariaLabel={`Elo trend for ${range === 'all' ? 'all saved syncs' : `the last ${range} days`} across ${pluralize(trend.points.length, 'sync')}: from ${trend.from} to ${trend.to}, ${pluralize(trend.gains, 'gain')} and ${pluralize(trend.drops, 'drop')}. Green segments are gains, red segments are drops.`}
            />
            <div className="elo-legend small muted">
              <span>
                <i style={{ background: 'var(--elo-up)' }} /> ▲ Gained
              </span>
              <span>
                <i style={{ background: 'var(--elo-down)' }} /> ▼ Dropped
              </span>
              <span>
                <i style={{ background: 'var(--elo-flat)' }} /> No change
              </span>
            </div>
            {eloMarks.length > 0 && (
              <p className="small muted" style={{ margin: '6px 0 0' }}>
                Milestones crossed: {eloMarks.slice(-3).map((m) => `${m.threshold} ${m.direction === 'up' ? '▲' : '▼'}`).join(', ')}
                {eloMarks.length > 3 ? ` (+${eloMarks.length - 3} earlier)` : ''}. Triangles mark the sync that crossed each 100 Elo line, from synced
                snapshots only.
              </p>
            )}
          </>
        ) : (
          <p className="small muted elo-empty">
            {rating === null
              ? 'No rated snapshot yet. Play a ranked 1v1 set, then Sync again.'
              : range === 'all'
                ? 'One sync so far. Sync again after more ranked sets and this line shows every gain in green and every drop in red.'
                : `Fewer than two rated syncs in the last ${range} days. Choose All to see the full line.`}
          </p>
        )}
      </div>

      <p className="small muted" style={{ marginTop: 10 }}>
        {RANK_THRESHOLDS_NOTE} {RANK_BADGE_NOTE}
      </p>
    </Card>
  );
}

/** Activity row for one day, reusing the core aggregation. */
function summaryActivity(state: Parameters<typeof weeklySummary>[0], key: string, minutes: Record<string, number>) {
  return activityForDay(state, key, minutes);
}

function activityForDay(state: Parameters<typeof activityByDay>[0], key: string, minutes: Record<string, number>) {
  const day = activityByDay(state, minutes).find((d) => d.date === key);
  return day ?? { date: key, sessions: 0, drills: 0, passed: 0, minutes: 0, rankedSets: 0, wins: 0, notes: 0, active: false };
}
