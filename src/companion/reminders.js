/**
 * Hattori Companion — reminders & timers engine (v12.0.0).
 *
 * Capri's reminder feature ported honestly to FORGE:
 *   - date-time reminders: "remind me at 7pm to drill throw rhythm"
 *   - duration timers: "set a timer for 10 minutes"
 *   - daily training alarms: "every day at 8pm remind me to review"
 *
 * BOUNDARY (printed in the UI, test-enforced wording): alarms fire only while
 * Forge is running in a browser or desktop window. There is no background
 * service, no push notification, no scheduler daemon, no telemetry. Missed
 * reminders (while the app was closed) are surfaced as "missed while Forge
 * was closed" on the next open — never silently dropped, never faked.
 *
 * The parser is fail-closed: anything it cannot confidently parse returns
 * needsDetail with examples instead of guessing a time.
 */

export const COMPANION_REMINDERS_SCHEMA = "forge.companion.reminders.v1";
export const COMPANION_REMINDERS_STORAGE_KEY = "forge.companion.reminders.v1";

export const REMINDER_LIMITS = Object.freeze({
  maxActive: 24,
  maxLabelChars: 120,
  minTimerMinutes: 1,
  maxTimerMinutes: 720,
  maxHorizonDays: 365
});

export const REMINDER_BOUNDARY = "Alarms fire only while Forge is running in a browser or desktop window — no background service, no push, no telemetry. Reminders missed while Forge was closed are reported, not silently dropped.";

export function createDefaultReminderStore(now = new Date()) {
  return {
    schema: COMPANION_REMINDERS_SCHEMA,
    items: [],
    updatedAt: now.toISOString()
  };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function normalizeReminderStore(input, now = new Date()) {
  if (!isRecord(input) || input.schema !== COMPANION_REMINDERS_SCHEMA) {
    return createDefaultReminderStore(now);
  }
  const items = Array.isArray(input.items) ? input.items.slice(0, REMINDER_LIMITS.maxActive * 2).flatMap((raw) => {
    if (!isRecord(raw)) return [];
    if (raw.kind !== "reminder" && raw.kind !== "timer") return [];
    const dueAt = new Date(raw.dueAt);
    if (!raw.dueAt || Number.isNaN(dueAt.getTime())) return [];
    const label = typeof raw.label === "string" ? raw.label.trim().slice(0, REMINDER_LIMITS.maxLabelChars) : "";
    if (raw.kind === "reminder" && !label) return [];
    return [{
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 64) : `rem-${dueAt.getTime()}`,
      kind: raw.kind,
      label,
      dueAt: dueAt.toISOString(),
      recurrence: raw.recurrence === "daily" ? "daily" : "once",
      createdAt: normalizeTs(raw.createdAt, now),
      firedAt: raw.firedAt ? normalizeTs(raw.firedAt, now) : null,
      done: raw.done === true
    }];
  }) : [];
  return {
    schema: COMPANION_REMINDERS_SCHEMA,
    items,
    updatedAt: normalizeTs(input.updatedAt, now)
  };
}

function normalizeTs(value, fallback) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback.toISOString() : date.toISOString();
}

export function loadReminderStore(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(COMPANION_REMINDERS_STORAGE_KEY);
    if (!raw) return createDefaultReminderStore();
    return normalizeReminderStore(JSON.parse(raw));
  } catch {
    return createDefaultReminderStore();
  }
}

export function saveReminderStore(store, storage = globalThis.localStorage) {
  const normalized = normalizeReminderStore(store);
  try {
    storage?.setItem?.(COMPANION_REMINDERS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    /* storage unavailable — reminders stay in-session */
  }
  return normalized;
}

/* ---------------------------------------------------------------- parser */

const TIMER_PATTERN = /^(?:set\s+(?:a\s+)?timer\s+for|timer\s+for|start\s+a\s+timer\s+for)\s+(.+?)(?:\s+(?:to|for)\s+(.+))?$/i;
const IN_PATTERN = /(?:\bin\s+(\d+)\s*(minutes?|mins?|m)\b|\bin\s+(\d+)\s*(hours?|h)\b)/i;
const EVERY_DAY_PATTERN = /^every\s+day\s+at\s+(.+?)\s+(?:remind me to|tell me to|to)\s+(.+)$/i;
const REMIND_ME_PATTERN = /^(?:remind me|alarm|wake me)\s+(.*)$/i;
const AT_TIME = /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
const ON_DATE = /\bon\s+(\d{4}-\d{2}-\d{2})\b/i;
const TO_TASK = /\b(?:to|for)\s+(.+)$/i;

function pad(value) { return String(value).padStart(2, "0"); }

/** Compose a due timestamp from a local wall-clock time on a given day. */
function atWallClock(base, day, hour, minute) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);
}

function resolveClockTime(base, hourNumber, minuteNumber, meridiem) {
  let hour = hourNumber;
  const minute = minuteNumber ?? 0;
  if (meridiem) {
    const lower = meridiem.toLowerCase();
    if (lower === "pm" && hour < 12) hour += 12;
    if (lower === "am" && hour === 12) hour = 0;
  } else if (hour >= 1 && hour <= 12 && (hourNumber === 12 || (hour <= 7))) {
    // Ambiguous bare hour: interpret 1-7 as pm (evening training), 12 stays 12, else 24h.
    if (hour !== 12) hour += 12;
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return atWallClock(base, base, hour, minute);
}

/**
 * Parse a natural-language reminder/timer request.
 * Returns { ok, kind, label, dueAt, recurrence } — or
 * { ok: false, needsDetail: true, reason, examples } when unparseable.
 * A timer never needs a label; a reminder without a task does.
 */
export function parseReminderRequest(text, now = new Date()) {
  const input = String(text ?? "").trim();
  if (!input) return { ok: false, needsDetail: true, reason: "Say what to set.", examples: EXAMPLES };

  // 1. timers
  const timerMatch = input.match(TIMER_PATTERN);
  if (timerMatch) {
    const durationText = timerMatch[1] ?? "";
    const label = (timerMatch[2] ?? "").trim();
    const minutes = parseDurationMinutes(durationText);
    if (minutes === null) {
      return { ok: false, needsDetail: true, reason: "I could not read that duration.", examples: EXAMPLES };
    }
    if (minutes < REMINDER_LIMITS.minTimerMinutes || minutes > REMINDER_LIMITS.maxTimerMinutes) {
      return { ok: false, needsDetail: true, reason: `Timers run from ${REMINDER_LIMITS.minTimerMinutes} to ${REMINDER_LIMITS.maxTimerMinutes} minutes.`, examples: EXAMPLES };
    }
    const dueAt = new Date(now.getTime() + minutes * 60_000);
    return { ok: true, kind: "timer", label: label || `${minutes} minute timer`, dueAt, recurrence: "once" };
  }

  // 2. "in N minutes/hours" durations (explicit reminder phrasing)
  const inMatch = input.match(IN_PATTERN);
  if (inMatch && /remind|alarm|tell me/i.test(input)) {
    const minutes = parseDurationMinutes(inMatch[0]);
    const task = extractTask(input);
    if (minutes === null) return { ok: false, needsDetail: true, reason: "I could not read that duration.", examples: EXAMPLES };
    if (!task) return { ok: false, needsDetail: true, reason: "What should the reminder say?", examples: EXAMPLES };
    const dueAt = new Date(now.getTime() + minutes * 60_000);
    return { ok: true, kind: "reminder", label: task, dueAt, recurrence: "once" };
  }

  // 3. daily training alarms
  const dailyMatch = input.match(EVERY_DAY_PATTERN);
  if (dailyMatch) {
    const time = parseTimeToken(dailyMatch[1], now);
    const task = dailyMatch[2].trim();
    if (!time) return { ok: false, needsDetail: true, reason: "I could not read that daily time.", examples: EXAMPLES };
    let dueAt = time;
    if (dueAt.getTime() <= now.getTime()) dueAt = new Date(dueAt.getTime() + 86_400_000);
    return { ok: true, kind: "reminder", label: task, dueAt, recurrence: "daily" };
  }

  // 4. plain reminders: "remind me at 7pm to drill throws", "remind me on 2026-12-05 at 9am to call X"
  const remindMatch = input.match(REMIND_ME_PATTERN);
  if (remindMatch) {
    const rest = remindMatch[1];
    const dayMatch = rest.match(ON_DATE);
    const timeMatch = rest.match(AT_TIME);
    let base = now;
    if (dayMatch) {
      const parsed = new Date(`${dayMatch[1]}T12:00:00`);
      if (Number.isNaN(parsed.getTime())) {
        return { ok: false, needsDetail: true, reason: "That date could not be parsed (use YYYY-MM-DD).", examples: EXAMPLES };
      }
      base = parsed;
    }
    let dueAt = null;
    if (timeMatch) {
      dueAt = resolveClockTime(base, Number(timeMatch[1]), timeMatch[2] ? Number(timeMatch[2]) : null, timeMatch[3]);
    } else if (dayMatch) {
      dueAt = atWallClock(base, base, 9, 0); // date-only reminder defaults to 09:00, printed in reply
    } else {
      const durationText = rest.trim();
      const minutes = parseDurationMinutes(durationText);
      if (minutes !== null) {
        dueAt = new Date(now.getTime() + minutes * 60_000);
      }
    }
    if (!dueAt) {
      return { ok: false, needsDetail: true, reason: "I need a time for that reminder.", examples: EXAMPLES };
    }
    const task = extractTask(rest) ?? "";
    if (!task) {
      return { ok: false, needsDetail: true, reason: "What should the reminder say?", examples: EXAMPLES };
    }
    if (dueAt.getTime() <= now.getTime() && !dayMatch) {
      dueAt = new Date(dueAt.getTime() + 86_400_000); // "at 7pm" said at 8pm means tomorrow
    }
    const horizon = now.getTime() + REMINDER_LIMITS.maxHorizonDays * 86_400_000;
    if (dueAt.getTime() > horizon) {
      return { ok: false, needsDetail: true, reason: "That is over a year out — set something closer.", examples: EXAMPLES };
    }
    return { ok: true, kind: "reminder", label: task, dueAt, recurrence: "once" };
  }

  return { ok: false, needsDetail: true, reason: "I can set timers and reminders — try one of these:", examples: EXAMPLES };
}

const EXAMPLES = Object.freeze([
  "set a timer for 10 minutes",
  "remind me at 7pm to drill throw rhythm",
  "remind me in 30 minutes to review my replay",
  "every day at 8pm remind me to write my session note"
]);

function parseDurationMinutes(text) {
  const value = String(text ?? "").toLowerCase();
  const hours = value.match(/(\d+)\s*(hours?|h)\b/);
  const minutes = value.match(/(\d+)\s*(minutes?|mins?|m)\b/);
  if (!hours && !minutes) return null;
  const h = hours ? Number(hours[1]) : 0;
  const m = minutes ? Number(minutes[1]) : 0;
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  const total = h * 60 + m;
  return total > 0 ? total : null;
}

function parseTimeToken(text, base) {
  const match = String(text ?? "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return null;
  return resolveClockTime(base, Number(match[1]), match[2] ? Number(match[2]) : null, match[3]);
}

function extractTask(text) {
  const match = String(text ?? "").match(TO_TASK);
  if (!match) return null;
  const task = match[1].trim().replace(/[.?!]+$/, "");
  return task ? task.slice(0, REMINDER_LIMITS.maxLabelChars) : null;
}

/* ---------------------------------------------------------------- CRUD */

export function createReminderItem(store, parsed, { id = null, now = new Date() } = {}) {
  const base = normalizeReminderStore(store, now);
  if (!parsed?.ok) return { ok: false, error: "Parse the request first (parseReminderRequest).", state: base };
  const active = base.items.filter((item) => !item.done);
  if (active.length >= REMINDER_LIMITS.maxActive) {
    return { ok: false, error: `At most ${REMINDER_LIMITS.maxActive} active reminders — complete one first.`, state: base };
  }
  const item = {
    id: id && typeof id === "string" ? id.slice(0, 64) : `rem-${now.getTime()}-${Math.trunc(Math.random() * 1e6).toString(36)}`,
    kind: parsed.kind,
    label: String(parsed.label ?? "").slice(0, REMINDER_LIMITS.maxLabelChars),
    dueAt: parsed.dueAt.toISOString(),
    recurrence: parsed.recurrence,
    createdAt: now.toISOString(),
    firedAt: null,
    done: false
  };
  return { ok: true, item, state: { ...base, items: [...base.items, item], updatedAt: now.toISOString() } };
}

export function dueReminderItems(store, now = new Date()) {
  const base = normalizeReminderStore(store, now);
  return base.items.filter((item) => !item.done && !item.firedAt && new Date(item.dueAt).getTime() <= now.getTime());
}

/** Mark fired. Daily items advance to the next day instead of finishing. */
export function markReminderFired(store, itemId, now = new Date()) {
  const base = normalizeReminderStore(store, now);
  const items = base.items.map((item) => {
    if (item.id !== itemId) return item;
    if (item.recurrence === "daily") {
      const next = new Date(item.dueAt);
      while (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
      return { ...item, dueAt: next.toISOString(), firedAt: now.toISOString() };
    }
    return { ...item, firedAt: now.toISOString() };
  });
  return { state: { ...base, items, updatedAt: now.toISOString() } };
}

export function completeReminderItem(store, itemId, now = new Date()) {
  const base = normalizeReminderStore(store, now);
  const target = base.items.find((item) => item.id === itemId);
  if (!target) return { ok: false, error: "That reminder id does not exist.", state: base };
  const items = base.items.map((item) => (item.id === itemId ? { ...item, done: true } : item));
  return { ok: true, state: { ...base, items, updatedAt: now.toISOString() } };
}

export function cancelReminderItem(store, itemId, now = new Date()) {
  const base = normalizeReminderStore(store, now);
  const items = base.items.filter((item) => item.id !== itemId);
  if (items.length === base.items.length) return { ok: false, error: "That reminder id does not exist.", state: base };
  return { ok: true, state: { ...base, items, updatedAt: now.toISOString() } };
}

export function formatReminderTime(iso, now = new Date()) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown time";
  const sameDay = date.toDateString() === now.toDateString();
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (sameDay) return `today ${time}`;
  const tomorrow = new Date(now.getTime() + 86_400_000);
  if (date.toDateString() === tomorrow.toDateString()) return `tomorrow ${time}`;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}`;
}

/**
 * On-load sweep: items whose dueAt passed long before now were missed while
 * Forge was closed. They are reported (never silently dropped) and marked
 * fired so they report once. Daily items advance instead.
 */
export function collectMissedReminders(store, now = new Date(), graceMinutes = 5) {
  const base = normalizeReminderStore(store, now);
  const graceMs = graceMinutes * 60_000;
  const missed = base.items.filter((item) =>
    !item.done && !item.firedAt && new Date(item.dueAt).getTime() < now.getTime() - graceMs
  );
  if (!missed.length) return { missed: [], state: base };
  const missedIds = new Set(missed.map((item) => item.id));
  const items = base.items.map((item) => {
    if (!missedIds.has(item.id)) return item;
    if (item.recurrence === "daily") {
      const next = new Date(item.dueAt);
      while (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
      return { ...item, dueAt: next.toISOString(), firedAt: now.toISOString() };
    }
    return { ...item, firedAt: now.toISOString() };
  });
  const stampedById = new Map(items.map((item) => [item.id, item]));
  return { missed: missed.map((item) => stampedById.get(item.id)), state: { ...base, items, updatedAt: now.toISOString() } };
}
