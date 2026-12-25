import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  SHORTCUT_DEFS,
  STORAGE_KEY,
  activeSeasonalEvent,
  dueRemindersToday,
  localDateKey,
  resolveShortcuts,
  shortcutForPressed,
} from '@sage-forge/core';
import { ForgeProvider, useForge } from './state/store';
import type { Go, View } from './types';
import { Banner, Button, ConfirmButton } from './shared/ui';
import { GuidedTour, tourForView } from './shared/tour';
import { playChime } from './shared/chime';
import {
  IconAbout,
  IconChevronRight,
  IconHelp,
  IconLab,
  IconLibrary,
  IconProgress,
  IconRanked,
  IconReplays,
  IconReview,
  IconSettings,
  IconToday,
  IconTracker,
  IconTrain,
  IconVideo,
  type IconProps,
} from './shared/icons';
import { clampText, downloadTextFile } from './shared/format';
import { applyTheme } from './shared/theme';
import { BrandMark } from './shared/brand';
import { Onboarding } from './features/Onboarding';
import { Today } from './features/Today';
import { MyGameplay } from './features/MyGameplay';
import { Train } from './features/Train';
import { Lab } from './features/Lab';
import { Ranked } from './features/Ranked';
import { Tracker } from './features/Tracker';
import { Review } from './features/Review';
import { Replays } from './features/Replays';
import { Progress } from './features/Progress';
import { Library } from './features/Library';
import { Help } from './features/Help';
import { Settings } from './features/Settings';
import { About } from './features/About';

interface NavItem {
  id: View;
  label: string;
  icon: ComponentType<IconProps>;
}

const NAV_GROUPS: { id: string; label: string; items: NavItem[] }[] = [
  {
    id: 'practice',
    label: 'Practice',
    items: [
      { id: 'today', label: 'Home', icon: IconToday },
      { id: 'mygameplay', label: 'My Gameplay', icon: IconVideo },
      { id: 'train', label: 'Train', icon: IconTrain },
      { id: 'lab', label: 'Lab', icon: IconLab },
    ],
  },
  {
    id: 'compete',
    label: 'Compete',
    items: [
      { id: 'ranked', label: 'Ranked', icon: IconRanked },
      { id: 'tracker', label: 'Tracker', icon: IconTracker },
    ],
  },
  {
    id: 'review',
    label: 'Review',
    items: [
      { id: 'review', label: 'Review', icon: IconReview },
      { id: 'replays', label: 'Replays', icon: IconReplays },
      { id: 'progress', label: 'Progress', icon: IconProgress },
    ],
  },
  {
    id: 'reference',
    label: 'Reference',
    items: [
      { id: 'library', label: 'Library', icon: IconLibrary },
      { id: 'help', label: 'Help', icon: IconHelp },
      { id: 'settings', label: 'Settings', icon: IconSettings },
    ],
  },
];

const NAV: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

/** Shown when stored data cannot be loaded safely. Never overwrites the stored value. */
function BlockedScreen({ error }: { error: string }) {
  const raw = (() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  })();

  return (
    <div className="gate">
      <div className="gate-card card" id="gate-main">
        <span className="eyebrow">Storage blocked</span>
        <h1 style={{ margin: '8px 0' }}>Forge can’t open your saved data safely</h1>
        <p style={{ color: 'var(--text-2)', marginBottom: 12 }}>{error}</p>
        <p className="small muted" style={{ marginBottom: 14 }}>
          Nothing has been changed or overwritten. Your saved data is probably from a newer version of Forge, or it was edited by hand. You can download the raw
          saved data as a file before doing anything else.
        </p>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <Button
            variant="primary"
            disabled={raw === null}
            onClick={() => {
              if (raw !== null) downloadTextFile('sage-forge-raw-storage.json', raw, 'text/plain');
            }}
          >
            Download raw saved data
          </Button>
          <ConfirmButton
            variant="ghost"
            size="md"
            confirmLabel="Click again to erase and reload"
            onConfirm={() => {
              try {
                window.localStorage.removeItem(STORAGE_KEY);
              } catch {
                /* nothing else we can do; reload will show the blocked screen again if removal failed */
              }
              window.location.reload();
            }}
          >
            Erase saved data and start fresh
          </ConfirmButton>
        </div>
      </div>
    </div>
  );
}

function Shell() {
  const { state, phase, loadError, bootWarning, saveFailed, markTourSeen } = useForge();
  const [view, setView] = useState<View>('today');
  const [pendingDrillId, setPendingDrillId] = useState<string | null>(null);
  /** Help section to scroll to after navigating to Help (e.g. 'help-data'). `seq` re-triggers repeats. */
  const [helpAnchor, setHelpAnchor] = useState<{ id: string; seq: number } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});
  const reduceMotion = state.settings.reduceMotion;
  const theme = state.settings.theme;
  const fontSize = state.settings.fontSize;
  const largeTargets = state.settings.largeTargets;
  const chimeOn = state.settings.chime;
  const eventThemes = state.settings.eventThemes;
  const shortcuts = useMemo(() => resolveShortcuts(state.settings.shortcuts), [state.settings.shortcuts]);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = reduceMotion ? 'true' : 'false';
  }, [reduceMotion]);

  useEffect(() => {
    document.documentElement.dataset.fontSize = fontSize;
  }, [fontSize]);

  useEffect(() => {
    document.documentElement.dataset.largeTargets = largeTargets ? 'true' : 'false';
  }, [largeTargets]);

  /* Optional chime when an unticked reminder's time passes while the app is open (R40). Never an OS notification. */
  const chimedRef = useRef(new Set<string>());
  useEffect(() => {
    if (!chimeOn) return undefined;
    const tick = () => {
      const now = new Date();
      const day = localDateKey(now);
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const due = dueRemindersToday(state.reminders, now).filter((r) => r.time <= hhmm && !chimedRef.current.has(`${day}:${r.id}`));
      if (due.length === 0) return;
      for (const r of due) chimedRef.current.add(`${day}:${r.id}`);
      playChime();
    };
    const timer = window.setInterval(tick, 30000);
    return () => window.clearInterval(timer);
  }, [chimeOn, state.reminders]);

  /* Colour theme: mirrored to <html data-theme> and the browser colour hints. */
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  /* Forge calendar theme: <html data-event> while an authored seasonal/holiday window is active. */
  useEffect(() => {
    const root = document.documentElement;
    if (!eventThemes) {
      delete root.dataset.event;
      return undefined;
    }
    const apply = () => {
      const event = activeSeasonalEvent(new Date());
      if (event) root.dataset.event = event.id;
      else delete root.dataset.event;
    };
    apply();
    const timer = window.setInterval(apply, 60000);
    return () => {
      window.clearInterval(timer);
      delete root.dataset.event;
    };
  }, [eventThemes]);

  const activeGroupId = NAV_GROUPS.find((group) => group.items.some((item) => item.id === view))?.id ?? null;
  /* Opening a view always reveals its group in the sidebar, even if the player folded it earlier. */
  useEffect(() => {
    if (!activeGroupId) return;
    setClosedGroups((prev) => (prev[activeGroupId] ? { ...prev, [activeGroupId]: false } : prev));
  }, [activeGroupId, view]);

  const go = useCallback<Go>((next, target) => {
    setView(next);
    setPendingDrillId(next === 'train' && target ? target : null);
    setHelpAnchor((prev) => (next === 'help' && target ? { id: target, seq: (prev?.seq ?? 0) + 1 } : null));
    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      /* jsdom / older webviews: ignore */
    }
  }, []);

  const tour = state.profile ? tourForView(view, state.toursSeen, state.sessions.length) : null;
  const tourOpen = tour !== null;

  /* Single-key shortcuts (R90) and the `?` cheat sheet (R99); ignored while typing or while a tour is open. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && sheetOpen) {
        setSheetOpen(false);
        return;
      }
      if (tourOpen) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      const def = shortcutForPressed(shortcuts, e.key);
      if (!def) return;
      if (def.view) {
        e.preventDefault();
        setSheetOpen(false);
        go(def.view as View);
      } else if (def.id === 'sheet') {
        e.preventDefault();
        setSheetOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcuts, go, sheetOpen, tourOpen]);

  if (phase === 'blocked') {
    return <BlockedScreen error={loadError ?? 'The saved data could not be read.'} />;
  }

  if (!state.profile) {
    return <Onboarding />;
  }

  const active = NAV.find((n) => n.id === view) ?? (view === 'about' ? { id: 'about', label: 'About', icon: IconAbout } : NAV[0]!);
  const tag = clampText(state.profile.tag, 18);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="Primary">
        <button type="button" className="brand" onClick={() => go('today')} title="SAGE FORGE — Home" aria-label="SAGE FORGE — Home">
          <BrandMark size={38} />
        </button>

        <nav className="nav" aria-label="Views">
          {NAV_GROUPS.map((group) => {
            const collapsed = closedGroups[group.id] === true;
            const itemsId = `nav-group-items-${group.id}`;
            return (
              <div key={group.id} className="nav-group" role="group" aria-labelledby={`nav-group-${group.id}`}>
                <button
                  type="button"
                  className="nav-group-toggle"
                  aria-expanded={!collapsed}
                  aria-controls={itemsId}
                  onClick={() => setClosedGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
                >
                  <span className="nav-group-label" id={`nav-group-${group.id}`}>
                    {group.label}
                  </span>
                  <IconChevronRight size={14} className="nav-group-chevron" />
                </button>
                {!collapsed && (
                  <div id={itemsId} className="nav-group-items">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const current = item.id === view;
                      return (
                        <button key={item.id} type="button" className="nav-item" aria-current={current ? 'page' : undefined} onClick={() => go(item.id)}>
                          <Icon size={18} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <div className="player-chip" title={`${tag} · ${state.profile.platform}`}>
            <span className="player-avatar" aria-hidden="true">
              {tag.slice(0, 1).toUpperCase()}
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="player-name">{tag}</div>
              <div className="small muted">
                {state.profile.platform}
                {state.profile.region ? ` · ${clampText(state.profile.region, 16)}` : ''}
              </div>
            </div>
          </div>
          <p className="small sidebar-note">
            Everything stays on this device. No account. Forge only goes online when you press a button — stats sync, legend refresh or a tracker lookup.
          </p>
          <button type="button" className="btn btn-quiet btn-sm sidebar-about" onClick={() => go('about')}>
            About this build
          </button>
        </div>
      </aside>

      <main className="main" id="main" tabIndex={-1}>
        <header className="topbar">
          <div className="row topbar-tools">
            <button type="button" className="btn btn-ghost btn-sm topbar-help" onClick={() => go('help')} title="Open Help — how the trainer works, guides and answers" aria-label="Open Help">
              <IconHelp size={16} />
              Help
            </button>
            <span className="pill">{tag}</span>
          </div>
        </header>

        <div className="main-inner">
          {view !== 'today' && <h1 className="sr-only">{active.label}</h1>}
          {saveFailed && (
            <div style={{ marginBottom: 14 }}>
              <Banner tone="danger">
                The last change could not be saved to this device’s storage. Export a backup from Settings before closing the app.
              </Banner>
            </div>
          )}
          {bootWarning && (
            <div style={{ marginBottom: 14 }}>
              <Banner tone="info">{bootWarning}</Banner>
            </div>
          )}

          {view === 'today' && <Today go={go} />}
          {view === 'mygameplay' && <MyGameplay go={go} />}
          {view === 'train' && <Train initialDrillId={pendingDrillId} go={go} />}
          {view === 'lab' && <Lab />}
          {view === 'ranked' && <Ranked go={go} />}
          {view === 'tracker' && <Tracker go={go} />}
          {view === 'review' && <Review go={go} />}
          {view === 'replays' && <Replays go={go} />}
          {view === 'progress' && <Progress go={go} />}
          {view === 'library' && <Library go={go} />}
          {view === 'help' && <Help go={go} anchor={helpAnchor} />}
          {view === 'settings' && <Settings go={go} />}
          {view === 'about' && <About go={go} />}
        </div>
      </main>

      {sheetOpen && (
        <div className="tour-backdrop" role="presentation" onClick={() => setSheetOpen(false)}>
          <div className="tour-card card shortcut-sheet" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <div>
                <span className="eyebrow">Keyboard</span>
                <h2 style={{ margin: '4px 0 0' }}>Shortcut sheet</h2>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSheetOpen(false)}>
                Close
              </Button>
            </div>
            <p className="small muted" style={{ marginBottom: 10 }}>
              Press a key when you are not typing in a field. Remap these in Settings → Keyboard.
            </p>
            <ul className="shortcut-list">
              {SHORTCUT_DEFS.map((def) => (
                <li key={def.id}>
                  <kbd>{shortcuts[def.id] ?? def.defaultKey}</kbd>
                  <span>{def.label}</span>
                </li>
              ))}
            </ul>
            <p className="small muted" style={{ marginTop: 10 }}>
              Press <kbd>Esc</kbd> to close this sheet.
            </p>
          </div>
        </div>
      )}

      {tour && <GuidedTour key={tour.id} tour={tour} onDone={() => markTourSeen(tour.id)} />}

      <nav className="tabbar" aria-label="Views">
        {NAV.map((item) => {
          const Icon = item.icon;
          const current = item.id === view;
          return (
            <button key={item.id} type="button" className="tab" aria-current={current ? 'page' : undefined} onClick={() => go(item.id)}>
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function App() {
  return (
    <ForgeProvider>
      <Shell />
    </ForgeProvider>
  );
}
