// SAGE FORGE — Legend Guide Hub (R4): the official legends with portraits,
// weapon pairs, stat pips and the interactive stance wheel. Data comes from
// the provenance-gated Legend Atlas; stance switching shows the
// documented takeaways without inventing numbers.
import React, { useMemo, useState } from "react";
import { ATLAS_LEGENDS, ATLAS_LEGEND_COUNT, ATLAS_LEGENDS_CHECKED_ON, ATLAS_LEGENDS_SOURCE } from "../../atlas-legends-data.js";
import { openR4Workspace, openStaticView } from "../bridge.js";

const STAT_KEYS = [["strength", "STR"], ["dexterity", "DEX"], ["defense", "DEF"], ["speed", "SPD"]];

function Pips({ value, base }) {
  return (
    <span className="fui-pips" aria-label={`${value}/10`}>
      {Array.from({ length: 10 }, (_, index) => (
        <span
          key={index}
          className={`fui-pip${index < value ? (base !== undefined && index >= base ? " buff" : " filled") : base !== undefined && index < base ? " nerf" : ""}`}
        />
      ))}
    </span>
  );
}

export default function LegendGuidePage() {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("bodvar");
  const [stance, setStance] = useState("base");

  const legends = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ATLAS_LEGENDS;
    return ATLAS_LEGENDS.filter((legend) =>
      legend.name.toLowerCase().includes(q) ||
      legend.weapons.some((weapon) => weapon.toLowerCase().includes(q)) ||
      (legend.epithet ?? "").toLowerCase().includes(q));
  }, [query]);

  const legend = ATLAS_LEGENDS.find((entry) => entry.id === selectedId) ?? ATLAS_LEGENDS[0];

  const stanceShifted = useMemo(() => {
    const takeaway = legend.stanceTakeaway?.[stance];
    const stats = { ...legend.stats };
    if (takeaway && stance !== "base") {
      stats[stance] = Math.min(10, stats[stance] + 1);
      stats[takeaway] = Math.max(1, stats[takeaway] - 1);
    }
    return stats;
  }, [legend, stance]);

  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">INTERACTIVE LEGEND MASTERY &amp; MATCHUP GUIDE</div>
        <h3>{ATLAS_LEGEND_COUNT} official legends · {ATLAS_LEGENDS_SOURCE.replace("https://", "")} · checked {ATLAS_LEGENDS_CHECKED_ON} · Morgwyn synced 2026-11-24</h3>
        <input
          type="search" placeholder="Search legends or weapons…" value={query} onChange={(e) => setQuery(e.target.value)}
          style={{ width: "100%", maxWidth: 320, background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "8px 10px", color: "var(--fui-text)", fontFamily: "inherit" }}
          aria-label="Search legends"
        />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))", gap: 8, marginTop: 14 }}>
          {legends.map((entry) => (
            <button
              key={entry.id} type="button"
              className={`fui-weapon-tile${entry.id === selectedId ? " active" : ""}`}
              style={{ padding: 8 }}
              onClick={() => { setSelectedId(entry.id); setStance("base"); }}
            >
              <img
                src={entry.portrait} alt={`${entry.name} portrait`} loading="lazy" decoding="async"
                style={{ width: 52, height: 52, objectFit: "cover", borderRadius: 8 }}
              />
              <span style={{ fontSize: 11 }}>{entry.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">{legend.name.toUpperCase()} · {legend.epithet}</div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "flex-start" }}>
          <img
            src={legend.portrait} alt={`${legend.name} official portrait`} loading="lazy" decoding="async"
            style={{ width: 132, height: 132, objectFit: "cover", borderRadius: 12, border: "1px solid var(--fui-stroke)" }}
          />
          <div style={{ flex: 1, minWidth: 260 }}>
            <div className="fui-entry-meta">
              {legend.weapons.map((weapon) => (
                <button key={weapon} type="button" className="fui-btn" onClick={() => openR4Workspace("weapon-lab")}>{weapon} → Weapon Lab</button>
              ))}
            </div>
            <div className="fui-eyebrow" style={{ marginTop: 12 }}>INTERACTIVE STANCE WHEEL (official infobox takeaways)</div>
            <div className="fui-entry-meta">
              {["base", "strength", "dexterity", "defense", "speed"].map((entry) => (
                <button key={entry} type="button" className={`fui-tab${stance === entry ? " active" : ""}`} onClick={() => setStance(entry)}>
                  {entry === "base" ? "Base" : `+${entry.slice(0, 1).toUpperCase()}${entry.slice(1)}`}
                </button>
              ))}
            </div>
            <table style={{ marginTop: 8, width: "100%", maxWidth: 420, fontSize: 13 }}>
              <tbody>
                {STAT_KEYS.map(([key, label]) => (
                  <tr key={key}>
                    <td style={{ padding: "4px 8px", color: "var(--fui-text-dim)", width: 46 }}>{label}</td>
                    <td style={{ padding: "4px 8px" }}><Pips value={stanceShifted[key]} base={stance !== "base" ? legend.stats[key] : undefined} /></td>
                    <td style={{ padding: "4px 8px", color: stanceShifted[key] > legend.stats[key] ? "var(--fui-accent-gold)" : stanceShifted[key] < legend.stats[key] ? "var(--fui-accent-crimson)" : "var(--fui-text)" }}>
                      {stanceShifted[key]}/10{stanceShifted[key] > legend.stats[key] ? " ↑" : stanceShifted[key] < legend.stats[key] ? " ↓" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {stance !== "base" && (
              <p className="fui-note" style={{ marginTop: 8 }}>
                Stance +{stance}: trades one point into {stance} from {legend.stanceTakeaway?.[stance]}. The Atlas records the wiki's
                published takeaway; Forge does not derive gameplay physics from these numbers.
              </p>
            )}
          </div>
        </div>
        <div className="fui-entry-meta" style={{ marginTop: 14 }}>
          <button type="button" className="fui-btn fui-btn-primary" onClick={() => openR4Workspace("weapon-lab")}>Practice both weapons in the Combo Lab</button>
          <button type="button" className="fui-btn" onClick={() => openStaticView("simulator")}>Simulate movement profile</button>
          <button type="button" className="fui-btn" onClick={() => openStaticView("atlas")}>Open the full Legend Atlas</button>
        </div>
        <p className="fui-prov">
          Portraits © Blue Mammoth Games / Ubisoft, recorded in docs/ASSET_SOURCES.json for private local use.
          Stance takeaways and stats are the wiki's published infobox values — zero frame/damage claims (KNOWN_LIMITATIONS #8).
        </p>
      </div>
    </div>
  );
}
