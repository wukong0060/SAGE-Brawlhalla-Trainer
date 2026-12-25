import { DIMENSIONS, DIMENSION_LABELS, type DayActivity, type Dimension, type EloMilestone, type EloPoint, type EloTrendRange, type TrendPoint } from '@sage-forge/core';
import { Button } from './ui';

const SHORT_LABELS: Record<Dimension, string> = {
  movement: 'Movement',
  recovery: 'Recovery',
  neutral: 'Neutral',
  composure: 'Composure',
  review: 'Review',
  consistency: 'Habit',
};

type DimValues = Record<Dimension, number | null>;

/* ------------------------------------------------------------------ */
/* Radar: six self-rated dimensions on a 0–5 scale                     */
/* ------------------------------------------------------------------ */

function polar(cx: number, cy: number, radius: number, index: number): [number, number] {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / DIMENSIONS.length;
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
}

export function RadarChart({ values, size = 260, title = 'Dimension profile' }: { values: DimValues; size?: number; title?: string }) {
  const c = size / 2;
  const r = size * 0.3;
  const ring = (level: number): string =>
    DIMENSIONS.map((_, i) => polar(c, c, (level / 5) * r, i).map((n) => n.toFixed(1)).join(',')).join(' ');
  const points = DIMENSIONS.map((d, i) => polar(c, c, (Math.min(5, Math.max(0, values[d] ?? 0)) / 5) * r, i));
  const polygon = points.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');

  const description = DIMENSIONS.map((d) => `${DIMENSION_LABELS[d]}: ${values[d] === null ? 'not rated' : `${values[d]} of 5`}`).join('; ');

  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${title}. ${description}`}>
        {[1, 2, 3, 4, 5].map((level) => (
          <polygon key={level} points={ring(level)} fill="none" stroke="var(--chart-grid)" strokeWidth={1} />
        ))}
        {DIMENSIONS.map((d, i) => {
          const [x, y] = polar(c, c, r, i);
          return <line key={d} x1={c} y1={c} x2={x} y2={y} stroke="var(--chart-grid)" strokeWidth={1} />;
        })}
        <polygon points={polygon} fill="var(--chart-area)" stroke="var(--accent)" strokeWidth={1.8} strokeLinejoin="round" />
        {points.map(([x, y], i) => (
          <circle key={DIMENSIONS[i]} cx={x} cy={y} r={values[DIMENSIONS[i]!] === null ? 2.2 : 3.2} fill={values[DIMENSIONS[i]!] === null ? 'var(--faint)' : 'var(--accent-2)'} />
        ))}
        {DIMENSIONS.map((d, i) => {
          const [x, y] = polar(c, c, r + 12, i);
          const anchor = x < c - 6 ? 'end' : x > c + 6 ? 'start' : 'middle';
          return (
            <text
              key={d}
              x={x}
              y={y}
              textAnchor={anchor}
              dominantBaseline="middle"
              fontSize={11}
              fill={values[d] === null ? 'var(--faint)' : 'var(--text-2)'}
              fontFamily="var(--font-sans)"
            >
              {SHORT_LABELS[d]}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dimension bars: averages over a window                              */
/* ------------------------------------------------------------------ */

export function DimensionBars({ values, title = 'Average self-rated quality, last 14 days' }: { values: DimValues; title?: string }) {
  const W = 340;
  const rowH = 30;
  const labelW = 88;
  const valueW = 34;
  const barW = W - labelW - valueW - 8;
  const barH = 8;
  const H = rowH * DIMENSIONS.length;

  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        {DIMENSIONS.map((d, i) => {
          const y = i * rowH;
          const v = values[d];
          const w = v === null ? 0 : Math.max(2, (Math.min(5, Math.max(0, v)) / 5) * barW);
          return (
            <g key={d}>
              <text x={0} y={y + 19} fontSize={12} fill="var(--text-2)">
                {SHORT_LABELS[d]}
              </text>
              <rect x={labelW} y={y + 10} width={barW} height={barH} rx={4} fill="var(--chart-track)" />
              {v !== null && <rect x={labelW} y={y + 10} width={w} height={barH} rx={4} fill={d === 'recovery' || d === 'movement' ? 'var(--accent)' : 'var(--accent-2)'} />}
              <text x={W} y={y + 19} textAnchor="end" fontSize={12} fontFamily="var(--font-mono)" fill={v === null ? 'var(--faint)' : 'var(--text-2)'}>
                {v === null ? '—' : v.toFixed(1)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Weekly minutes bars                                                 */
/* ------------------------------------------------------------------ */

export interface WeekBar {
  key: string;
  label: string;
  minutes: number;
  active: boolean;
  title: string;
}

export function WeekBars({ days, ariaLabel = 'Minutes of practice per day, last seven days' }: { days: WeekBar[]; ariaLabel?: string }) {
  const W = 340;
  const H = 128;
  const top = 10;
  const bottom = 100;
  const plotH = bottom - top;
  const slot = W / Math.max(1, days.length);
  const barW = Math.min(26, slot - 10);
  const maxMinutes = Math.max(10, ...days.map((d) => d.minutes));

  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        <line x1={0} y1={bottom} x2={W} y2={bottom} stroke="var(--chart-axis)" strokeWidth={1} />
        {days.map((d, i) => {
          const x = i * slot + (slot - barW) / 2;
          const h = d.minutes > 0 ? Math.max(4, (d.minutes / maxMinutes) * plotH) : d.active ? 3 : 0;
          return (
            <g key={d.key}>
              <title>{d.title}</title>
              {h > 0 && (
                <rect
                  x={x}
                  y={bottom - h}
                  width={barW}
                  height={h}
                  rx={5}
                  fill={d.minutes > 0 ? 'var(--accent)' : 'var(--good)'}
                  opacity={d.minutes > 0 ? 0.92 : 0.75}
                />
              )}
              <text x={x + barW / 2} y={bottom + 16} textAnchor="middle" fontSize={11} fill="var(--muted)">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Activity strip: last five weeks, one square per day                 */
/* ------------------------------------------------------------------ */

export function ActivityStrip({ activity, keys, weeks = 5, ariaLabel = 'Practice activity, last five weeks' }: { activity: DayActivity[]; keys: string[]; weeks?: number; ariaLabel?: string }) {
  const cell = 13;
  const gap = 4;
  const cols = 7;
  const rows = weeks;
  const start = keys.length - rows * cols;
  const byDate = new Map(activity.map((d) => [d.date, d]));
  const W = cols * (cell + gap) - gap;
  const H = rows * (cell + gap) - gap;

  return (
    <>
      <div className="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 160 }} role="img" aria-label={ariaLabel}>
          {Array.from({ length: rows * cols }, (_, i) => {
            const key = keys[start + i];
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = col * (cell + gap);
            const y = row * (cell + gap);
            const day = key ? byDate.get(key) : undefined;
            const load = day ? day.drills + day.rankedSets * 2 + day.notes : 0;
            const fill = load === 0 ? 'var(--chart-track)' : load <= 1 ? 'var(--heat-1)' : load <= 3 ? 'var(--heat-2)' : 'var(--accent)';
            return (
              <rect key={key ?? `pad-${i}`} x={x} y={y} width={cell} height={cell} rx={3.5} fill={fill}>
                {key && <title>{`${key}: ${day ? `${day.drills} drills, ${day.rankedSets} ranked sets, ${day.notes} notes` : 'nothing logged'}`}</title>}
              </rect>
            );
          })}
        </svg>
      </div>
      <details className="chart-data">
        <summary>Data table</summary>
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <caption className="sr-only">{ariaLabel}</caption>
            <thead>
              <tr>
                <th>Day</th>
                <th>Drills</th>
                <th>Ranked sets</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {keys.slice(start).map((key) => {
                const day = byDate.get(key);
                return (
                  <tr key={key}>
                    <td>{key}</td>
                    <td className="mono">{day?.drills ?? 0}</td>
                    <td className="mono">{day?.rankedSets ?? 0}</td>
                    <td className="mono">{day?.notes ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Elo trend: one segment per sync-to-sync move                       */
/* Green segment = rating rose since the previous sync,              */
/* red segment = rating fell, grey = no change.                      */
/* ------------------------------------------------------------------ */

const ELO_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function eloDateLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : `${d.getDate()} ${ELO_MONTHS[d.getMonth()]}`;
}

function eloTimeLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Line colour for one move: green for a gain, red for a drop, neutral for no change. */
export function eloDirectionColor(direction: EloPoint['direction']): string {
  return direction === 'up' ? 'var(--elo-up)' : direction === 'down' ? 'var(--elo-down)' : 'var(--elo-flat)';
}

const ELO_RANGES: { value: EloTrendRange; label: string; aria: string }[] = [
  { value: 7, label: '7 days', aria: 'Last 7 days' },
  { value: 30, label: '30 days', aria: 'Last 30 days' },
  { value: 'all', label: 'All', aria: 'All saved syncs' },
];

/** Range buttons for the Elo graph: last 7 days, last 30 days, or every saved sync. */
export function EloRangePicker({ value, onChange }: { value: EloTrendRange; onChange: (range: EloTrendRange) => void }) {
  return (
    <div className="row elo-range" role="group" aria-label="Elo trend range">
      {ELO_RANGES.map((r) => (
        <Button
          key={String(r.value)}
          size="sm"
          variant={value === r.value ? 'primary' : 'ghost'}
          aria-pressed={value === r.value}
          aria-label={r.aria}
          onClick={() => onChange(r.value)}
        >
          {r.label}
        </Button>
      ))}
    </div>
  );
}

export function EloTrendChart({
  points,
  milestones = [],
  ariaLabel = 'Elo over time. Each line segment is green when Elo was gained and red when it was dropped since the previous sync.',
}: {
  points: readonly EloPoint[];
  /** Rating milestones crossed, from synced snapshots only (R16). Triangles mark the sync that crossed them. */
  milestones?: readonly EloMilestone[];
  ariaLabel?: string;
}) {
  if (points.length < 2) return null;

  const W = 320;
  const H = 132;
  const padL = 36;
  const padR = 10;
  const padT = 10;
  const padB = 24;
  const ratings = points.map((p) => p.rating);
  const min = Math.min(...ratings);
  const max = Math.max(...ratings);
  const pad = Math.max(8, (max - min) * 0.18);
  const lo = min - pad;
  const hi = max + pad;
  const times = points.map((p) => {
    const t = Date.parse(p.at);
    return Number.isFinite(t) ? t : NaN;
  });
  const spanT = times[times.length - 1]! - times[0]!;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xAt = (i: number): number =>
    padL + (Number.isFinite(spanT) && spanT > 0 ? (times[i]! - times[0]!) / spanT : i / (points.length - 1)) * plotW;
  const yAt = (v: number): number => padT + (1 - (v - lo) / (hi - lo)) * plotH;
  const ticks = [max, Math.round((max + min) / 2), min];
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const lastX = xAt(points.length - 1);
  const sameDay = eloDateLabel(first.at) === eloDateLabel(last.at);
  const lastLabel = sameDay ? eloTimeLabel(last.at) : eloDateLabel(last.at);

  return (
    <div className="chart-box elo-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        {ticks.map((v, i) => (
          <g key={`tick-${i}`}>
            <line
              x1={padL}
              x2={W - padR}
              y1={yAt(v)}
              y2={yAt(v)}
              stroke="var(--chart-grid)"
              strokeWidth={1}
              strokeDasharray={i === 0 ? undefined : '2 4'}
            />
            <text x={padL - 6} y={yAt(v) + 3.5} textAnchor="end" fontSize={10} fill="var(--muted)">
              {v}
            </text>
          </g>
        ))}
        {points.slice(1).map((p, idx) => {
          const i = idx + 1;
          const prev = points[i - 1]!;
          const change = p.change ?? 0;
          return (
            <line
              key={`seg-${i}`}
              x1={xAt(i - 1)}
              y1={yAt(prev.rating)}
              x2={xAt(i)}
              y2={yAt(p.rating)}
              stroke={eloDirectionColor(p.direction)}
              strokeWidth={2.4}
              strokeLinecap="round"
            >
              <title>{`${eloDateLabel(prev.at)} → ${eloDateLabel(p.at)}: ${change > 0 ? '+' : ''}${change} (now ${p.rating} Elo)`}</title>
            </line>
          );
        })}
        {points.map((p, i) => {
          const change = p.change;
          return (
            <circle
              key={`dot-${i}`}
              cx={xAt(i)}
              cy={yAt(p.rating)}
              r={i === 0 || i === points.length - 1 ? 3.6 : 2.9}
              fill={p.direction ? eloDirectionColor(p.direction) : 'var(--accent-2)'}
              stroke="var(--panel)"
              strokeWidth={1.5}
            >
              <title>{`${eloDateLabel(p.at)}: ${p.rating} Elo${change === null ? ' (first sync)' : ` (${change > 0 ? '+' : ''}${change})`}`}</title>
            </circle>
          );
        })}
        {milestones.map((m) => {
          const idx = points.findIndex((p) => p.at === m.at);
          if (idx < 0) return null;
          const x = xAt(idx);
          const y = yAt(points[idx]!.rating);
          const pts =
            m.direction === 'up'
              ? `${x},${y - 11} ${x - 4.5},${y - 5.5} ${x + 4.5},${y - 5.5}`
              : `${x},${y + 11} ${x - 4.5},${y + 5.5} ${x + 4.5},${y + 5.5}`;
          return (
            <polygon key={`ms-${m.threshold}-${idx}`} points={pts} fill={m.direction === 'up' ? 'var(--elo-up)' : 'var(--elo-down)'} stroke="var(--panel)" strokeWidth={0.8}>
              <title>{`${m.threshold} crossed ${m.direction === 'up' ? 'up ▲' : 'down ▼'}: ${m.rating} Elo on ${eloDateLabel(m.at)}`}</title>
            </polygon>
          );
        })}
        <text x={padL} y={H - 6} textAnchor="start" fontSize={10.5} fill="var(--muted)">
          {eloDateLabel(first.at)}
        </text>
        <text x={lastX} y={H - 6} textAnchor="end" fontSize={10.5} fill="var(--muted)">
          {lastLabel}
        </text>
      </svg>
      <details className="chart-data">
        <summary>Data table</summary>
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <caption className="sr-only">{ariaLabel}</caption>
            <thead>
              <tr>
                <th>Synced</th>
                <th>Rating</th>
                <th>Change</th>
                <th>Move</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={`${p.at}-${i}`}>
                  <td>
                    {eloDateLabel(p.at)} <span className="mono">{eloTimeLabel(p.at)}</span>
                  </td>
                  <td className="mono">{p.rating}</td>
                  <td className="mono">
                    {p.change === null || p.change === undefined ? '—' : `${p.change > 0 ? '▲ +' : p.change < 0 ? '▼ ' : ''}${p.change}`}
                  </td>
                  <td>{p.direction === 'up' ? 'Gained ▲' : p.direction === 'down' ? 'Dropped ▼' : p.direction === 'flat' ? 'No change' : 'First sync'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {milestones.length > 0 && (
          <p className="small muted" style={{ margin: '6px 0 0' }}>
            Milestones crossed in this view:{' '}
            {milestones
              .map((m) => {
                const idx = points.findIndex((p) => p.at === m.at);
                return idx < 0 ? null : `${m.threshold} ${m.direction === 'up' ? '▲' : '▼'} (${eloDateLabel(m.at)})`;
              })
              .filter(Boolean)
              .join(', ') || 'none in this range'}
            .
          </p>
        )}
      </details>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small multiples: one mini trend line per area (R41)                 */
/* ------------------------------------------------------------------ */

export interface SmallMultipleSeries {
  dimension: Dimension;
  label: string;
  points: TrendPoint[];
}

export function SmallMultiples({ series, ariaLabel = 'Daily average self-rated quality per area, last 14 days' }: { series: SmallMultipleSeries[]; ariaLabel?: string }) {
  const W = 150;
  const H = 54;
  const padL = 6;
  const padR = 6;
  const padT = 8;
  const padB = 12;
  return (
    <div className="small-multiples" role="group" aria-label={ariaLabel}>
      {series.map((s) => {
        const n = s.points.length;
        const xAt = (i: number) => padL + (n <= 1 ? 0 : (i / (n - 1)) * (W - padL - padR));
        const yAt = (v: number) => padT + (1 - v / 5) * (H - padT - padB);
        const rated = s.points.map((p, i) => ({ i, p })).filter((x): x is { i: number; p: TrendPoint & { avg: number } } => x.p.avg !== null);
        const line = rated.map(({ i, p }) => `${xAt(i).toFixed(1)},${yAt(p.avg).toFixed(1)}`).join(' ');
        const lastRated = rated[rated.length - 1];
        const desc =
          rated.length === 0
            ? `${s.label}: not rated in the last ${n} days`
            : `${s.label}: rated on ${rated.length} ${rated.length === 1 ? 'day' : 'days'}, latest ${lastRated ? lastRated.p.avg.toFixed(1) : '—'} of 5`;
        return (
          <figure key={s.dimension} className="small-multiple">
            <figcaption>
              <span className="small-multiple-label">{s.label}</span>
              <span className="mono small muted">{lastRated ? lastRated.p.avg.toFixed(1) : '—'}</span>
            </figcaption>
            <div className="chart-box">
              <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={desc}>
                <line x1={padL} x2={W - padR} y1={yAt(5)} y2={yAt(5)} stroke="var(--chart-grid)" strokeWidth={1} />
                <line x1={padL} x2={W - padR} y1={yAt(1)} y2={yAt(1)} stroke="var(--chart-grid)" strokeWidth={1} strokeDasharray="2 4" />
                {rated.length > 1 && <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />}
                {rated.map(({ i, p }) => (
                  <circle key={p.date} cx={xAt(i)} cy={yAt(p.avg)} r={2.6} fill="var(--accent-2)">
                    <title>{`${p.date}: ${p.avg.toFixed(1)} of 5 (${p.count} ${p.count === 1 ? 'drill' : 'drills'})`}</title>
                  </circle>
                ))}
                <text x={padL} y={H - 1} fontSize={8.5} fill="var(--muted)">
                  {n > 0 ? s.points[0]!.date.slice(5) : ''}
                </text>
                <text x={W - padR} y={H - 1} textAnchor="end" fontSize={8.5} fill="var(--muted)">
                  {n > 0 ? s.points[n - 1]!.date.slice(5) : ''}
                </text>
              </svg>
            </div>
          </figure>
        );
      })}
    </div>
  );
}
