#!/usr/bin/env node
/**
 * Writes docs/file-signatures.md from packages/content/data/file-signatures.json.
 *
 *   node scripts/write-signatures-doc.mjs           # rewrite the page
 *   node scripts/write-signatures-doc.mjs --check   # exit 1 when the page is stale
 *
 * No dependencies, no network. The app never runs this: it is a developer
 * tool, and content.test.ts fails if the committed page differs from the
 * table, so the inspection page cannot drift.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSignaturesDoc } from './signatures-doc.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'packages/content/data/file-signatures.json');
const OUT = join(ROOT, 'docs/file-signatures.md');

const data = JSON.parse(readFileSync(DATA, 'utf8'));
const doc = renderSignaturesDoc(data);

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(OUT, 'utf8');
  } catch {
    console.error('docs/file-signatures.md is missing; run node scripts/write-signatures-doc.mjs');
    process.exit(1);
  }
  if (current.replace(/\r\n/g, '\n') !== doc) {
    console.error('docs/file-signatures.md is out of date; run node scripts/write-signatures-doc.mjs');
    process.exit(1);
  }
  console.log('docs/file-signatures.md matches the table.');
} else {
  writeFileSync(OUT, doc, 'utf8');
  console.log(`Wrote docs/file-signatures.md (${data.signatures.length} signatures in ${data.families.length} families).`);
}
