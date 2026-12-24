import { daysBetweenKeys, localDateKey } from '@sage-forge/core';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "45m", "1h", "1h 05m". */
export function formatMinutes(total: number): string {
  const mins = Math.max(0, Math.round(Number.isFinite(total) ? total : 0));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatPercent(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return '—';
  return `${Math.round(rate * 100)}%`;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  const word = Math.abs(count) === 1 ? singular : (plural ?? `${singular}s`);
  return `${count} ${word}`;
}

/** "512 B", "1.4 KB", "2.1 MB" (1024-based; one decimal below 10). */
export function formatBytes(bytes: number): string {
  const n = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (n < 1024) return `${Math.round(n)} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function parts(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number);
  return [y ?? 1970, m ?? 1, d ?? 1];
}

/** "2026-12-24" → "24 Dec" (with the year when it differs from `now`). */
export function dateKeyLabel(key: string, now?: Date): string {
  const [y, m, d] = parts(key);
  const base = `${d} ${MONTHS[m - 1] ?? ''}`.trim();
  if (now && y !== now.getFullYear()) return `${base} ${y}`;
  return base;
}

/** "2026-12-24" → "Wed 24 Dec". */
export function dateKeyWithWeekday(key: string): string {
  const [y, m, d] = parts(key);
  const date = new Date(y, m - 1, d, 12);
  return `${WEEKDAYS[date.getDay()]} ${d} ${MONTHS[m - 1]}`;
}

/** "Today", "Yesterday", "3 days ago", or "24 Nov". */
export function relativeDay(iso: string, now: Date): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const key = localDateKey(date);
  const todayKey = localDateKey(now);
  const diff = daysBetweenKeys(key, todayKey);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff > 1 && diff <= 6) return `${diff} days ago`;
  return dateKeyLabel(key, now);
}

/** "24 Dec, 18:05" in local time. */
export function shortDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${MONTHS[date.getMonth()]}, ${hh}:${mm}`;
}

/** "mm:ss" (or "h:mm:ss" past an hour). */
export function formatTimer(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function clampText(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

const QUALITY_LABELS = ['Rough', 'Shaky', 'Solid', 'Strong', 'Sharp'] as const;

export function qualityLabel(quality: number): string {
  const index = Math.min(5, Math.max(1, Math.round(quality))) - 1;
  return QUALITY_LABELS[index]!;
}

/** Which 7-day buckets to show in the strip: the last `count` day keys, oldest first. */
export function lastNDayKeys(now: Date, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
    keys.push(localDateKey(d));
  }
  return keys;
}

/** "Wed" for a date key. */
export function weekdayShort(key: string): string {
  const [y, m, d] = parts(key);
  return WEEKDAYS[new Date(y, m - 1, d, 12).getDay()] ?? '';
}

export function initials(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0]![0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]![0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** Save any Blob (image, CSV, JSON …) as a download on this device. */
export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(fileName: string, text: string, mime = 'application/json'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
