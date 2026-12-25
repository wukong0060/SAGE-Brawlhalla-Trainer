/**
 * Renders the file-signature inspection page (docs/file-signatures.md) from
 * the bundled signature table. Pure: takes the parsed
 * packages/content/data/file-signatures.json and returns Markdown.
 * scripts/write-signatures-doc.mjs writes the page and
 * packages/content/test/content.test.ts fails when the page and the table
 * disagree — so the page cannot drift from the table.
 */

/** Disposition rows shown in the page summary. */
export const DISPOSITION_ROWS = [
  {
    id: 'inspect-header',
    label: 'Inspect header',
    meaning: 'The header fields may be read from the bytes already in memory; payloads are never decoded, imported or stored.',
  },
  {
    id: 'refuse-run',
    label: 'Refuse, never run',
    meaning: 'Named and declined: never opened, parsed, executed, loaded or stored.',
  },
];

const cell = (text) => String(text).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

const policyRows = [
  ['Origin', (p) => p.origin],
  ['Status', (p) => `${p.status} (Forge-authored, not retrieved from anywhere)`],
  ['Patch scope', (p) => p.patchScope],
  ['Evidence', (p) => p.evidence],
  ['Confidence', (p) => p.confidence],
  ['Limitations', (p) => p.limitations],
  ['Retrieved at', (p) => (p.retrievedAt === null ? 'never — authored for Forge' : p.retrievedAt)],
];

export function renderSignaturesDoc(data) {
  const signatures = data.signatures;
  const families = data.families;
  const policy = data.policy;
  const count = (disposition) => signatures.filter((s) => s.disposition === disposition).length;
  const refused = signatures.filter((s) => s.disposition === 'refuse-run').map((s) => `\`${s.id}\``);
  const lines = [];

  lines.push('# File-signature inspection page');
  lines.push('');
  lines.push('> Generated from `packages/content/data/file-signatures.json` by `scripts/write-signatures-doc.mjs`.');
  lines.push('> Do not edit this page by hand: change the table and run the script.');
  lines.push('> `packages/content/test/content.test.ts` fails when this page and the table disagree.');
  lines.push('');
  lines.push(
    `Forge's Lab file-signature inspector matches the leading bytes of a file **the player picks** against **${signatures.length} signatures in ${families.length} families**. A signature says what a file claims to be and nothing more: it does not prove the file is well formed, safe or complete, and the file extension is a hint that never decides a match. The table is policy, not a loader — no code path opens a file because it is listed, and matching a signature does not change any level in the [file-type registry](file-types.md). See [ADR 0010](decisions/0010-signature-inspection-and-share-formats.md) and the [content policy](content-policy.md).`,
  );
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push('| Disposition | What Forge does | Count |');
  lines.push('| --- | --- | --- |');
  for (const row of DISPOSITION_ROWS) {
    lines.push(`| ${row.label} (\`${row.id}\`) | ${cell(row.meaning)} | ${count(row.id)} |`);
  }
  lines.push('');
  if (refused.length > 0) {
    lines.push(`Refused by name (${refused.length}): ${refused.join(', ')}.`);
    lines.push('');
  }
  lines.push('## Policy');
  lines.push('');
  lines.push('| Field | Value |');
  lines.push('| --- | --- |');
  for (const [label, get] of policyRows) lines.push(`| ${label} | ${cell(get(policy))} |`);
  lines.push('');
  lines.push('## By family');
  for (const family of families) {
    const rows = signatures.filter((s) => s.family === family.id);
    lines.push('');
    lines.push(`### ${family.label}`);
    lines.push('');
    lines.push('| Id | Label | Container | Magic bytes | Extensions | Disposition | What Forge does |');
    lines.push('| --- | --- | --- | --- | --- | --- | --- |');
    for (const s of rows) {
      lines.push(
        `| \`${s.id}\` | ${cell(s.label)} | ${cell(s.container)} | \`${cell(s.magic)}\` | ${cell(
          s.ext.map((e) => `.${e}`).join(', '),
        )} | \`${s.disposition}\` | ${cell(s.reason)} |`,
      );
    }
  }
  lines.push('');
  return `${lines.join('\n')}`;
}
