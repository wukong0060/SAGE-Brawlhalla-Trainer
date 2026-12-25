import { dateFromKey, WEEKDAY_SHORT, weekKeys, weekdayOfKey } from './calendar';
import { generateDailyPlan } from './plan';
import {
  APP_NAME,
  APP_VERSION,
  DIMENSION_LABELS,
  type Drill,
  type GuideBlock,
  type HelpGuide,
  type PersistedState,
} from './types';

/**
 * Plain-text builders behind the printable practice sheet (R60) and the
 * printable guide (R79). They only rearrange what is already on screen; the
 * web app shows the text in a print-only block and calls the browser's print
 * dialog on the player's press. Nothing is sent anywhere.
 */

export interface PrintableDoc {
  title: string;
  lines: string[];
}

/** One-page practice sheet for the Monday–Sunday week containing `anchor`. */
export function buildPracticeSheet(state: PersistedState, drills: readonly Drill[], anchor: Date, weekStartsOn = 1): PrintableDoc {
  const keys = weekKeys(anchor, weekStartsOn);
  const lines: string[] = [];
  lines.push(`${APP_NAME} practice sheet · week of ${keys[0]} to ${keys[6]} · generated on this device · ${APP_VERSION}`);
  lines.push('');
  let totalMinutes = 0;
  let plannedBlocks = 0;
  for (const key of keys) {
    const date = dateFromKey(key);
    if (!date) continue;
    const plan = generateDailyPlan(state, drills, date);
    const label = `${WEEKDAY_SHORT[weekdayOfKey(key)]} ${key}`;
    if (plan.restDay) {
      lines.push(`${label} — rest day`);
      continue;
    }
    if (plan.items.length === 0) {
      lines.push(`${label} — nothing planned`);
      continue;
    }
    totalMinutes += plan.totalMinutes;
    plannedBlocks += plan.items.length;
    lines.push(`${label} — ${DIMENSION_LABELS[plan.focus]} (${plan.totalMinutes} min)`);
    for (const item of plan.items) {
      lines.push(`  [ ] ${item.title} · ${item.minutes} min · tier ${item.tier}`);
    }
  }
  lines.push('');
  lines.push(`Planned: ${plannedBlocks} ${plannedBlocks === 1 ? 'block' : 'blocks'}, ${totalMinutes} minutes. For this week only — a suggestion, not a debt.`);
  lines.push('Each block: rate 1–5 afterwards and write one line about what helped. Results stay in Forge.');
  return { title: `Practice sheet ${keys[0]} to ${keys[6]}`, lines };
}

function blockLines(block: GuideBlock): string[] {
  switch (block.kind) {
    case 'paragraph':
      return [block.text];
    case 'list':
      return block.items.map((item, i) => (block.ordered ? `  ${i + 1}. ${item}` : `  - ${item}`));
    case 'steps':
      return block.items.map((item, i) => `  ${i + 1}. ${item}`);
    case 'callout':
      return [`[${block.tone.toUpperCase()}] ${block.title}: ${block.text}`];
    case 'table':
      return [block.columns.join(' | '), ...block.rows.map((row) => row.join(' | '))];
  }
}

/** Plain-text version of a single help guide for printing or saving as a text file. */
export function buildGuidePrintText(guide: HelpGuide): PrintableDoc {
  const lines: string[] = [];
  lines.push(guide.title);
  lines.push(`${APP_NAME} · ${guide.minutes} min read · source: ${guide.source}`);
  lines.push(`Status: ${guide.provenance.status} · confidence: ${guide.provenance.confidence}. ${guide.provenance.limitations}`);
  lines.push('');
  if (guide.summary.trim() !== '') {
    lines.push(guide.summary);
    lines.push('');
  }
  for (const section of guide.sections) {
    lines.push(section.heading.toUpperCase());
    if (section.lead) lines.push(section.lead);
    for (const block of section.blocks) lines.push(...blockLines(block));
    lines.push('');
  }
  return { title: guide.title, lines };
}

/** Join a printable document into one text block. */
export function printableText(doc: PrintableDoc): string {
  return `${doc.lines.join('\n')}\n`;
}
