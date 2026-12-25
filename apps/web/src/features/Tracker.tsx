import { useMemo, useState, type FormEvent } from 'react';
import {
  BRAWLHALLA_ATTRIBUTION,
  TRACKED_PLAYERS_MAX,
  TRACKER_BRACKET_LABELS,
  TRACKER_BRACKETS,
  TRACKER_REGIONS,
  TRACKER_REGION_LABELS,
  bestWinRates,
  compareTracked,
  entryRegion,
  filterLeaderboard,
  ladderPosition,
  latestSync,
  leaderboardCsv,
  leaderboardRegions,
  parseBrawlhallaId,
  regionalLeaders,
  snapshotFor,
  summariseLeaderboard,
  topLegendStats,
  trackedLegendMains,
  validatePlayerLookup,
  type BrawlhallaSnapshot,
  type TrackedPlayer,
  type TrackerBracket,
  type TrackerRegion,
} from '@sage-forge/core';
import { getLegendByBrawlhallaId } from '@sage-forge/content';
import { useForge } from '../state/store';
import { lookupBrawlhallaPlayer } from '../state/brawlhallaClient';
import type { Go } from '../types';
import { Button, Card, EmptyState, Field, FoldCard, FoldGroup, OptionButton, Pill, Stat } from '../shared/ui';
import { LegendPortrait } from '../shared/legend';
import { clampText, downloadTextFile, formatPercent, pluralize, relativeDay, shortDateTime } from '../shared/format';

type Notice = { tone: 'info' | 'danger'; text: string } | null;

interface LookupView {
  id: number;
  ranked: BrawlhallaSnapshot;
  all: BrawlhallaSnapshot | null;
  note: string | null;
}

const BRACKET_SUBS: Record<TrackerBracket, string> = {
  '1v1': 'Solo ladder',
  '2v2': '2v2 teams',
  '3v3': '3v3 teams',
  solo_2v2: 'Solo 2v2 queue',
};

const MIN_GAMES_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'Any number of games' },
  { value: 20, label: '20+ games' },
  { value: 50, label: '50+ games' },
];

const TABLE_ROWS_FIRST = 25;

const legendName = (id: number) => getLegendByBrawlhallaId(id)?.name ?? `Legend #${id}`;

/**
 * Tracker: look up Brawlhalla players by ID (the v1 API has no name search),
 * keep a short list of players to compare against, cache the top 100 of a
 * ladder and read power rankings derived from it. Every network answer only
 * arrives after a button press.
 */
export function Tracker({ go }: { go: Go }) {
  const { state, trackPlayer, refreshTrackedPlayer, removeTrackedPlayer, fetchLeaderboard, clearLeaderboard } = useForge();
  const now = useMemo(() => new Date(), [state.updatedAt]);

  /* Player lookup by ID */
  const [idInput, setIdInput] = useState('');
  const [looking, setLooking] = useState(false);
  const [lookupNotice, setLookupNotice] = useState<Notice>(null);
  const [lookup, setLookup] = useState<LookupView | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  /* Leaderboard */
  const [bracket, setBracket] = useState<TrackerBracket>('1v1');
  const [lbRegion, setLbRegion] = useState<TrackerRegion>('ALL');
  const [lbBusy, setLbBusy] = useState(false);
  const [lbNotice, setLbNotice] = useState<Notice>(null);
  const [region, setRegion] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [minGames, setMinGames] = useState(0);
  const [showAll, setShowAll] = useState(false);

  const tracked = state.trackedPlayers;
  const snapshot = snapshotFor(state.leaderboardSnapshots, bracket);
  const entries = useMemo(() => snapshot?.entries ?? [], [snapshot]);
  const regions = useMemo(() => leaderboardRegions(entries), [entries]);
  const summary = useMemo(() => summariseLeaderboard(entries), [entries]);
  const filtered = useMemo(() => filterLeaderboard(entries, { region: region || null, query: nameFilter, minGames }), [entries, region, nameFilter, minGames]);
  const visibleRows = showAll ? filtered : filtered.slice(0, TABLE_ROWS_FIRST);

  const power = useMemo(
    () => ({
      winRates: bestWinRates(entries, 20, 8),
      leaders: regionalLeaders(entries, 8),
      mains: trackedLegendMains(tracked, 6),
    }),
    [entries, tracked],
  );
  const trackedWithStats = tracked.filter((p) => p.snapshot !== null).length;

  const ownId = state.settings.brawlhallaId;
  const ownLast = ownId ? latestSync(state.statsSyncs, ownId, 'ranked_1v1') : null;
  const myRating = ownLast?.snapshot.rating ?? null;
  const position = useMemo(() => ladderPosition(entries, myRating), [entries, myRating]);

  const trackedIds = new Set(tracked.map((p) => p.brawlhallaId));

  const onLookup = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validatePlayerLookup(idInput);
    if (problem) {
      setLookupNotice({ tone: 'danger', text: problem });
      setLookup(null);
      return;
    }
    const id = parseBrawlhallaId(idInput);
    if (id === null) return;
    setLooking(true);
    setLookupNotice(null);
    const answer = await lookupBrawlhallaPlayer(id);
    setLooking(false);
    if (!answer.ok) {
      setLookupNotice({ tone: 'danger', text: answer.error });
      setLookup(null);
      return;
    }
    setLookup({ id, ranked: answer.ranked, all: answer.all, note: answer.note });
    setLookupNotice(null);
  };

  const refreshOne = async (id: string) => {
    setBusyId(id);
    setLookupNotice(null);
    const answer = await refreshTrackedPlayer(id);
    setBusyId(null);
    if (!answer.ok) setLookupNotice({ tone: 'danger', text: answer.error });
  };

  const onTrack = async (brawlhallaId: number, name: string) => {
    const outcome = trackPlayer(brawlhallaId, name);
    if (!outcome.ok) {
      setLookupNotice({ tone: 'danger', text: outcome.error });
      return;
    }
    await refreshOne(outcome.id);
  };

  const onFetchLeaderboard = async () => {
    setLbBusy(true);
    setLbNotice(null);
    const answer = await fetchLeaderboard(bracket, lbRegion);
    setLbBusy(false);
    if (!answer.ok) {
      setLbNotice({ tone: 'danger', text: answer.error });
      return;
    }
    setRegion('');
    setNameFilter('');
    setShowAll(false);
    setLbNotice(
      answer.count === 0
        ? { tone: 'info', text: 'The API answered with an empty ladder — the season may not have started yet.' }
        : {
            tone: 'info',
            text: `Loaded ${pluralize(answer.count, 'player')} from the ${TRACKER_BRACKET_LABELS[bracket]} (${TRACKER_REGION_LABELS[answer.region]}) and saved them on this device.`,
          },
    );
  };

  const onExportCsv = () => {
    downloadTextFile(`sage-forge-ladder-${bracket}-${lbRegion}.csv`, leaderboardCsv(filtered), 'text/csv');
  };

  const legendRecord = (id: number) => getLegendByBrawlhallaId(id);
  const lookupLegends = lookup ? topLegendStats(lookup.ranked, 6) : [];
  const lookupLosses = lookup ? Math.max(0, lookup.ranked.games - lookup.ranked.wins) : 0;

  return (
    <div className="bento view-enter">
      {/* ---------------------------------------------------------- */}
      <Card hero className="span-12" eyebrow="Tracker" title="Brawlhalla players, ladders and power rankings">
        <p className="small" style={{ color: 'var(--text-2)', maxWidth: '78ch' }}>
          Look up a player by their numeric Brawlhalla ID on the public Brawlhalla API, keep a short list of players to compare against, and fetch the top
          100 of a ladder to read power rankings from it. The v1 API looks players up by ID, not by name — ID numbers are shown on the ladders below
          and on the ladder rows you fetch. Every lookup runs when you press its button; the answers are saved on this device with the rest of your
          data.
        </p>
        <form className="tr-search-form" onSubmit={onLookup} noValidate>
          <Field label="Look up a player by Brawlhalla ID" htmlFor="tr-id" hint="Digits only — the number shown in game under Settings → Account.">
            <input
              id="tr-id"
              className="input"
              type="text"
              inputMode="numeric"
              value={idInput}
              maxLength={10}
              autoComplete="off"
              placeholder="e.g. 33116656"
              onChange={(e) => setIdInput(e.target.value)}
            />
          </Field>
          <Button type="submit" variant="primary" className="tr-lookup-submit" disabled={looking}>
            {looking ? 'Looking up…' : 'Look up player'}
          </Button>
        </form>
        {lookupNotice && (
          <div className={lookupNotice.tone === 'danger' ? 'error-text' : 'banner banner-info'} role={lookupNotice.tone === 'danger' ? 'alert' : 'status'}>
            {lookupNotice.text}
          </div>
        )}
        {lookup && (
          <div className="tr-lookup-card" role="region" aria-label={`Lookup result for ${lookup.ranked.name}`}>
            <header className="tr-lookup-head">
              <div style={{ minWidth: 0 }}>
                <div className="tr-player-name">{clampText(lookup.ranked.name, 32)}</div>
                <div className="small muted mono">ID {lookup.id}</div>
              </div>
              <div className="row">
                {trackedIds.has(lookup.id) ? (
                  <Pill tone="good">Tracked</Pill>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    className="tr-lookup-track"
                    onClick={() => void onTrack(lookup.id, lookup.ranked.name)}
                    disabled={busyId !== null}
                  >
                    {busyId !== null ? 'Loading…' : 'Track & load stats'}
                  </Button>
                )}
              </div>
            </header>
            {lookup.note && (
              <div className="banner banner-info" role="note" style={{ marginTop: 10 }}>
                <div>{lookup.note}</div>
              </div>
            )}
            <div className="tr-player-stats tr-lookup-stats">
              <Stat label="Rating" value={lookup.ranked.rating ?? '—'} hint={lookup.ranked.peakRating ? `peak ${lookup.ranked.peakRating}` : 'ranked 1v1'} />
              <Stat label="Ranked record" value={`${lookup.ranked.wins}–${lookupLosses}`} hint={lookup.ranked.games > 0 ? `${formatPercent(lookup.ranked.wins / lookup.ranked.games)} won` : 'no ranked games'} />
              <Stat label="Tier" value={lookup.ranked.tier ?? '—'} hint={lookup.ranked.region ?? undefined} />
              <Stat label="Global rank" value={lookup.ranked.globalRank ? `#${lookup.ranked.globalRank}` : '—'} />
              <Stat
                label="Account level"
                value={lookup.all?.level ?? '—'}
                hint={lookup.all ? `${lookup.all.games} lifetime games` : 'lifetime stats not loaded'}
              />
            </div>
            {lookupLegends.length > 0 && (
              <ul className="tr-player-legends" aria-label="Most played legends">
                {lookupLegends.map((line) => {
                  const legend = getLegendByBrawlhallaId(line.legendId);
                  return (
                    <li key={line.legendId}>
                      {legend && <LegendPortrait legend={legend} size={26} />}
                      <span className="small">{legendName(line.legendId)}</span>
                      <span className="small muted">
                        {line.games} games · {formatPercent(line.winRate)}
                        {line.rating ? ` · ${line.rating}` : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </Card>

      {/* ---------------------------------------------------------- */}
      <FoldCard
        className="span-12"
        eyebrow={`Players you follow · ${tracked.length} of ${TRACKED_PLAYERS_MAX}`}
        title={tracked.length === 0 ? 'Nobody tracked yet' : `${pluralize(tracked.length, 'player')} on your board`}
        summary={tracked.length === 0 ? 'Look up and track players to compare ratings and mains.' : 'Latest saved snapshots for the players you track.'}
      >
        {tracked.length === 0 ? (
          <EmptyState title="Track a player to compare with them">
            <span>
              Look up a Brawlhalla ID above and press <strong>Track &amp; load stats</strong>, or press Track on any row of the ladder below. Forge keeps
              the last saved numbers for each player until you refresh them.
            </span>
          </EmptyState>
        ) : (
          <div className="tr-player-grid">
            {tracked.map((player) => (
              <TrackedCard
                key={player.id}
                player={player}
                now={now}
                myRating={myRating}
                busy={busyId === player.id}
                onRefresh={() => void refreshOne(player.id)}
                onRemove={() => removeTrackedPlayer(player.id)}
              />
            ))}
          </div>
        )}
        {tracked.length > 0 && (
          <p className="small muted" style={{ marginTop: 12 }}>
            Use Refresh on a player to pull their current ranked 1v1 record. Removing a player only clears this list — your own logs and backups are not
            touched.
          </p>
        )}
      </FoldCard>

      {/* ---------------------------------------------------------- */}
      <Card
        className="span-12"
        eyebrow="Leaderboard"
        title={
          snapshot
            ? `${TRACKER_BRACKET_LABELS[bracket]}${snapshot.region ? ` · ${TRACKER_REGION_LABELS[snapshot.region]}` : ''} · top ${summary.count}`
            : 'Fetch a ladder to see who is on top'
        }
        action={
          snapshot ? <Pill title={shortDateTime(snapshot.fetchedAt)}>Cached {relativeDay(snapshot.fetchedAt, now).toLowerCase()}</Pill> : undefined
        }
      >
        <div className="tr-lb-bar">
          <div className="option-grid tr-bracket" role="group" aria-label="Bracket">
            {TRACKER_BRACKETS.map((b) => (
              <OptionButton key={b} pressed={bracket === b} title={TRACKER_BRACKET_LABELS[b]} sub={BRACKET_SUBS[b]} onClick={() => setBracket(b)} />
            ))}
          </div>
          <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <Field label="Region" htmlFor="tr-lb-region">
              <select
                id="tr-lb-region"
                className="select tr-lb-region"
                value={lbRegion}
                onChange={(e) => {
                  if (TRACKER_REGION_LABELS[e.target.value as TrackerRegion]) setLbRegion(e.target.value as TrackerRegion);
                }}
              >
                {TRACKER_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {TRACKER_REGION_LABELS[r]}
                  </option>
                ))}
              </select>
            </Field>
            <Button variant="primary" className="tr-lb-fetch" onClick={() => void onFetchLeaderboard()} disabled={lbBusy}>
              {lbBusy ? 'Fetching…' : snapshot ? `Refetch ${bracket} leaderboard` : `Fetch ${bracket} leaderboard`}
            </Button>
            {snapshot && (
              <Button variant="quiet" size="sm" className="tr-lb-clear" onClick={() => clearLeaderboard(bracket)}>
                Clear cached ladder
              </Button>
            )}
          </div>
        </div>
        {lbNotice && (
          <div className={lbNotice.tone === 'danger' ? 'error-text' : 'banner banner-info'} role={lbNotice.tone === 'danger' ? 'alert' : 'status'}>
            {lbNotice.text}
          </div>
        )}
        {!snapshot ? (
          <EmptyState title={`No ${bracket} ladder cached on this device`}>
            <span>
              Pick a bracket and region, then press <strong>Fetch {bracket} leaderboard</strong> to ask the Brawlhalla API for the current top 100 (two
              pages of 50). Forge saves those rows — names, ratings, records, tiers and regions — and builds the power rankings below from them. If you
              are offline the button reports what went wrong and nothing is stored.
            </span>
          </EmptyState>
        ) : (
          <>
            <div className="stat-grid tr-lb-stats">
              <Stat label="Players cached" value={summary.count} hint="top of the ladder" />
              <Stat label="Top rating" value={summary.topRating} hint="as reported by the API" />
              <Stat label="Average rating" value={summary.averageRating} hint="of the cached rows" />
              <Stat label="Regions" value={regions.length} hint="among the cached rows" />
            </div>
            <div className="tr-filters">
              <Field label="Region" htmlFor="tr-region">
                <select id="tr-region" className="select" value={region} onChange={(e) => setRegion(e.target.value)}>
                  <option value="">All regions ({entries.length})</option>
                  {regions.map((r) => (
                    <option key={r.region} value={r.region}>
                      {r.region} ({r.count})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Name contains" htmlFor="tr-name">
                <input id="tr-name" className="input" type="search" value={nameFilter} maxLength={32} placeholder="Filter rows" onChange={(e) => setNameFilter(e.target.value)} />
              </Field>
              <Field label="Minimum games" htmlFor="tr-mingames">
                <select id="tr-mingames" className="select" value={minGames} onChange={(e) => setMinGames(Number(e.target.value))}>
                  {MIN_GAMES_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {filtered.length === 0 ? (
              <p className="small muted" style={{ marginTop: 12 }}>
                No cached row matches those filters. Widen the region, clear the name, or lower the minimum games.
              </p>
            ) : (
              <>
                <div className="tr-table-wrap">
                  <table className="tr-table">
                    <thead>
                      <tr>
                        <th scope="col">Rank</th>
                        <th scope="col">Player</th>
                        <th scope="col">Rating</th>
                        <th scope="col">Peak</th>
                        <th scope="col">Tier</th>
                        <th scope="col">Record</th>
                        <th scope="col">Win rate</th>
                        <th scope="col">Region</th>
                        <th scope="col">
                          <span className="sr-only">Follow</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map((e) => {
                        const games = e.wins + e.losses;
                        const isTracked = trackedIds.has(e.brawlhallaId);
                        return (
                          <tr key={`${e.rank}-${e.brawlhallaId}-${e.partnerName ?? ''}`}>
                            <td className="mono">#{e.rank}</td>
                            <td>
                              <span className="tr-name">{clampText(e.name, 24)}</span>
                              {e.partnerName && <span className="small muted"> + {clampText(e.partnerName, 24)}</span>}
                            </td>
                            <td className="mono">{e.rating}</td>
                            <td className="mono">{e.peakRating}</td>
                            <td>{e.tier ?? '—'}</td>
                            <td className="mono">
                              {e.wins}–{e.losses}
                            </td>
                            <td className="mono">{formatPercent(games > 0 ? e.wins / games : null)}</td>
                            <td>{entryRegion(e)}</td>
                            <td>
                              {isTracked ? (
                                <span className="small muted">Tracked</span>
                              ) : (
                                <Button
                                  variant="quiet"
                                  size="sm"
                                  className="tr-row-track"
                                  onClick={() => void onTrack(e.brawlhallaId, e.name)}
                                  disabled={busyId !== null}
                                >
                                  Track
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="row tr-table-foot">
                  <span className="small muted">
                    Showing {visibleRows.length} of {filtered.length} matching {pluralize(filtered.length, 'row')}
                    {filtered.length !== summary.count ? ` (${summary.count} cached)` : ''}.
                  </span>
                  <div className="row">
                    <Button variant="ghost" size="sm" className="tr-export-csv" onClick={onExportCsv}>
                      Export table as CSV
                    </Button>
                    {filtered.length > TABLE_ROWS_FIRST && (
                      <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
                        {showAll ? `Show top ${TABLE_ROWS_FIRST} only` : `Show all ${filtered.length}`}
                      </Button>
                    )}
                  </div>
                </div>
                {bracket !== '1v1' && bracket !== 'solo_2v2' && (
                  <p className="small muted" style={{ marginTop: 8 }}>
                    A team row lists its players together: Forge follows the first-listed player and shows the partner beside them.
                  </p>
                )}
              </>
            )}
          </>
        )}
      </Card>

      {/* ---------------------------------------------------------- */}
      <FoldGroup
        eyebrow="Power rankings"
        title="Derived from the ladder you fetch"
        summary="Best win rates, regional leaders and where your synced rating would land."
      >
        {!snapshot || entries.length === 0 ? (
          <Card className="span-12">
            <EmptyState title="Nothing to rank yet">Cache a leaderboard above and the power rankings fill in here.</EmptyState>
          </Card>
        ) : (
          <>
          <Card className="span-6" eyebrow="Power rankings" title="Best win rates in the cached rows">
            <p className="small muted" style={{ marginBottom: 10 }}>
              Players with at least 20 games in the cached rows, ranked by share of games won.
            </p>
            <ol className="tr-rank-list">
              {power.winRates.map((line, index) => (
                <li key={`${line.entry.brawlhallaId}-${line.entry.partnerName ?? ''}`} className="tr-rank-row">
                  <span className="tr-rank-no mono">{index + 1}</span>
                  <div className="item-main">
                    <div className="item-title" style={{ fontSize: 14 }}>
                      {clampText(line.entry.name, 24)}
                      {line.entry.partnerName ? <span className="muted"> + {clampText(line.entry.partnerName, 20)}</span> : null}
                    </div>
                    <div className="small muted">
                      {line.entry.wins}–{line.entry.losses} · {line.games} games · {line.entry.rating} rating · rank #{line.entry.rank}
                    </div>
                  </div>
                  <Pill tone="good">{formatPercent(line.winRate)}</Pill>
                </li>
              ))}
            </ol>
            {power.winRates.length === 0 && <p className="small muted">No cached player has 20 games yet.</p>}
          </Card>

          <Card className="span-6" eyebrow="Power rankings" title="Regional leaders">
            <p className="small muted" style={{ marginBottom: 10 }}>
              The highest-ranked cached player from each region.
            </p>
            <ul className="tr-rank-list">
              {power.leaders.map((e) => (
                <li key={`${e.region ?? 'unknown'}-${e.brawlhallaId}`} className="tr-rank-row">
                  <span className="tr-region-tag">{entryRegion(e)}</span>
                  <div className="item-main">
                    <div className="item-title" style={{ fontSize: 14 }}>
                      {clampText(e.name, 24)}
                      {e.partnerName ? <span className="muted"> + {clampText(e.partnerName, 20)}</span> : null}
                    </div>
                    <div className="small muted">
                      Ladder rank #{e.rank} · {e.wins}–{e.losses}
                      {e.tier ? ` · ${e.tier}` : ''}
                    </div>
                  </div>
                  <Pill tone="accent">{e.rating}</Pill>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="span-6" eyebrow="Power rankings" title="Where your rating would land">
            {position === null || myRating === null ? (
              <EmptyState
                title="No synced rating to compare yet"
                action={
                  <Button variant="ghost" size="sm" onClick={() => go('settings')}>
                    Open Settings
                  </Button>
                }
              >
                <span>
                  Connect your Brawlhalla ID and press Sync in Settings. Your rating is then placed among these {summary.count} cached rows — Forge never
                  estimates a rating you have not synced.
                </span>
              </EmptyState>
            ) : (
              <>
                <div className="stat-grid">
                  <Stat label="Your synced rating" value={myRating} hint={ownLast ? relativeDay(ownLast.at, now) : undefined} />
                  <Stat label="Would place" value={`#${position.estimatedRank}`} hint={`among the ${position.of} cached rows`} />
                  <Stat label="Ahead of" value={`${position.percentile}%`} hint="of the cached rows" />
                  <Stat label="Above · below you" value={`${position.above} · ${position.below}`} hint="cached rows" />
                </div>
                <p className="small muted" style={{ marginTop: 12 }}>
                  This compares your latest synced ranked 1v1 rating with the {position.of} rows saved on this device. It is not your real ladder place or
                  percentile across all players — Forge only has those rows to go on.
                </p>
              </>
            )}
          </Card>
          </>
        )}
      </FoldGroup>

      <FoldCard className="span-6" eyebrow="Power rankings" title="Main legends of the players you track" summary="Rolled up from each tracked player’s last saved snapshot.">
        {power.mains.length === 0 ? (
          <p className="small muted">
            Look up and track a few players above. This board counts each tracked player’s most-played legend from their saved ranked snapshot — ladder
            rows from the API do not include a legend.
          </p>
        ) : (
          <>
            <p className="small muted" style={{ marginBottom: 10 }}>
              Each tracked player’s most-played legend in their last saved ranked snapshot ({trackedWithStats} {pluralize(trackedWithStats, 'player')} with
              stats).
            </p>
            <ul className="tr-rank-list">
              {power.mains.map((line) => {
                const legend = legendRecord(line.legendId);
                return (
                  <li key={line.legendId} className="tr-rank-row">
                    {legend ? <LegendPortrait legend={legend} size={34} /> : <span className="tr-rank-no mono">#{line.legendId}</span>}
                    <div className="item-main">
                      <div className="item-title" style={{ fontSize: 14 }}>
                        {legendName(line.legendId)}
                      </div>
                      <div className="small muted">
                        {line.count} of {trackedWithStats} tracked {pluralize(trackedWithStats, 'player')} ({formatPercent(line.count / Math.max(1, trackedWithStats))})
                      </div>
                    </div>
                    <Pill>{pluralize(line.count, 'player')}</Pill>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </FoldCard>

      <p className="small muted span-12 tr-attribution">
        {BRAWLHALLA_ATTRIBUTION} Tracker lookups are explicit: nothing is fetched until you press Look up, Track, Refresh or Fetch, and the last ladder and
        tracked players stay in this app’s local storage.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* One tracked player                                                  */
/* ------------------------------------------------------------------ */

function TrackedCard(props: {
  player: TrackedPlayer;
  now: Date;
  myRating: number | null;
  busy: boolean;
  onRefresh: () => void;
  onRemove: () => void;
}) {
  const { player, now, myRating, busy, onRefresh, onRemove } = props;
  const snap = player.snapshot;
  const cmp = compareTracked(player, myRating);
  const legends = snap ? topLegendStats(snap, 3) : [];
  const games = snap ? snap.games : 0;
  const losses = snap ? Math.max(0, snap.games - snap.wins) : 0;

  return (
    <article className="tr-player" aria-label={`Tracked player ${player.name}`}>
      <header className="tr-player-head">
        <div style={{ minWidth: 0 }}>
          <div className="tr-player-name">{clampText(player.name, 24)}</div>
          <div className="small muted mono">ID {player.brawlhallaId}</div>
        </div>
        <div className="row">
          <Button variant="ghost" size="sm" className="tr-player-refresh" onClick={onRefresh} disabled={busy}>
            {busy ? 'Loading…' : snap ? 'Refresh' : 'Load stats'}
          </Button>
          <Button variant="quiet" size="sm" className="tr-player-remove" onClick={onRemove} aria-label={`Remove ${player.name} from tracked players`}>
            Remove
          </Button>
        </div>
      </header>

      {!snap ? (
        <p className="small muted" style={{ marginTop: 10 }}>
          No stats saved yet. Press <strong>Load stats</strong> to ask the Brawlhalla API for this player’s ranked 1v1 record.
        </p>
      ) : (
        <>
          <div className="tr-player-stats">
            <Stat label="Rating" value={snap.rating ?? '—'} hint={snap.peakRating ? `peak ${snap.peakRating}` : undefined} />
            <Stat label="Record" value={`${snap.wins}–${losses}`} hint={games > 0 ? `${formatPercent(snap.wins / games)} won` : 'no games'} />
            <Stat label="Global rank" value={snap.globalRank ? `#${snap.globalRank}` : '—'} hint={snap.region ?? undefined} />
            <Stat label="Tier" value={snap.tier ?? '—'} />
          </div>
          {cmp.difference !== null && (
            <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>
              <Pill tone={cmp.difference > 0 ? 'danger' : cmp.difference < 0 ? 'good' : 'default'}>
                {cmp.difference === 0
                  ? 'Level with your synced rating'
                  : cmp.difference > 0
                    ? `${cmp.difference} above your synced rating`
                    : `${Math.abs(cmp.difference)} below your synced rating`}
              </Pill>
              <span className="small muted">
                You {cmp.myRating} · them {cmp.trackedRating}
              </span>
            </div>
          )}
          {legends.length > 0 && (
            <ul className="tr-player-legends" aria-label="Most played legends">
              {legends.map((line) => {
                const legend = getLegendByBrawlhallaId(line.legendId);
                return (
                  <li key={line.legendId}>
                    {legend && <LegendPortrait legend={legend} size={26} />}
                    <span className="small">{legendName(line.legendId)}</span>
                    <span className="small muted">
                      {line.games} games · {formatPercent(line.winRate)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="small muted" style={{ marginTop: 8 }}>
            Stats from the API; saved {player.snapshotAt ? shortDateTime(player.snapshotAt) : '—'}.
          </div>
        </>
      )}
    </article>
  );
}
