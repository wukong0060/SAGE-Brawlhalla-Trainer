import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BRAWLHALLA_ATTRIBUTION,
  BRAWLHALLA_DOCS_URL,
  BRAWLHALLA_MODE_LABELS,
  BRAWLHALLA_MODES,
  CLEAR_SECTIONS,
  CLEAR_SECTION_LABELS,
  FONT_SIZES,
  FONT_SIZE_LABELS,
  GOAL_LABELS,
  SEASONAL_EVENTS,
  SEASONAL_LIMITATIONS,
  SEASONAL_NOTE,
  seasonalEventState,
  nextSeasonalEvent,
  SHORTCUT_DEFS,
  resolveShortcuts,
  buildAnalysisReport,
  buildCalendarIcs,
  buildDrillLogCsv,
  buildEventLogJsonl,
  buildEventsCsv,
  buildGoalsCsv,
  buildRankedSetsCsv,
  buildRemindersCsv,
  isSafeExternalUrl,
  latestSync,
  parseBrawlhallaId,
  previewBackup,
  ratingDelta,
  stateChecksum,
  trendGlyph,
  storageBytes,
  validateProfileDraft,
  type BackupSummary,
  type BrawlhallaMode,
  type ClearableSection,
  type ExportFile,
  type Goal,
  type PersistedState,
  type ProfileDraft,
} from '@sage-forge/core';
import { DRILLS, minutesByDrill } from '@sage-forge/content';
import { useForge } from '../state/store';
import type { Go } from '../types';
import { Banner, Button, Card, ConfirmButton, Field, FoldCard, OptionButton, Pill } from '../shared/ui';
import { LegendOption, RefreshLegendsButton, legendMatchesQuery, rosterStatusText } from '../shared/legend';
import { downloadTextFile, formatBytes, pluralize, shortDateTime } from '../shared/format';
import { THEMES, THEME_ORDER } from '../shared/theme';
import { HelpLink } from '../shared/helpLink';

const PLATFORMS = ['PC', 'PlayStation', 'Xbox', 'Switch', 'Mobile', 'Other'];

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="row settings-toggle" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--accent)' }} />
      <span>
        {label}
        <div className="small muted">{hint}</div>
      </span>
    </label>
  );
}
const GOALS = Object.keys(GOAL_LABELS) as Goal[];

function backupExportLine(summary: BackupSummary): string {
  const when = summary.exportedAt ? shortDateTime(summary.exportedAt) : '—';
  const parts = [when === '—' ? 'Export date not recorded' : `Exported ${when}`];
  if (summary.appVersion) parts.push(`SAGE FORGE ${summary.appVersion}`);
  if (summary.checksum) parts.push(`checksum ${summary.checksum}`);
  return parts.join(' · ');
}

function backupCountsLine(counts: BackupSummary['counts']): string {
  return [
    pluralize(counts.sessions, 'training session'),
    pluralize(counts.drillResults, 'drill result'),
    pluralize(counts.assessments, 'check-in'),
    pluralize(counts.rankedSessions, 'ranked session'),
    pluralize(counts.rankedSets, 'ranked set'),
    pluralize(counts.replayNotes, 'replay note'),
    pluralize(counts.mediaClips, 'clip'),
    pluralize(counts.botAttempts, 'bot attempt'),
    pluralize(counts.reminders, 'reminder'),
    pluralize(counts.events, 'event debrief'),
    pluralize(counts.goals, 'goal'),
    pluralize(counts.trackedPlayers, 'tracked player'),
    pluralize(counts.statsSyncs, 'stats sync'),
  ].join(' · ');
}

export function Settings({ go }: { go: Go }) {
  const {
    state,
    loadError,
    bootWarning,
    saveFailed,
    updateProfile,
    setReduceMotion,
    setTheme,
    setBrawlhallaId,
    syncBrawlhalla,
    clearStatsSyncs,
    legends,
    rosterFetchedAt,
    bootRepairs,
    exportBackup,
    exportEverything,
    restoreBackup,
    clearSection,
    resetAllData,
    setFontSize,
    setPlainLanguage,
    setLargeTargets,
    setChime,
    setEventThemes,
    setShortcut,
    resetShortcuts,
  } = useForge();
  const profile = state.profile!;
  const eventState = seasonalEventState(new Date());
  const nextEvent = eventState ? null : nextSeasonalEvent(new Date());
  const eventApplies = state.settings.eventThemes && state.settings.theme !== 'contrast' && state.settings.theme !== 'paper';
  const snapshot: ProfileDraft = useMemo(
    () => ({
      tag: profile.tag,
      platform: profile.platform,
      region: profile.region,
      controls: profile.controls,
      legendIds: profile.legendIds,
      goal: profile.goal,
      weeklySessionTarget: profile.weeklySessionTarget,
    }),
    [profile],
  );
  const [draft, setDraft] = useState<ProfileDraft>(snapshot);
  const [showErrors, setShowErrors] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{ fileName: string; text: string; summary: BackupSummary } | null>(null);
  const [sectionToClear, setSectionToClear] = useState<ClearableSection>('training');
  const fileRef = useRef<HTMLInputElement>(null);
  const errors = validateProfileDraft(draft);
  const errorFor = (field: string) => (showErrors ? errors.find((e) => e.field === field)?.message : undefined);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(snapshot), [draft, snapshot]);

  // Keep the form in step when the stored profile changes underneath it (restore or reset).
  useEffect(() => {
    setDraft(snapshot);
    setShowErrors(false);
  }, [snapshot]);

  const [legendQuery, setLegendQuery] = useState('');
  const filteredLegends = legends.filter((l) => legendMatchesQuery(l, legendQuery));

  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const toggleLegend = (id: string) =>
    setDraft((d) => {
      if (d.legendIds.includes(id)) return { ...d, legendIds: d.legendIds.filter((x) => x !== id) };
      if (d.legendIds.length >= 3) return d;
      return { ...d, legendIds: [...d.legendIds, id] };
    });

  const saveProfile = () => {
    if (errors.length > 0) {
      setShowErrors(true);
      return;
    }
    updateProfile({ ...draft, goal: draft.goal || 'all-rounder', tag: draft.tag.trim(), region: draft.region.trim(), controls: draft.controls.trim() });
    setShowErrors(false);
    setNotice('Player card saved.');
  };

  const doExport = () => {
    const out = exportBackup();
    downloadTextFile(out.fileName, out.text);
    setNotice(`Backup downloaded as ${out.fileName}. Checksum ${stateChecksum(state)} — the same value is recorded in the file and shown in the restore preview.`);
  };

  /** One press starts every export in turn; each file is built on this device and saved by the browser. */
  const doExportEverything = () => {
    const files = exportEverything();
    files.forEach((f, i) => {
      window.setTimeout(() => downloadTextFile(f.fileName, f.text, f.mime), i * 300);
    });
    setNotice(`Exporting ${pluralize(files.length, 'file')} one after another: backup, logs, report and calendar. Your browser may ask once for permission to download several files.`);
  };

  /* ---- Shortcut remapping (R90) ---- */
  const resolvedShortcuts = useMemo(() => resolveShortcuts(state.settings.shortcuts), [state.settings.shortcuts]);
  const [capturing, setCapturing] = useState<string | null>(null);
  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Escape') {
        setCapturing(null);
        return;
      }
      if (/^[a-z0-9?]$/i.test(e.key)) {
        setShortcut(capturing, e.key.toLowerCase());
        setCapturing(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capturing, setShortcut]);

  /** Read-only exports (Markdown, CSV, JSON Lines). They are never imported back. */
  const doExportFormat = (label: string, build: (state: PersistedState, now: Date) => ExportFile) => {
    const out = build(state, new Date());
    downloadTextFile(out.fileName, out.text, out.mime);
    setNotice(`${label} downloaded as ${out.fileName}.`);
  };

  const doPreviewRestore = async (file: File) => {
    setRestoreError(null);
    setNotice(null);
    const text = await file.text();
    const preview = previewBackup(text, new Date());
    if (!preview.ok) {
      setPendingRestore(null);
      setRestoreError(preview.error);
      return;
    }
    setPendingRestore({ fileName: file.name, text, summary: preview.summary });
  };

  const confirmRestore = () => {
    if (!pendingRestore) return;
    const result = restoreBackup(pendingRestore.text);
    setPendingRestore(null);
    if (!result.ok) {
      setRestoreError(result.error);
      return;
    }
    setRestoreError(null);
    setNotice(result.warning ? `Backup restored. ${result.warning}` : 'Backup restored.');
  };

  const counts = `${state.sessions.length} sessions, ${state.assessments.length} check-ins, ${state.rankedSessions.length} ranked sessions, ${state.rankedSets.length} sets, ${state.replayNotes.length} replay notes, ${state.botAttempts.length} bot attempts`;

  /* ---- Brawlhalla stats sync (explicit, user-triggered) ---- */
  const [idInput, setIdInput] = useState(state.settings.brawlhallaId ? String(state.settings.brawlhallaId) : '');
  const [syncMode, setSyncMode] = useState<BrawlhallaMode>('ranked_1v1');
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const parsedId = parseBrawlhallaId(idInput);
  const connected = state.settings.brawlhallaId;
  const last = connected ? latestSync(state.statsSyncs, connected, syncMode) : null;
  const delta = connected ? ratingDelta(state.statsSyncs, connected, syncMode) : null;

  const runSync = async () => {
    if (parsedId === null) {
      setSyncError('Enter the numeric Brawlhalla ID (only digits).');
      return;
    }
    setSyncError(null);
    setSyncNotice(null);
    setSyncing(true);
    const result = await syncBrawlhalla(parsedId, syncMode);
    setSyncing(false);
    if (!result.ok) {
      setSyncError(result.error);
      return;
    }
    setSyncNotice(`Synced ${BRAWLHALLA_MODE_LABELS[syncMode]} stats for ${parsedId}. Saved on this device.`);
  };

  return (
    <div className="bento view-enter">
      {saveFailed && (
        <div className="span-12">
          <Banner tone="danger">The last change could not be saved to this device’s storage. Export a backup before closing the app.</Banner>
        </div>
      )}
      {bootWarning && (
        <div className="span-12">
          <Banner tone="info">{bootWarning}</Banner>
        </div>
      )}
      {loadError && (
        <div className="span-12">
          <Banner tone="danger">
            {loadError} Your stored data has not been changed. You can download the raw stored data from the blocked screen.
          </Banner>
        </div>
      )}

      <Card className="span-7" eyebrow="Settings" title="Player card" action={dirty ? <Pill tone="accent">Unsaved changes</Pill> : <Pill>Saved</Pill>}>
        <div className="stack">
          <div className="field-row">
            <Field label="Player tag" htmlFor="st-tag" error={errorFor('tag')}>
              <input id="st-tag" className="input" value={draft.tag} maxLength={32} autoComplete="off" onChange={(e) => set('tag', e.target.value)} />
            </Field>
            <Field label="Platform" htmlFor="st-platform">
              <select id="st-platform" className="select" value={draft.platform} onChange={(e) => set('platform', e.target.value)}>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="field-row">
            <Field label="Region (optional)" htmlFor="st-region" hint="Free text, stored locally.">
              <input id="st-region" className="input" value={draft.region} maxLength={40} onChange={(e) => set('region', e.target.value)} />
            </Field>
            <Field label="Controls (optional)" htmlFor="st-controls">
              <input id="st-controls" className="input" value={draft.controls} maxLength={60} onChange={(e) => set('controls', e.target.value)} />
            </Field>
          </div>
          <div>
            <div className="label" style={{ marginBottom: 6 }}>
              Goal
            </div>
            <div className="option-grid" role="group" aria-label="Goal">
              {GOALS.map((g) => (
                <OptionButton key={g} pressed={draft.goal === g} title={GOAL_LABELS[g]} onClick={() => set('goal', g)} />
              ))}
            </div>
            {errorFor('goal') && (
              <div className="error-text" role="alert">
                {errorFor('goal')}
              </div>
            )}
          </div>
          <Field label="Sessions per week" htmlFor="st-target" error={errorFor('weeklySessionTarget')}>
            <select id="st-target" className="select" style={{ maxWidth: 220 }} value={draft.weeklySessionTarget} onChange={(e) => set('weeklySessionTarget', Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'session' : 'sessions'} a week
                </option>
              ))}
            </select>
          </Field>
          <div>
            <div className="row-between" style={{ marginBottom: 6 }}>
              <span className="label">Legends (up to three)</span>
              <span className="small muted">
                {draft.legendIds.length} of 3 · {legends.length} legends, weapons &amp; base stats verified against the Brawlhalla API
              </span>
            </div>
            <div style={{ maxWidth: 320, marginBottom: 10 }}>
              <label className="label" htmlFor="st-legend-search">
                Search legends
              </label>
              <input
                id="st-legend-search"
                className="input"
                value={legendQuery}
                maxLength={30}
                autoComplete="off"
                placeholder="Filter legends"
                onChange={(e) => setLegendQuery(e.target.value)}
              />
            </div>
            {filteredLegends.length === 0 && <div className="small muted" style={{ marginBottom: 10 }}>No legend matches “{legendQuery.trim()}”.</div>}
            <div className="option-grid legend-grid" role="group" aria-label="Legends">
              {filteredLegends.map((l) => (
                <LegendOption
                  key={l.id}
                  legend={l}
                  pressed={draft.legendIds.includes(l.id)}
                  disabled={!draft.legendIds.includes(l.id) && draft.legendIds.length >= 3}
                  onClick={() => toggleLegend(l.id)}
                />
              ))}
            </div>
            {errorFor('legendIds') && (
              <div className="error-text" role="alert">
                {errorFor('legendIds')}
              </div>
            )}
          </div>
          {showErrors && errors.length > 0 && (
            <div className="error-text" role="alert">
              Fix the highlighted fields before saving.
            </div>
          )}
          <div className="row">
            <Button variant="primary" onClick={saveProfile}>
              Save player card
            </Button>
            <Button
              variant="quiet"
              onClick={() => {
                setDraft(snapshot);
                setShowErrors(false);
              }}
            >
              Discard changes
            </Button>
          </div>
        </div>
      </Card>

      <FoldCard
        className="span-5"
        eyebrow="Data"
        title="Backup, restore, reset"
        summary="Download a backup, export your logs, restore a backup or reset sections of your data."
        action={<HelpLink go={go} anchor="help-data" label="About data and privacy" />}
      >
        <div className="stack">
          <p className="small muted">
            Everything lives in this browser or app window on this device. A backup is a single JSON file with a checksum. The checksum detects accidental
            edits; it is not encryption and does not hide your notes.
          </p>
          <p className="small muted">
            You can also download copies of your logs: a Markdown report, CSV tables of drill results, ranked sets, event debriefs, reminders and goals, a
            JSON Lines event log, and a calendar file (.ics) of the next two weeks of planned sessions and your reminders. They are created on this device
            and are meant for reading in other tools. The calendar file is export-only: Forge never reads a calendar back and sends no notifications.
          </p>
          <p className="small muted">
            Currently stored: {counts}. Stored size: {formatBytes(storageBytes(state))} (the JSON saved on this device).
          </p>
          <p className="small muted">
            Restoring a backup first shows what the file contains — export date, app version, checksum and counts — and waits for you to confirm before
            anything on this device is replaced.
          </p>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <Button variant="primary" size="sm" onClick={doExport}>
              Export backup
            </Button>
            <Button variant="ghost" size="sm" onClick={doExportEverything}>
              Export everything
            </Button>
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              Restore from file
            </Button>
            <input
              ref={fileRef}
              id="st-restore"
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void doPreviewRestore(file);
                e.target.value = '';
              }}
            />
            <ConfirmButton
              confirmLabel="Reset everything? Click again"
              onConfirm={() => {
                resetAllData();
                setNotice('All data was cleared on this device.');
              }}
            >
              Reset all data
            </ConfirmButton>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <div className="label">Clear one part</div>
            <p className="small muted" style={{ margin: 0 }}>
              Removes only the part you choose and keeps your player card, settings and every other part. Export a backup first if you might want it back.
            </p>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <select
                id="st-clear-section"
                className="select"
                aria-label="Part to clear"
                style={{ maxWidth: 300 }}
                value={sectionToClear}
                onChange={(e) => setSectionToClear(e.target.value as ClearableSection)}
              >
                {CLEAR_SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {CLEAR_SECTION_LABELS[s]}
                  </option>
                ))}
              </select>
              <ConfirmButton
                key={sectionToClear}
                confirmLabel={`Clear ${CLEAR_SECTION_LABELS[sectionToClear].toLowerCase()}? Click again`}
                onConfirm={() => {
                  clearSection(sectionToClear);
                  setNotice(`Cleared ${CLEAR_SECTION_LABELS[sectionToClear].toLowerCase()}. Everything else was kept.`);
                }}
              >
                Clear selected part
              </ConfirmButton>
            </div>
          </div>
          {pendingRestore && (
            <div className="banner banner-info" role="region" aria-label="Restore preview">
              <div className="stack" style={{ gap: 6 }}>
                <div>
                  <strong>Restore preview:</strong> {pendingRestore.fileName}
                </div>
                <div className="small">{backupExportLine(pendingRestore.summary)}</div>
                {pendingRestore.summary.checksum && (
                  <div className="small muted">
                    Match this checksum against the one Forge showed when the backup was exported: <code>{pendingRestore.summary.checksum}</code>
                  </div>
                )}
                <div className="small">{backupCountsLine(pendingRestore.summary.counts)}</div>
                {pendingRestore.summary.migrated && (
                  <div className="small muted">
                    Written with schema v{pendingRestore.summary.schemaVersion}; restoring will migrate it to the current schema.
                  </div>
                )}
                {pendingRestore.summary.warning && <div className="small">{pendingRestore.summary.warning}</div>}
                <div className="small muted">Nothing has changed yet. Restoring replaces the data currently stored on this device.</div>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  <Button variant="danger" size="sm" onClick={confirmRestore}>
                    Restore this backup
                  </Button>
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => {
                      setPendingRestore(null);
                      setRestoreError(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          )}
          <div className="row" style={{ flexWrap: 'wrap' }} aria-label="Read-only exports">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => doExportFormat('Analysis report', (s, now) => buildAnalysisReport(s, now, { minutesByDrill: minutesByDrill() }))}
            >
              Report (.md)
            </Button>
            <Button variant="ghost" size="sm" onClick={() => doExportFormat('Drill log', (s, now) => buildDrillLogCsv(s, now))}>
              Drill log (.csv)
            </Button>
            <Button variant="ghost" size="sm" onClick={() => doExportFormat('Ranked sets', (s, now) => buildRankedSetsCsv(s, now))}>
              Ranked sets (.csv)
            </Button>
            <Button variant="ghost" size="sm" onClick={() => doExportFormat('Event debriefs', (s, now) => buildEventsCsv(s, now))}>
              Event debriefs (.csv)
            </Button>
            <Button variant="ghost" size="sm" onClick={() => doExportFormat('Reminders', (s, now) => buildRemindersCsv(s, now))}>
              Reminders (.csv)
            </Button>
            <Button variant="ghost" size="sm" onClick={() => doExportFormat('Goals', (s, now) => buildGoalsCsv(s, now, { minutesByDrill: minutesByDrill() }))}>
              Goals (.csv)
            </Button>
            <Button variant="ghost" size="sm" onClick={() => doExportFormat('Calendar', (s, now) => buildCalendarIcs(s, DRILLS, now))}>
              Calendar (.ics)
            </Button>
            <Button variant="ghost" size="sm" onClick={() => doExportFormat('Event log', (s, now) => buildEventLogJsonl(s, now))}>
              Event log (.jsonl)
            </Button>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            “Export everything” starts the backup, the Markdown report, every CSV, the calendar file and the event log one after another from this one
            press. Nothing is uploaded.
          </p>
          <div className="stack" style={{ gap: 6 }}>
            <div className="label">Repair log · this session</div>
            {bootRepairs.length === 0 ? (
              <p className="small muted" style={{ margin: 0 }}>
                Nothing needed repairing when your saved data was last loaded. This log lives in memory only and clears when you reload Forge.
              </p>
            ) : (
              <>
                <p className="small muted" style={{ margin: 0 }}>
                  When Forge loaded your saved data it made these repairs. Your data was kept, and this list is not stored again.
                </p>
                <ul className="list repair-log">
                  {bootRepairs.map((r, i) => (
                    <li key={i} className="small">
                      {r}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          {restoreError && (
            <div className="error-text" role="alert">
              Restore failed: {restoreError} Nothing was changed.
            </div>
          )}
          {notice && (
            <div className="banner banner-info" role="status">
              <div>{notice}</div>
            </div>
          )}
        </div>
      </FoldCard>

      <FoldCard
        className="span-6"
        eyebrow="Optional connection"
        title="Brawlhalla stats sync"
        summary="Optional: connect your Brawlhalla ID and press Sync to see rating, tier and legend records from the public API."
        action={
          <div className="row">
            {connected ? <Pill tone="good">Connected</Pill> : <Pill>Off</Pill>}
            <HelpLink go={go} anchor="help-data" label="Which requests Forge makes" />
          </div>
        }
      >
        <div className="stack">
          <p className="small muted">
            Network calls only happen when you press a button — here, Refresh legends in the Library, or a lookup in Tracker — and never on their own. Sync
            asks the public Brawlhalla Developer API for your rating, tier and per-legend record; Refresh legends asks it for the game’s current legend list
            (names, weapon pairs, base stats) so balance patches are picked up without a new build. Nothing else is sent: no tag, no notes, no session
            history.
          </p>
          <Field
            label="Brawlhalla ID"
            htmlFor="st-bh-id"
            hint="Numbers only. Find it in-game under Settings → Account."
            error={idInput.trim() !== '' && parsedId === null ? 'Use digits only, e.g. 1234567.' : undefined}
          >
            <input
              id="st-bh-id"
              className="input"
              inputMode="numeric"
              value={idInput}
              maxLength={10}
              placeholder="1234567"
              onChange={(e) => setIdInput(e.target.value.replace(/[^\d]/g, ''))}
            />
          </Field>
          <Field label="Mode to sync" htmlFor="st-bh-mode">
            <select id="st-bh-mode" className="select" value={syncMode} onChange={(e) => setSyncMode(e.target.value as BrawlhallaMode)}>
              {BRAWLHALLA_MODES.map((m) => (
                <option key={m} value={m}>
                  {BRAWLHALLA_MODE_LABELS[m]}
                </option>
              ))}
            </select>
          </Field>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <Button variant="primary" size="sm" onClick={() => void runSync()} disabled={syncing}>
              {syncing ? 'Syncing…' : connected ? 'Sync now' : 'Connect and sync'}
            </Button>
            {connected && (
              <Button
                variant="quiet"
                size="sm"
                onClick={() => {
                  setBrawlhallaId(null);
                  setIdInput('');
                  setSyncNotice('Disconnected. Saved stats were kept.');
                }}
              >
                Disconnect
              </Button>
            )}
            {state.statsSyncs.length > 0 && (
              <ConfirmButton
                confirmLabel="Delete all synced stats?"
                onConfirm={() => {
                  clearStatsSyncs();
                  setSyncNotice('Synced stats deleted.');
                }}
              >
                Delete synced stats
              </ConfirmButton>
            )}
          </div>
          {syncError && (
            <div className="error-text" role="alert">
              {syncError}
            </div>
          )}
          {syncNotice && (
            <div className="banner banner-info" role="status">
              <div>{syncNotice}</div>
            </div>
          )}
          {last && (
            <div className="small" style={{ color: 'var(--text-2)' }}>
              Last sync {shortDateTime(last.at)}: {last.snapshot.name} · {last.snapshot.games} games · {last.snapshot.wins} wins
              {last.snapshot.rating !== null ? ` · rating ${last.snapshot.rating}` : ''}
              {delta ? ` · ${trendGlyph(delta.delta)} ${delta.delta >= 0 ? '+' : ''}${delta.delta} since first sync` : ''}.
            </div>
          )}
          <hr className="divider" style={{ margin: '2px 0' }} />
          <div>
            <div className="row-between" style={{ gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="label">Legend roster</span>
              <RefreshLegendsButton />
            </div>
            <p className="small muted" style={{ margin: 0 }}>{rosterStatusText(rosterFetchedAt)}</p>
          </div>
          <p className="small muted">
            {BRAWLHALLA_ATTRIBUTION}{' '}
            {isSafeExternalUrl(BRAWLHALLA_DOCS_URL) && (
              <a href={BRAWLHALLA_DOCS_URL} target="_blank" rel="noreferrer noopener" style={{ color: 'var(--accent)' }}>
                API docs
              </a>
            )}
          </p>
        </div>
      </FoldCard>

      <Card
        className="span-12"
        eyebrow="Appearance"
        title="Theme"
        action={<Pill>{THEMES[state.settings.theme].label}</Pill>}
      >
        <div className="option-grid" role="group" aria-label="Theme">
          {THEME_ORDER.map((id) => {
            const info = THEMES[id];
            const [bg, panel, accent] = info.swatch;
            return (
              <OptionButton
                key={id}
                pressed={state.settings.theme === id}
                title={id === 'midnight' ? `${info.label} (default)` : info.label}
                sub={
                  <>
                    <span
                      className="theme-swatch"
                      aria-hidden="true"
                      style={{ background: `linear-gradient(100deg, ${bg} 0 36%, ${panel} 36% 68%, ${accent} 68% 100%)` }}
                    />
                    {info.summary}
                  </>
                }
                onClick={() => setTheme(id)}
              />
            );
          })}
        </div>
        <div style={{ marginTop: 16 }}>
          <div className="label" style={{ marginBottom: 6 }}>
            Font size
          </div>
          <div className="option-grid font-size-options" role="group" aria-label="Font size">
            {FONT_SIZES.map((size) => (
              <OptionButton
                key={size}
                pressed={state.settings.fontSize === size}
                title={size === 'comfortable' ? `${FONT_SIZE_LABELS[size]} (default)` : FONT_SIZE_LABELS[size]}
                sub={size === 'compact' ? 'Smaller text, more on screen' : size === 'comfortable' ? 'Balanced for most screens' : 'Larger text for easier reading'}
                onClick={() => setFontSize(size)}
              />
            ))}
          </div>
        </div>
        <div className="event-theme-block">
          <Toggle
            label="Calendar event themes"
            hint={`Shifts the accent colour during seasonal and holiday windows: ${SEASONAL_EVENTS.map((e) => e.name).join(', ')}. ${SEASONAL_NOTE} Paper and Contrast keep their own palette.`}
            checked={state.settings.eventThemes}
            onChange={setEventThemes}
          />
          <p className="small muted" style={{ marginTop: 8, marginBottom: 0 }}>
            {eventState
              ? `Right now: ${eventState.event.name} · day ${eventState.day} of ${eventState.totalDays}${eventState.daysLeft === 0 ? ' · last day' : ` · ${pluralize(eventState.daysLeft, 'day')} left`}.`
              : nextEvent
                ? `No event window today. Next: ${nextEvent.event.name} in ${pluralize(nextEvent.daysUntil, 'day')}.`
                : 'No event window today.'}{' '}
            {SEASONAL_LIMITATIONS}
          </p>
          {eventState && eventApplies && (
            <div className="row" style={{ marginTop: 8 }}>
              <span className="seasonal-swatch" aria-hidden="true">
                {eventState.event.swatch.map((colour) => (
                  <span key={colour} style={{ background: colour }} />
                ))}
              </span>
              <span className="small muted">{eventState.event.prompt}</span>
            </div>
          )}
        </div>
        <p className="small muted" style={{ marginTop: 10, marginBottom: 0 }}>
          The theme, font size and event theme switch are saved with your local data, apply straight away and are part of backups. The Replay viewer
          always keeps its dark stage.
        </p>
      </Card>

      <FoldCard
        className="span-6"
        eyebrow="Accessibility & display"
        title="Motion, wording, targets and sound"
        summary="Reduce motion, plain-language labels, larger tap targets and the optional synthesised chime."
      >
        <div className="stack" style={{ gap: 12 }}>
          <Toggle
            label="Reduce motion"
            hint="Turns off view transitions, line draw-in and animated meters. The system setting is respected either way."
            checked={state.settings.reduceMotion}
            onChange={setReduceMotion}
          />
          <Toggle
            label="Plain-language mode"
            hint="Puts everyday words beside technical labels, for example “How you rated your drills” instead of “Self-rated quality”."
            checked={state.settings.plainLanguage}
            onChange={setPlainLanguage}
          />
          <Toggle
            label="Larger tap targets"
            hint="Makes the phone tab bar and tap targets bigger on narrow screens."
            checked={state.settings.largeTargets}
            onChange={setLargeTargets}
          />
          <Toggle
            label="Chime"
            hint="Two soft synthesised notes when a drill timer ends or a reminder falls due while Forge is open. Off by default; no audio files are used."
            checked={state.settings.chime}
            onChange={setChime}
          />
        </div>
        <div className="row" style={{ marginTop: 14, flexWrap: 'wrap' }}>
          <Button variant="ghost" size="sm" onClick={() => go('today')}>
            Back to Home
          </Button>
          <Button variant="quiet" size="sm" className="settings-about" onClick={() => go('about')}>
            About this build
          </Button>
        </div>
      </FoldCard>

      <FoldCard
        className="span-6"
        eyebrow="Keyboard"
        title="Shortcuts"
        summary="Remap single-key shortcuts; defaults stay unless you change them."
        action={
          <div className="row">
            {Object.keys(state.settings.shortcuts).length === 0 ? <Pill>Defaults</Pill> : <Pill tone="accent">{pluralize(Object.keys(state.settings.shortcuts).length, 'remap')}</Pill>}
            <HelpLink go={go} anchor="help-shortcuts" label="About keyboard shortcuts" />
          </div>
        }
      >
        <p className="small muted" style={{ marginBottom: 10 }}>
          Press <strong>Change</strong>, then press the key you want. Single letters, digits and <kbd>?</kbd> are allowed; press Esc to cancel. If two
          shortcuts share a key, the earlier one keeps its default. Shortcuts never fire while you are typing in a field.
        </p>
        <ul className="list shortcut-remap">
          {SHORTCUT_DEFS.map((d) => (
            <li key={d.id} className="item">
              <div className="item-main">
                <div className="item-title" style={{ fontSize: 14 }}>
                  {d.label}
                </div>
                {state.settings.shortcuts[d.id] && <div className="small muted">Remapped · default {d.defaultKey}</div>}
              </div>
              <kbd className="help-kbd">{resolvedShortcuts[d.id] ?? d.defaultKey}</kbd>
              <Button variant={capturing === d.id ? 'primary' : 'ghost'} size="sm" onClick={() => setCapturing(capturing === d.id ? null : d.id)}>
                {capturing === d.id ? 'Press a key…' : 'Change'}
              </Button>
            </li>
          ))}
        </ul>
        <div className="row" style={{ marginTop: 10 }}>
          <Button
            variant="quiet"
            size="sm"
            onClick={() => {
              resetShortcuts();
              setCapturing(null);
            }}
            disabled={Object.keys(state.settings.shortcuts).length === 0}
          >
            Reset to defaults
          </Button>
        </div>
      </FoldCard>
    </div>
  );
}
