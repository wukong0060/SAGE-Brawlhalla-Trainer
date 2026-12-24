// SAGE FORGE — Rankings Hub (R4): global/regional leaderboards through the
// fail-closed API bridge, player dossiers, and a personal rank tracker that
// keeps API stats and replay facts in separate ledgers.
import React, { useEffect, useState } from "react";
import { sidecarFetch } from "../bridge.js";

const inputStyle = { background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "7px 10px", color: "var(--fui-text)", fontFamily: "inherit" };
const REGIONS = ["ALL", "US-E", "US-W", "EU", "SEA", "BRZ", "AUS", "JPN", "ME"];
const RANK_TIERS = [
  { min: 0, label: "Tin" }, { min: 750, label: "Bronze" }, { min: 950, label: "Silver" },
  { min: 1170, label: "Gold" }, { min: 1390, label: "Platinum" }, { min: 1620, label: "Diamond" },
  { min: 1850, label: "Platinum High" }, { min: 2070, label: "Valhallan" },
];

function tierForElo(elo) {
  let tier = RANK_TIERS[0].label;
  for (const entry of RANK_TIERS) if (elo >= entry.min) tier = entry.label;
  return tier;
}

const TRACKER_KEY = "forge.rank-tracker.v1";

function RankTracker() {
  const [entries, setEntries] = useState(() => {
    try { return JSON.parse(localStorage.getItem(TRACKER_KEY) ?? "[]"); } catch { return []; }
  });
  const [draft, setDraft] = useState({ label: "", elo: "", peak: "" });

  const save = (next) => {
    setEntries(next);
    try { localStorage.setItem(TRACKER_KEY, JSON.stringify(next.slice(0, 50))); } catch { /* ignore */ }
  };

  return (
    <div className="fui-card">
      <div className="fui-eyebrow">PERSONAL RANK TRACKER · USER-SOURCED LEDGER</div>
      <h3>Your Elo progression, your notes</h3>
      <p className="fui-note">
        Manual entries stay separate from any API stats by contract (MASTER_SPEC invariant 6): this tracker is your own
        dated ledger for goal milestones. Enter the numbers you see in-game.
      </p>
      <div className="fui-entry-meta">
        <input type="text" placeholder="Label (e.g. 2026-11-13 session)" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} style={inputStyle} />
        <input type="number" placeholder="Current Elo" value={draft.elo} onChange={(e) => setDraft({ ...draft, elo: e.target.value })} style={{ ...inputStyle, width: 120 }} />
        <input type="number" placeholder="Peak Elo" value={draft.peak} onChange={(e) => setDraft({ ...draft, peak: e.target.value })} style={{ ...inputStyle, width: 120 }} />
        <button type="button" className="fui-btn fui-btn-primary" onClick={() => {
          const elo = Number(draft.elo);
          if (!draft.label.trim() || !Number.isFinite(elo)) return;
          save([...entries, { label: draft.label.trim(), elo, peak: Number(draft.peak) || null, at: new Date().toISOString() }]);
          setDraft({ label: "", elo: "", peak: "" });
        }}>Add entry</button>
      </div>
      {entries.map((entry, index) => (
        <p key={index} className="fui-note">
          {entry.label} — <strong style={{ color: "var(--fui-accent-cyan)" }}>{entry.elo}</strong> ({tierForElo(entry.elo)}){entry.peak ? ` · peak ${entry.peak}` : ""}
          <button type="button" className="fui-btn fui-btn-quiet" style={{ marginLeft: 8 }} onClick={() => save(entries.filter((_, i) => i !== index))}>×</button>
        </p>
      ))}
    </div>
  );
}

export default function RankingsHubPage() {
  const [bracket, setBracket] = useState("1v1");
  const [region, setRegion] = useState("ALL");
  const [data, setData] = useState(null);
  const [state, setState] = useState("idle");
  const [message, setMessage] = useState(null);
  const [query, setQuery] = useState("");

  const load = async () => {
    setState("loading");
    setMessage(null);
    const response = await sidecarFetch(`/api/brawlhalla/rankings/${bracket}?region=${region}&page=1`, {}, 10000);
    if (response.status === 503) {
      setState("unconfigured");
      setMessage(response.payload?.error ?? "The Brawlhalla API bridge needs a key.");
      return;
    }
    if (!response.ok) {
      setState("error");
      setMessage(response.payload?.error ?? `Bridge error (HTTP ${response.status}).`);
      return;
    }
    setData(response.payload);
    setState("ready");
  };

  useEffect(() => { load(); /* initial fail-closed probe */ }, [bracket, region]);

  const rows = Array.isArray(data)
    ? data
    : Array.isArray(data?.ranking) ? data.ranking
      : Array.isArray(data?.leaderboard) ? data.leaderboard : [];
  const filtered = query.trim()
    ? rows.filter((row) => String(row?.name ?? "").toLowerCase().includes(query.trim().toLowerCase()))
    : rows;

  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">GLOBAL RANKINGS &amp; LEADERBOARD EXPLORER</div>
        <h3>Official API bridge · fail-closed without a key</h3>
        <div className="fui-entry-meta">
          {["1v1", "2v2"].map((entry) => (
            <button key={entry} type="button" className={`fui-tab${bracket === entry ? " active" : ""}`} onClick={() => setBracket(entry)}>{entry}</button>
          ))}
          <select value={region} onChange={(e) => setRegion(e.target.value)} style={inputStyle}>
            {REGIONS.map((entry) => <option key={entry}>{entry}</option>)}
          </select>
          <button type="button" className="fui-btn fui-btn-primary" onClick={load}>Refresh</button>
          <input type="search" placeholder="Search player…" value={query} onChange={(e) => setQuery(e.target.value)} style={inputStyle} />
        </div>
        {state === "loading" && <p className="fui-note">Contacting the bridge…</p>}
        {state === "unconfigured" && (
          <div className="fui-entry">
            <p className="fui-note">{message}</p>
            <p className="fui-prov">Setup: restart the Forge sidecar with FORGE_BRAWLHALLA_API_KEY=&lt;your key from dev.brawlhalla.com&gt;. Ranked scouting stays offline until then — by design, not a bug.</p>
          </div>
        )}
        {state === "error" && <p className="fui-note" style={{ color: "var(--fui-accent-crimson)" }}>{message}</p>}
        {state === "ready" && (
          <div className="fui-entry">
            <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ color: "var(--fui-text-dim)", textAlign: "left" }}>
                  <th style={{ padding: "6px 8px" }}>#</th><th style={{ padding: "6px 8px" }}>Player</th>
                  <th style={{ padding: "6px 8px" }}>Elo</th><th style={{ padding: "6px 8px" }}>Tier</th>
                  <th style={{ padding: "6px 8px" }}>Games</th><th style={{ padding: "6px 8px" }}>Wins</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 50).map((row, index) => (
                  <tr key={row.brawlhalla_id ?? index} style={{ borderTop: "1px solid var(--fui-stroke)" }}>
                    <td style={{ padding: "6px 8px" }}>{row.rank ?? index + 1}</td>
                    <td style={{ padding: "6px 8px" }}>{row.name}</td>
                    <td style={{ padding: "6px 8px", color: "var(--fui-accent-cyan)" }}>{row.rating ?? row.elo ?? "—"}</td>
                    <td style={{ padding: "6px 8px" }}>{tierForElo(Number(row.rating ?? row.elo ?? 0))}</td>
                    <td style={{ padding: "6px 8px" }}>{row.games ?? "—"}</td>
                    <td style={{ padding: "6px 8px" }}>{row.wins ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="fui-prov">Rows come from the official Brawlhalla API through the local bridge (TTL-cached). API stats stay separate from replay-derived facts.</p>
          </div>
        )}
      </div>
      <RankTracker />
    </div>
  );
}
