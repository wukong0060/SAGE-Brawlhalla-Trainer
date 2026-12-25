import { useMemo, useState } from 'react';
import {
  BRAWLHALLA_MODE_LABELS,
  DIMENSIONS,
  DIMENSION_LABELS,
  activityByDay,
  allDimensionTrends,
  compareWeeks,
  eloMilestones,
  eloTrend,
  latestSync,
  localDateKey,
  ratingDelta,
  topLegendStats,
  allResults,
  dimensionAverages,
  dimensionTrend,
  lastDayKeys,
  latestAssessment,
  longestStreak,
  milestones,
  trendGlyph,
  weeklySummary,
  type EloTrendRange,
} from '@sage-forge/core';
import { BOT_TIERS, DRILLS, minutesByDrill } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Button, Card, EmptyState, FoldCard, Pill, ProgressMeter, Stat } from '../shared/ui';
import { ActivityStrip, DimensionBars, EloRangePicker, EloTrendChart, RadarChart, SmallMultiples, WeekBars } from '../shared/charts';
import { HelpLink } from '../shared/helpLink';
import { pickPlain } from '../shared/plain';
import { LegendPortrait } from '../shared/legend';
import { WeaponList } from '../shared/weapon';
import { dateKeyLabel, formatMinutes, formatPercent, pluralize, qualityLabel, relativeDay, shortDateTime, weekdayShort } from '../shared/format';
import { WeekCalendarCard } from './WeekCalendarCard';
import { GoalsCard } from './GoalsCard';
import { PatternsCard } from './PatternsCard';

const MINUTES = minutesByDrill();

export function Progress({ go }: { go: Go }) {
  const { state, legends: roster } = useForge();
  const plain = state.settings.plainLanguage;
  const now = useMemo(() => new Date(), [state.updatedAt]);
  const [eloRange, setEloRange] = useState<EloTrendRange>('all');
  const summary = weeklySummary(state, now, MINUTES);
  const activity = useMemo(() => activityByDay(state, MINUTES), [state]);
  const stripKeys = lastDayKeys(now, 35);
  const weeks = lastDayKeys(now, 7).map((key) => {
    const day = activity.find((d) => d.date === key);
    return { key, label: weekdayShort(key), minutes: day?.minutes ?? 0, active: day?.active ?? false, title: `${key}: ${formatMinutes(day?.minutes ?? 0)}` };
  });
  const averages = dimensionAverages(state, now, 14);
  const comparison = compareWeeks(state, now, MINUTES);
  const trends = allDimensionTrends(state, now, 14);
  const assessment = latestAssessment(state.assessments);
  const results = allResults(state.sessions);
  const marks = milestones(state);
  const earned = marks.filter((m) => m.earned).length;
  const recent = results.slice(-12).reverse();
  const drillTitle = (id: string) => DRILLS.find((d) => d.id === id)?.title ?? id;

  return (
    <div className="bento view-enter">
      <Card hero className="span-8" eyebrow="Progress" title="The last two weeks">
        <div className="stat-grid">
          <Stat label="Practice time" value={formatMinutes(summary.minutes)} hint="last 7 days" />
          <Stat label="Drills logged" value={summary.drills} hint={`${summary.passed} met criteria`} />
          <Stat label="Current streak" value={summary.streak} hint={`best ${longestStreak(activity)} days`} />
          <Stat label="Active days" value={`${summary.activeDays}/7`} />
        </div>
        <div style={{ marginTop: 18 }}>
          <WeekBars days={weeks} />
        </div>
      </Card>

      <Card className="span-4" eyebrow="Five weeks" title="Practice rhythm" action={<HelpLink go={go} anchor="help-views" label="About the practice rhythm chart" />}>
        <ActivityStrip activity={activity} keys={stripKeys} />
        <p className="small muted" style={{ marginTop: 10 }}>
          Each square is a day. Brighter means more was logged that day — drills, ranked sets and review notes all count. Empty squares are days with
          nothing logged, not failures.
        </p>
        <div style={{ marginTop: 14 }}>
          <div className="row-between small" style={{ marginBottom: 6 }}>
            <span className="muted">Weekly session target</span>
            <span className="mono">
              {summary.sessions}/{summary.weeklyTarget}
            </span>
          </div>
          <ProgressMeter value={summary.sessions} max={summary.weeklyTarget} good={summary.sessions >= summary.weeklyTarget} label="Weekly session target" />
        </div>
      </Card>

      <GoalsCard />

      <WeekCalendarCard />

      <PatternsCard />

      <FoldCard
        className="span-6"
        eyebrow="Logged drills · last 14 days"
        title={pickPlain(plain, 'How you rated your drills, by area', 'Self-rated quality by area')}
        summary="Average rating per area, next to the previous window."
      >
        <DimensionBars values={averages} />
        <ul className="list" style={{ marginTop: 10 }}>
          {DIMENSIONS.map((d) => {
            const t = dimensionTrend(state, d, now, 14);
            return (
              <li key={d} className="item">
                <div className="item-main">
                  <div className="item-title" style={{ fontSize: 14 }}>
                    {DIMENSION_LABELS[d]}
                  </div>
                  <div className="small muted">
                    {t.current === null ? 'Not rated in this window' : `${qualityLabel(t.current)} · ${pluralize(t.currentCount, 'drill')}`}
                    {t.previous !== null ? ` · previous ${t.previous.toFixed(1)} (${t.previousCount})` : ''}
                  </div>
                </div>
                {t.delta !== null && (
                  <Pill tone={t.delta > 0 ? 'good' : t.delta < 0 ? 'danger' : 'default'}>
                    {trendGlyph(t.delta)} {t.delta > 0 ? '+' : ''}
                    {t.delta.toFixed(1)}
                  </Pill>
                )}
              </li>
            );
          })}
        </ul>
      </FoldCard>

      <FoldCard
        className="span-6"
        eyebrow="Small multiples · last 14 days"
        title={pickPlain(plain, 'Daily ratings, one chart per area', 'Daily quality, one chart per area')}
        summary="One small daily chart per area over the last 14 days."
      >
        <SmallMultiples series={trends} />
        <p className="small muted" style={{ marginTop: 10 }}>
          Each chart plots the average self-rated quality for that area on days you logged a drill in it, on the same 1-5 scale. Days with nothing
          logged are left blank. The top line is 5, the dashed line is 1.
        </p>
      </FoldCard>

      <FoldCard
        className="span-6"
        eyebrow="Week by week"
        title="This week compared with last week"
        summary="Practice time, sessions, ranked sets and notes: this week vs last."
      >
        {(() => {
          const c = comparison.current;
          const p = comparison.previous;
          const change = (d: number, text: string) => ({ d, text: d === 0 ? 'No change' : `${trendGlyph(d)} ${text}` });
          const rows = [
            { label: 'Practice time', cur: formatMinutes(c.minutes), prev: formatMinutes(p.minutes), ...change(c.minutes - p.minutes, `${c.minutes - p.minutes > 0 ? '+' : '-'}${formatMinutes(Math.abs(c.minutes - p.minutes))}`) },
            { label: 'Sessions', cur: String(c.sessions), prev: String(p.sessions), ...change(c.sessions - p.sessions, `${c.sessions - p.sessions > 0 ? '+' : ''}${c.sessions - p.sessions}`) },
            { label: 'Active days', cur: String(c.activeDays), prev: String(p.activeDays), ...change(c.activeDays - p.activeDays, `${c.activeDays - p.activeDays > 0 ? '+' : ''}${c.activeDays - p.activeDays}`) },
            { label: 'Drills logged', cur: String(c.drills), prev: String(p.drills), ...change(c.drills - p.drills, `${c.drills - p.drills > 0 ? '+' : ''}${c.drills - p.drills}`) },
            { label: 'Ranked sets', cur: `${c.rankedSets} (${c.wins}-${c.losses})`, prev: `${p.rankedSets} (${p.wins}-${p.losses})`, ...change(c.rankedSets - p.rankedSets, `${c.rankedSets - p.rankedSets > 0 ? '+' : ''}${c.rankedSets - p.rankedSets}`) },
            { label: 'Review notes', cur: String(c.notes), prev: String(p.notes), ...change(c.notes - p.notes, `${c.notes - p.notes > 0 ? '+' : ''}${c.notes - p.notes}`) },
          ];
          return (
            <>
              <div style={{ overflowX: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Measure</th>
                      <th>This week</th>
                      <th>Last week</th>
                      <th>Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.label}>
                        <td>{r.label}</td>
                        <td className="mono">{r.cur}</td>
                        <td className="mono">{r.prev}</td>
                        <td>
                          <Pill tone={r.d === 0 ? 'default' : r.d > 0 ? 'good' : 'danger'}>{r.text}</Pill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="small muted" style={{ marginTop: 10 }}>
                This week started {dateKeyLabel(c.startKey, now)}; last week started {dateKeyLabel(p.startKey, now)}. Weeks run Monday to Sunday and
                count local logs only.
              </p>
            </>
          );
        })()}
      </FoldCard>

      <FoldCard
        className="span-6"
        eyebrow="Comparison"
        title={pickPlain(plain, 'Your check-in compared with your drill ratings', 'Self-report vs logged practice')}
        summary="Your self-check-in next to the drill ratings you logged."
      >
        {assessment ? (
          <div className="row" style={{ alignItems: 'center', gap: 20 }}>
            <div style={{ width: 'min(270px, 100%)' }}>
              <RadarChart values={assessment.scores} title="Latest self-assessment" />
            </div>
            <div className="grow" style={{ minWidth: 200 }}>
              <p className="small" style={{ color: 'var(--text-2)' }}>
                The radar shows your latest check-in (self-report, taken {relativeDay(assessment.takenAt, now).toLowerCase()}). The bars on the left are
                what you actually rated your drills.
              </p>
              <p className="small" style={{ color: 'var(--text-2)', marginTop: 8 }}>
                Where the two disagree a lot, trust the logged drills more — they are closer to what you did.
              </p>
              <div className="row" style={{ marginTop: 10 }}>
                <Pill tone="accent">Priority: {DIMENSION_LABELS[assessment.priority]}</Pill>
                <Pill>Next: {DIMENSION_LABELS[assessment.runnerUp]}</Pill>
              </div>
            </div>
          </div>
        ) : (
          <EmptyState
            title="No self-assessment yet"
            action={
              <Button variant="ghost" size="sm" onClick={() => go('today')}>
                Take the check-in on Home
              </Button>
            }
          >
            Your six-area self-rating will appear here once you complete the two-minute check-in.
          </EmptyState>
        )}
      </FoldCard>

      <FoldCard
        className="span-5"
        eyebrow="Milestones"
        title={`${earned} of ${marks.length} reached`}
        summary={`${pluralize(marks.length - earned, 'mark')} still to reach.`}
        action={<Pill>{pluralize(marks.length - earned, 'to go')}</Pill>}
      >
        <ul className="list">
          {marks.map((m) => (
            <li key={m.id} className="item" style={{ opacity: m.earned ? 1 : 0.6 }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', marginTop: 7, flex: 'none', background: m.earned ? 'var(--good)' : 'var(--line-strong)' }} />
              <div className="item-main">
                <div className="item-title" style={{ fontSize: 14 }}>
                  {m.label}
                </div>
                <div className="small muted">{m.detail}</div>
              </div>
            </li>
          ))}
        </ul>
      </FoldCard>

      <FoldCard
        className="span-12"
        eyebrow="Brawlhalla sync"
        title={state.settings.brawlhallaId ? 'Rating from the Brawlhalla API' : 'No Brawlhalla account connected'}
        summary={
          state.settings.brawlhallaId
            ? 'Synced rating, Elo trend and best-played legends from the Brawlhalla API.'
            : 'Optional: connect your Brawlhalla ID in Settings to see synced numbers here.'
        }
        action={state.settings.brawlhallaId ? <Pill tone="good">Synced data</Pill> : undefined}
      >
        {(() => {
          const id = state.settings.brawlhallaId;
          const last = id ? latestSync(state.statsSyncs, id, 'ranked_1v1') : null;
          if (!id || !last) {
            return (
              <EmptyState
                title="Stats sync is optional"
                action={
                  <Button variant="ghost" size="sm" onClick={() => go('settings')}>
                    Open Settings → Brawlhalla stats sync
                  </Button>
                }
              >
                Connect your Brawlhalla ID in Settings and press Sync to see your ranked rating, tier and best-played legends here. Synced numbers are
                labelled and kept separate from what you log yourself.
              </EmptyState>
            );
          }
          const d = ratingDelta(state.statsSyncs, id, 'ranked_1v1');
          const trend = eloTrend(state.statsSyncs, id, 'ranked_1v1', { now, range: eloRange });
          const eloMarks = eloMilestones(state.statsSyncs, id);
          const legends = topLegendStats(last.snapshot, 5);
          return (
            <div className="stack">
              <div className="stat-grid">
                <Stat label="Rating" value={last.snapshot.rating ?? '—'} hint={last.snapshot.tier ?? undefined} />
                <Stat label="Peak rating" value={last.snapshot.peakRating ?? '—'} />
                <Stat label="Season games" value={last.snapshot.games} hint={`${last.snapshot.wins} wins`} />
                <Stat label="Change since first sync" value={d ? `${d.delta >= 0 ? '+' : ''}${d.delta}` : '—'} hint={d ? `from ${d.from}` : 'needs 2 syncs'} />
              </div>
              <div className="elo-block">
                <div className="row-between" style={{ gap: 10, flexWrap: 'wrap' }}>
                  <span className="label">Elo trend · ranked 1v1</span>
                  <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                    <span className="small muted">
                      <i className="elo-key" style={{ background: 'var(--elo-up)' }} /> ▲ green = gained
                      <i className="elo-key" style={{ background: 'var(--elo-down)', marginLeft: 10 }} /> ▼ red = dropped
                    </span>
                    <EloRangePicker value={eloRange} onChange={setEloRange} />
                    <HelpLink go={go} anchor="help-data" label="About Elo trend data" />
                  </div>
                </div>
                {trend ? (
                  <>
                    <EloTrendChart
                      points={trend.points}
                      milestones={eloMarks}
                      ariaLabel={`Elo trend for ${eloRange === 'all' ? 'all saved syncs' : `the last ${eloRange} days`} across ${pluralize(trend.points.length, 'sync')}: from ${trend.from} to ${trend.to}, ${pluralize(trend.gains, 'gain')} and ${pluralize(trend.drops, 'drop')}. Green segments are gains, red segments are drops.`}
                    />
                    <div className="small muted">
                      {trendGlyph(trend.delta)} {trend.delta >= 0 ? '+' : ''}
                      {trend.delta} Elo {eloRange === 'all' ? 'since the first sync' : `over the last ${eloRange} days`} ({trend.from} → {trend.to}), across{' '}
                      {pluralize(trend.points.length, 'sync')}.
                    </div>
                    {eloMarks.length > 0 && (
                      <div className="small muted" style={{ marginTop: 2 }}>
                        Milestones crossed (from synced snapshots, every 100 Elo):{' '}
                        {eloMarks
                          .slice(-6)
                          .map((m) => `${m.threshold} ${m.direction === 'up' ? '▲' : '▼'} (${dateKeyLabel(localDateKey(new Date(m.at)), now)})`)
                          .join(', ')}
                        . Triangle markers on the line show the sync that crossed them.
                      </div>
                    )}
                  </>
                ) : (
                  <p className="small muted elo-empty" style={{ margin: 0 }}>
                    {last.snapshot.rating === null
                      ? 'This snapshot has no ranked 1v1 rating yet. Press Sync after playing a ranked set.'
                      : eloRange === 'all'
                        ? 'Elo trend needs at least two syncs with a rating. Sync again after more ranked sets: gains draw in green, drops in red.'
                        : `Fewer than two rated syncs in the last ${eloRange} days. Choose All to see the full line.`}
                  </p>
                )}
              </div>
              <div className="small muted">
                {last.snapshot.name} · {BRAWLHALLA_MODE_LABELS[last.snapshot.mode]} · last synced {shortDateTime(last.at)} · {pluralize(state.statsSyncs.filter((s) => s.snapshot.brawlhallaId === id).length, 'snapshot')} saved.
              </div>
              {legends.length > 0 && (
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Legend</th>
                        <th>Weapons</th>
                        <th>Games</th>
                        <th>Wins</th>
                        <th>Win rate</th>
                        <th>Rating</th>
                        <th>Tier</th>
                      </tr>
                    </thead>
                    <tbody>
                      {legends.map((l) => {
                        const legend = roster.find((x) => x.brawlhallaId === l.legendId);
                        return (
                        <tr key={l.legendId}>
                          <td>
                            <span className="legend-cell">
                              {legend && <LegendPortrait legend={legend} size={30} />}
                              <span>
                                {legend ? legend.name : `Unknown legend (#${l.legendId})`}
                                <span className="small muted mono"> · {l.legendId}</span>
                              </span>
                            </span>
                          </td>
                          <td>{legend ? <WeaponList ids={legend.weaponIds} size={18} /> : '—'}</td>
                          <td className="mono">{l.games}</td>
                          <td className="mono">{l.wins}</td>
                          <td className="mono">{formatPercent(l.winRate)}</td>
                          <td className="mono">{l.rating ?? '—'}</td>
                          <td>{l.tier ?? '—'}</td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="small muted">
                These numbers come from the Brawlhalla Developer API, not from your logged sets. The API reports legends by numeric id; names and weapon
                pairs come from the same API’s static legend roster (verified 24 Dec 2026). An “Unknown legend” means the game has a legend newer than
                that roster snapshot.
              </p>
            </div>
          );
        })()}
      </FoldCard>

      <FoldCard className="span-7" eyebrow="History" title="Recent drill results" summary="Your last logged drill blocks." defaultOpen>
        {recent.length === 0 ? (
          <EmptyState title="Nothing logged yet">Complete a block in Train and it will appear here.</EmptyState>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Drill</th>
                  <th>Area</th>
                  <th>Quality</th>
                  <th>Outcome</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={r.id}>
                    <td>{shortDateTime(r.at)}</td>
                    <td>{drillTitle(r.drillId)}</td>
                    <td>{DIMENSION_LABELS[r.dimension]}</td>
                    <td className="mono">
                      {r.quality}/5 {qualityLabel(r.quality)}
                    </td>
                    <td>
                      {r.passed ? <Pill tone="good">Criteria met</Pill> : <span className="muted small">Logged</span>}
                      {r.reps !== null && <span className="small muted"> · {r.reps} reps</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="small muted" style={{ marginTop: 12 }}>
          Content: {pluralize(DRILLS.length, 'drill')}, {pluralize(roster.length, 'legend')}, {pluralize(BOT_TIERS.length, 'bot gate')}. Ranked win rate last
          14 days: {formatPercent(summary.rankedSets > 0 ? summary.wins / summary.rankedSets : null)}. Last active:{' '}
          {activity.length > 0 ? dateKeyLabel(activity[activity.length - 1]!.date, now) : '—'}.
        </p>
      </FoldCard>
    </div>
  );
}
