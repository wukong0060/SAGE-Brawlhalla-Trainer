/**
 * Renders the file-type capability page (docs/file-types.md) from the bundled
 * registry. Pure: takes the parsed packages/content/data/file-types.json and
 * returns Markdown. scripts/write-file-types-doc.mjs writes the page and
 * packages/content/test/content.test.ts fails when the page and the registry
 * disagree — so the capability page cannot drift from the registry.
 */

/** Labels shown in the page; content.test.ts checks they match FILE_SUPPORT_LABELS in the app. */
export const SUPPORT_ROWS = [
  { id: 'import-export', label: 'Import & export', meaning: 'Forge reads and writes it (only Forge’s own JSON backup format).' },
  { id: 'export', label: 'Export only', meaning: 'Forge writes it as a download; it is never imported back.' },
  { id: 'viewer', label: 'Plays in viewer', meaning: 'Played on-device in the Replay viewer and My Gameplay by the built-in media player when the codec is supported; My Gameplay validates the file bytes first.' },
  { id: 'filename-only', label: 'Name only', meaning: 'Stored in a replay note by file name; the file is never opened.' },
  { id: 'catalogued', label: 'Catalogued', meaning: 'Reference only; never opened, parsed, run, stored or written.' },
  { id: 'blocked', label: 'Blocked', meaning: 'Refused by design.' },
];

const cell = (text) => String(text).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

export function renderFileTypesDoc(data) {
  const types = data.types;
  const categories = data.categories;
  const count = (support) => types.filter((t) => t.support === support).length;
  const lines = [];

  lines.push('# File-type capability page');
  lines.push('');
  lines.push('> Generated from `packages/content/data/file-types.json` by `scripts/write-file-types-doc.mjs`.');
  lines.push('> Do not edit this page by hand: change the registry and run the script.');
  lines.push('> `packages/content/test/content.test.ts` fails when this page and the registry disagree.');
  lines.push('');
  lines.push(
    `Forge's file-type registry lists **${types.length} extensions in ${categories.length} categories**. Listing is not support: each row states what this build actually does with that format. The registry is policy, not a loader — no code path opens a file because it is listed. See [ADR 0005](decisions/0005-file-type-registry-and-exports.md) and the [content policy](content-policy.md).`,
  );
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push('| Support | What Forge does | Count |');
  lines.push('| --- | --- | --- |');
  for (const row of SUPPORT_ROWS) {
    lines.push(`| ${row.label} (\`${row.id}\`) | ${cell(row.meaning)} | ${count(row.id)} |`);
  }
  lines.push('');
  lines.push('## By category');
  for (const category of categories) {
    const rows = types.filter((t) => t.category === category.id);
    lines.push('');
    lines.push(`### ${category.label}`);
    lines.push('');
    lines.push('| Extension | Label | Support | What Forge does |');
    lines.push('| --- | --- | --- | --- |');
    for (const t of rows) {
      const label = SUPPORT_ROWS.find((r) => r.id === t.support)?.label ?? t.support;
      lines.push(`| \`.${t.ext}\` | ${cell(t.label)} | ${label} | ${cell(t.note)} |`);
    }
  }
  lines.push('');
  return `${lines.join('\n')}`;
}
