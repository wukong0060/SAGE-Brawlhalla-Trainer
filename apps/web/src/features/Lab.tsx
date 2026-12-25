import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DUMMY_GUARD_LABELS,
  FORGE_STAGE,
  HURTBOX,
  MAX_DUMMY_SLOTS,
  POSITION_PRESETS,
  classifyTextHead,
  createLabConfig,
  createLabState,
  detectFileSignature,
  frameMeterFromRecords,
  labStep,
  looksLikeText,
  moveTotalFrames,
  neutralInput,
  notationToFrames,
  parseBifrostFrameLog,
  parseBifrostNotesIndex,
  parseBifrostStats,
  parseNumpad,
  probeAvi,
  replaceDummySlot,
  runTrial,
  worldHitbox,
  type FgDummyScript,
  type FgFrameInput,
  type FgMoveRecord,
  type FgTrial,
  type FgTrialCondition,
  type LabConfig,
  type LabState,
  type PositionPresetName,
  type SimFighter,
  type SimState,
  type TrialResult,
} from '@sage-forge/core';
import { Card, Pill, Banner, Field, Button } from '../shared/ui';

/**
 * The Lab: Forge's own practice simulator plus the Track B groundwork tools (notation
 * trial runner, frame meter, dummy options, Bifrost export readers and a file-signature
 * inspector). Everything runs on Forge's clearly-labelled model data for its own
 * original trainee character — never on Brawlhalla data, art or inputs. Nothing in the
 * Lab is saved to Forge storage and nothing is uploaded.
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

interface ImportReport {
  ok: boolean;
  lines: string[];
  errors: string[];
}

function readBifrostFile(name: string, bytes: Uint8Array): ImportReport {
  const errors: string[] = [];
  if (bytes.length === 0) return { ok: false, lines: [], errors: ['The file is empty.'] };
  if (!looksLikeText(bytes)) {
    const sig = detectFileSignature(bytes);
    if (!sig) return { ok: false, lines: [], errors: ['Unrecognised binary file — nothing was opened.'] };
    if (sig.id === 'avi') {
      const probe = probeAvi(bytes);
      if (!probe.ok) return { ok: false, lines: [], errors: probe.errors };
      const v = probe.value;
      return {
        ok: true,
        lines: [
          `AVI header read (no frames decoded): ${v.width}×${v.height}, ${v.totalFrames} frames in the header`,
          v.fps !== null ? `Frame rate: ${v.fps.toFixed(2)} fps (${v.microSecPerFrame} µs per frame)` : 'Frame rate: not stored in the header',
          v.durationSeconds !== null ? `Duration from the header: ${v.durationSeconds.toFixed(1)} s` : 'Duration: not stored in the header',
          `Provenance: ${v.provenance}`,
        ],
        errors: [],
      };
    }
    if (sig.disposition === 'refuse-run') {
      return { ok: false, lines: [`Matched ${sig.label} (${sig.magic}) — refused: Forge never opens, runs or loads this kind of file.`], errors: [] };
    }
    return { ok: true, lines: [`Detected ${sig.label} (${sig.magic}, ${sig.family}). The Lab reads headers only for AVI; nothing else is opened.`], errors: [] };
  }

  const text = new TextDecoder().decode(bytes);
  const head = classifyTextHead(text);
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
      };
    }
    return { ok: false, lines: [], errors: ['JSON was read but is neither a Bifrost stats export nor a notes file:', ...stats.errors.slice(0, 4)] };
  }

  if (head === 'fg-notation') {
    try {
      const seq = parseNumpad(text.split(/\r?\n/, 1)[0] ?? text);
      return {
        ok: true,
        lines: [`Numpad notation: ${seq.steps.length} step${seq.steps.length === 1 ? '' : 's'}`, ...seq.steps.map((s, i) => `Step ${i + 1}: direction ${s.dirs.join('')}${s.button ? ` + ${s.button}` : ''}${s.connectorAfter ? ` then ${s.connectorAfter}` : ''}`)],
        errors: [],
      };
    } catch (e) {
      return { ok: false, lines: [], errors: [(e as Error).message] };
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
      };
    }
    return { ok: false, lines: [], errors: log.errors.slice(0, 5) };
  }

  return {
    ok: true,
    lines: [`Text file classified as ${head}. Nothing in it was imported.`],
    errors: [],
  };
}

export function Lab() {
  const [session, setSession] = useState<{ lab: LabState; config: LabConfig }>(() => {
    const config = createLabConfig({ preset: 'neutral' });
    return { lab: createLabState(config), config };
  });
  const [playing, setPlaying] = useState(false);
  const [labMessage, setLabMessage] = useState<string | null>(null);
  const [trial, setTrial] = useState<BuiltInTrial>(BUILT_IN_TRIALS[0]!);
  const [customNotation, setCustomNotation] = useState('5LP');
  const [customWindow, setCustomWindow] = useState(20);
  const [customCondition, setCustomCondition] = useState<FgTrialCondition>('hit');
  const [trialResult, setTrialResult] = useState<TrialResult | null>(null);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [slotChoice, setSlotChoice] = useState(0);
  const [importReport, setImportReport] = useState<{ name: string; report: ImportReport } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldRef = useRef<Set<string>>(new Set());

  const { lab, config } = session;
  const sim = lab.sim;
  const meter = useMemo(() => frameMeterFromRecords(config.catalog), [config.catalog]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) drawArena(canvas, sim, config.catalog);
  }, [sim, config.catalog]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setSession((s) => (s.lab.sim.over ? s : { ...s, lab: labStep(s.lab, s.config, buildInput(heldRef.current)) }));
    }, 1000 / 60);
    return () => window.clearInterval(id);
  }, [playing]);

  const stepOnce = useCallback(() => {
    setSession((s) => (s.lab.sim.over ? s : { ...s, lab: labStep(s.lab, s.config, buildInput(heldRef.current)) }));
  }, []);

  const resetAt = useCallback((preset: PositionPresetName) => {
    setPlaying(false);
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
        let next = { ...s, config: { ...s.config, dummy: { ...s.config.dummy, guard: 'stand' as const } } };
        for (const f of frames) next = { ...next, lab: labStep(next.lab, next.config, f) };
        return next;
      });
      setLabMessage(`Entered ${notation} from the current state.`);
    },
    [],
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

  const runTrialNow = useCallback(() => {
    setTrialError(null);
    setTrialResult(null);
    const built: FgTrial = {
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
      setTrialResult(runTrial(built, { preset: trial.preset, dummy: { guard: config.dummy.guard, randomGuardChance: config.dummy.randomGuardChance }, catalog: config.catalog }));
    } catch (e) {
      setTrialError((e as Error).message);
    }
  }, [trial, customNotation, customWindow, customCondition, config.dummy.guard, config.dummy.randomGuardChance, config.catalog]);

  const onFile = useCallback((input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 2_000_000) {
      setImportReport({ name: file.name, report: { ok: false, lines: [], errors: ['The file is larger than 2 MB; the Lab reads small exports only.'] } });
      return;
    }
    void file
      .arrayBuffer()
      .then((buffer) => {
        setImportReport({ name: file.name, report: readBifrostFile(file.name, new Uint8Array(buffer)) });
      })
      .catch(() => {
        setImportReport({ name: file.name, report: { ok: false, lines: [], errors: ['The file could not be read.'] } });
      });
  }, []);

  const recent = lab.history.slice(-18).reverse();
  const player = sim.fighters[0];
  const dummy = sim.fighters[1];

  return (
    <div className="grid lab-grid">
      <Card className="span-12" eyebrow="Lab · Forge simulator" title="A practice arena Forge owns">
        <Banner tone="info">
          This is Forge’s own 60 Hz simulator, not Brawlhalla. Its trainee character, moves, hitboxes and numbers are placeholder <strong>model</strong> values made
          for practice — no Brawlhalla frame data, physics or art, and nothing is sent to or read from the game. The Lab keeps its state in this page only; nothing
          here is saved or uploaded.
        </Banner>
      </Card>

      <Card
        className="span-8"
        eyebrow="Arena"
        title="Forge trainee vs training dummy"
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
                setSession((s) => ({ ...s, lab: labStep(s.lab, s.config, { ...neutralInput(), ...c.input }) }));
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
        <div className="row lab-hud" aria-live="off">
          <Pill>Frame {sim.frame}</Pill>
          <Pill tone="info">You · {Math.round(player.damage)}% · {player.stocks} stocks</Pill>
          <Pill tone="accent">Dummy · {Math.round(dummy.damage)}% · {dummy.stocks} stocks</Pill>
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
        <Field label="Dummy guard" htmlFor="lab-guard" hint="The dummy blocks incoming hits according to this behaviour.">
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
        <Field label="Dummy playback" htmlFor="lab-slot" hint="Play back a slot of your own inputs instead of guarding. Record by stepping the arena, then saving the last 60 inputs.">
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
        <Field label="Enter notation" htmlFor="lab-notation" hint="Numpad notation: digits 1–9 are directions (5 = neutral), then a button (P, K, LP, HP, LK, HK, L, H); ~ links steps, > chains them.">
          <NotationEntry onEnter={enterNotation} />
        </Field>
      </Card>

      <Card className="span-6" eyebrow="Frame meter · model data" title="Move list">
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
      </Card>

      <Card className="span-6" eyebrow="Trial runner" title="Notation trials">
        <Field label="Built-in trial" htmlFor="lab-trial">
          <select
            id="lab-trial"
            className="input"
            value={trial.id}
            onChange={(e) => {
              const next = BUILT_IN_TRIALS.find((t) => t.id === e.target.value) ?? BUILT_IN_TRIALS[0]!;
              setTrial(next);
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
        <p className="small muted" style={{ marginBottom: 8 }}>{trial.goal}</p>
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
          <span className="small muted">Start position: {trial.preset}. Dummy guard: {DUMMY_GUARD_LABELS[config.dummy.guard].toLowerCase()}.</span>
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
        <p className="small muted" style={{ marginTop: 8 }}>
          Trials are practice tasks over Forge’s own simulator inputs. They say nothing about real Brawlhalla combos or frame windows.
        </p>
      </Card>

      <Card className="span-12" eyebrow="Bifrost export reader · file signature inspector" title="Read an exported file">
        <p className="small muted" style={{ marginBottom: 8 }}>
          Pick a Bifrost <code>replay-stats</code> JSON, a <code>replay-notes.json</code>, a frame-data <code>.log</code> or an exported <code>.avi</code>. The file is
          read here in your browser and shown as a summary; nothing is uploaded, saved, executed or decoded. Frame-data logs come back as low-confidence
          candidates only; the AVI reader reads the header and no frames. Forge never installs, launches or hooks Bifrost.
        </p>
        <label className="small" htmlFor="lab-file">
          Choose a file to inspect
        </label>
        <input
          id="lab-file"
          type="file"
          accept=".json,.txt,.log,.avi,.csv,.tsv,.md"
          onChange={(e) => onFile(e.currentTarget)}
          style={{ display: 'block', marginTop: 4 }}
        />
        {importReport && (
          <div role="status" style={{ marginTop: 10 }}>
            <p className="small">
              <strong>{importReport.name}</strong>
            </p>
            {importReport.report.lines.map((line, i) => (
              <p key={i} className="small" style={{ marginTop: 2 }}>
                {line}
              </p>
            ))}
            {importReport.report.errors.length > 0 && (
              <div style={{ marginTop: 4 }}>
                {importReport.report.errors.map((line, i) => (
                  <p key={i} className="small" style={{ color: 'var(--danger, #e07070)', marginTop: 2 }}>
                    {line}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
        <p className="small muted" style={{ marginTop: 10 }}>
          Not in the Lab: game replay decoding, extracting frames from video, hitbox overlays, audio analysis, input injection and anything that touches the running
          game.
        </p>
      </Card>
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
