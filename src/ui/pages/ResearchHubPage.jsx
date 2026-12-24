// SAGE FORGE — Multi-Source Research & Patch Intelligence Hub (R4,
// Blueprint D Module 3). The 5-tier trust hierarchy as a working search UI:
// tier-tagged records with staleness flags, deterministic cross-source
// synthesis that cites its tiers and names its gaps, and an honest
// sidecar-status panel (the Python engine mirrors this index and adds a
// labelled Tier 5 reading only when a provider is configured).
import React, { useEffect, useMemo, useState } from "react";
import {
  TRUST_TIERS,
  createResearchIndex,
  searchResearch,
  synthesizeResearch,
} from "../../research-hub.js";
import { sidecarFetch } from "../bridge.js";

const TIER_BADGE = {
  1: "fui-badge-emerald",
  2: "fui-badge-emerald",
  3: "fui-badge-cyan",
  4: "fui-badge-cyan",
  5: "fui-badge-gold",
};

export default function ResearchHubPage() {
  const index = useMemo(() => createResearchIndex(), []);
  const [query, setQuery] = useState("weapon throws");
  const [tier, setTier] = useState("");
  const [online, setOnline] = useState({ state: "checking", label: "CHECKING SIDECAR…" });

  useEffect(() => {
    let alive = true;
    sidecarFetch("/api/research/tiers", {}, 4000).then((result) => {
      if (!alive) return;
      setOnline(result.ok
        ? { state: "online", label: `SIDECAR INDEX LIVE (${result.payload?.seedRecords ?? "?"} records · ${result.payload?.indexBackend ?? "unknown"})` }
        : { state: "offline", label: "SIDECAR NOT RUNNING — OFFLINE INDEX ACTIVE" });
    });
    return () => { alive = false; };
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const results = useMemo(
    () => (query.trim() ? searchResearch(index, query, { tier: tier ? Number(tier) : null, today }) : []),
    [index, query, tier, today]
  );
  const synthesis = useMemo(
    () => (query.trim().length >= 3 ? synthesizeResearch(index, query, { today }) : null),
    [index, query, today]
  );

  return (
    <div className="fui-page">
      <header className="fui-header-spacer" />
      <h2>Research &amp; Patch Intelligence Hub</h2>
      <p className="fui-note">
        The five-tier trust hierarchy from RESEARCH_SOURCES.md as a working index. Search and synthesis
        run offline over the local records; the optional Python sidecar adds a clearly-labelled Tier 5
        reading when a provider is configured. Nothing is invented and nothing is auto-written.
      </p>

      <div className="fui-card">
        <div className="fui-eyebrow">TRUST HIERARCHY — HIGHEST FIRST</div>
        <div className="fui-grid" style={{ gridTemplateColumns: "repeat(5, 1fr)" }}>
          {TRUST_TIERS.map((entry) => (
            <button
              key={entry.tier} type="button" title={entry.description}
              className={`fui-btn ${Number(tier) === entry.tier ? "fui-btn-primary" : "fui-btn-quiet"}`}
              onClick={() => setTier(Number(tier) === entry.tier ? "" : String(entry.tier))}
              style={{ textAlign: "left" }}
            >
              <span className={`fui-badge ${TIER_BADGE[entry.tier]}`}>TIER {entry.tier}</span>
              <div style={{ fontSize: 11, marginTop: 6 }}>{entry.label}</div>
              <div style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>horizon {entry.horizonDays}d</div>
            </button>
          ))}
        </div>
        <p className="fui-prov" style={{ marginTop: 8 }}>
          {online.label} · tier filter {tier ? `active (Tier ${tier})` : "off"} · click a tier to filter
        </p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">SEARCH THE TIERED INDEX</div>
        <div style={{ display: "flex", gap: 8, margin: "10px 0" }}>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. weapon throws, dash-jump, patch 11.00"
            style={{ flex: 1, background: "rgba(7,9,14,0.7)", border: "1px solid var(--fui-stroke)", borderRadius: 8, padding: "8px 10px", color: "var(--fui-text)", fontFamily: "inherit" }}
            aria-label="research query"
          />
          <button type="button" className="fui-btn fui-btn-quiet" onClick={() => setQuery("")}>clear</button>
        </div>
        {results.length === 0 && (
          <p className="fui-note">No source record matched. The offline engine answers only from the indexed records — nothing is invented.</p>
        )}
        <div className="fui-grid">
          {results.map((hit) => (
            <div key={hit.record.id} className="fui-entry">
              <div className="fui-entry-meta">
                <span className={`fui-badge ${TIER_BADGE[hit.record.tier]}`}>TIER {hit.record.tier}</span>{" "}
                {hit.record.title}
                {hit.stale === true && <span className="fui-badge fui-badge-crimson" style={{ marginLeft: 6 }}>STALE — horizon lapsed</span>}
                {hit.stale === null && <span className="fui-badge" style={{ marginLeft: 6 }}>staleness unknown (no date)</span>}
              </div>
              <div className="fui-entry-route">{hit.record.claim}</div>
              <div className="fui-entry-route" style={{ opacity: 0.7, fontSize: 11 }}>
                {hit.record.sourceTitle}{hit.record.patchScope ? ` · patch ${hit.record.patchScope}` : ""} · checked {hit.record.checkedDate}
              </div>
            </div>
          ))}
        </div>
      </div>

      {synthesis && (
        <div className="fui-card">
          <div className="fui-eyebrow">DETERMINISTIC CROSS-SOURCE SYNTHESIS</div>
          <p style={{ margin: "8px 0" }}>{synthesis.answer.headline}</p>
          <p className="fui-note" style={{ margin: "6px 0" }}>{synthesis.answer.method}</p>
          {synthesis.citations.map((citation, position) => (
            <div key={`${citation.title}-${position}`} className="fui-entry">
              <div className="fui-entry-meta">
                <span className={`fui-badge ${TIER_BADGE[citation.tier] ?? "fui-badge-cyan"}`}>{citation.tierTag}</span>{" "}
                {citation.title}
                {citation.stale === true && <span className="fui-badge fui-badge-crimson" style={{ marginLeft: 6 }}>STALE</span>}
              </div>
              <div className="fui-entry-route">{citation.claim} — {citation.sourceTitle}</div>
            </div>
          ))}
          {synthesis.gaps.map((gap) => (
            <p key={gap.tier} className="fui-prov" style={{ marginTop: 6 }}>
              gap [Tier {gap.tier} {gap.label}]: {gap.gap}
            </p>
          ))}
          {synthesis.drillPreset && (
            <p style={{ marginTop: 6 }}>
              🎯 <strong>Training Lab preset:</strong> {synthesis.drillPreset.suggestion}
            </p>
          )}
          <p className="fui-prov" style={{ marginTop: 6 }}>{synthesis.onlineEnhancement}</p>
        </div>
      )}

      <p className="fui-prov">
        Offline index mirrors backend/research_engine.py (SQLite FTS5 when available). Tier 5 rows exist
        only when a user explicitly adds them; AI output is separately labelled, contract-validated and
        never auto-written to evidence stores.
      </p>
    </div>
  );
}
