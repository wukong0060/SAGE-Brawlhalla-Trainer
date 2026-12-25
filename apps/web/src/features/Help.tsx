import { useEffect, useMemo, useState } from 'react';
import { APP_VERSION, SHORTCUT_DEFS, buildGuidePrintText, type GuideBlock, type HelpGuide } from '@sage-forge/core';
import { CONTENT_VERSION, DRILLS, GUIDES, statusLabel } from '@sage-forge/content';
import type { Go, View } from '../types';
import { Button, Card, Pill } from '../shared/ui';
import { IconArrowRight, IconHelp } from '../shared/icons';
import { clampText } from '../shared/format';
import { printDocument } from '../shared/print';

/* ------------------------------------------------------------------ */
/* Static trainer documentation (everything about how Forge works)     */
/* ------------------------------------------------------------------ */

const QUICK_START: { title: string; text: string; go?: View }[] = [
  { title: 'Finish onboarding', text: 'Pick a tag, a platform, a goal and up to three legends, plus how many sessions a week you want to play.', go: 'settings' },
  { title: 'Take the two-minute check-in', text: 'Twelve statements across six areas. The lowest-rated area becomes your focus and picks today’s drills.', go: 'today' },
  { title: 'Do today’s plan in Train', text: 'Each block is a short drill with its own timer and scoring. Tick it off and it shows on Home and Progress.', go: 'train' },
  { title: 'Log a ranked session', text: 'Set an intention and a stopping rule, then record each set. The rule is there to protect you from tilt.', go: 'ranked' },
  { title: 'Write one replay note', text: 'After a match you want to understand, note the file name and one question. Come back to it the next day in Replays.', go: 'review' },
];

const VIEW_HELP: { id: View; name: string; what: string; how: string }[] = [
  { id: 'today', name: 'Home', what: 'Where you are today.', how: 'Shows today’s plan and focus, your synced ranked profile with the Elo trend graph, check-in reminders, and the last seven days.' },
  { id: 'mygameplay', name: 'My Gameplay', what: 'Local video import, validation and playback.', how: 'Choose a local MP4, WebM, MOV or MKV file (up to 4 GB), or try the built-in sample. Forge checks the extension, then reads the leading bytes and header to confirm the container and its properties (format, size, duration, dimensions, codec and frame rate where the header states them), then plays the file on this device from an object URL. It saves only each clip’s base name and those verified facts — never the video, its path or its frames. Set the speed from 0.25× to 2×, open a saved clip again by choosing the same file (name and byte size must match), or remove its record. Frame sampling and analysis are not in this release.' },
  { id: 'train', name: 'Train', what: 'Drills, timers and the bot ladder.', how: 'Run a drill block with its timer, log reps or a self-rating, and work up the bot gates. Search the drills by title, summary or step, filter by area and tier, and use “Surprise me” to start a random drill from the matches. If a recent review note has a next action or a mistake marker, a matching drill is suggested under “From your review notes” — nothing opens until you press Open. Results feed the plan and Progress.' },
  { id: 'lab', name: 'Lab', what: 'Forge’s own practice simulator, trial tools and file inspector.', how: 'A deterministic 60 Hz arena for Forge’s original trainee character with model placeholder moves: step one frame at a time or run it live (also at half or quarter speed), try a notation in the trial runner, switch the opponent between the dummy, a captured ghost or a scripted partner, rewind one frame, and save up to four states to jump back to. You can load a trial, a drill pack, a dummy script, an opponent profile or an arena snapshot through the file inspector; the inspector reads the first bytes of any file you pick, refuses executables, plugins, pickles and PEM files by name, shows recognised header fields, and carries a searchable list of every signature and text kind it knows. Nothing here uses Brawlhalla data, touches the game or is uploaded.' },
  { id: 'ranked', name: 'Ranked', what: 'Sessions, stopping rules and event debriefs.', how: 'Start a session with an intention and a rule (max sets, max consecutive losses, max minutes). Log each set after it is played. If your newest event debrief wrote a next action, it appears above the intention field with a “Use as intention” button. Below that, write up tournaments and events.' },
  { id: 'tracker', name: 'Tracker', what: 'Brawlhalla player lookup, ladders and power rankings.', how: 'Look a player up in the public Brawlhalla v1 API by their numeric Brawlhalla ID (the API has no search by name), keep a short list of tracked players (up to 12) with a Refresh button and load their stats, fetch the top 100 of the 1v1, 2v2, 3v3 or solo 2v2 ladder for a region, filter the rows, export the table as CSV, and read power rankings built from the cached rows (including the main legends of the players you track). Every lookup runs only when you press its button.' },
  { id: 'review', name: 'Review', what: 'Replay notes by file name.', how: 'A note holds the match title, the replay file name, what happened, markers and one next action. Search your notes by any word in the title, file name, summary, next action or marker, and filter by area or last edited (7 or 30 days). Export a note as a .forge.json sidecar, export all notes as one bundle file, or import one or more sidecars or bundles at once — existing notes are kept and a note with the same id is replaced.' },
  { id: 'replays', name: 'Replays', what: 'The video viewer.', how: 'Open an MP4, WebM, MKV or MOV from your device, or try the built-in sample clip. Set A and B to loop one exchange, add markers at the playhead.' },
  { id: 'progress', name: 'Progress', what: 'Goals, the weekly calendar and your trend.', how: 'Set goals for yourself, plan the week, tick off your own in-app reminders, see activity by day, the Elo graph, self-rated quality by area and milestones. “Patterns in your log” groups your own logged entries by time of day and compares ranked sets in weeks with logged drills against weeks without — reported as a hint from your log, not proof of cause. Under the weekly calendar, “Share this week” copies a plain-text summary or downloads a small week-plan JSON holding only focus areas and drill ids; a shared plan file can be previewed read-only and never changes your own plan.' },
  { id: 'library', name: 'Library', what: 'What Forge knows, and how sure it is.', how: 'Short Q&A articles with provenance, the legend roster with official portraits, weapon icons and base stats, weapon tags, and the file-type reference. Open any legend for its card: save it as a PNG (portrait, weapons and stat bars), compare it with another legend, or press “Roll a legend” (optionally narrowed to one weapon) to pick one at random for a session.' },
  { id: 'help', name: 'Help', what: 'This page.', how: 'How the trainer works, the practice guides, shortcuts, privacy and answers to common questions. The search box at the top matches every word across the sections, the guides and the answers — searching runs on this device only.' },
  { id: 'settings', name: 'Settings', what: 'Profile, sync, appearance and data.', how: 'Edit your profile and legends, connect a Brawlhalla id for stats sync, pick one of four themes (Midnight, Noir, Arena or the light Blueprint paper), turn on reduce motion, and export and restore your data. The Data card exports a checksummed backup (the checksum is shown after export and again in the restore preview), a Markdown report, CSV files for the drill log, ranked sets, event debriefs, reminders and goals, a JSON Lines event log, and a calendar file (.ics) of planned sessions and reminders. Replacing a backup shows the file’s contents and checksum first and waits for confirmation. The card also shows how much space the saved state takes and can clear one part (for example replay notes) after a confirming click, keeping the rest. The “About this build” button opens the About page.' },
  { id: 'about', name: 'About', what: 'Version details and what this build does not do.', how: 'Reached from “About this build” in the sidebar or Settings. Shows the storage key and schema, the content version, what is bundled, credits, and the plain-language list of limits.' },
];

const SHORTCUTS: [string, string][] = [
  ['Space or K', 'Play or pause the video'],
  ['← / →', 'Step back or forward one frame'],
  ['Shift + ← / →', 'Skip 5 seconds back or forward'],
  ['J / L', 'Skip 5 seconds back or forward'],
  ['P / N', 'Jump to the previous or next marker on the note'],
  ['A', 'Set loop point A at the playhead'],
  ['B', 'Set loop point B at the playhead'],
  ['O', 'Turn the A–B loop on or off'],
];

const FAQ: { q: string; a: string }[] = [
  {
    q: 'Where is my data stored?',
    a: 'Everything is in one browser or webview storage entry on this device (key sage-forge.state, schema v3). There is no account and no server copy. Clearing site data, or your browser storage, erases it — take a backup from Settings → Data first.',
  },
  {
    q: 'Does Forge need the internet?',
    a: 'No. Forge works fully offline and only goes online when you start a stats sync, a legend refresh or a tracker lookup (player ID lookup, tracked player stats, ladder fetch) — all explicit buttons. Nothing is sent in the background, and there is no telemetry. Loading the built-in sample clip is served from the app’s own files, not the network.',
  },
  {
    q: 'Can Forge open my .bhreplay or .replay game replays?',
    a: 'No. Forge never opens or decodes game replay files. It stores the file name in a replay note so you can find the match again, and records your own timestamps and notes. To study the footage in Forge, record or export the match as an MP4 or WebM video.',
  },
  {
    q: 'Does Forge send me reminders or notifications?',
    a: 'No. Reminders you write in the weekly calendar are shown inside Forge on their day — on Home and in Progress. Forge does not run in the background and never sends system notifications or e-mails. While Forge is open, an optional synthesised chime (off by default, in Settings → Appearance) can sound for a due reminder or a finished drill timer; it uses no audio files. If you want reminders in your own calendar app, Settings → Data can export a calendar file (.ics) of your reminders and the next two weeks of planned sessions; the file is a one-way copy, Forge never reads a calendar back.',
  },
  {
    q: 'Will Forge tell me what combos are true, or how to use a weapon?',
    a: 'No. Balance patches change frame data, so Forge stores no game frame numbers and makes no true-combo claims. The Lab’s simulator runs on clearly-labelled model placeholders for Forge’s own trainee character — they are not Brawlhalla data. Weapons appear only as roster tags on legends; Forge does not give weapon-use instructions. The practice guides explain how to check these things yourself in the game’s training mode.',
  },
  {
    q: 'Is there a mobile app or a desktop app?',
    a: 'The interface works on a phone browser and on desktop. A native desktop shell (Tauri 2) is part of the project, and you can install the web app as a local app from the browser; the desktop shell has not been compiled in the environment this build was authored in.',
  },
  {
    q: 'What happens after a balance patch?',
    a: 'Refresh the legend roster (Library or Settings → Refresh legends) to pull the latest names, weapon pairs and base stats from the Brawlhalla API. Drills, bot gates and most guides are written to be patch-independent; the screen-and-controls guide follows the in-game menu as documented on the wiki and tells you to check your current menu, and the game’s own replays can stop working after an update — review and export them before it lands.',
  },
  {
    q: 'Can I move my data to another browser or computer?',
    a: 'Yes: Settings → Data → Export backup downloads one JSON file with a checksum, and Forge shows that checksum when the export finishes. Choose the file under Restore from file: Forge first shows a preview (export date, app version, checksum and counts of everything in the file) so you can eyeball the checksum against what the other device showed, and replaces your data only when you confirm. The same screen exports a Markdown report, CSV logs, a JSON Lines event log and a calendar file (.ics) if you want to read your history elsewhere; Review can also export all replay notes as one bundle file and import several sidecar or bundle files at once.',
  },
  {
    q: 'Can I clear one part of my data without resetting everything?',
    a: 'Yes. Settings → Data → Clear one part empties just the section you choose (for example replay notes, reminders or tracked players) after a second confirming click. Your player card, settings and every other section are kept. The same card shows how much space the saved state takes; take a backup first if you might want the cleared part back.',
  },
  {
    q: 'Why does the Elo graph show a note instead of a line?',
    a: 'The graph draws only what was actually synced. With fewer than two rated snapshots for the connected player there is nothing honest to draw yet, so it tells you to sync again after more sets. The 7 days / 30 days / All buttons on Home and Progress only change which saved syncs are drawn — 7 and 30 days keep the latest earlier sync as the starting point — and nothing is re-fetched.',
  },
  {
    q: 'Why did Forge refuse my video file?',
    a: 'The Replay viewer and My Gameplay play MP4, WebM, MOV and MKV only. My Gameplay also checks the file’s first bytes and header: a file whose bytes are not an MP4/MOV or WebM/Matroska video (an image, text, an executable or a renamed file) is refused before any player is created, and the header probe must succeed — for MP4 with its movie header at the end, Forge reads a window from the end of the file. Other extensions are catalogued but not played, game replays and executables or scripts are refused by design, files larger than 4 GB are refused, and MOV or MKV files play only when the built-in media player supports their codec. MP4 (H.264/AAC) and WebM are the safe choices.',
  },
  {
    q: 'Does Forge overlay hitboxes or analyse my video?',
    a: 'Not in this release. The Replay viewer shows the video and lets you control playback, loop and mark moments; My Gameplay validates a local file, plays it and lists the facts read from its header. Neither extracts frames, draws overlays, analyses audio, or makes coaching claims from footage — you write the conclusions. Frame sampling and analysis arrive only in later phases, each value labelled with its evidence and confidence.',
  },
  {
    q: 'Is Forge affiliated with Blue Mammoth Games?',
    a: 'No. Forge is an unofficial, local-first practice companion. Legend portraits, weapon icons and rank banners are Brawlhalla game art, © Blue Mammoth Games, bundled for identification only and shown with provenance in the app.',
  },
  {
    q: 'How do goals work?',
    a: 'Add goals in Progress. Five of them count the current Monday–Sunday week — practice sessions, practice minutes, logged drills, ranked sets and replay notes — and start again every Monday. An area goal compares your target with your latest check-in score (1–5, in steps of 0.5); a rating goal compares it with your latest synced ranked rating. A deadline is optional: once its day has passed, an unreached goal is marked as missed but never deleted. Forge only measures your goals and never changes your plan because of one.',
  },
  {
    q: 'How does Forge decide my daily plan?',
    a: 'The plan comes from your latest check-in: the lowest-rated area becomes the focus, and Forge suggests drills from it — least recently practised first — plus one supporting drill from your second-lowest area, within a time budget. Before any check-in it starts with Movement. The plan refreshes each day and is a suggestion: nothing is marked as missed, and you can log any drill from Train.',
  },
  {
    q: 'What is the difference between self-rated quality and a drill score?',
    a: 'Self-rated quality is your own 1–5 rating of how a block went; the bars on Progress average it per area. A drill score is the number the drill’s own scoring rule gives a result, such as reps completed or criteria met. Either way the judgement is yours — Forge does not watch gameplay or measure your mechanics.',
  },
];

/* The six-step loop the trainer is built around. */
const THE_LOOP: { title: string; text: string; go: View }[] = [
  {
    title: 'Check in',
    text: 'Rate six areas in a two-minute check-in on Home. Your lowest-rated area becomes the focus and decides which drills the plan suggests.',
    go: 'today',
  },
  {
    title: 'Get your plan',
    text: 'Forge turns the focus into a short daily plan of blocks, each with planned minutes and success criteria. It is a suggestion, not a debt.',
    go: 'today',
  },
  {
    title: 'Practise and log',
    text: 'Run each block in Train with its timer, then log reps, a 1–5 self-rating and whether the criteria were met. Every result counts towards Progress.',
    go: 'train',
  },
  {
    title: 'Compete on purpose',
    text: 'Before queueing in Ranked, set an intention and a stopping rule — sets, consecutive losses or minutes. Log each set; Forge flags the moment the rule fires.',
    go: 'ranked',
  },
  {
    title: 'Review one match',
    text: 'Write a replay note by file name with a summary, markers and one next action. Study the moments in the Replay viewer, then write up tournaments in Events.',
    go: 'review',
  },
  {
    title: 'Measure and set targets',
    text: 'Progress shows your weekly calendar, practice rhythm, Elo trend, milestones and the goals you set yourself. Pick one thing to change next week.',
    go: 'progress',
  },
];

/* Plain-language glossary of every term the trainer uses. */
const TERMS: [string, string][] = [
  ['Check-in', 'Twelve statements about six areas, each rated 1–5. Scores are averaged per area; the lowest-rated area becomes your focus.'],
  ['Area (dimension)', 'One of six parts of your game: Movement, Recovery & stage, Neutral & spacing, Ranked composure, Review habit, Consistency.'],
  ['Focus', 'The area that scored lowest in your latest check-in. It decides which drills the daily plan suggests until you take the next check-in.'],
  ['Plan block', 'One suggested drill in today’s plan, with its planned minutes and success criteria. Blocks are suggestions — you choose what to log.'],
  ['Session', 'One visit to a drill in Train. Your weekly session target counts sessions, not individual drills.'],
  ['Drill result', 'One logged block: reps, a 1–5 self-rated quality, whether the criteria were met, and an optional note.'],
  ['Self-rated quality', 'Your own 1–5 judgement of how a block went. Forge never measures your mechanics; it only averages what you rate.'],
  ['Drill score', 'The number the drill’s own scoring rule gives a result — for example reps completed or criteria met — kept alongside your rating.'],
  ['Criteria met', 'Whether you hit the drill’s written success criteria in that block. It is your honest call, not a measurement.'],
  ['Bot gate', 'A rung of the chosen-bot ladder in Train: a difficulty setting you try, then record as passed or not, with a note.'],
  ['Stopping rule', 'Your own limit for a ranked session — maximum sets, maximum consecutive losses or maximum minutes, whichever comes first. Forge flags when it has fired.'],
  ['Ranked set', 'One game recorded in Ranked with the result, the legends involved, a tilt rating and a note.'],
  ['Elo snapshot', 'A saved copy of your ranked rating from a stats sync. Up to 200 are kept, and the trend graph draws only what was actually synced.'],
  ['Replay note', 'Your written record of a match, linked to it by replay file name: summary, tags, markers and one next action. The .bhreplay file itself is never opened.'],
  ['Marker', 'A timestamped annotation on a replay note (time, tag, text). Markers appear in the Replay viewer as a rail you can jump along.'],
  ['Sidecar', 'A small .forge.json file holding one replay note, exported from Review so it can be moved to another device or imported back. A whole-notes bundle uses the same .forge.json ending and holds every note in one file.'],
  ['Week plan share', 'A text summary or small JSON file of one week’s focus areas and drill ids, shared from the weekly calendar. It holds no profile, logs, notes or ratings, and previewing one never changes your own plan.'],
  ['Weekly session target', 'The number of practice sessions a week you chose in onboarding. It is a target to aim at, not a streak you owe.'],
  ['Goal', 'A target you set yourself in Progress: a weekly count, a check-in score in one area, or a ranked rating. Forge measures it and never changes your plan because of it.'],
  ['Event debrief', 'A short write-up after a tournament, crew battle or community event: result, what held up, what to fix and one next action.'],
  ['Reminder', 'A note you write for a day and time in the weekly calendar. It shows inside Forge only — Forge never sends system notifications. You can export reminders to a calendar file (.ics) for your own calendar app.'],
  ['Milestone', 'A one-time mark on Progress for things like a first review note, a seven-day streak or a first event debrief.'],
  ['Practice rhythm', 'The five-week grid on Progress. Each square is a day; brighter means more was logged — drills, ranked sets and replay notes all count.'],
  ['Drill variant', 'A shorter or easier version of a drill (warm-up, standard or short). Variants are separate authored drill rows with their own provenance badge.'],
  ['Rotation', 'Running 3–5 chosen drills in order in Train on one timer. Each drill in the rotation gets the block timer; nothing is logged until you log it yourself.'],
  ['Session template', 'A named list of up to five drills saved in Train so you can start the same set again. Templates live in your saved data on this device and are included in backups.'],
  ['Pre-ranked checklist', 'Three quick ticks on Ranked before you queue: warm-up done, stopping rule set, water nearby. It is a prompt for you, not a test, and it resets each day.'],
  ['Opponent style tag', 'A short word you attach to a ranked set to describe how the opponent played (for example aggressive, passive or rushdown). Your own description, not a game fact.'],
  ['Season archive', 'A local copy of the ranked sets, win–loss record and last rating you choose to file away when a season ends. It stays in your data and in backups; nothing is deleted.'],
  ['Scrim log', 'A short entry for a crew or practice match — who you played, the score and a note. Everything is typed by you.'],
  ['Rest day', 'A day you mark as rest in the weekly calendar. Forge shows “Rest day” instead of a plan there and never counts it against you.'],
  ['Pinned drill', 'A drill you pin to a chosen day in the weekly calendar so it appears in that day’s plan whatever the focus.'],
  ['Skipped or moved block', 'A planned drill you skip or move to another day from the calendar’s “Adjust day” list. A moved drill appears on the new day; nothing is lost.'],
  ['Review streak', 'Weeks in which you wrote at least one replay note, counted from your local notes.'],
  ['Small multiples', 'A row of small charts on Progress, one per area, each plotting the daily average self-rated quality for that area over the last 14 days.'],
  ['Plain-language mode', 'A Settings option that puts simpler everyday words beside technical labels such as self-rated quality. Default off.'],
  ['Large targets', 'A Settings option that makes the phone tab bar and tap targets bigger. Default off.'],
  ['Font size', 'A Settings option with three sizes: Compact, Comfortable and Large.'],
  ['Chime', 'An optional synthesised tone (two soft sine notes made in your browser — no audio files) that can sound when a drill timer ends or a reminder falls due while Forge is open. Off by default.'],
  ['Repair log', 'A session-only list in Settings → Data showing what Forge repaired or added when it last loaded your saved data. Nothing extra is stored.'],
  ['Shortcut sheet', 'An overlay listing the keyboard shortcuts, opened with ? anywhere except while typing in a field. Shortcuts can be remapped in Settings.'],
  ['What’s new card', 'A card on Home after an update listing what changed in this build, until you dismiss it.'],
  ['Practice guide', 'A longer written article in Help on how to practise or review. Guides are Forge-authored or community knowledge, never verified by Forge.'],
];

/* ------------------------------------------------------------------ */
/* Help search index (client-side only)                                */
/* ------------------------------------------------------------------ */

interface HelpEntry {
  section: string;
  title: string;
  text: string;
  href: string;
  faq?: number;
  haystack: string;
}

function blockText(block: GuideBlock): string {
  switch (block.kind) {
    case 'paragraph':
      return block.text;
    case 'list':
      return block.items.join(' ');
    case 'steps':
      return block.items.join(' ');
    case 'callout':
      return `${block.title} ${block.text}`;
    case 'table':
      return [block.columns.join(' '), ...block.rows.map((r) => r.join(' '))].join(' ');
  }
}

const HELP_INDEX: HelpEntry[] = (() => {
  const entries: Omit<HelpEntry, 'haystack'>[] = [];
  const add = (section: string, title: string, text: string, href: string, faq?: number) => entries.push({ section, title, text, href, faq });
  for (const step of QUICK_START) add('Start here', step.title, step.text, '#help-start');
  for (const step of THE_LOOP) add('Training loop', step.title, step.text, '#help-loop');
  for (const v of VIEW_HELP) add('The views', v.name, `${v.what} ${v.how}`, '#help-views');
  for (const [keys, action] of SHORTCUTS) add('Shortcuts', keys, action, '#help-shortcuts');
  for (const [term, meaning] of TERMS) add('Training terms', term, meaning, '#help-terms');
  FAQ.forEach((item, i) => add('Questions & answers', item.q, item.a, `#faq-q-${i}`, i));
  for (const guide of GUIDES) {
    add('Practice guide', guide.title, guide.summary, `#${guide.id}-title`);
    for (const section of guide.sections) {
      add(`Guide · ${guide.title}`, section.heading, [section.lead ?? '', ...section.blocks.map(blockText)].join(' '), `#${guide.id}-${section.id}`);
    }
  }
  return entries.map((e) => ({ ...e, haystack: `${e.title}\n${e.text}`.toLowerCase() }));
})();

/* ------------------------------------------------------------------ */
/* Guide rendering                                                     */
/* ------------------------------------------------------------------ */

function GuideBlockView({ block }: { block: GuideBlock }) {
  switch (block.kind) {
    case 'paragraph':
      return <p className="guide-p">{block.text}</p>;
    case 'list':
      return block.ordered ? (
        <ol className="guide-list guide-list-ordered">
          {block.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ol>
      ) : (
        <ul className="guide-list">
          {block.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    case 'steps':
      return (
        <ol className="guide-steps">
          {block.items.map((item, i) => (
            <li key={i}>
              <span className="guide-step-num" aria-hidden="true">
                {i + 1}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      );
    case 'callout':
      return (
        <aside className={`guide-callout guide-callout-${block.tone}`} role="note" aria-label={`${block.title} (${block.tone === 'tip' ? 'tip' : block.tone === 'important' ? 'important' : 'note'})`}>
          <span className="guide-callout-tag">{block.tone === 'tip' ? 'Practice tip' : block.tone === 'important' ? 'Important' : 'Note'}</span>
          <strong className="guide-callout-title">{block.title}</strong>
          <p className="guide-p">{block.text}</p>
        </aside>
      );
    case 'table':
      return (
        <div className="guide-table-wrap">
          <table className="guide-table">
            <thead>
              <tr>
                {block.columns.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

function GuideArticle({ guide, go }: { guide: HelpGuide; go: Go }) {
  return (
    <article className="guide" aria-labelledby={`${guide.id}-title`}>
      <header className="guide-head">
        <div className="row-between" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Pill tone="info">{statusLabel(guide.provenance.status)}</Pill>
            <Pill>About {guide.minutes} min read</Pill>
          </div>
          <Button variant="ghost" size="sm" onClick={() => printDocument(buildGuidePrintText(guide))}>
            Print this guide
          </Button>
        </div>
        <h3 id={`${guide.id}-title`} className="guide-title">
          {guide.title}
        </h3>
        <p className="guide-lead">{guide.summary}</p>
        <p className="guide-source">{guide.source}</p>
      </header>

      <nav className="guide-toc" aria-label={`${guide.title} contents`}>
        <span className="eyebrow">In this guide</span>
        <ol>
          {guide.sections.map((s) => (
            <li key={s.id}>
              <a href={`#${guide.id}-${s.id}`}>{s.heading}</a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="guide-body">
        {guide.sections.map((section) => (
          <section key={section.id} id={`${guide.id}-${section.id}`} className="guide-section" aria-labelledby={`${guide.id}-${section.id}-h`}>
            <h4 id={`${guide.id}-${section.id}-h`} className="guide-h">
              {section.heading}
            </h4>
            {section.lead && <p className="guide-p guide-section-lead">{section.lead}</p>}
            {section.blocks.map((block, i) => (
              <GuideBlockView key={i} block={block} />
            ))}
            {section.drillIds && section.drillIds.length > 0 && (
              <div className="guide-try">
                <span className="eyebrow" style={{ margin: 0 }}>
                  Try it in Train
                </span>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  {section.drillIds.map((id) => {
                    const drill = DRILLS.find((d) => d.id === id);
                    if (!drill) return null;
                    return (
                      <Button key={id} variant="ghost" size="sm" onClick={() => go('train', id)}>
                        Try it in Train: {drill.title} <IconArrowRight size={14} />
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        ))}
      </div>

      <footer className="guide-foot">
        <p className="guide-p">
          <strong>What this guide is not:</strong> {guide.provenance.limitations}
        </p>
        <p className="guide-source">
          {guide.provenance.origin} · {guide.provenance.patchScope}
        </p>
      </footer>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Help view                                                           */
/* ------------------------------------------------------------------ */

const TOC: { href: string; label: string }[] = [
  { href: '#help-start', label: 'Start here' },
  { href: '#help-loop', label: 'Training loop' },
  { href: '#help-views', label: 'The views' },
  { href: '#help-replays', label: 'Replays & sample clip' },
  { href: '#help-data', label: 'Data & privacy' },
  { href: '#help-terms', label: 'Training terms' },
  { href: '#help-shortcuts', label: 'Shortcuts' },
  { href: '#help-guides', label: 'Practice guides' },
  { href: '#help-faq', label: 'Questions & answers' },
  { href: '#help-planned', label: 'What’s planned' },
];

export function Help({ go, anchor }: { go: Go; anchor?: { id: string; seq: number } | null }) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [helpQuery, setHelpQuery] = useState('');
  const counts = useMemo(() => ({ guides: GUIDES.length, sections: GUIDES.reduce((n, g) => n + g.sections.length, 0) }), []);
  const hits = useMemo(() => {
    const words = helpQuery.toLowerCase().split(/\s+/).filter((w) => w !== '');
    if (words.length === 0) return null;
    return HELP_INDEX.filter((e) => words.every((w) => e.haystack.includes(w)));
  }, [helpQuery]);
  const searching = hits !== null;

  const goToSection = (href: string) => {
    setHelpQuery('');
    window.setTimeout(() => {
      const el = document.getElementById(href.replace(/^#/, ''));
      if (el) el.scrollIntoView({ block: 'start', behavior: 'auto' });
    }, 0);
  };

  const openHit = (hit: HelpEntry) => {
    if (hit.faq !== undefined) setOpenFaq(hit.faq);
    goToSection(hit.href);
  };

  /* Jump straight to a section when another screen opens Help with an anchor
     (e.g. Settings → "Where your data lives" opens #help-data). */
  useEffect(() => {
    if (!anchor) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(anchor.id);
      if (el) el.scrollIntoView({ block: 'start', behavior: 'auto' });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [anchor]);

  return (
    <div className="help view-enter">
      <header className="help-hero card">
        <span className="eyebrow">Help &amp; guides</span>
        <h2 className="help-title">Everything about the Forge trainer, in one place</h2>
        <p className="help-intro">
          How the trainer fits together, how each view works, what every term means, what the Replay viewer can and cannot do, where your data lives,
          keyboard shortcuts, the practice guides, and straight answers to common questions. Version {APP_VERSION} · content {CONTENT_VERSION}.
        </p>
        <div style={{ maxWidth: 560, marginTop: 14 }}>
          <label className="label" htmlFor="help-search-input">
            Search this page
          </label>
          <div className="row" style={{ gap: 8 }}>
            <input
              id="help-search-input"
              className="input grow"
              type="search"
              maxLength={80}
              autoComplete="off"
              placeholder="e.g. backup, calendar, sidecar, hitbox"
              value={helpQuery}
              onChange={(e) => setHelpQuery(e.target.value)}
            />
            {helpQuery !== '' && (
              <Button variant="quiet" size="sm" onClick={() => setHelpQuery('')}>
                Clear
              </Button>
            )}
          </div>
          <p className="small muted" style={{ margin: '6px 0 0' }}>
            Matches every word across this page, the guides and the answers. Searching runs on this device only.
          </p>
        </div>
        <nav className="help-toc" aria-label="Help contents">
          {TOC.map((t) => (
            <a
              key={t.href}
              href={t.href}
              className="help-toc-link"
              onClick={(e) => {
                if (searching) {
                  e.preventDefault();
                  goToSection(t.href);
                }
              }}
            >
              {t.label}
            </a>
          ))}
        </nav>
      </header>

      {searching && hits ? (
        <section id="help-search" className="help-section" aria-labelledby="help-search-h">
          <div className="help-section-head">
            <span className="eyebrow">Search</span>
            <h3 id="help-search-h">
              {hits.length === 0
                ? `No matches for “${helpQuery.trim()}”`
                : `${hits.length} ${hits.length === 1 ? 'match' : 'matches'} for “${helpQuery.trim()}”`}
            </h3>
            <p className="muted help-section-lead">Open a result to jump to it. Clearing the search brings the full page back.</p>
          </div>
          {hits.length > 0 && (
            <ul className="list">
              {hits.map((hit, i) => (
                <li key={`${hit.href}-${i}`} className="item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4 }}>
                  <div className="row-between" style={{ gap: 8 }}>
                    <a
                      href={hit.href}
                      className="item-title"
                      onClick={(e) => {
                        e.preventDefault();
                        openHit(hit);
                      }}
                    >
                      {hit.title}
                    </a>
                    <span className="small muted">{hit.section}</span>
                  </div>
                  <p className="small" style={{ color: 'var(--text-2)', margin: 0 }}>
                    {clampText(hit.text, 170)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <>
      {/* ---------------------------------------------------------- */}
      <section id="help-start" className="help-section" aria-labelledby="help-start-h">
        <div className="help-section-head">
          <span className="eyebrow">Start here</span>
          <h3 id="help-start-h">How to use the trainer in five steps</h3>
          <p className="muted help-section-lead">
            Forge is a practice companion, not a game overlay. It never watches your screen or reads game memory: you plan and log in Forge, then practise
            in Brawlhalla.
          </p>
        </div>
        <ol className="help-steps">
          {QUICK_START.map((step, i) => (
            <li key={step.title} className="help-step card">
              <span className="help-step-num" aria-hidden="true">
                {i + 1}
              </span>
              <div className="help-step-body">
                <strong>{step.title}</strong>
                <p>{step.text}</p>
              </div>
              {step.go && (
                <Button variant="ghost" size="sm" onClick={() => go(step.go as View)}>
                  Open
                </Button>
              )}
            </li>
          ))}
        </ol>
        <div className="help-note">
          <strong>Where Forge stops.</strong> Forge plans, logs and reviews with you; it never watches your screen or reads game memory, and it makes no network
          requests unless you start a stats sync, a legend refresh or a tracker lookup yourself. The Replay viewer plays ordinary video files you supply, and{' '}
          <code>.bhreplay</code> / <code>.replay</code> files are referenced by name only. Everything else is logged by you and stored on this device — and
          the sections below explain each point in full, so no screen has to repeat it.
        </div>
      </section>

      {/* ---------------------------------------------------------- */}
      <section id="help-loop" className="help-section" aria-labelledby="help-loop-h">
        <div className="help-section-head">
          <span className="eyebrow">Training loop</span>
          <h3 id="help-loop-h">Six steps, repeated as often as you like</h3>
          <p className="muted help-section-lead">
            Forge is built around one loop. You do not have to use every step every day — most players check in once a week, practise a few times, play ranked
            sessions and review one match. Each step opens the screen where it happens.
          </p>
        </div>
        <ol className="help-loop">
          {THE_LOOP.map((step, i) => (
            <li key={step.title} className="help-loop-step card">
              <div className="help-loop-top">
                <span className="help-step-num" aria-hidden="true">
                  {i + 1}
                </span>
                <h4>{step.title}</h4>
              </div>
              <p>{step.text}</p>
              <Button variant="quiet" size="sm" className="help-loop-go" onClick={() => go(step.go)}>
                Open <IconArrowRight size={14} />
              </Button>
            </li>
          ))}
        </ol>
        <div className="help-note">
          <strong>Nothing here is a streak you owe.</strong> The weekly session target, goals and milestones are there to point you at the next useful thing
          to do. A week with one focused session and one honest review is worth more than seven rushed ones — and Forge never asks for a login or a
          subscription to keep your own data.
        </div>
      </section>

      {/* ---------------------------------------------------------- */}
      <section id="help-views" className="help-section" aria-labelledby="help-views-h">
        <div className="help-section-head">
          <span className="eyebrow">The views</span>
          <h3 id="help-views-h">What each screen is for</h3>
        </div>
        <div className="help-view-grid">
          {VIEW_HELP.map((v) => (
            <article key={v.id} className="help-view card">
              <div className="help-view-head">
                <h4>{v.name}</h4>
                <Button variant="quiet" size="sm" onClick={() => go(v.id)} aria-label={`Open ${v.name}`}>
                  Open <IconArrowRight size={14} />
                </Button>
              </div>
              <p className="help-view-what">{v.what}</p>
              <p className="help-view-how">{v.how}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- */}
      <section id="help-replays" className="help-section" aria-labelledby="help-replays-h">
        <div className="help-section-head">
          <span className="eyebrow">Replays</span>
          <h3 id="help-replays-h">The Replay viewer and the sample clip</h3>
        </div>
        <div className="help-two-col">
          <Card title="Try it without a recording">
            <p className="guide-p">
              The Replay viewer has a <strong>Try the sample clip</strong> button. It loads <code>forge-sample-clip.webm</code>, a 24-second synthetic demo
              clip (two abstract markers, three scripted clash points, a burned-in frame number and timecode, and a quiet tone) that ships inside Forge. It is
              not gameplay and not a recording of anyone’s match. It is served from the app’s own files, wrapped as a local blob and opened through exactly
              the same path as a video you pick, so nothing is downloaded or uploaded.
            </p>
            <p className="guide-p">
              Because the frame number is burned into the picture, you can check frame stepping by eye: pause, press <kbd>→</kbd> once, and the counter
              should advance by exactly one frame number.
            </p>
            <div className="row" style={{ marginTop: 12 }}>
              <Button variant="primary" size="sm" onClick={() => go('replays')}>
                Open the Replay viewer
              </Button>
            </div>
          </Card>
          <Card title="Looping one exchange (A–B)">
            <p className="guide-p">
              Pause where the moment starts and press <strong>Set A</strong> (or <kbd>A</kbd>). Pause where it ends and press <strong>Set B</strong> (or{' '}
              <kbd>B</kbd>). Press <strong>Loop A–B</strong> (or <kbd>O</kbd>): the video now repeats that stretch while it plays, and wrapping back to A is
              exact enough to study a single recovery or dodge.
            </p>
            <p className="guide-p">
              A and B are put in order for you and must be at least 0.2 s apart. Loop points belong to the current viewing session only — they are not saved
              to the replay note or to your data.
            </p>
          </Card>
          <Card title="What plays, and what is refused">
            <p className="guide-p">
              <strong>Plays:</strong> MP4 (H.264/AAC), WebM, and MOV or MKV when the built-in media player supports the codec. Files are read from your device
              by the browser or webview and never copied into Forge’s storage.
            </p>
            <p className="guide-p">
              <strong>Refused with a reason:</strong> <code>.bhreplay</code> and <code>.replay</code> game replays (Forge does not decode them), catalogued
              containers such as AVI and FLV, audio files, unknown extensions, and blocked formats such as executables and scripts.
            </p>
          </Card>
          <Card title="Markers from the playhead">
            <p className="guide-p">
              Open a replay note in Review first, then come to Replays with it selected. Add a marker with its tag, text and the time under the playhead,
              or type the time yourself. Markers are stored on the note — the same list Review shows and your backup carries.
            </p>
            <p className="guide-p">Playback position and loop points reset when you open another video or reload the app; the note and its markers stay.</p>
          </Card>
        </div>
      </section>

      {/* ---------------------------------------------------------- */}
      <section id="help-data" className="help-section" aria-labelledby="help-data-h">
        <div className="help-section-head">
          <span className="eyebrow">Data &amp; privacy</span>
          <h3 id="help-data-h">Where your data lives and when Forge goes online</h3>
        </div>
        <div className="help-two-col">
          <Card title="Everything stays on this device">
            <p className="guide-p">
              Your profile, plans, drill log, ranked sets, replay notes, reminders, event debriefs, goals, sync snapshots, tracked players, cached leaderboards
              and settings are saved in one local storage entry (<code>sage-forge.state</code>, schema v3). There is no account, no cloud and no telemetry.
            </p>
            <p className="guide-p">
              Damaged or older saved data is repaired or migrated on load and you are told when that happens. Data from a newer version of Forge is never
              overwritten; Forge shows a blocked screen and lets you download the raw value first.
            </p>
          </Card>
          <Card title="When Forge goes online">
            <p className="guide-p">
              Forge only goes online when you press one of these buttons: Sync or Refresh legends in Settings, Refresh legends in the Library, or Search
              players, Track &amp; load stats, Refresh, or Fetch leaderboard in Tracker. All of them call the public Brawlhalla API with no key, and nothing is
              sent except the request itself. Nothing runs on a timer, on launch or in the background.
            </p>
            <p className="guide-p">
              Stats sync saves a rating snapshot (up to 200) that powers the profile card and the Elo trend. Legend refresh updates names, weapon pairs and
              base stats so they follow balance patches. Tracker answers are saved as well: tracked players keep their last stats until you refresh them, and
              each bracket keeps one cached ladder of up to 100 rows until you refetch or clear it. If a request fails, Forge says what went wrong and saves
              nothing.
            </p>
          </Card>
          <Card title="Backups and exports">
            <p className="guide-p">
              Settings → Data exports a checksummed JSON backup you can restore on the same or another device (the checksum is shown after export and again in
              the restore preview so you can match it by eye), and read-only copies of your logs: a Markdown progress report, CSV files for the drill log,
              ranked sets, event debriefs, reminders and goals, a JSON Lines event log covering every record type, and a calendar file (.ics) of the next two
              weeks of planned sessions plus your reminders. Review exports a single replay note as a <code>.forge.json</code> sidecar, exports all notes as
              one bundle, and imports sidecars or bundles. The weekly calendar shares a plain-text or JSON week plan that holds only focus areas and drill
              ids.
            </p>
            <p className="guide-p">
              Exports are downloads created on your device. Forge never uploads them, the calendar file is one-way (no sync back), and Forge never imports
              anything except its own backup, replay-note sidecars and bundles, and Lab files you pick in the inspector.
            </p>
          </Card>
          <Card title="Artwork and content provenance">
            <p className="guide-p">
              Legend portraits, weapon icons and rank banners are Brawlhalla game art, © Blue Mammoth Games, bundled for identification only. Drills, bot
              gates, library articles and practice guides say whether they are Forge-authored or community knowledge and what is not verified.
            </p>
            <p className="guide-p">The Library lists every file type Forge recognises, so “recognised” is never confused with “supported”.</p>
          </Card>
        </div>
        <Card title="Every network request Forge can make" className="help-network">
          <p className="guide-p">
            Four features can reach the internet, and each one runs only when you press its button. All of them call the public Brawlhalla Developer API
            (no key is sent, and nothing but the request itself goes out). Nothing runs on launch, on a timer or in the background.
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table className="table help-network-table">
              <caption>Explicit-press requests only</caption>
              <thead>
                <tr>
                  <th>Feature</th>
                  <th>Where the button is</th>
                  <th>Request</th>
                  <th>What is kept on this device</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Stats sync</td>
                  <td>Settings → Brawlhalla stats sync (Sync)</td>
                  <td>
                    <code>GET https://api.brawlhalla.com/v1/player/stats?brawlhalla_id=&lt;id&gt;&amp;mode=ranked_1v1</code> (or <code>mode=all</code>)
                  </td>
                  <td>One rating snapshot for the connected player; up to 200 snapshots are kept.</td>
                </tr>
                <tr>
                  <td>Legend refresh</td>
                  <td>Settings → Refresh legends, or Library → Refresh legends</td>
                  <td>
                    <code>GET https://api.brawlhalla.com/v1/static/legends</code>
                  </td>
                  <td>Roster cache of names, weapon pairs and base stats, with the time it was fetched.</td>
                </tr>
                <tr>
                  <td>Player lookup and tracked players</td>
                  <td>Tracker → Look up, Track &amp; load stats, or Refresh</td>
                  <td>
                    <code>GET https://api.brawlhalla.com/v1/player/stats?brawlhalla_id=&lt;id&gt;&amp;mode=&lt;all|ranked_1v1|ranked_3v3&gt;</code>
                  </td>
                  <td>Last fetched stats for up to 12 tracked players (and the lookup result shown on screen).</td>
                </tr>
                <tr>
                  <td>Ladder fetch</td>
                  <td>Tracker → Fetch leaderboard</td>
                  <td>
                    <code>GET https://api.brawlhalla.com/v1/leaderboard/ranked?game_mode=&lt;bracket&gt;&amp;region=&lt;region&gt;&amp;page=1&amp;max_results=…</code>
                  </td>
                  <td>One cached ladder per bracket (up to 100 rows) until you refetch or clear it.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>
            No other part of Forge makes a request. The sample clip in the Replay viewer and My Gameplay is served from the app’s own files, not from
            the internet, and My Gameplay makes no network request at all. The web app’s service worker never intercepts or caches <code>api.brawlhalla.com</code>. If a request fails, Forge says what went wrong and saves nothing.
            Export files and the calendar file (.ics) are created on your device and never uploaded.
          </p>
        </Card>
      </section>

      {/* ---------------------------------------------------------- */}
      <section id="help-terms" className="help-section" aria-labelledby="help-terms-h">
        <div className="help-section-head">
          <span className="eyebrow">Training terms</span>
          <h3 id="help-terms-h">Every word the trainer uses, in plain language</h3>
          <p className="muted help-section-lead">
            If a label on a card or a line in your exported report is unclear, it should be here. None of these terms imply a claim Forge cannot back up:
            ratings are yours, Elo comes from the Brawlhalla API, and nothing is measured from gameplay.
          </p>
        </div>
        <dl className="help-terms">
          {TERMS.map(([term, meaning]) => (
            <div key={term} className="help-term">
              <dt>{term}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------------------------------------------------------- */}
      <section id="help-shortcuts" className="help-section" aria-labelledby="help-shortcuts-h">
        <div className="help-section-head">
          <span className="eyebrow">Shortcuts</span>
          <h3 id="help-shortcuts-h">Keyboard controls in the Replay viewer</h3>
          <p className="muted help-section-lead">Shortcuts work while the viewer has focus and you are not typing in a text field.</p>
        </div>
        <div className="help-shortcut-grid">
          {SHORTCUTS.map(([keys, action]) => (
            <div key={keys} className="help-shortcut card">
              <kbd className="help-kbd">{keys}</kbd>
              <span>{action}</span>
            </div>
          ))}
        </div>
        <div className="help-section-head" style={{ marginTop: 24 }}>
          <span className="eyebrow">Everywhere in Forge</span>
          <h4>Global shortcuts and the shortcut sheet</h4>
          <p className="muted help-section-lead">
            These keys work anywhere in Forge except while you are typing in a text field. Press <kbd>?</kbd> to open the shortcut sheet at any time, and
            remap any of them in Settings → Keyboard shortcuts.
          </p>
        </div>
        <div className="help-shortcut-grid">
          {SHORTCUT_DEFS.map((d) => (
            <div key={d.id} className="help-shortcut card">
              <kbd className="help-kbd">{d.defaultKey}</kbd>
              <span>
                {d.label}
                {d.view ? ' (default)' : ''}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- */}
      <section id="help-guides" className="help-section" aria-labelledby="help-guides-h">
        <div className="help-section-head">
          <span className="eyebrow">Practice guides</span>
          <h3 id="help-guides-h">Learning to practise and review on purpose</h3>
          <p className="muted help-section-lead">
            {counts.guides} guides · {counts.sections} sections. Written for players who want a method, not a list of tricks: how to use the game’s own
            training mode and replay viewer well, how to check a move yourself and record what you saw, how to set up your screen and controls, and how to
            shape a practice session. Each guide carries its own
            badge — community knowledge or Forge-authored method — and none is verified by Forge. There are no weapon combos or legend-specific
            instructions by design.
          </p>
        </div>
        <p className="small muted" style={{ marginBottom: 12 }}>
          Sections that link to a drill show a “Try it in Train” button; it opens that drill in Train and does nothing else. “Print this guide” sends the
          guide to your printer from your device.
        </p>
        <div className="guide-stack">
          {GUIDES.map((guide) => (
            <GuideArticle key={guide.id} guide={guide} go={go} />
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- */}
      <section id="help-faq" className="help-section" aria-labelledby="help-faq-h">
        <div className="help-section-head">
          <span className="eyebrow">Questions &amp; answers</span>
          <h3 id="help-faq-h">Straight answers to the usual questions</h3>
        </div>
        <div className="faq-list">
          {FAQ.map((item, i) => {
            const open = openFaq === i;
            return (
              <div key={item.q} className={`faq-item card ${open ? 'faq-open' : ''}`}>
                <button type="button" className="faq-q" aria-expanded={open} aria-controls={`faq-a-${i}`} id={`faq-q-${i}`} onClick={() => setOpenFaq(open ? null : i)}>
                  <span className="faq-mark" aria-hidden="true">
                    {open ? '−' : '+'}
                  </span>
                  <span>{item.q}</span>
                </button>
                <div id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`} hidden={!open} className="faq-a">
                  <p className="guide-p">{item.a}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="help-note">
          <strong>Still have a question?</strong>{' '}
          <a href="https://github.com/wukong0060/SAGE-Brawlhalla-Trainer/issues/new" target="_blank" rel="noopener noreferrer">
            Ask a question on the project’s GitHub page
          </a>
          . The link opens only when you press it; Forge itself sends nothing.
        </div>
      </section>

      {/* ---------------------------------------------------------- */}
      <section id="help-planned" className="help-section" aria-labelledby="help-planned-h">
        <div className="help-section-head">
          <span className="eyebrow">What’s planned</span>
          <h3 id="help-planned-h">The ideas register</h3>
          <p className="muted help-section-lead">
            Forge keeps a public list of 100 recommended additions, grouped into ten areas, each with a note on what it would do and how big it is. The
            roadmap in <code>docs/roadmap.md</code> shows what is already shipped.
          </p>
        </div>
        <span id="help-whats-new" className="anchor-target" aria-hidden="true" />
        <div className="help-two-col">
          <Card title="Recently added">
            <ul className="guide-list">
              <li><strong>3.0.0-remake.21:</strong> the bundled sample clip is now a 24-second, 1280×720 abstract demo — two plain markers, three scripted clash points (10.5 s, 12.0 s, 13.5 s), chapters on a progress bar, a burned-in frame counter and timecode, and a quiet tone with a short blip at each clash. It is still synthetic: not gameplay, not Brawlhalla footage, nothing downloaded. The topbar no longer repeats your player tag on every view (it stays in the sidebar player chip).</li>
              <li><strong>3.0.0-remake.20:</strong> pages open calmer — the repeated page-title header is gone, sidebar groups fold like subsections, and secondary cards on every view start collapsed so the main task stays in front. <strong>Forge calendar:</strong> seasonal and holiday windows (New Year, Valentine’s Day, spring, summer, autumn, Halloween, winter) shift the accent colour for the dark themes, and Home shows the current window with a short practice prompt; Paper and Contrast keep their palette, and the windows are not a game schedule. Settings → Appearance has a “Calendar event themes” switch, on by default, and older saved data loads unchanged.</li>
              <li><strong>3.0.0-remake.19:</strong> a refreshed look — darker Midnight surfaces, grouped sidebar navigation with labels, larger page titles, a new shield-and-diamond emblem and a wireframe lattice on the Home hero, all within the five themes. The Lab is reorganised into a card grid with a compact model-only note under the arena, the file inspector is rebuilt as a drop-or-browse panel with a structured result card (refused files show a red <em>Refused</em> result), and every file picker in the app is now a styled drop-or-browse control. Nothing changed in saved data, exports, network requests or the rules for imported files.</li>
              <li><strong>3.0.0-remake.18:</strong> a new <strong>My Gameplay</strong> view: import a local video, Forge runs the validation ladder (extension hint, leading bytes, header probe, 4 GB size cap) before opening it, plays it with the built-in media player, and keeps only the clip’s base name and verified header facts (format, size, duration, dimensions, codec, frame rate) in your local clip list. The video, its path and its frames are never stored or uploaded; after a reload, choose the same file again to play it. Frame sampling, analysis, YouTube study and coaching are not in this release.</li>
              <li><strong>3.0.0-remake.17:</strong> a new architecture for the AI gameplay-intelligence expansion (ADRs 0012–0016, <code>docs/AI_PLATFORM.md</code>): authorised local recordings may be analysed in later phases, YouTube study uses only the official embed and Data API on your press, and every analysis value will carry an evidence label (verified data, visual estimate, AI interpretation or unknown) with a confidence. No analysis or YouTube code ships in this release; every current boundary still holds.</li>
              <li><strong>3.0.0-remake.16:</strong> a community guide directory in the Library: 62 public guides, videos, wikis, threads and tournament pages as reference links only, each tagged with its creator, source, level, topics, an estimated patch-fragility and the date the link was last checked. Forge hosts and verifies none of them and fetches nothing until you press a link, which opens in a new tab. “Search everything” now finds directory links too.</li>
              <li><strong>3.0.0-remake.15:</strong> drill variants and rotation mode, session templates, repeat last session, a synthesised timer chime (off by default), difficulty-ramp suggestions and the guided first-three-sessions walkthrough on Train and Home.</li>
              <li>Ranked: pre-ranked checklist, stopping-rule warning, opponent style tags, session duration, Elo milestone markers drawn from synced snapshots only, a season archive and a crew / scrim log.</li>
              <li>Replays &amp; review: marker timestamp ranges, one-click loop of a marker range, suggested tag chips, a review streak, a shortcut sheet inside the viewer, compare-with-previous-review, and one-click “add to next day” for drill suggestions.</li>
              <li>Planning: multi-day pins, skip or move a planned block, reminders tied to a drill, rest-day markers, optional chime for due reminders, a weekly review prompt, a weekly digest on Home, a milestones card, a rest-week summary and a side-by-side week comparison.</li>
              <li>Accessibility: font size, a high-contrast theme, fuller keyboard navigation with visible focus outlines, data tables behind the Elo graph and practice-rhythm heatmap, redrawn reduced-motion coverage, ▲ / ▼ cues beside green/red colour, and larger phone tap targets.</li>
              <li>Help &amp; data: Library search across articles, guides and file types, “Try it in Train” links from guides, provenance badges, printable practice sheet and printable guides, a per-feature network table (below), the global shortcut sheet (<kbd>?</kbd>), per-view guided tours, “What’s new” on Home, a plain-language option, an export-everything button, a session-only repair log and a roster refresh diff notice.</li>
              <li>Lab file inspector: pick any file and Forge reads only its first bytes to show the file signature, the family it belongs to and any recognised header fields (image sizes, video and audio headers, archive and document headers, Bifrost stats/notes/frame logs and Forge’s own trial, drill-pack, script, profile and snapshot files). Executables, plugins, pickles and PEM files get a refusal card by name; the page carries a searchable reference of every signature and text kind, and nothing is uploaded or saved.</li>
              <li>Lab sparring and controls: choose the arena opponent (the dummy, a ghost captured from the last 60 inputs, or a scripted partner with adjustable approach, retreat, jump, attack and dodge tendencies), run at full, half or quarter speed, rewind one frame, save up to four states to jump back to, and load trials, drill packs, dummy scripts, opponent profiles and snapshots through the file inspector.</li>
              <li>Calendar export in Settings → Data: a one-way .ics file of the next two weeks of planned sessions and your reminders (no alarms, no sync back). Reminders and goals also get their own CSV exports, and the backup checksum is shown after export and in the restore preview.</li>
              <li>All replay notes in one bundle file, exported from Review and imported back along with several sidecars at once; existing notes are kept and notes with the same id are replaced.</li>
              <li>Share this week from the weekly calendar: a plain-text summary or a small JSON week plan with only focus areas and drill ids, plus a read-only preview for a shared plan file that never touches your own plan.</li>
              <li>Help search: one box across the sections, guides and answers, matched by every word and running on this device only.</li>
              <li>A fifth practice guide: <em>Checking a move yourself: a Training Mode observation procedure</em> (Forge-authored method: fix the setup, step through one move at a time with frame step, repeat three runs, and write down the patch and anything the screen did not show).</li>
              <li><strong>Patterns in your log</strong> on Progress: your own logged drills and ranked sets grouped by time of day, and a comparison of ranked sets in weeks with logged drills against weeks without — labelled as a hint from your log, not evidence of cause.</li>
              <li><strong>From your review notes</strong> on Train: when a recent replay note has a next action or a mistake marker, a matching drill is suggested by area; nothing opens or is logged until you press Open.</li>
              <li>Two more practice guides: <em>Screen and controls: set up your practice space</em> (camera, visibility, presets, toggles and display options, marked as community knowledge with “check your current menu”) and <em>Session structure: how long to practise and how to progress</em> (Forge-authored method: session lengths, the deliberate-practice cycle and progression gates).</li>
              <li>Legend cards in the Library: open a legend for a game-style card with its official portrait, weapon icons and stat bars, <strong>Save card as PNG</strong> to download it as an image (drawn on your device, no network), compare two legends’ base stats and shared weapons, and <strong>Roll a legend</strong> — optionally limited to one weapon — to pick one at random for today’s session.</li>
              <li>Train drill picker: search drills by title, summary or step, filter by area and tier, and “Surprise me” starts a random drill from the matching set.</li>
              <li>Tracker, a new view between Ranked and Review: look up a Brawlhalla player by their numeric ID (the v1 API has no search by name — ID numbers are shown on the ladders), keep up to 12 tracked players with a rating comparison against your own synced rating, cache the top 100 of the 1v1, 2v2, 3v3 or solo 2v2 ladder for a chosen region with region, name and minimum-games filters, export the filtered table as CSV, and read power rankings built from it (best win rates, regional leaders, the main legends of the players you track, and where your rating would land among the cached rows — labelled as not your real ladder place).</li>
              <li>An About page, opened from “About this build” in the sidebar or Settings: storage key and schema, content version, what is bundled, credits, and the list of what this build does not do.</li>
              <li>Arena, a fourth theme in Settings → Appearance: sharp corners, uppercase headings and an ember-orange glow — a game-like look for the same screens.</li>
              <li>Exports that cover more of your log: event debriefs get their own CSV, the Markdown report lists goals, reminders and event debriefs, and the event log includes every record type.</li>
              <li>Shortcuts into Help: Settings → <em>Where your data lives</em> and the Replay viewer’s tips jump straight to the matching section here.</li>
              <li>Goals and targets in Progress: weekly counts, an area check-in score or a ranked rating, measured from what you already log.</li>
              <li>Weekly calendar on Progress, with in-app reminders you tick off (never system notifications).</li>
              <li>Tournament and event debriefs in Ranked, with a running record across events.</li>
              <li>This Help section: the training loop, a plain-language glossary, more answers, and all five practice guides laid out to read comfortably.</li>
              <li>A–B loop and a bundled sample clip in the Replay viewer.</li>
            </ul>
          </Card>
          <Card title="Next up">
            <ul className="guide-list">
              <li>Compile the desktop shell on a machine with Rust (a GitHub Actions workflow is ready).</li>
              <li>A design-token pass to match your colour and layout brief.</li>
              <li>Patch-tagged variants for drills and library entries.</li>
              <li>Further review-note prompts: next actions and mistake markers already suggest a drill on Train.</li>
            </ul>
          </Card>
        </div>
        <div className="help-note">
          <IconHelp size={16} /> <strong>Still stuck?</strong> This page and the About page are the two places where Forge’s limits are spelled out in full — the
          working screens stay focused on the job at hand. The full written side of the project is in <code>README.md</code>, <code>docs/roadmap.md</code>,
          <code>docs/recommendations.md</code> and the architecture decisions under <code>docs/decisions/</code>.
        </div>
      </section>
        </>
      )}
    </div>
  );
}
