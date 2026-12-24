// SAGE FORGE — System & Data Hub (R5 remainder): live capability health,
// concept-register honesty audit, and the full-workspace Backup/Restore
// manager (REC-049). v11.1.0: the backup engine itself lives in
// src/workspace-backup.js (Node-testable, registry coverage test-enforced);
// this page is the thin UI over it.
import React, { useCallback, useEffect, useState } from "react";
import { sidecarFetch, probeAiStatus } from "../bridge.js";
import { buildDeviceReport, DEVICE_BOUNDARIES, LOW_END_RULE } from "../../device-intelligence.js";
import { buildBackup, describeBackup, applyRestore, ALL_BACKUP_KEYS, BACKUP_LIMITS } from "../../workspace-backup.js";

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export default function SystemHubPage() {
  const fileRef = React.useRef(null);
  const [health, setHealth] = useState(null);
  const [ai, setAi] = useState({ online: false, label: "OFFLINE RULE COACH" });
  const [storageBytes, setStorageBytes] = useState(0);
  const [backupMessage, setBackupMessage] = useState(null);
  const [conflictPreview, setConflictPreview] = useState(null);
  const [deviceReport] = useState(() => buildDeviceReport({
    hardwareConcurrency: typeof navigator !== "undefined" ? navigator.hardwareConcurrency : undefined,
    deviceMemory: typeof navigator !== "undefined" ? navigator.deviceMemory : undefined,
    viewportWidth: typeof window !== "undefined" ? window.innerWidth : undefined,
    screen: typeof window !== "undefined" && window.screen ? { width: window.screen.width, height: window.screen.height, devicePixelRatio: window.devicePixelRatio } : {},
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
    platform: typeof navigator !== "undefined" ? navigator.platform : undefined,
    connection: typeof navigator !== "undefined" && navigator.connection ? { effectiveType: navigator.connection.effectiveType, rtt: navigator.connection.rtt } : null,
  }));

  const refresh = useCallback(async () => {
    const response = await sidecarFetch("/api/system/health", {}, 2500);
    setHealth(response.ok ? response.payload : null);
    setAi(await probeAiStatus());
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith("forge.")) bytes += (localStorage.getItem(key)?.length ?? 0) * 2;
    }
    setStorageBytes(bytes);
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, [refresh]);

  const downloadBackup = async () => {
    const backup = buildBackup();
    const hash = await sha256Hex(backup.body);
    const bundle = { ...JSON.parse(backup.body), sha256: hash };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `forge-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setBackupMessage(`Exported ${backup.storeCount} stores with SHA-256 ${hash.slice(0, 16)}…`);
  };

  const previewRestore = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const description = await describeBackup(parsed);
      if (parsed.sha256) {
        const { sha256, ...rest } = parsed;
        const recomputed = await sha256Hex(JSON.stringify(rest));
        description.integrityValid = recomputed === parsed.sha256;
      }
      setConflictPreview({ ...description, raw: parsed });
      setBackupMessage(null);
    } catch (error) {
      setBackupMessage(`Restore preview failed: ${error.message}`);
    }
  };

  const applyRestoreConfirmed = async () => {
    if (!conflictPreview) return;
    const { parsed } = conflictPreview;
    const result = applyRestore(parsed);
    const skippedNote = result.skipped.length ? ` (skipped ${result.skipped.length}: ${result.skipped.slice(0, 3).join(", ")}${result.skipped.length > 3 ? "…" : ""})` : "";
    setBackupMessage(
      `Restore applied: ${result.applied} stores written${skippedNote}` +
      (conflictPreview.integrityValid === false ? " — WARNING: SHA-256 mismatch was detected; restore proceeded on your explicit action." : "") +
      ". Reload the shell to re-render from the restored stores."
    );
    setConflictPreview(null);
  };

  const blockedConcepts = [
    { id: "RPLY-012", name: "Position inspector", why: ".replay files carry no positional data." },
    { id: "INTEL-004", name: "Approach patterns", why: "Approach geometry is not in input flags." },
    { id: "INTEL-007", name: "Risk/commitment analysis", why: "Commitment requires positions." },
    { id: "INTEL-008", name: "Neutral-phase analysis", why: "Neutral phases require positions." },
    { id: "INTEL-009", name: "Advantage/disadvantage states", why: "States require positions and outcomes." },
  ];

  return (
    <div className="fui-page">
      <div className="fui-card">
        <div className="fui-eyebrow">LIVE CAPABILITY HEALTH (CAP-069 / PROD-010)</div>
        <h3>System status, honestly probed</h3>
        <div className="fui-grid fui-grid-3">
          <div className="fui-entry">
            <strong>Python FastAPI sidecar</strong>
            <p className="fui-note">
              {health
                ? <span className="fui-badge fui-badge-emerald">RUNNING v{health.version}</span>
                : <span className="fui-badge fui-badge-gold">NOT RUNNING (offline mode)</span>}
            </p>
            <p className="fui-note">{health ? `${health.aiProvider?.label ?? ""} · replay folder hint: ${health.replayFolderHint ?? "—"}` : "Start it with: pip install -r backend/requirements.txt && uvicorn backend.main:app --port 8000. Every core tool works offline without it."}</p>
          </div>
          <div className="fui-entry">
            <strong>AI provider</strong>
            <p className="fui-note">
              <span className={ai.online ? "fui-badge fui-badge-emerald" : "fui-badge fui-badge-gold"}>{ai.label}</span>
            </p>
            <p className="fui-note">{ai.online ? "AI routes active; replies run the citation guardrails." : "No AI provider key configured (FORGE_AI_API_KEY, or ZAI_API_KEY as a labelled alias) — the deterministic rule coach answers instead. Fail-closed by design."}</p>
          </div>
          <div className="fui-entry">
            <strong>Brawlhalla API proxy</strong>
            <p className="fui-note">
              {health?.brawlhallaProxy?.configured
                ? <span className="fui-badge fui-badge-emerald">KEY CONFIGURED</span>
                : <span className="fui-badge fui-badge-gold">OFFLINE — no key</span>}
            </p>
            <p className="fui-note">Without FORGE_BRAWLHALLA_API_KEY the ranked bridge answers an honest 503 setup message.</p>
          </div>
          <div className="fui-entry">
            <strong>Local storage</strong>
            <p className="fui-note"><span className="fui-badge">{(storageBytes / 1024).toFixed(1)} KiB across forge.* stores</span></p>
          </div>
        </div>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">DEVICE INTELLIGENCE (v9.3.0)</div>
        <h3>What this machine honestly reports</h3>
        <div className="fui-grid fui-grid-3">
          {deviceReport.fields.filter((row) => row.value !== null).slice(0, 9).map((row) => (
            <div key={row.label} className="fui-entry">
              <strong>{row.label}</strong>
              <p className="fui-note"><span className={row.provenance === "measured" ? "fui-badge fui-badge-emerald" : "fui-badge"}>{row.provenance}</span> {String(row.value)}</p>
              {row.detail && <p className="fui-note">{row.detail}</p>}
            </div>
          ))}
        </div>
        <p className="fui-note">
          Unavailable fields (never faked): {deviceReport.unavailable.join(" · ")}.
          {" "}{DEVICE_BOUNDARIES.presentmon} {DEVICE_BOUNDARIES.network}
        </p>
        <p className="fui-note">
          {deviceReport.lowEndMode.recommended
            ? <><span className="fui-badge fui-badge-gold">LOW-END MODE RECOMMENDED</span> {deviceReport.lowEndMode.triggers.join(" · ")}</>
            : <><span className="fui-badge fui-badge-emerald">NO LOW-END MODE NEEDED</span> {LOW_END_RULE}</>}
        </p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">CONCEPT REGISTER · HONESTY AUDIT</div>
        <h3>The 5 BLOCKED telemetry concepts stay blocked — intentionally</h3>
        {blockedConcepts.map((concept) => (
          <p key={concept.id} className="fui-note">
            <span className="fui-badge fui-badge-crimson">{concept.id} BLOCKED</span> <strong>{concept.name}</strong> — {concept.why} They reopen only with a real positional/combat data source.
          </p>
        ))}
        <p className="fui-note">Full register: docs/concept-register/CONCEPT_REGISTER_431.json (+.csv) — 437 rows with status and evidence paths, updated each release.</p>
      </div>

      <div className="fui-card">
        <div className="fui-eyebrow">BACKUP, EXPORT &amp; MIGRATION MANAGER (REC-049)</div>
        <h3>Whole-workspace archive with SHA-256 integrity</h3>
        <div className="fui-entry-meta">
          <button type="button" className="fui-btn fui-btn-primary" onClick={downloadBackup}>Export full workspace</button>
          <label className="fui-btn">Preview restore<input ref={fileRef} type="file" accept=".json" onChange={previewRestore} style={{ display: "none" }} /></label>
        </div>
        {backupMessage && <p className="fui-note" style={{ marginTop: 8 }}>{backupMessage}</p>}
        {conflictPreview && (
          <div className="fui-entry">
            <p className="fui-note">Stores in archive: {conflictPreview.storeCount} · new: {conflictPreview.adds} · conflicts (existing value differs): {conflictPreview.conflicts.length}</p>
            <p className="fui-note">Integrity: {conflictPreview.integrityValid === undefined ? "no hash in archive (older export)" : conflictPreview.integrityValid ? "SHA-256 verified" : "SHA-256 MISMATCH"}</p>
            {conflictPreview.conflicts.length > 0 && (
              <div>
                <strong className="fui-note">Conflicting stores (restore overwrites these):</strong>
                {conflictPreview.conflicts.map((key) => <p key={key} className="fui-note">▸ {key}</p>)}
              </div>
            )}
            <button type="button" className="fui-btn fui-btn-gold" onClick={applyRestoreConfirmed}>Apply restore (overwrite {conflictPreview.conflicts.length} conflict(s))</button>
            <button type="button" className="fui-btn" onClick={() => setConflictPreview(null)}>Cancel</button>
          </div>
        )}
        <p className="fui-note">Backups cover all {ALL_BACKUP_KEYS.length} registered forge.* stores — player model, practice history, annotations &amp; clips, movement simulator profiles, match notebook &amp; intelligence, skill passport, weapon matrix, combo routes, knowledge records, dashboard layout and onboarding state — versioned JSON, merge preview before any write. Bounds: {BACKUP_LIMITS.maxStores} stores · 4 MiB/store · 16 MiB total. The registry is test-enforced against the source tree, so a new engine cannot ship without backup coverage.</p>
      </div>
    </div>
  );
}
