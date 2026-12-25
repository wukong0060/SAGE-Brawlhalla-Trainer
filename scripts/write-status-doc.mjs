#!/usr/bin/env node
/**
 * Writes docs/status.md from docs/recommendations.md.
 *
 *   node scripts/write-status-doc.mjs           # rewrite the page
 *   node scripts/write-status-doc.mjs --check   # exit 1 when the page is stale
 *
 * No dependencies, no network. The app never runs this: it is a developer
 * tool, and content.test.ts fails if the committed page differs from the
 * register, or if the counts in docs/remaining-backlog.md disagree with it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRegister, registerCounts, renderStatusDoc } from './status-doc.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'docs/recommendations.md');
const OUT = join(ROOT, 'docs/status.md');

const register = readFileSync(SOURCE, 'utf8');
let doc;
try {
  doc = renderStatusDoc(register);
} catch (error) {
  console.error(`docs/recommendations.md could not be parsed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
const counts = registerCounts(parseRegister(register).rows);

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(OUT, 'utf8');
  } catch {
    console.error('docs/status.md is missing; run node scripts/write-status-doc.mjs');
    process.exit(1);
  }
  if (current.replace(/\r\n/g, '\n') !== doc) {
    console.error('docs/status.md is out of date; run node scripts/write-status-doc.mjs');
    process.exit(1);
  }
  console.log(
    `docs/status.md matches the register (${counts.total} items: ${counts.shipped.length} shipped, ${counts.partial.length} in part, ${counts.open.length} open).`,
  );
} else {
  writeFileSync(OUT, doc, 'utf8');
  console.log(
    `Wrote docs/status.md (${counts.total} items: ${counts.shipped.length} shipped, ${counts.partial.length} in part, ${counts.open.length} open).`,
  );
}
