import { useState } from 'react';
import type { View } from '../types';
import { Button } from './ui';

export interface TourStep {
  title: string;
  body: string;
}

export interface TourDef {
  id: string;
  label: string;
  steps: TourStep[];
}

/**
 * Short first-visit tours (R96) and the first-three-sessions walkthrough (R10).
 * Each tour is shown once per device; dismissal is stored in state.toursSeen.
 */
export const TOURS: Record<Exclude<View, 'about'>, TourDef> = {
  today: {
    id: 'today',
    label: 'Home',
    steps: [
      { title: 'Your day at a glance', body: 'Home shows today’s plan, reminders and the next useful step. Everything here comes from what you logged on this device.' },
      { title: 'Plan for today', body: 'The plan picks drills from your focus area. Tick a drill off on the plan itself, or open it in Train to run the timer.' },
      { title: 'What’s next', body: 'Cards further down point to review, ranked and progress. Nothing is sent anywhere; the numbers are yours alone.' },
    ],
  },
  train: {
    id: 'train',
    label: 'Train',
    steps: [
      { title: 'Pick a drill', body: 'Drills are grouped by skill area and tier. Each one lists its steps and how long it takes.' },
      { title: 'Run it', body: 'Start the timer, follow the steps, then log how it felt. Your log unlocks harder drills when you have enough practice.' },
      { title: 'Variants, templates and rotation', body: 'Variants are optional alternates. Rotation mode runs three to five drills back to back, and templates save that set for later.' },
    ],
  },
  lab: {
    id: 'lab',
    label: 'Lab',
    steps: [
      { title: 'A place to test ideas', body: 'The Lab holds the movement sandbox with its placeholder trainee and the file-signature inspector.' },
      { title: 'Nothing from the game', body: 'No game files are opened, decoded or copied. The trainee is a simple model that shows only what Forge itself defines.' },
    ],
  },
  ranked: {
    id: 'ranked',
    label: 'Ranked',
    steps: [
      { title: 'Log each set', body: 'Record wins and losses as you play. Your Brawlhalla ID is optional and only used when you press the stats button.' },
      { title: 'Before you queue', body: 'The pre-ranked checklist and the stopping rule help you decide when to start and when to stop.' },
      { title: 'Tags and seasons', body: 'Tag what you faced, keep scrim notes, and archive a season when a new one starts. Archiving never deletes your history.' },
    ],
  },
  tracker: {
    id: 'tracker',
    label: 'Tracker',
    steps: [
      { title: 'Look up a player', body: 'A tracker lookup runs only when you press the button, and the result stays on this device.' },
      { title: 'Compare and plan', body: 'Compare two snapshots, set goals, debrief events and keep the weekly calendar with reminders.' },
    ],
  },
  review: {
    id: 'review',
    label: 'Review',
    steps: [
      { title: 'Turn notes into drills', body: 'Review reads the notes you wrote on replays and suggests drills for the habits they mention.' },
      { title: 'Add to your week', body: 'The plus button pins a suggested drill to a day. It never touches what you already logged.' },
    ],
  },
  mygameplay: {
    id: 'mygameplay',
    label: 'My Gameplay',
    steps: [
      { title: 'Import a recording', body: 'Forge checks the file’s bytes and header, then plays it on this device. Only the clip’s base name and technical facts are saved.' },
      { title: 'Facts, not analysis', body: 'Properties marked verified data come from the file header or the player. Frame analysis and coaching are not in this release.' },
    ],
  },
  replays: {
    id: 'replays',
    label: 'Replays',
    steps: [
      { title: 'Notes, not files', body: 'Write timestamped notes for a match. Forge never opens .replay or .bhreplay files.' },
      { title: 'Ranges and loops', body: 'A note can cover a range of seconds. In the viewer, a range repeats until you stop it.' },
      { title: 'Compare reviews', body: 'See what changed since your previous review of the same match, and keep a short review streak going.' },
    ],
  },
  progress: {
    id: 'progress',
    label: 'Progress',
    steps: [
      { title: 'Trends over time', body: 'Charts show the last weeks of practice by skill area. They describe what you logged, not what is true in the game.' },
      { title: 'Compare and print', body: 'Compare two weeks, read the small multiples and milestones, and print a practice sheet or guide if you like paper.' },
    ],
  },
  library: {
    id: 'library',
    label: 'Library',
    steps: [
      { title: 'Drills and guides', body: 'Search everything here. Each item shows where it comes from.' },
      { title: 'Try it in Train', body: 'A drill or guide step with linked drills has a button that opens it in Train.' },
    ],
  },
  help: {
    id: 'help',
    label: 'Help',
    steps: [
      { title: 'Answers and guides', body: 'Help lists how Forge works, the data it stores and what the words mean.' },
      { title: 'Every network request', body: 'The network table lists every feature that can reach the internet, and none of them run without your press.' },
    ],
  },
  settings: {
    id: 'settings',
    label: 'Settings',
    steps: [
      { title: 'Make it yours', body: 'Pick a theme, font size, high-contrast mode, plain language and larger phone targets.' },
      { title: 'Shortcuts and data', body: 'Remap shortcuts, export everything in one go, and read the repair log when saved data was fixed on load.' },
    ],
  },
};

/** Walkthrough shown on Home for the first three sessions (R10). */
export const FIRST_SESSIONS_TOUR: TourDef = {
  id: 'first-sessions',
  label: 'Getting started',
  steps: [
    { title: 'Welcome — here is the loop', body: 'Forge works in three small steps: pick a drill or match, do it, then write down what happened.' },
    { title: 'Step 1: run a drill', body: 'Open Train, pick one drill from today’s plan and run its timer. Log the result when you finish.' },
    { title: 'Step 2: note a replay', body: 'After a match, open Replays and write one timestamped note about what happened.' },
    { title: 'Step 3: check the plan', body: 'Come back tomorrow and Home will have a fresh plan based on what you logged. That is the whole loop.' },
  ],
};

/** The tour to show on a view, or null when it was already seen or there is none. */
export function tourForView(view: View, seen: readonly string[], sessionsCount: number): TourDef | null {
  if (view === 'about') return null;
  if (view === 'today' && sessionsCount < 3 && !seen.includes(FIRST_SESSIONS_TOUR.id)) return FIRST_SESSIONS_TOUR;
  const tour = TOURS[view];
  if (!tour || seen.includes(tour.id)) return null;
  return tour;
}

/** Dismissible card overlay for a guided tour. */
export function GuidedTour({ tour, onDone }: { tour: TourDef; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const current = tour.steps[Math.min(step, tour.steps.length - 1)]!;
  const last = step >= tour.steps.length - 1;
  return (
    <div className="tour-backdrop" role="presentation">
      <div className="tour-card card" role="dialog" aria-modal="true" aria-label={`${tour.label} tour`}>
        <span className="eyebrow">
          {tour.label} tour · step {step + 1} of {tour.steps.length}
        </span>
        <h2 style={{ margin: '8px 0 6px' }}>{current.title}</h2>
        <p style={{ color: 'var(--text-2)', marginBottom: 14 }}>{current.body}</p>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <Button variant="ghost" size="sm" onClick={onDone}>
            Skip tour
          </Button>
          <div className="row">
            {step > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                Back
              </Button>
            )}
            {last ? (
              <Button variant="primary" size="sm" onClick={onDone}>
                Done
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => setStep((s) => s + 1)}>
                Next
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
