import { backupFileName, backupToText, createBackup } from './backup';
import { buildCalendarIcs } from './ics';
import { buildPracticeSheet, printableText } from './print';
import {
  buildAnalysisReport,
  buildDrillLogCsv,
  buildEventLogJsonl,
  buildEventsCsv,
  buildGoalsCsv,
  buildRankedSetsCsv,
  buildRemindersCsv,
  exportDateStamp,
  type ExportFile,
  type ReportOptions,
} from './reports';
import type { Drill, PersistedState } from './types';

/**
 * "Export everything" (R63): every export Forge already offers, built one after
 * another from local state. The caller downloads them on the player's press;
 * the browser may ask once for permission to download several files. No new
 * export kind is introduced here — the same files Settings and Progress offer.
 */
export function buildAllExports(state: PersistedState, drills: readonly Drill[], now: Date, options: ReportOptions = {}): ExportFile[] {
  const backup = createBackup(state, now, options.appVersion);
  const report = buildAnalysisReport(state, now, options);
  const sheet = buildPracticeSheet(state, drills, now);
  return [
    { fileName: backupFileName(now), mime: 'application/json', text: backupToText(backup) },
    buildDrillLogCsv(state, now),
    buildRankedSetsCsv(state, now),
    buildEventsCsv(state, now),
    buildRemindersCsv(state, now),
    buildGoalsCsv(state, now, { minutesByDrill: options.minutesByDrill }),
    buildEventLogJsonl(state, now),
    report,
    buildCalendarIcs(state, drills, now, {}),
    {
      fileName: `sage-forge-practice-sheet-${exportDateStamp(now)}.txt`,
      mime: 'text/plain',
      text: printableText(sheet),
    },
  ];
}
