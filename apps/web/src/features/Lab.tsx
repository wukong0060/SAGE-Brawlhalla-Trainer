import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DUMMY_GUARD_LABELS,
  FORGE_STAGE,
  HURTBOX,
  MAX_DUMMY_SLOTS,
  POSITION_PRESETS,
  TEXT_KINDS,
  createLabConfig,
  createLabState,
  frameMeterFromRecords,
  ghostProfileFromRecording,
  inspectLeadingBytes,
  knownSignatures,
  labStep,
  labStepVsGhost,
  labStepVsProfile,
  moveTotalFrames,
  neutralInput,
  notationToFrames,
  parseBifrostFrameLog,
  parseBifrostNotesIndex,
  parseBifrostStats,
  parseNumpad,
  probeHeader,
  replaceDummySlot,
  restoreSnapshot,
  runTrial,
  scriptedProfile,
  takeSnapshot,
  validateDrillPack,
  validateDummyScript,
  validateOpponentProfile,
  validateSnapshot,
  validateTrial,
  worldHitbox,
  type FgDrillPack,
  type FgDummyScript,
  type FgFrameInput,
  type FgMoveRecord,
  type FgOpponentProfile,
  type FgTrial,
  type FgTrialCondition,
  type FileSignature,
  type HeaderProbe,
  type LabConfig,
  type LabSnapshot,
  type LabState,
  type PositionPresetName,
  type SimFighter,
  type SimState,
  type TextKindInfo,
  type TrialResult,
} from '@sage-forge/core';
import { FILE_SIGNATURES, SIGNATURE_FAMILIES } from '@sage-forge/content';
import { Card, Pill, Banner, Field, Button, EmptyState, FileDrop, FoldCard } from '../shared/ui';
import { IconAlert, IconCheck, IconFile } from '../shared/icons';

/**
 * The Lab: Forge's own practice simulator plus the Track B groundwork tools (notation
 * trial runner, drill packs, frame meter, dummy options, ghost and scripted sparring
 * partners, save states and rewind) and the Track A file inspector (binary signatures,
 * text kinds, bounded header probes, Forge format loaders). Everything runs on Forge's
 * clearly-labelled model data for its own original trainee character — never on
 * Brawlhalla data, art or inputs. Nothing in the Lab is saved to Forge storage and
 * nothing is uploaded.
 */

const CANVAS_W = 704;
const CANVAS_H = 561;
const SCALE = CANVAS_W / 1280; // world x is -640…640, y is -460…560

function cx(x: number): number {
  return (x + 640) * SCALE;
}
function cy(y: number): number {
  return (560 - y) * SCALE;
}

function drawArena(canvas: HTMLCanvasElement, sim: SimState, catalog: readonly FgMoveRecord[]): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#0e141b';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Blast zone outline.
  ctx.strokeStyle = '#2b3a49';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1;
  ctx.strokeRect(cx(FORGE_STAGE.blast.left) + 1, cy(FORGE_STAGE.blast.top) + 1, cx(FORGE_STAGE.blast.right) - cx(FORGE_STAGE.blast.left) - 2, cy(FORGE_STAGE.blast.bottom) - cy(FORGE_STAGE.blast.top) - 2);
  ctx.setLineDash([]);

  // Platforms.
  for (const p of FORGE_STAGE.platforms) {
    ctx.fillStyle = '#3a4d60';
    ctx.fillRect(cx(p.x1), cy(p.y), (p.x2 - p.x1) * SCALE, 7);
  }

  const colours = ['#4fb3d9', '#e08a5a'];
  const labels = ['You', 'Dummy'];
  sim.fighters.forEach((f, i) => {
    drawFighter(ctx, f, i === 0 ? 1 : -1, colours[i]!, labels[i]!, catalog);
  });
}

function drawFighter(ctx: CanvasRenderingContext2D, f: SimFighter, facing: 1 | -1, colour: string, label: string, catalog: readonly FgMoveRecord[]): void {
  const halfW = HURTBOX.width / 2;
  const left = cx(f.x - halfW);
  const right = cx(f.x + halfW);
  const top = cy(f.y + HURTBOX.height);
  const bottom = cy(f.y);

  // Hurtbox outline.
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left, top, right - left, bottom - top);

  // Body: a plain rounded block, original shapes only.
  ctx.globalAlpha = f.invulnerable > 0 ? 0.45 : 1;
  ctx.fillStyle = colour;
  const bw = right - left;
  ctx.fillRect(left + 2, top + 8, bw - 4, bottom - top - 8);
  // Head.
  ctx.beginPath();
  ctx.arc(cx(f.x), cy(f.y + HURTBOX.height + 6), 7, 0, Math.PI * 2);
  ctx.fill();
  // Facing eye.
  ctx.fillStyle = '#0e141b';
  ctx.fillRect(cx(f.x) + facing * 3 - 1.5, cy(f.y + HURTBOX.height + 6) - 2, 3, 3);
  ctx.globalAlpha = 1;

  // Label and guard marker.
  ctx.fillStyle = '#c7d3de';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(f.action === 'hitstun' ? `${label} · hitstun` : f.guarding ? `${label} · guard` : label, cx(f.x), top - 16);

  // Active hitbox during the active frames of an attack.
  if (f.action === 'attack' && f.moveId) {
    const move = catalog.find((m) => m.id === f.moveId);
    if (move && f.moveFrame >= move.startup && f.moveFrame < move.startup + move.active) {
      for (const box of move.boxes) {
        const wb = worldHitbox(f, box);
        ctx.fillStyle = 'rgba(255, 96, 96, 0.35)';
        ctx.strokeStyle = 'rgba(255, 120, 120, 0.9)';
        ctx.fillRect(cx(wb.x), cy(wb.y + wb.h), wb.w * SCALE, wb.h * SCALE);
        ctx.strokeRect(cx(wb.x), cy(wb.y + wb.h), wb.w * SCALE, wb.h * SCALE);
      }
    }
  }
}

function buildInput(keys: Set<string>): FgFrameInput {
  return {
    left: keys.has('a') || keys.has('arrowleft'),
    right: keys.has('d') || keys.has('arrowright'),
    up: keys.has('w') || keys.has('arrowup'),
    down: keys.has('s') || keys.has('arrowdown'),
    light: keys.has('j'),
    heavy: keys.has('k'),
    dodge: keys.has('l') || keys.has('shift'),
  };
}

const HANDLED_KEYS = new Set(['a', 'd', 'w', 's', 'j', 'k', 'l', 'shift', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown']);

const CONTROL_KEYS: { keys: string; label: string; input: Partial<FgFrameInput>; glyph: string }[] = [
  { keys: 'A / ←', label: 'Left', input: { left: true }, glyph: '←' },
  { keys: 'D / →', label: 'Right', input: { right: true }, glyph: '→' },
  { keys: 'W / ↑', label: 'Jump', input: { up: true }, glyph: '↑' },
  { keys: 'J', label: 'Light', input: { light: true }, glyph: 'L' },
  { keys: 'K', label: 'Heavy', input: { heavy: true }, glyph: 'H' },
  { keys: 'L', label: 'Dodge', input: { dodge: true }, glyph: 'D' },
];

function inputToken(f: FgFrameInput): string {
  let s = '';
  if (f.left) s += '←';
  if (f.right) s += '→';
  if (f.up) s += '↑';
  if (f.down) s += '↓';
  if (f.light) s += 'L';
  if (f.heavy) s += 'H';
  if (f.dodge) s += 'D';
  return s === '' ? '·' : s;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

interface BuiltInTrial {
  id: string;
  title: string;
  goal: string;
  notation: string;
  windowFrames: number;
  condition: FgTrialCondition;
  preset: PositionPresetName;
}

const BUILT_IN_TRIALS: BuiltInTrial[] = [
  { id: 'close-light', title: 'Close-range light', goal: 'Press light on the dummy from close range.', notation: '5LP', windowFrames: 20, condition: 'hit', preset: 'close' },
  { id: 'quarter-circle', title: 'Quarter-circle light', goal: 'Enter the quarter-circle motion inside the window.', notation: '236P', windowFrames: 30, condition: 'any', preset: 'close' },
  { id: 'whiff-check', title: 'Neutral-range check', goal: 'Enter the input without getting hit.', notation: '5LP', windowFrames: 20, condition: 'no-whiff', preset: 'neutral' },
];

type OpponentMode = 'dummy' | 'ghost' | 'scripted';

const OPPONENT_MODES: OpponentMode[] = ['dummy', 'ghost', 'scripted'];

const OPPONENT_MODE_LABELS: Record<OpponentMode, string> = {
  dummy: 'Training dummy',
  ghost: 'Ghost recording',
  scripted: 'Scripted partner',
};

const TENDENCY_KEYS = ['approach', 'retreat', 'jump', 'attack', 'dodge'] as const;
type TendencyKey = (typeof TENDENCY_KEYS)[number];

const TENDENCY_LABELS: Record<TendencyKey, string> = {
  approach: 'Approach',
  retreat: 'Retreat',
  jump: 'Jump',
  attack: 'Attack',
  dodge: 'Dodge',
};

const DEFAULT_TENDENCIES: Record<TendencyKey, number> = { approach: 0.4, retreat: 0.2, jump: 0.15, attack: 0.35, dodge: 0.1 };

const SPEEDS = [1, 0.5, 0.25] as const;
type LabSpeed = (typeof SPEEDS)[number];

const GHOST_PROVENANCE = 'Forge-authored ghost of your own recorded Lab inputs; model data only.';
const SCRIPTED_PROVENANCE = 'Forge-authored scripted partner for the Lab; model data only.';

/* ------------------------------------------------------------------ */
/* File inspector report                                               */
/* ------------------------------------------------------------------ */

const MAX_INSPECT_BYTES = 1_000_000;

type ImportApply =
  | { kind: 'trial'; trial: FgTrial }
  | { kind: 'pack'; pack: FgDrillPack }
  | { kind: 'dummy'; script: FgDummyScript }
  | { kind: 'profile'; profile: FgOpponentProfile }
  | { kind: 'snapshot'; snapshot: LabSnapshot };

interface ImportReport {
  ok: boolean;
  lines: string[];
  errors: string[];
  warnings: string[];
  apply?: ImportApply;
}

function probeLines(p: HeaderProbe): string[] {
  const lines: string[] = [];
  if (p.width !== null && p.height !== null) {
    lines.push(`${p.kind === 'image' ? 'Image' : 'Video'} header: ${p.width}×${p.height}${p.codec ? ` · ${p.codec}` : ''}`);
  } else if (p.kind === 'video' && p.codec) {
    lines.push(`Video container header read; no dimensions in the header bytes (codec id ${p.codec}).`);
  }
  if (p.sampleRate !== null || p.channels !== null) {
    lines.push(
      `Audio header: ${p.sampleRate !== null ? `${p.sampleRate} Hz` : 'sample rate not stored'}${p.channels !== null ? ` · ${p.channels} channel${p.channels === 1 ? '' : 's'}` : ''}${p.bitsPerSample !== null ? ` · ${p.bitsPerSample}-bit` : ''}${p.codec ? ` · ${p.codec}` : ''}`,
    );
  } else if (p.kind === 'audio' && p.codec) {
    lines.push(`Audio header read (${p.codec}).`);
  }
  if (p.fps !== null) lines.push(`Frame rate from the header: ${p.fps} fps.`);
  if (p.durationSeconds !== null) lines.push(`Duration from the header: ${p.durationSeconds} s.`);
  for (const f of p.fields) lines.push(`${f.label}: ${f.value}`);
  for (const n of p.notes) lines.push(n);
  lines.push('Header fields were read from the first bytes only; no frames, pixels or audio were decoded.');
  return lines;
}

function forgeReport(obj: Record<string, unknown>): ImportReport | null {
  const invalid = (format: string, errors: string[]): ImportReport => ({
    ok: false,
    lines: [`The file claims ${format} but did not validate; nothing was loaded.`],
    errors: errors.slice(0, 6),
    warnings: [],
  });
  switch (obj.format) {
    case 'forge.fg-trial.v1': {
      const check = validateTrial(obj);
      if (!check.ok) return invalid('forge.fg-trial.v1', check.errors);
      const t = obj as unknown as FgTrial;
      return {
        ok: true,
        lines: [
          `Forge drill trial: ${t.title} — ${t.goal}`,
          `Notation ${t.notation} · window ${t.windowFrames} frames · condition ${t.condition}`,
          'Loaded into the Trial runner below; its fields can be edited there before running it.',
        ],
        errors: [],
        warnings: [],
        apply: { kind: 'trial', trial: t },
      };
    }
    case 'forge.fg-drill-pack.v1': {
      const check = validateDrillPack(obj);
      if (!check.ok) return invalid('forge.fg-drill-pack.v1', check.errors);
      const p = obj as unknown as FgDrillPack;
      return {
        ok: true,
        lines: [
          `Forge drill pack: ${p.title} — ${p.trials.length} trial${p.trials.length === 1 ? '' : 's'} (${p.kind})`,
          ...p.trials.slice(0, 6).map((t, i) => `${i + 1}. ${t.title} — ${t.notation} · ${t.condition} · ${t.windowFrames} frames`),
          'Loaded into the Trial runner below.',
        ],
        errors: [],
        warnings: [],
        apply: { kind: 'pack', pack: p },
      };
    }
    case 'forge.fg-dummy-script.v1': {
      const check = validateDummyScript(obj);
      if (!check.ok) return invalid('forge.fg-dummy-script.v1', check.errors);
      const s = obj as unknown as FgDummyScript;
      const filled = s.recordedSlots.filter((slot) => slot.length > 0).length;
      return {
        ok: true,
        lines: [
          `Forge dummy script: ${s.label}`,
          `Guard ${DUMMY_GUARD_LABELS[s.guard].toLowerCase()}${s.guard === 'random-guard' ? ` at ${Math.round(s.randomGuardChance * 100)}%` : ''} · playback ${s.playback ? 'on' : 'off'} · ${filled} recorded slot${filled === 1 ? '' : 's'} of ${s.recordedSlots.length}`,
          'Loaded as the dummy script in the drill setup.',
        ],
        errors: [],
        warnings: [],
        apply: { kind: 'dummy', script: s },
      };
    }
    case 'forge.fg-opponent-profile.v1': {
      const check = validateOpponentProfile(obj);
      if (!check.ok) return invalid('forge.fg-opponent-profile.v1', check.errors);
      const p = obj as unknown as FgOpponentProfile;
      const t = p.tendencies;
      const tend = `Tendencies — approach ${t.approach}, retreat ${t.retreat}, jump ${t.jump}, attack ${t.attack}, dodge ${t.dodge}`;
      if (p.kind === 'notes') {
        return {
          ok: true,
          lines: [`Opponent notes profile: ${p.label}`, tend, 'Profiles of kind "notes" are reference only; nothing was loaded into the arena.'],
          errors: [],
          warnings: [],
        };
      }
      if (p.kind === 'ghost') {
        return {
          ok: true,
          lines: [`Ghost profile: ${p.label} — ${p.recordedFrames.length} recorded frame${p.recordedFrames.length === 1 ? '' : 's'}`, 'Loaded as the arena opponent in ghost mode.'],
          errors: [],
          warnings: [],
          apply: { kind: 'profile', profile: p },
        };
      }
      return {
        ok: true,
        lines: [`Scripted sparring-partner profile: ${p.label}`, tend, 'Loaded as the arena opponent in scripted mode.'],
        errors: [],
        warnings: [],
        apply: { kind: 'profile', profile: p },
      };
    }
    case 'forge.fg-lab-snapshot.v1': {
      const check = validateSnapshot(obj);
      if (!check.ok) return invalid('forge.fg-lab-snapshot.v1', check.errors);
      const s = obj as unknown as LabSnapshot;
      return {
        ok: true,
        lines: [`Forge Lab snapshot: ${s.label || 'untitled'} at frame ${s.sim.frame}`, 'Restored into the arena below.'],
        errors: [],
        warnings: [],
        apply: { kind: 'snapshot', snapshot: s },
      };
    }
    default:
      return null;
  }
}

/**
 * First-pass inspection of a picked file from its leading bytes (at most
 * MAX_INSPECT_BYTES are passed in). Names the format from its signature or text head,
 * refuses executables, plugins, pickles, PEM files and scripts, reads header fields
 * where a probe exists, and loads Forge's own JSON formats or Bifrost exports.
 * Nothing is executed, decoded further, stored or sent anywhere.
 */
function readPickedFile(name: string, bytes: Uint8Array, truncated: boolean): ImportReport {
  const warnings: string[] = [];
  if (bytes.length === 0) return { ok: false, lines: [], errors: ['The file is empty.'], warnings };
  const insp = inspectLeadingBytes(name, bytes, FILE_SIGNATURES);
  if (insp.extMismatch) warnings.push(insp.extMismatch);
  if (truncated) warnings.push(`Only the first ${MAX_INSPECT_BYTES.toLocaleString('en-US')} bytes were read; header fields stored after that point are not shown.`);

  if (insp.kind === 'binary') {
    const sig = insp.format as FileSignature | null;
    if (!sig) {
      return { ok: false, lines: [], errors: ['Unrecognised binary: no signature in the table matched the first bytes, so nothing was opened.'], warnings };
    }
    const family = SIGNATURE_FAMILIES.find((f) => f.id === sig.family)?.label ?? sig.family;
    if (insp.refused) {
      return {
        ok: false,
        lines: [`${sig.label} — ${sig.magic} (${sig.container})`, `Refused by design: ${sig.reason}`, 'The Lab named the file from its first bytes and stopped there.'],
        errors: [],
        warnings,
      };
    }
    const lines = [`Detected ${sig.label} — ${sig.magic} (${sig.container}, ${family})`];
    const probe = probeHeader(sig.id, bytes);
    if (probe) {
      if (probe.ok) lines.push(...probeLines(probe.probe));
      else {
        lines.push('The signature matched, but its header fields could not be read from the bytes available.');
        return { ok: false, lines, errors: probe.errors, warnings };
      }
    } else {
      lines.push(sig.reason, 'No header probe exists for this format; only the leading bytes were inspected.');
    }
    lines.push('Nothing was imported, opened further or stored.');
    return { ok: true, lines, errors: [], warnings };
  }

  const info = insp.format as TextKindInfo;
  if (insp.refused) {
    return {
      ok: false,
      lines: [`${info.label} — refused by design`, `Refused: ${info.note}`, 'The Lab classified the first lines of text and stopped there.'],
      errors: [],
      warnings,
    };
  }
  const head = insp.textKind;
  const text = new TextDecoder().decode(bytes);

  if (head === 'json') {
    const stats = parseBifrostStats(text);
    if (stats.ok) {
      const s = stats.value;
      return {
        ok: true,
        lines: [
          `Bifrost stats: ${s.players.length} player${s.players.length === 1 ? '' : 's'}${s.matchId ? ` · match ${s.matchId}` : ''}`,
          ...s.players.map((p) => `${p.name}: ${p.damageCurve.length} damage points, ${p.strings.length} strings${p.attackCount !== null ? `, ${p.attackCount} attacks` : ''}`),
          `Provenance: ${s.provenance}`,
        ],
        errors: [],
        warnings,
      };
    }
    const notes = parseBifrostNotesIndex(text);
    if (notes.ok) {
      const n = notes.value;
      return {
        ok: true,
        lines: [
          `Bifrost notes: ${n.notes.length} note${n.notes.length === 1 ? '' : 's'}, ${n.kos.length} KO marker${n.kos.length === 1 ? '' : 's'}${n.matchId ? ` · match ${n.matchId}` : ''}`,
          ...n.notes.slice(0, 5).map((note) => `${note.t}s — ${note.text}${note.tags.length ? ` [${note.tags.join(', ')}]` : ''}`),
          `Provenance: ${n.provenance}`,
        ],
        errors: [],
        warnings,
      };
    }
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (isRecord(parsed)) {
      const forge = forgeReport(parsed);
      if (forge) return { ...forge, warnings };
      return {
        ok: false,
        lines: [],
        errors: [
          `JSON was read but is not a Bifrost export or a Forge format the Lab knows${typeof parsed.format === 'string' ? ` (format "${parsed.format}")` : ''}; nothing was loaded.`,
          ...stats.errors.slice(0, 3),
        ],
        warnings,
      };
    }
    return { ok: false, lines: [], errors: ['JSON was read but is neither a Bifrost stats export nor a notes file:', ...stats.errors.slice(0, 4)], warnings };
  }

  if (head === 'fg-notation') {
    try {
      const seq = parseNumpad(text.split(/\r?\n/, 1)[0] ?? text);
      return {
        ok: true,
        lines: [
          `Numpad notation: ${seq.steps.length} step${seq.steps.length === 1 ? '' : 's'}`,
          ...seq.steps.map((s, i) => `Step ${i + 1}: direction ${s.dirs.join('')}${s.button ? ` + ${s.button}` : ''}${s.connectorAfter ? ` then ${s.connectorAfter}` : ''}`),
        ],
        errors: [],
        warnings,
      };
    } catch (e) {
      return { ok: false, lines: [], errors: [(e as Error).message], warnings };
    }
  }

  if (name.toLowerCase().endsWith('.log') || name.toLowerCase().endsWith('.txt')) {
    const log = parseBifrostFrameLog(text);
    if (log.ok) {
      const l = log.value;
      return {
        ok: true,
        lines: [
          `Frame-data log: ${l.entries.length} candidate${l.entries.length === 1 ? '' : 's'} (never admitted as move values)`,
          ...l.entries.slice(0, 5).map((e) => `${e.time} ${e.kind} ${e.name} — ${e.evidence}, confidence ${e.confidence}`),
          `Provenance: ${l.provenance}`,
        ],
        errors: [],
        warnings,
      };
    }
    return { ok: false, lines: [], errors: log.errors.slice(0, 5), warnings };
  }

  return { ok: true, lines: [`Text file classified as ${info.label}. ${info.note}`], errors: [], warnings };
}

/** Searchable, read-only table of every signature and text kind the Lab knows. */
function SignatureReference() {
  const [query, setQuery] = useState('');
  const familyLabel = useMemo(() => {
    const out: Record<string, string> = {};
    for (const f of SIGNATURE_FAMILIES) out[f.id] = f.label;
    return out;
  }, []);
  const sigs = useMemo(() => knownSignatures(FILE_SIGNATURES), []);
  const q = query.trim().toLowerCase();
  const hit = (...parts: (string | readonly string[])[]): boolean => {
    if (q === '') return true;
    return parts
      .flatMap((p) => (typeof p === 'string' ? [p] : [...p]))
      .join(' ')
      .toLowerCase()
      .includes(q);
  };
  const shownSigs = sigs.filter((s) => hit(s.id, s.label, familyLabel[s.family] ?? s.family, s.container, s.disposition, s.magic, s.reason, s.ext));
  const shownKinds = TEXT_KINDS.filter((k) => hit(k.id, k.label, k.disposition, k.note, k.ext));

  return (
    <details className="ref-details sig-reference">
      <summary>
        Signature reference — {sigs.length} binary signatures and {TEXT_KINDS.length} text kinds
      </summary>
      <div className="ref-details-body">
        <label className="small muted ref-filter" htmlFor="lab-sig-search">
          Filter the table
          <input
            id="lab-sig-search"
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. png, audio, refuse, archive"
          />
        </label>
        <div className="table-scroll">
          <table className="table" aria-label="Binary signatures">
            <thead>
              <tr>
                <th>Signature</th>
                <th>Family</th>
                <th>Container</th>
                <th>Disposition</th>
                <th>Magic bytes</th>
                <th>Usually .ext</th>
                <th>Why</th>
              </tr>
            </thead>
            <tbody>
              {shownSigs.map((s) => (
                <tr key={s.id}>
                  <td>
                    <code>{s.id}</code> · {s.label}
                  </td>
                  <td>{familyLabel[s.family] ?? s.family}</td>
                  <td>{s.container}</td>
                  <td>{s.disposition === 'refuse-run' ? 'Refused' : 'Inspect header'}</td>
                  <td>
                    <code>{s.magic}</code>
                  </td>
                  <td>{s.ext.map((e) => `.${e}`).join(', ')}</td>
                  <td className="small">{s.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-scroll">
          <table className="table" aria-label="Text kinds">
            <thead>
              <tr>
                <th>Text kind</th>
                <th>Disposition</th>
                <th>Usually .ext</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {shownKinds.map((k) => (
                <tr key={k.id}>
                  <td>
                    <code>{k.id}</code> · {k.label}
                  </td>
                  <td>{k.disposition === 'refuse-run' ? 'Refused' : 'Inspect text'}</td>
                  <td>{k.ext.map((e) => `.${e}`).join(', ')}</td>
                  <td className="small">{k.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shownSigs.length === 0 && shownKinds.length === 0 && <p className="small muted">Nothing matches “{query}”.</p>}
      </div>
    </details>
  );
}

export function Lab() {
  const [session, setSession] = useState<{ lab: LabState; config: LabConfig }>(() => {
    const config = createLabConfig({ preset: 'neutral' });
    return { lab: createLabState(config), config };
  });
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<LabSpeed>(1);
  const [labMessage, setLabMessage] = useState<string | null>(null);
  const [trial, setTrial] = useState<BuiltInTrial>(BUILT_IN_TRIALS[0]!);
  const [importedTrial, setImportedTrial] = useState<FgTrial | null>(null);
  const [customNotation, setCustomNotation] = useState('5LP');
  const [customWindow, setCustomWindow] = useState(20);
  const [customCondition, setCustomCondition] = useState<FgTrialCondition>('hit');
  const [trialResult, setTrialResult] = useState<TrialResult | null>(null);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [pack, setPack] = useState<FgDrillPack | null>(null);
  const [packResults, setPackResults] = useState<TrialResult[] | null>(null);
  const [packError, setPackError] = useState<string | null>(null);
  const [slotChoice, setSlotChoice] = useState(0);
  const [opponentMode, setOpponentMode] = useState<OpponentMode>('dummy');
  const [ghostProfile, setGhostProfile] = useState<FgOpponentProfile | null>(null);
  const [tendencies, setTendencies] = useState<Record<TendencyKey, number>>({ ...DEFAULT_TENDENCIES });
  const [snapshots, setSnapshots] = useState<{ key: number; snapshot: LabSnapshot }[]>([]);
  const [importReport, setImportReport] = useState<{ name: string; report: ImportReport } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldRef = useRef<Set<string>>(new Set());
  const snapSeqRef = useRef(0);
  const prevLabRef = useRef<LabState | null>(null);
  const skipRewindRef = useRef(false);
  const rewindBufRef = useRef<LabState[]>([]);

  const { lab, config } = session;
  const sim = lab.sim;
  const meter = useMemo(() => frameMeterFromRecords(config.catalog), [config.catalog]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) drawArena(canvas, sim, config.catalog);
  }, [sim, config.catalog]);

  // Rewind buffer: keep the previous LabState whenever the arena advances. Resets and
  // snapshot restores clear the buffer instead of recording a step.
  useEffect(() => {
    const prev = prevLabRef.current;
    prevLabRef.current = lab;
    if (prev === null || prev === lab) return;
    if (skipRewindRef.current) {
      skipRewindRef.current = false;
      rewindBufRef.current = [];
      return;
    }
    rewindBufRef.current.push(prev);
    if (rewindBufRef.current.length > 300) rewindBufRef.current.shift();
  }, [lab]);

  const stepLab = useCallback(
    (labState: LabState, cfg: LabConfig, input: FgFrameInput): LabState => {
      if (opponentMode === 'ghost' && ghostProfile && ghostProfile.recordedFrames.length > 0) {
        return labStepVsGhost(labState, cfg, ghostProfile, input);
      }
      if (opponentMode === 'scripted') {
        const profile = scriptedProfile('lab-scripted', 'Scripted sparring partner', tendencies, SCRIPTED_PROVENANCE);
        return labStepVsProfile(labState, cfg, profile, input);
      }
      return labStep(labState, cfg, input);
    },
    [opponentMode, ghostProfile, tendencies],
  );

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setSession((s) => (s.lab.sim.over ? s : { ...s, lab: stepLab(s.lab, s.config, buildInput(heldRef.current)) }));
    }, 1000 / 60 / speed);
    return () => window.clearInterval(id);
  }, [playing, speed, stepLab]);

  const stepOnce = useCallback(() => {
    setSession((s) => (s.lab.sim.over ? s : { ...s, lab: stepLab(s.lab, s.config, buildInput(heldRef.current)) }));
  }, [stepLab]);

  const resetAt = useCallback((preset: PositionPresetName) => {
    setPlaying(false);
    skipRewindRef.current = true;
    setSession((s) => {
      const next = createLabConfig({ preset, dummy: s.config.dummy, slot: s.config.slot, seed: s.config.seed });
      return { lab: createLabState(next), config: next };
    });
    setLabMessage(null);
  }, []);

  const setDummy = useCallback((patch: Partial<FgDummyScript>) => {
    setSession((s) => ({ ...s, config: { ...s.config, dummy: { ...s.config.dummy, ...patch } } }));
  }, []);

  const enterNotation = useCallback(
    (notation: string) => {
      let frames: FgFrameInput[];
      try {
        frames = notationToFrames(notation);
      } catch (e) {
        setLabMessage((e as Error).message);
        return;
      }
      setPlaying(false);
      setSession((s) => {
        // Notation entry is a deterministic demo of the player's input: the dummy stands still for it.
        let next = { ...s, config: { ...s.config, dummy: { ...s.config.dummy, guard: 'stand' as const } } };
        for (const f of frames) next = { ...next, lab: stepLab(next.lab, next.config, f) };
        return next;
      });
      setLabMessage(`Entered ${notation} from the current state.`);
    },
    [stepLab],
  );

  const saveSlot = useCallback(() => {
    const frames = lab.history.slice(-60);
    if (frames.length === 0) {
      setLabMessage('Nothing recorded yet — step the arena first.');
      return;
    }
    try {
      const dummy = replaceDummySlot(config.dummy, slotChoice, frames);
      setSession((s) => ({ ...s, config: { ...s.config, dummy: { ...dummy, playback: true }, slot: slotChoice } }));
      setLabMessage(`Saved the last ${frames.length} player inputs into slot ${slotChoice} and switched playback on.`);
    } catch (e) {
      setLabMessage((e as Error).message);
    }
  }, [lab.history, config.dummy, slotChoice]);

  const clearSlot = useCallback(() => {
    try {
      const dummy = replaceDummySlot(config.dummy, slotChoice, []);
      setSession((s) => ({ ...s, config: { ...s.config, dummy } }));
      setLabMessage(`Cleared slot ${slotChoice}.`);
    } catch (e) {
      setLabMessage((e as Error).message);
    }
  }, [config.dummy, slotChoice]);

  const captureGhost = useCallback(() => {
    const frames = lab.history.slice(-60);
    if (frames.length === 0) {
      setLabMessage('Nothing recorded yet — step the arena first.');
      return;
    }
    try {
      const profile = ghostProfileFromRecording('lab-ghost', 'Captured ghost', frames, GHOST_PROVENANCE);
      setGhostProfile(profile);
      setOpponentMode('ghost');
      setLabMessage(`Captured your last ${frames.length} inputs as the ghost; it now replays them as the dummy slot.`);
    } catch (e) {
      setLabMessage((e as Error).message);
    }
  }, [lab.history]);

  const takeSnap = useCallback(() => {
    const snapshot = takeSnapshot(lab, config, `Frame ${lab.sim.frame}`);
    snapSeqRef.current += 1;
    setSnapshots((prev) => [...prev, { key: snapSeqRef.current, snapshot }].slice(-4));
    setLabMessage(`Saved a state at frame ${lab.sim.frame}. Up to four are kept in this page only.`);
  }, [lab, config]);

  const restoreSnap = useCallback((snapshot: LabSnapshot) => {
    try {
      const restored = restoreSnapshot(snapshot);
      setPlaying(false);
      skipRewindRef.current = true;
      setSession(restored);
      setTrialResult(null);
      setTrialError(null);
      setLabMessage(`Restored the saved state at frame ${restored.lab.sim.frame}.`);
    } catch (e) {
      setLabMessage((e as Error).message);
    }
  }, []);

  const removeSnap = useCallback((key: number) => {
    setSnapshots((prev) => prev.filter((s) => s.key !== key));
  }, []);

  const rewindOne = useCallback(() => {
    const prev = rewindBufRef.current.pop();
    if (!prev) {
      setLabMessage('Nothing to rewind yet — step the arena first.');
      return;
    }
    setPlaying(false);
    setSession((s) => ({ ...s, lab: prev }));
    setLabMessage(`Rewound to frame ${prev.sim.frame}.`);
  }, []);

  const runTrialNow = useCallback(() => {
    setTrialError(null);
    setTrialResult(null);
    const built: FgTrial = importedTrial
      ? { ...importedTrial, notation: customNotation, windowFrames: customWindow, condition: customCondition }
      : {
          format: 'forge.fg-trial.v1',
          version: 1,
          id: `lab-${trial.id}`,
          title: trial.title,
          goal: trial.goal,
          notation: customNotation,
          windowFrames: customWindow,
          condition: customCondition,
        };
    try {
      setTrialResult(
        runTrial(built, {
          preset: importedTrial ? 'close' : trial.preset,
          dummy: { guard: config.dummy.guard, randomGuardChance: config.dummy.randomGuardChance },
          catalog: config.catalog,
        }),
      );
    } catch (e) {
      setTrialError((e as Error).message);
    }
  }, [importedTrial, trial, customNotation, customWindow, customCondition, config.dummy.guard, config.dummy.randomGuardChance, config.catalog]);

  const runPackNow = useCallback(() => {
    if (!pack) return;
    setPackError(null);
    setPackResults(null);
    try {
      const results = pack.trials.map((t) =>
        runTrial(t, { preset: 'close', dummy: { guard: config.dummy.guard, randomGuardChance: config.dummy.randomGuardChance }, catalog: config.catalog }),
      );
      setPackResults(results);
    } catch (e) {
      setPackError((e as Error).message);
    }
  }, [pack, config.dummy.guard, config.dummy.randomGuardChance, config.catalog]);

  const clearPack = useCallback(() => {
    setPack(null);
    setPackResults(null);
    setPackError(null);
  }, []);

  const applyImport = useCallback((apply: ImportApply) => {
    switch (apply.kind) {
      case 'trial': {
        const t = apply.trial;
        setPlaying(false);
        setImportedTrial(t);
        setCustomNotation(t.notation);
        setCustomWindow(t.windowFrames);
        setCustomCondition(t.condition);
        setTrialResult(null);
        setTrialError(null);
        setLabMessage(`Imported trial “${t.title}” is loaded in the Trial runner.`);
        return;
      }
      case 'pack': {
        setPack(apply.pack);
        setPackResults(null);
        setPackError(null);
        setLabMessage(`Imported drill pack “${apply.pack.title}” (${apply.pack.trials.length} trials) is loaded in the Trial runner.`);
        return;
      }
      case 'dummy': {
        setSession((s) => ({ ...s, config: { ...s.config, dummy: apply.script, slot: 0 } }));
        setOpponentMode('dummy');
        setSlotChoice(0);
        setLabMessage(`Dummy script “${apply.script.label}” was loaded.`);
        return;
      }
      case 'profile': {
        const p = apply.profile;
        if (p.kind === 'ghost') {
          setGhostProfile(p);
          setOpponentMode('ghost');
          setLabMessage(`Ghost profile “${p.label}” is now the arena opponent.`);
        } else {
          setTendencies({ ...p.tendencies });
          setOpponentMode('scripted');
          setLabMessage(`Scripted profile “${p.label}” is now the arena opponent; its tendencies were copied to the sliders.`);
        }
        return;
      }
      case 'snapshot': {
        restoreSnap(apply.snapshot);
        return;
      }
    }
  }, [restoreSnap]);

  const inspectFile = useCallback(
    (file: File) => {
      void file
        .slice(0, MAX_INSPECT_BYTES)
        .arrayBuffer()
        .then((buffer) => {
          const report = readPickedFile(file.name, new Uint8Array(buffer), file.size > MAX_INSPECT_BYTES);
          setImportReport({ name: file.name, report });
          if (report.apply) applyImport(report.apply);
        })
        .catch(() => {
          setImportReport({ name: file.name, report: { ok: false, lines: [], errors: ['The file could not be read.'], warnings: [] } });
        });
    },
    [applyImport],
  );

  const recent = lab.history.slice(-18).reverse();
  const player = sim.fighters[0];
  const dummy = sim.fighters[1];
  const trialPreset: PositionPresetName = importedTrial ? 'close' : trial.preset;
  const report = importReport?.report ?? null;
  const refused = report ? !report.ok : false;
  const failed = report ? report.errors.length > 0 : false;
  const reportTone = failed || refused ? 'danger' : report?.apply ? 'good' : 'accent';
  const reportLabel = failed ? 'Not accepted' : refused ? 'Refused' : report?.apply ? 'Loaded into the tools' : 'Inspected';

  return (
    <div className="grid lab-grid view-enter">
      <Card
        className="span-8"
        eyebrow="Arena"
        action={
          <div className="row">
            <Button variant={playing ? 'primary' : 'default'} size="sm" onClick={() => setPlaying((p) => !p)} disabled={sim.over}>
              {playing ? 'Pause' : 'Play'}
            </Button>
            <Button size="sm" onClick={stepOnce} disabled={sim.over || playing}>
              Step 1 frame
            </Button>
            <Button variant="quiet" size="sm" onClick={() => resetAt('neutral')}>
              Reset
            </Button>
          </div>
        }
      >
        <div
          className="lab-arena"
          tabIndex={0}
          aria-label="Lab arena. Focus here, then use A and D to move, W to jump, J for light, K for heavy, L to dodge. Tab to a button and press it to toggle play or step one frame."
          onKeyDown={(e) => {
            const key = e.key.toLowerCase();
            if (!HANDLED_KEYS.has(key)) return;
            e.preventDefault();
            heldRef.current.add(key);
            if (!playing) stepOnce();
          }}
          onKeyUp={(e) => {
            heldRef.current.delete(e.key.toLowerCase());
          }}
          onBlur={() => heldRef.current.clear()}
        >
          <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="lab-canvas" aria-hidden="true" />
        </div>
        <div className="row lab-controls" role="group" aria-label="Arena controls">
          {CONTROL_KEYS.map((c) => (
            <button
              key={c.keys}
              type="button"
              className="btn btn-sm"
              title={`${c.keys} — ${c.label}`}
              onPointerDown={(e) => {
                e.preventDefault();
                heldRef.current.add(c.keys.split(' / ')[0]!.toLowerCase());
                if (!playing) stepOnce();
              }}
              onPointerUp={() => heldRef.current.clear()}
              onPointerLeave={() => heldRef.current.clear()}
              onClick={() => {
                if (playing) return;
                setSession((s) => ({ ...s, lab: stepLab(s.lab, s.config, { ...neutralInput(), ...c.input }) }));
              }}
            >
              {c.glyph} <span className="muted">{c.label}</span>
            </button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          Focus the arena, then hold A / D to move, W to jump, J for light, K for heavy, L to dodge; tap a direction twice to dash. Tap one of the buttons above to
          send a single frame. Use Play to run it live.
        </p>
        <p className="small lab-caveat">
          Forge’s own 60 Hz simulator, not Brawlhalla: the trainee, moves, hitboxes and numbers are placeholder <strong>model</strong> values — no Brawlhalla frame
          data, physics or art, and nothing is sent to or read from the game. State stays in this page only.
        </p>
        <div className="row lab-hud" aria-live="off">
          <Pill>Frame {sim.frame}</Pill>
          <Pill tone="info">You · {Math.round(player.damage)}% · {player.stocks} stocks</Pill>
          <Pill tone="accent">Dummy · {Math.round(dummy.damage)}% · {dummy.stocks} stocks</Pill>
          <Pill>Opponent: {OPPONENT_MODE_LABELS[opponentMode]}</Pill>
          <Pill>{sim.over ? `Match over — ${sim.winner === 0 ? 'you win' : 'dummy wins'}` : player.action === 'attack' ? `Attack ${player.moveId ?? ''} f${player.moveFrame}` : `You: ${player.action}`}</Pill>
        </div>
        <div className="lab-history" aria-label="Your last 18 inputs, newest first">
          <span className="small muted">Your inputs:</span>
          {recent.length === 0 ? <span className="small muted">none yet</span> : recent.map((f, i) => <span key={i} className="lab-key">{inputToken(f)}</span>)}
        </div>
        {labMessage && (
          <p className="small" role="status" style={{ marginTop: 8 }}>
            {labMessage}
          </p>
        )}
      </Card>

      <Card className="span-4" eyebrow="Positions, dummy and notation" title="Set up the drill">
        <Field label="Start position" htmlFor="lab-preset">
          <div className="row" role="group" aria-label="Start position presets">
            {(Object.keys(POSITION_PRESETS) as PositionPresetName[]).map((p) => (
              <Button key={p} size="sm" variant={p === 'neutral' && sim.frame === 0 ? 'primary' : 'default'} onClick={() => resetAt(p)}>
                {p === 'neutral' ? 'Neutral' : p === 'close' ? 'Close' : 'Platforms'}
              </Button>
            ))}
          </div>
        </Field>
        <Field
          label="Arena opponent"
          htmlFor="lab-opponent"
          hint="The dummy slot is driven by one of: the training dummy (guard and playback below), a ghost that replays your own captured inputs, or a scripted sparring partner steered by the tendency weights."
        >
          <select id="lab-opponent" className="input" value={opponentMode} onChange={(e) => setOpponentMode(e.target.value as OpponentMode)}>
            {OPPONENT_MODES.map((m) => (
              <option key={m} value={m}>
                {OPPONENT_MODE_LABELS[m]}
              </option>
            ))}
          </select>
        </Field>
        {opponentMode === 'ghost' && (
          <Field
            label="Ghost recording"
            htmlFor="lab-ghost"
            hint="A ghost replays your own last 60 recorded inputs through the dummy slot. It is a Forge-authored model of your inputs, not a copy of any player."
          >
            <p className="small" id="lab-ghost" style={{ marginTop: 0 }}>
              {ghostProfile && ghostProfile.recordedFrames.length > 0
                ? `${ghostProfile.label} — ${ghostProfile.recordedFrames.length} frame${ghostProfile.recordedFrames.length === 1 ? '' : 's'} recorded.`
                : 'No ghost captured yet; the dummy slot keeps using the dummy settings until you capture one.'}
            </p>
            <div className="row" style={{ marginTop: 6 }}>
              <Button size="sm" onClick={captureGhost}>
                Capture last 60 inputs
              </Button>
              {ghostProfile && (
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => {
                    setGhostProfile(null);
                    setLabMessage('Cleared the captured ghost.');
                  }}
                >
                  Clear ghost
                </Button>
              )}
            </div>
          </Field>
        )}
        {opponentMode === 'scripted' && (
          <Field label="Scripted partner tendencies" htmlFor="lab-tend-approach" hint="Weights control how often the partner picks each action: approach, retreat, jump, attack in range, dodge. Model behaviour only.">
            {TENDENCY_KEYS.map((k) => (
              <label key={k} className="small row" htmlFor={`lab-tend-${k}`} style={{ gap: 6, marginTop: 4 }}>
                <span style={{ minWidth: 70 }}>{TENDENCY_LABELS[k]}</span>
                <input
                  id={`lab-tend-${k}`}
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(tendencies[k] * 100)}
                  onChange={(e) => setTendencies((t) => ({ ...t, [k]: Number(e.target.value) / 100 }))}
                />
                <span className="muted">{Math.round(tendencies[k] * 100)}%</span>
              </label>
            ))}
          </Field>
        )}
        <Field label="Dummy guard" htmlFor="lab-guard" hint="The dummy blocks incoming hits according to this behaviour. Trials below always use this guard.">
          <select id="lab-guard" className="input" value={config.dummy.guard} onChange={(e) => setDummy({ guard: e.target.value as FgDummyScript['guard'] })}>
            {(Object.keys(DUMMY_GUARD_LABELS) as FgDummyScript['guard'][]).map((g) => (
              <option key={g} value={g}>
                {DUMMY_GUARD_LABELS[g]}
              </option>
            ))}
          </select>
        </Field>
        {config.dummy.guard === 'random-guard' && (
          <Field label={`Block chance: ${Math.round(config.dummy.randomGuardChance * 100)}%`} htmlFor="lab-chance">
            <input
              id="lab-chance"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(config.dummy.randomGuardChance * 100)}
              onChange={(e) => setDummy({ randomGuardChance: Number(e.target.value) / 100 })}
            />
          </Field>
        )}
        <Field label="Dummy playback" htmlFor="lab-slot" hint="Play back a slot of your own inputs instead of guarding (training dummy mode). Record by stepping the arena, then saving the last 60 inputs.">
          <div className="row">
            <select id="lab-slot" className="input" value={slotChoice} onChange={(e) => setSlotChoice(Number(e.target.value))}>
              {Array.from({ length: MAX_DUMMY_SLOTS }, (_, i) => (
                <option key={i} value={i}>
                  Slot {i} {config.dummy.recordedSlots[i]?.length ? `(${config.dummy.recordedSlots[i]!.length} frames)` : '(empty)'}
                </option>
              ))}
            </select>
            <label className="small row" style={{ gap: 6 }}>
              <input type="checkbox" checked={config.dummy.playback} onChange={(e) => setDummy({ playback: e.target.checked })} /> On
            </label>
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <Button size="sm" onClick={saveSlot}>
              Save last 60 inputs
            </Button>
            <Button size="sm" variant="quiet" onClick={clearSlot}>
              Clear slot
            </Button>
          </div>
        </Field>
        <Field
          label="Save states and rewind"
          htmlFor="lab-save"
          hint="Save a state to restore it later in this page; up to four are kept. Rewind steps back one frame through a short in-page buffer. Nothing is saved to storage."
        >
          <div className="row">
            <Button id="lab-save" size="sm" onClick={takeSnap} disabled={sim.over}>
              Save state
            </Button>
            <Button size="sm" onClick={rewindOne} disabled={playing || sim.over}>
              Rewind 1 frame
            </Button>
          </div>
          {snapshots.length > 0 && (
            <div style={{ marginTop: 6 }}>
              {snapshots.map((s) => (
                <div key={s.key} className="row" style={{ marginTop: 4, gap: 6 }}>
                  <span className="small">{s.snapshot.label}</span>
                  <Button size="sm" onClick={() => restoreSnap(s.snapshot)}>
                    Restore
                  </Button>
                  <Button size="sm" variant="quiet" onClick={() => removeSnap(s.key)}>
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Field>
        <Field label="Enter notation" htmlFor="lab-notation" hint="Numpad notation: digits 1–9 are directions (5 = neutral), then a button (P, K, LP, HP, LK, HK, L, H); ~ links steps, > chains them.">
          <NotationEntry onEnter={enterNotation} />
        </Field>
      </Card>

      <FoldCard
        className="span-6"
        eyebrow="Frame meter · model data"
        title="Move list"
        summary="Forge-trainee model placeholder moves — not Brawlhalla data."
      >
        <p className="small muted" style={{ marginBottom: 8 }}>
          These rows are Forge’s <strong>model placeholders</strong> for its own simulator, not measured game data. Advantage stays “—” until a record is measured
          with the observation procedure.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Move</th>
                <th>Startup</th>
                <th>Active</th>
                <th>Recovery</th>
                <th>Total</th>
                <th>Adv. on hit / block</th>
                <th>Evidence</th>
              </tr>
            </thead>
            <tbody>
              {meter.rows.map((row, i) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td>{row.startup}</td>
                  <td>{row.active}</td>
                  <td>{row.recovery}</td>
                  <td>{moveTotalFrames(config.catalog[i]!)}</td>
                  <td>{row.advantageOnHit === null ? '—' : row.advantageOnHit} / {row.advantageOnBlock === null ? '—' : row.advantageOnBlock}</td>
                  <td>
                    <Pill>{config.catalog[i]!.evidence === 'model' ? 'Model placeholder' : 'Measured'}</Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          Measured rows: {meter.measured ? 'yes' : 'no'}.
        </p>
      </FoldCard>

      <Card className="span-6" eyebrow="Trial runner" title="Notation trials">
        <Field label="Built-in trial" htmlFor="lab-trial">
          <select
            id="lab-trial"
            className="input"
            value={trial.id}
            onChange={(e) => {
              const next = BUILT_IN_TRIALS.find((t) => t.id === e.target.value) ?? BUILT_IN_TRIALS[0]!;
              setTrial(next);
              setImportedTrial(null);
              setCustomNotation(next.notation);
              setCustomWindow(next.windowFrames);
              setCustomCondition(next.condition);
              setTrialResult(null);
              setTrialError(null);
            }}
          >
            {BUILT_IN_TRIALS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} — {t.notation}
              </option>
            ))}
          </select>
        </Field>
        {importedTrial ? (
          <div style={{ marginBottom: 8 }}>
            <p className="small">
              Imported trial loaded: <strong>{importedTrial.title}</strong> — {importedTrial.goal}{' '}
              <span className="muted">(runs from the close preset with the notation, window and condition set below.)</span>
            </p>
            <Button
              size="sm"
              variant="quiet"
              onClick={() => {
                setImportedTrial(null);
                setTrialResult(null);
                setTrialError(null);
              }}
            >
              Use built-in trial
            </Button>
          </div>
        ) : (
          <p className="small muted" style={{ marginBottom: 8 }}>{trial.goal}</p>
        )}
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <Field label="Notation" htmlFor="lab-trial-notation">
            <input id="lab-trial-notation" className="input" value={customNotation} onChange={(e) => setCustomNotation(e.target.value)} />
          </Field>
          <Field label="Window (frames)" htmlFor="lab-trial-window">
            <input id="lab-trial-window" className="input" type="number" min={1} max={600} value={customWindow} onChange={(e) => setCustomWindow(Math.max(1, Math.round(Number(e.target.value) || 1)))} />
          </Field>
          <Field label="Condition" htmlFor="lab-trial-condition">
            <select id="lab-trial-condition" className="input" value={customCondition} onChange={(e) => setCustomCondition(e.target.value as FgTrialCondition)}>
              <option value="hit">hit — the sequence lands a hit</option>
              <option value="no-whiff">no-whiff — you are not hit</option>
              <option value="any">any — entered in the window</option>
            </select>
          </Field>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <Button variant="primary" size="sm" onClick={runTrialNow}>
            Run trial
          </Button>
          <span className="small muted">Start position: {trialPreset}. Dummy guard: {DUMMY_GUARD_LABELS[config.dummy.guard].toLowerCase()}.</span>
        </div>
        {trialError && (
          <p className="small" role="alert" style={{ marginTop: 8 }}>
            {trialError}
          </p>
        )}
        {trialResult && (
          <Banner tone={trialResult.passed ? 'accent' : 'danger'}>
            <strong>{trialResult.passed ? 'Passed' : 'Not yet'}:</strong> {trialResult.reason}. Checked {trialResult.checkedFrames} frame
            {trialResult.checkedFrames === 1 ? '' : 's'}
            {trialResult.startFrame !== null ? `, sequence started at frame ${trialResult.startFrame}` : ''}.
          </Banner>
        )}
        {pack && (
          <div style={{ marginTop: 12 }}>
            <p className="small">
              <strong>Drill pack:</strong> {pack.title}{' '}
              <span className="muted">
                ({pack.kind} · {pack.trials.length} trial{pack.trials.length === 1 ? '' : 's'} · id {pack.id})
              </span>
            </p>
            <div className="row" style={{ marginTop: 6 }}>
              <Button size="sm" variant="primary" onClick={runPackNow}>
                Run pack
              </Button>
              <Button size="sm" variant="quiet" onClick={clearPack}>
                Clear pack
              </Button>
              <span className="small muted">Each trial runs from the close preset against the current dummy guard.</span>
            </div>
            {packError && (
              <p className="small" role="alert" style={{ marginTop: 6 }}>
                {packError}
              </p>
            )}
            {packResults && (
              <div style={{ marginTop: 6 }} role="status">
                <p className="small">
                  <strong>
                    {packResults.filter((r) => r.passed).length} of {packResults.length} passed.
                  </strong>
                </p>
                {pack.trials.map((t, i) => {
                  const r = packResults[i];
                  if (!r) return null;
                  return (
                    <p key={`${t.id}-${i}`} className="small" style={{ marginTop: 2 }}>
                      {r.passed ? 'Passed' : 'Not yet'} — {t.title} ({t.notation}): {r.reason}.
                    </p>
                  );
                })}
              </div>
            )}
          </div>
        )}
        <p className="small muted" style={{ marginTop: 8 }}>
          Trials are practice tasks over Forge’s own simulator inputs. They say nothing about real Brawlhalla combos or frame windows. Drill packs and trials load
          through the file inspector below.
        </p>
      </Card>

      <FoldCard
        className="span-12 inspector-card"
        eyebrow="Inspector"
        title="Inspect a file"
        summary="Drop or choose a file: Forge names it from its first bytes and reads only the header. Nothing is opened, run or stored."
        action={<Pill tone="info">Read-only · never executed</Pill>}
      >
        <div className="inspector-grid">
          <div className="stack">
            <FileDrop
              id="lab-file"
              title="Drop a file here, or browse"
              hint={`Forge names it from its first bytes, not the extension. Reads at most the first ${MAX_INSPECT_BYTES.toLocaleString('en-US')} bytes in memory.`}
              cta="Choose file"
              onFiles={(files) => {
                const file = files[0];
                if (file) inspectFile(file);
              }}
            />
            <details className="ref-details">
              <summary>What the inspector reads — and what stays out</summary>
              <div className="ref-details-body">
                <p className="small muted">
                  The Lab names a file from its first bytes (signature table or text head); a mismatched extension is shown as a heads-up. Executables, plugins,
                  pickles, PEM files and shebang scripts are refused by name and never read further. Images, audio and video have their <strong>header fields</strong>{' '}
                  read (dimensions, duration, sample rate, codec id) and nothing is decoded. JSON is read in memory: Bifrost <code>replay-stats</code> and{' '}
                  <code>replay-notes</code> exports are summarised, and Forge’s own <code>forge.fg-*.v1</code> files (trials, drill packs, dummy scripts, opponent
                  profiles, save states) load into the tools above. Nothing is uploaded, saved or executed, and Forge never installs, launches or hooks Bifrost.
                </p>
                <p className="small muted">
                  Not in the Lab: game replay decoding, extracting frames from video, hitbox overlays, audio analysis, input injection and anything that touches the
                  running game.
                </p>
              </div>
            </details>
          </div>

          <div className="inspector-report" role="status" aria-live="polite">
            {importReport ? (
              <>
                <div className="inspector-report-head">
                  <span className="inspector-file-icon" aria-hidden="true">
                    <IconFile size={17} />
                  </span>
                  <strong className="mono inspector-file">{importReport.name}</strong>
                  <Pill tone={reportTone}>{reportLabel}</Pill>
                </div>
                {importReport.report.warnings.length > 0 && (
                  <ul className="inspector-notes inspector-notes-warn" aria-label="Heads-up">
                    {importReport.report.warnings.map((w, i) => (
                      <li key={`w${i}`} className="inspector-note">
                        <IconAlert size={15} />
                        <span>
                          <strong>Heads-up:</strong> {w}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {importReport.report.lines.length > 0 && (
                  <ul className={`inspector-notes ${refused ? 'inspector-notes-danger' : 'inspector-notes-good'}`} aria-label={refused ? 'Why it was refused' : 'What was read'}>
                    {importReport.report.lines.map((line, i) => (
                      <li key={`l${i}`} className="inspector-note">
                        {refused ? <IconAlert size={15} /> : <IconCheck size={15} />}
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {importReport.report.errors.length > 0 && (
                  <ul className="inspector-notes inspector-notes-danger" aria-label="Why it was not accepted">
                    {importReport.report.errors.map((line, i) => (
                      <li key={`e${i}`} className="inspector-note">
                        <IconAlert size={15} />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <EmptyState title="Nothing inspected yet">
                Drop a file on the panel or browse for one. Forge names it from its first bytes, shows the header facts it could read, and says why when a file is
                refused. Refused files are never read further, stored or executed.
              </EmptyState>
            )}
          </div>
        </div>
        <SignatureReference />
      </FoldCard>
    </div>
  );
}

function NotationEntry({ onEnter }: { onEnter: (notation: string) => void }) {
  const [value, setValue] = useState('5LP');
  return (
    <div className="row">
      <input id="lab-notation" className="input" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 236P" />
      <Button size="sm" onClick={() => onEnter(value)}>
        Enter
      </Button>
    </div>
  );
}
