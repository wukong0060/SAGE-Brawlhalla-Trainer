#!/usr/bin/env node
/**
 * Writes docs/file-types.md from packages/content/data/file-types.json.
 *
 *   node scripts/write-file-types-doc.mjs           # rewrite the page
 *   node scripts/write-file-types-doc.mjs --check   # exit 1 when the page is stale
 *
 * No dependencies, no network. The app never runs this: it is a developer
 * tool, and content.test.ts fails if the committed page differs from the
 * registry, so the capability page cannot drift.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderFileTypesDoc } from './file-types-doc.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'packages/content/data/file-types.json');
const OUT = join(ROOT, 'docs/file-types.md');

const data = JSON.parse(readFileSync(DATA, 'utf8'));
const doc = renderFileTypesDoc(data);

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(OUT, 'utf8');
  } catch {
    console.error('docs/file-types.md is missing; run node scripts/write-file-types-doc.mjs');
    process.exit(1);
  }
  if (current.replace(/\r\n/g, '\n') !== doc) {
    console.error('docs/file-types.md is out of date; run node scripts/write-file-types-doc.mjs');
    process.exit(1);
  }
  console.log('docs/file-types.md matches the registry.');
} else {
  writeFileSync(OUT, doc, 'utf8');
  console.log(`Wrote docs/file-types.md (${data.types.length} types in ${data.categories.length} categories).`);
}
