// SAGE FORGE — Tournament & League page (R4 tab 14, v9.3.0).
// The Tournament Simulation Centre (8 formats, fail-closed result reporting,
// standings, spectator desk, bracket view) plus the FORGE Practice League
// (Glicko-2, placement gate, rating confidence) and the three-system rank
// separation card. Brackets are user-run records — never official results.
import React, { useMemo, useState } from "react";
import {
  createTournament, reportResult, clearResult, resolveBracket, computeStandings,
  spectatorDesk, bracketView, TOURNAMENT_FORMATS, OFFICIAL_IN_GAME_TOURNAMENT_PRESET,
  SIMULATED_STRUCTURE_NOTE,
} from "../../tournament-director.js";
import {
  createPracticeLeague, recordMatch, leagueStatus, leagueStandings,
  describeRankSystems, RATING_SYSTEMS_NOTE,
} from "../../practice-league.js";

const FORMAT_LABELS = {
  "single-elimination": "Single elim",
  "double-elimination": "Double elim",
  "round-robin": "Round robin",
  "swiss": "Swiss",
  "group-stage": "Group stage",
  "league-season": "League season",
  "invitational": "Invitational",
  "custom": "Custom"
};

function nameFor(match, entrants) {
  const map = new Map(entrants.map((entrant) => [entrant.id, entrant.name]));
  return (id) => (typeof id === "string" ? map.get(id) ?? id : "—");
}

export default function TournamentLeaguePage() {
  const [format, setFormat] = useState("single-elimination");
  const [entrantCount, setEntrantCount] = useState(8);
  const [name, setName] = useState("Local Monday Night");
  const [tournament, setTournament] = useState(null);
  const [league, setLeague] = useState(() => createPracticeLeague({ name: "Forge Practice Ladder" }));
  const [matchLog, setMatchLog] = useState(null);
  const [error, setError] = useState(null);

  const build = () => {
    try {
      setError(null);
      setTournament(createTournament({
        name, format,
        entrants: Array.from({ length: entrantCount }, (_, i) => ({ name: `Entrant ${i + 1}`, id: `p${i + 1}` })),
      }));
    } catch (e) { setError(e.message); setTournament(null); }
  };

  const view = useMemo(() => (tournament ? bracketView(tournament) : null), [tournament]);
  const desk = useMemo(() => (tournament ? spectatorDesk(tournament) : null), [tournament]);
  const resolved = useMemo(() => (tournament ? resolveBracket(tournament) : []), [tournament]);
  const nameOf = useMemo(() => (tournament ? nameFor(resolved, tournament.entrants) : () => "—"), [tournament, resolved]);
  const standings = useMemo(() => (tournament ? computeStandings(tournament) : []), [tournament]);
  const leagueRows = useMemo(() => leagueStandings(league), [league]);
  const systems = describeRankSystems();

  const report = (match) => {
    if (!tournament) return;
    const [a, b] = match.resolvedSlots;
    if (a === null || b === null) return;
    try {
      setError(null);
      reportResult(tournament, match.id, { winnerId: a, scores: [tournament.winsNeeded, 0] });
      setTournament({ ...tournament });
    } catch (e) { setError(e.message); }
  };

  const undo = (matchId) => {
    if (!tournament) return;
    try { clearResult(tournament, matchId); setTournament({ ...tournament }); } catch (e) { setError(e.message); }
  };

  const playLeagueMatch = (winner) => {
    try {
      setError(null);
      const match = recordMatch(league, { playerA: "you", playerB: "ladder-opponent", outcome: winner });
      setMatchLog(match);
      setLeague({ ...league });
    } catch (e) { setError(e.message); }
  };

  return (
    <div className="fui-page">
      <p className="fui-note">
        Tournament Simulation Centre: eight competition formats with fail-closed result
        reporting, standings and a spectator desk — plus the FORGE Practice League on a
        real Glicko-2 ladder. <strong>{SIMULATED_STRUCTURE_NOTE}</strong>
      </p>

      <div className="fui-card">
        <div className="fui-eyebrow">TOURNAMENT DIRECTOR — CREATE AN EVENT</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0" }}>
          {TOURNAMENT_FORMATS.map((option) => (
            <button key={option} type="button" className={`fui-btn ${option === format ? "fui-btn-primary" : "fui-btn-quiet"}`} onClick={() => setFormat(option)}>
              {FORMAT_LABELS[option]}
            </button>
          ))}
        </div>
        <div className="fui-entry-meta">
          <input aria-label="Event name" value={name} onChange={(event) => setName(event.target.value)} style={{ maxWidth: 220 }} />
          <select aria-label="Entrant count" value={entrantCount} onChange={(event) => setEntrantCount(Number(event.target.value))}>
            {[4, 5, 6, 8, 10, 12, 16].map((count) => <option key={count} value={count}>{count} entrants</option>)}
          </select>
          <button type="button" className="fui-btn fui-btn-primary" onClick={build}>Build bracket</button>
          <button type="button" className="fui-btn fui-btn-quiet" onClick={() => {
            setFormat(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.format); setEntrantCount(OFFICIAL_IN_GAME_TOURNAMENT_PRESET.entrants);
          }}>Load official beta preset (structure only)</button>
        </div>
        {error && <p className="fui-note"><span className="fui-badge fui-badge-crimson">REJECTED</span> {error}</p>}
        {tournament && (
          <>
            <p className="fui-note"><strong>{tournament.name}</strong> · {FORMAT_LABELS[tournament.format]} · Bo{tournament.bestOf} · {tournament.structureNote}</p>
            <div className="fui-grid fui-grid-3">
              <div className="fui-entry"><strong>Matches</strong><p className="fui-note">{desk.totalMatches} total · {desk.reported} reported · {desk.pending} pending{desk.conditionalPending ? ` · ${desk.conditionalPending} conditional (bracket reset)` : ""}</p></div>
              <div className="fui-entry"><strong>Desk</strong><p className="fui-note">{desk.complete ? "Event complete" : "In progress"}</p></div>
              <div className="fui-entry"><strong>Official beta preset</strong><p className="fui-note">{OFFICIAL_IN_GAME_TOURNAMENT_PRESET.source} — {OFFICIAL_IN_GAME_TOURNAMENT_PRESET.separation}; Forge cannot control the in-game service.</p></div>
            </div>
            {view.brackets.map((bracket) => (
              <div key={bracket.bracket}>
                <div className="fui-eyebrow" style={{ marginTop: 12 }}>{bracket.label.toUpperCase()}</div>
                {bracket.rounds.map((round) => (
                  <div key={round.round} className="fui-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
                    {round.matches.map((match) => (
                      <div key={match.id} className="fui-card" style={{ margin: 0 }}>
                        <div className="fui-eyebrow">{match.bracket} · R{match.round}{match.note ? ` · ${match.note}` : ""}</div>
                        <p className="fui-note" style={{ margin: "6px 0" }}>
                          {nameOf(match.resolvedSlots[0])} vs {nameOf(match.resolvedSlots[1])}
                        </p>
                        {match.winnerId
                          ? <p className="fui-note"><span className="fui-badge fui-badge-emerald">WON</span> {nameOf(match.winnerId)} {match.scores?.join("-")} <button type="button" className="fui-btn fui-btn-quiet" onClick={() => undo(match.id)}>Undo</button></p>
                          : <button type="button" className="fui-btn fui-btn-gold" onClick={() => report(match)} disabled={match.resolvedSlots.some((slot) => slot === null)}>
                              Report {nameOf(match.resolvedSlots[0])} win
                            </button>}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </>
        )}
      </div>

      {tournament && standings.length > 0 && (
        <div className="fui-card">
          <div className="fui-eyebrow">STANDINGS (ROUND-ROBIN / SWISS / LEAGUE / GROUPS)</div>
          <div className="fui-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
            {standings.map((row) => (
              <div key={row.id} className="fui-entry">
                <strong>#{standings.indexOf(row) + 1} {row.name}</strong>
                <p className="fui-note">{row.wins}-{row.losses} · {row.points} pts · {row.played} played{row.byes ? ` · ${row.byes} BYE` : ""}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="fui-card">
        <div className="fui-eyebrow">FORGE PRACTICE LEAGUE — GLICKO-2 LADDER</div>
        <p className="fui-note">{RATING_SYSTEMS_NOTE}</p>
        <div className="fui-entry-meta">
          <button type="button" className="fui-btn fui-btn-primary" onClick={() => playLeagueMatch("a")}>Record win (you vs ladder opponent)</button>
          <button type="button" className="fui-btn fui-btn-quiet" onClick={() => playLeagueMatch("b")}>Record loss</button>
          <button type="button" className="fui-btn fui-btn-quiet" onClick={() => playLeagueMatch("draw")}>Record draw</button>
        </div>
        {matchLog && (
          <p className="fui-note">
            {matchLog.id}: ratings after {Object.entries(matchLog.ratingsAfter).map(([player, rating]) => `${player} ${rating}`).join(" · ")} · RD {Object.entries(matchLog.rdAfter).map(([player, rd]) => `${player} ${rd}`).join(" / ")}
          </p>
        )}
        <div className="fui-grid fui-grid-3">
          {leagueRows.map((row) => (
            <div key={row.playerId} className="fui-entry">
              <strong>{row.playerId}</strong>
              <p className="fui-note">
                {row.provisional
                  ? <span className="fui-badge fui-badge-gold">PROVISIONAL {row.matchesPlayed}/5</span>
                  : <span className="fui-badge fui-badge-cyan">{row.publishedRating} · RD {row.rd}</span>}
              </p>
              <p className="fui-note">{row.division} · confidence {row.confidence} · record {row.record}</p>
              <p className="fui-note">{row.note}</p>
            </div>
          ))}
        </div>
        <div className="fui-eyebrow" style={{ marginTop: 12 }}>THREE RATING SYSTEMS — KEPT SEPARATE</div>
        {systems.map((system) => (
          <p key={system.id} className="fui-note"><span className="fui-badge">{system.id}</span> <strong>{system.name}</strong> — {system.claim}</p>
        ))}
      </div>
    </div>
  );
}
