import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type DragEvent, type ReactNode } from 'react';
import { IconAlert, IconCheck, IconChevronRight, IconUpload } from './icons';
import { qualityLabel } from './format';

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

export function Card(props: {
  eyebrow?: string;
  title?: string;
  action?: ReactNode;
  hero?: boolean;
  className?: string;
  children?: ReactNode;
  ariaLabel?: string;
}) {
  const { eyebrow, title, action, hero = false, className = '', children, ariaLabel } = props;
  const hasHead = Boolean(eyebrow || title || action);
  return (
    <section className={`card ${hero ? 'card-hero' : ''} ${className}`} aria-label={ariaLabel ?? (typeof title === 'string' ? title : undefined)}>
      {hasHead && (
        <div className="card-head">
          <div className="card-title">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            {title && <h2>{title}</h2>}
          </div>
          {action && <div className="row">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* FoldCard / FoldGroup — collapsible secondary sections               */
/* ------------------------------------------------------------------ */

function FoldHead(props: { eyebrow?: string; title: string; summary?: string; open: boolean; bodyId: string; onToggle: () => void; large?: boolean }) {
  const { eyebrow, title, summary, open, bodyId, onToggle, large = false } = props;
  return (
    <>
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2 className={large ? 'fold-heading fold-heading-lg' : 'fold-heading'}>
        <button type="button" className="fold-toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className="fold-chevron" aria-hidden="true">
            <IconChevronRight size={large ? 18 : 16} />
          </span>
          <span>{title}</span>
        </button>
      </h2>
      {!open && summary && <span className="fold-summary small muted">{summary}</span>}
    </>
  );
}

/**
 * A card whose body is hidden until the player opens it. Use it for secondary
 * detail so a page opens compact; the heading (eyebrow, title, summary) stays
 * visible and the body is not rendered while closed.
 */
export function FoldCard(props: {
  eyebrow?: string;
  title: string;
  summary?: string;
  action?: ReactNode;
  className?: string;
  defaultOpen?: boolean;
  id?: string;
  ariaLabel?: string;
  children?: ReactNode;
}) {
  const { eyebrow, title, summary, action, className = '', defaultOpen = false, id, ariaLabel, children } = props;
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section id={id} className={`card fold-card ${open ? 'is-open' : ''} ${className}`} aria-label={ariaLabel ?? title}>
      <div className="card-head fold-head">
        <div className="card-title">
          <FoldHead eyebrow={eyebrow} title={title} summary={summary} open={open} bodyId={bodyId} onToggle={() => setOpen((v) => !v)} />
        </div>
        {action && <div className="row">{action}</div>}
      </div>
      {open && (
        <div id={bodyId} className="fold-body">
          {children}
        </div>
      )}
    </section>
  );
}

/** A collapsible subsection that holds its own grid of cards (span-12 in the parent grid). */
export function FoldGroup(props: {
  eyebrow?: string;
  title: string;
  summary?: string;
  action?: ReactNode;
  className?: string;
  defaultOpen?: boolean;
  id?: string;
  children?: ReactNode;
}) {
  const { eyebrow, title, summary, action, className = '', defaultOpen = false, id, children } = props;
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section id={id} className={`fold-group span-12 ${open ? 'is-open' : ''} ${className}`} aria-label={title}>
      <div className="fold-group-head">
        <div className="card-title">
          <FoldHead eyebrow={eyebrow} title={title} summary={summary} open={open} bodyId={bodyId} onToggle={() => setOpen((v) => !v)} large />
        </div>
        {action && <div className="row">{action}</div>}
      </div>
      {open && (
        <div id={bodyId} className="bento fold-group-body">
          {children}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'default' | 'primary' | 'ghost' | 'quiet' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

export function buttonClass(variant: ButtonVariant = 'default', size: ButtonSize = 'md', extra = ''): string {
  const classes = ['btn'];
  if (variant !== 'default') classes.push(`btn-${variant}`);
  if (size !== 'md') classes.push(`btn-${size}`);
  if (extra) classes.push(extra);
  return classes.join(' ');
}

export function Button(
  props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; block?: boolean },
) {
  const { variant = 'default', size = 'md', block = false, className = '', type = 'button', ...rest } = props;
  return <button type={type} className={buttonClass(variant, size, `${block ? 'btn-block' : ''} ${className}`.trim())} {...rest} />;
}

/**
 * Two-step destructive button: first click arms it (label changes), second click runs the action.
 * Disarms automatically after a few seconds.
 */
export function ConfirmButton(props: {
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  className?: string;
}) {
  const { children, confirmLabel, onConfirm, variant = 'danger', size = 'sm', disabled, className = '' } = props;
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return undefined;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      className={buttonClass(armed ? 'danger' : variant, size, className)}
      disabled={disabled}
      data-armed={armed}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Small display pieces                                                */
/* ------------------------------------------------------------------ */

type PillTone = 'default' | 'accent' | 'good' | 'danger' | 'info';

export function Pill({ tone = 'default', children, title, className }: { tone?: PillTone; children: ReactNode; title?: string; className?: string }) {
  return (
    <span className={`pill ${tone === 'default' ? '' : `pill-${tone}`}${className ? ` ${className}` : ''}`} title={title}>
      {children}
    </span>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
      {hint && <span className="stat-label">{hint}</span>}
    </div>
  );
}

export function Banner({ tone = 'accent', children }: { tone?: 'accent' | 'danger' | 'info'; children: ReactNode }) {
  return (
    <div className={`banner ${tone === 'danger' ? 'banner-danger' : tone === 'info' ? 'banner-info' : ''}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <IconAlert size={17} />
      <div className="grow">{children}</div>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
      {action}
    </div>
  );
}

export function Field(props: { label: string; htmlFor: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  const { label, htmlFor, hint, error, children, className = '' } = props;
  return (
    <div className={`field ${className}`}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && !error && <div className="hint">{hint}</div>}
      {error && (
        <div className="error-text" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

export function ProgressMeter({ value, max, good = false, label }: { value: number; max: number; good?: boolean; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <span className={good ? 'meter-good' : ''} style={{ width: `${pct}%`, background: good ? undefined : undefined }} />
    </div>
  );
}

/** 1–5 self-rating control. */
export function QualityPicker({ value, onChange, name }: { value: number | null; onChange: (value: number) => void; name: string }) {
  return (
    <div className="quality" role="group" aria-label={`${name} quality rating, 1 to 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-pressed={value === n} onClick={() => onChange(n)} title={qualityLabel(n)}>
          {n}
        </button>
      ))}
      <span className="small muted" style={{ alignSelf: 'center', marginLeft: 4 }}>
        {value === null ? 'Rate 1–5' : qualityLabel(value)}
      </span>
    </div>
  );
}

/** Radio-style option card. */
export function OptionButton(props: { pressed: boolean; onClick: () => void; title: string; sub?: ReactNode; disabled?: boolean; media?: ReactNode }) {
  const { pressed, onClick, title, sub, disabled, media } = props;
  return (
    <button type="button" className={`option ${media ? 'has-media' : ''}`} aria-pressed={pressed} onClick={onClick} disabled={disabled}>
      {media && <span className="option-media">{media}</span>}
      <span className="option-text">
        <span>{title}</span>
        {sub && <small>{sub}</small>}
      </span>
    </button>
  );
}

/** Inline success tick used in lists. */
export function DoneMark({ done }: { done: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={{
        flex: 'none',
        width: 26,
        height: 26,
        marginTop: 1,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        border: `1px solid ${done ? 'var(--good-line)' : 'var(--line-strong)'}`,
        background: done ? 'var(--good-soft)' : 'transparent',
        color: done ? 'var(--good)' : 'var(--faint)',
      }}
    >
      <IconCheck size={15} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* File picker                                                         */
/* ------------------------------------------------------------------ */

/**
 * Styled file picker: one real button that opens the hidden native input, plus
 * drag-and-drop onto the same surface. The input keeps its id so a Field label
 * still points at it. Callers only ever receive the chosen File objects.
 */
export function FileDrop(props: {
  id: string;
  title: string;
  hint?: string;
  accept?: string;
  multiple?: boolean;
  cta?: string;
  className?: string;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const { id, title, hint, accept, multiple = false, cta = multiple ? 'Choose files' : 'Choose file', className = '', disabled = false, onFiles } = props;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [over, setOver] = useState(false);

  const open = () => {
    if (!disabled) inputRef.current?.click();
  };
  const deliver = (list: FileList | null | undefined) => {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    onFiles(multiple ? files : files.slice(0, 1));
  };
  const carriesFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');

  return (
    <div
      className={`file-drop${over ? ' is-over' : ''}${disabled ? ' is-disabled' : ''}${className ? ` ${className}` : ''}`}
      onDragOver={(e) => {
        if (disabled || !carriesFiles(e)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        if (disabled) return;
        e.preventDefault();
        setOver(false);
        deliver(e.dataTransfer?.files);
      }}
    >
      <input
        ref={inputRef}
        id={id}
        className="visually-hidden"
        type="file"
        tabIndex={-1}
        accept={accept}
        multiple={multiple}
        aria-hidden="true"
        disabled={disabled}
        onChange={(e) => {
          deliver(e.target.files);
          e.target.value = '';
        }}
      />
      <button type="button" className="file-drop-target" onClick={open} disabled={disabled}>
        <span className="file-drop-icon" aria-hidden="true">
          <IconUpload size={19} />
        </span>
        <span className="file-drop-text">
          <strong>{title}</strong>
          {hint && <span className="small muted">{hint}</span>}
        </span>
        <span className="file-drop-cta" aria-hidden="true">
          {cta}
        </span>
      </button>
    </div>
  );
}
