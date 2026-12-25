import { APP_VERSION } from './types';

/* ------------------------------------------------------------------ */
/* "What's new" card after an update (R92)                             */
/* ------------------------------------------------------------------ */

export interface WhatsNew {
  version: string;
  items: string[];
}

/**
 * Short, plain-language notes for the version that introduced them. The Home
 * card shows the newest entry until the player dismisses it; the full list
 * stays in Help → Changelog on this page of the repository.
 */
export const WHATS_NEW: readonly WhatsNew[] = [
  {
    version: '3.0.0-remake.20',
    items: [
      'Pages open calmer: the repeated page-title header is gone, sidebar groups fold like subsections, and secondary cards on Home, Train, Lab, Ranked, Tracker, Review, Replays, Progress, Library, My Gameplay, About and Help start collapsed so each view shows its main task first.',
      'Forge calendar: seasonal and holiday windows (New Year, Valentine’s Day, spring, summer, autumn, Halloween, winter) shift the accent colour for the dark themes, and Home shows the current window with a small practice prompt. Paper and Contrast keep their own palette, and the windows are not a game schedule.',
      'Settings → Appearance has a “Calendar event themes” switch (on by default). Older saved data loads unchanged: the new setting quietly takes its default.',
    ],
  },
  {
    version: '3.0.0-remake.19',
    items: [
      'A refreshed look: darker Midnight surfaces, grouped sidebar navigation with labels, larger page titles, a new shield-and-diamond emblem and a wireframe lattice on the Home hero — all within the five existing themes.',
      'The Lab has been reorganised into a card grid: the arena disclaimer moved into a short note under the arena, and the file inspector was rebuilt with a drop-or-browse panel and a structured result card.',
      'Every file picker in the app is now a styled drop-or-browse control instead of a native file input; refused files show a red “Refused” result. The legend roster uses the bundled official portraits and weapon icons.',
    ],
  },
  {
    version: '3.0.0-remake.18',
    items: [
      'My Gameplay is here: import a local video, Forge checks its bytes and header first, then plays it with the built-in player — nothing is uploaded or copied into Forge storage.',
      'Saved clips keep only the base name and the properties verified from the file header (format, size, duration, dimensions, codec and frame rate where stated). After a reload, choose the same file again to play it.',
      'Frame sampling, event detection, analysis and coaching are not in this release; the view says so plainly.',
    ],
  },
  {
    version: '3.0.0-remake.17',
    items: [
      'A new architecture for gameplay analysis, YouTube study, pro study and evidence-based coaching: ADRs 0012–0016 replace the old blanket exclusions with capability-specific rules (see docs/AI_PLATFORM.md).',
      'Nothing changes in the app yet: no recording is analysed, no video is uploaded, and Forge still only goes online when you press a button.',
      'Analysis values will be labelled as verified data, visual estimate, AI interpretation or unknown, with confidence and limits shown where the result appears.',
    ],
  },
  {
    version: '3.0.0-remake.16',
    items: [
      'Library: a community guide directory — 62 public guides, videos, wikis, threads and tournament pages as links only, with creator, level, topics, patch-fragility and the date each link was last checked.',
      'Directory links open in a new tab only when you press them; Forge does not host, embed or verify them and fetches nothing on its own.',
      '“Search everything” in the Library now finds directory links alongside articles, practice guides and file types.',
    ],
  },
  {
    version: '3.0.0-remake.15',
    items: [
      'Train: drill variants, rotation mode, session templates, bot-gate pass dates and a synthesised timer chime you can switch on.',
      'Ranked: a pre-ranked checklist, a stopping-rule warning while a session is open, opponent tags, season archives and a crew / scrim log.',
      'Replays: marker ranges that loop in the viewer, suggested tag chips, compare with the previous review, a shortcut sheet and a review streak.',
      'Plan: pin a drill to a day, rotate Mon/Wed/Fri, skip or move a block, mark rest days and link reminders to a drill.',
      'Home and Progress: weekly digest, milestones, rest-week summary, week comparison and small-multiple area trends.',
      'Settings: font size, high-contrast theme, plain-language mode, larger phone targets, shortcut remapping, an export-everything button and a data repair log.',
    ],
  },
  {
    version: '3.0.0-remake.14',
    items: ['Tracker comparisons, goals, event debriefs, the weekly calendar and reminders, four themes and the replay viewer.'],
  },
];

/** The entry to show after an update, or null once it was dismissed. */
export function whatsNewFor(seenVersion: string | null): WhatsNew | null {
  const latest = WHATS_NEW[0];
  if (!latest || latest.version !== APP_VERSION) return null;
  return seenVersion === latest.version ? null : latest;
}

/* ------------------------------------------------------------------ */
/* Keyboard shortcuts (R90, R99)                                       */
/* ------------------------------------------------------------------ */

export interface ShortcutDef {
  id: string;
  label: string;
  /** Single key pressed without modifiers, e.g. "?" or "2". */
  defaultKey: string;
  /** View this shortcut opens, when it is a navigation shortcut. */
  view?: string;
}

export const SHORTCUT_DEFS: readonly ShortcutDef[] = [
  { id: 'sheet', label: 'Open or close the shortcut sheet', defaultKey: '?' },
  { id: 'home', label: 'Go to Home', defaultKey: '1', view: 'today' },
  { id: 'train', label: 'Go to Train', defaultKey: '2', view: 'train' },
  { id: 'lab', label: 'Go to Lab', defaultKey: '3', view: 'lab' },
  { id: 'ranked', label: 'Go to Ranked', defaultKey: '4', view: 'ranked' },
  { id: 'tracker', label: 'Go to Tracker', defaultKey: '5', view: 'tracker' },
  { id: 'review', label: 'Go to Review', defaultKey: '6', view: 'review' },
  { id: 'replays', label: 'Go to Replays', defaultKey: '7', view: 'replays' },
  { id: 'mygameplay', label: 'Go to My Gameplay', defaultKey: 'm', view: 'mygameplay' },
  { id: 'progress', label: 'Go to Progress', defaultKey: '8', view: 'progress' },
  { id: 'library', label: 'Go to Library', defaultKey: '9', view: 'library' },
  { id: 'help', label: 'Go to Help', defaultKey: 'h', view: 'help' },
  { id: 'settings', label: 'Go to Settings', defaultKey: 's', view: 'settings' },
];

/** Saved overrides when valid, defaults otherwise; a duplicate key keeps the earlier shortcut. */
export function resolveShortcuts(overrides: Readonly<Record<string, string>>): Record<string, string> {
  const out: Record<string, string> = {};
  const used = new Set<string>();
  for (const def of SHORTCUT_DEFS) {
    const candidate = overrides[def.id];
    const key = typeof candidate === 'string' && /^[a-z0-9?]$/i.test(candidate) && !used.has(candidate.toLowerCase()) ? candidate : def.defaultKey;
    if (used.has(key.toLowerCase())) {
      out[def.id] = def.defaultKey;
      used.add(def.defaultKey.toLowerCase());
    } else {
      out[def.id] = key;
      used.add(key.toLowerCase());
    }
  }
  return out;
}

/** Which shortcut id a pressed key triggers, if any. */
export function shortcutForPressed(resolved: Readonly<Record<string, string>>, pressed: string): ShortcutDef | null {
  const key = pressed.toLowerCase();
  for (const def of SHORTCUT_DEFS) {
    if ((resolved[def.id] ?? def.defaultKey).toLowerCase() === key) return def;
  }
  return null;
}
