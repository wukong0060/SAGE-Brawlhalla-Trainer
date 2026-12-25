/**
 * Renders the generated status page (docs/status.md) from the recommendations
 * register (docs/recommendations.md). Pure: takes the register Markdown and
 * returns Markdown. scripts/write-status-doc.mjs writes the page and
 * packages/content/test/content.test.ts fails when the page, the register and
 * the counts in docs/remaining-backlog.md disagree — so the status totals
 * cannot drift from the register rows.
 *
 * Status of a row, read from its first cell:
 *   partial — contains "Shipped (in part)"   (R81: cargo check only)
 *   shipped — contains "**Shipped**"
 *   open    — anything else ("**in part**" alone stays open: R88)
 */

const AREA_HEADING = /^## (\d+)\. (.+?) \(R(\d{2,3})–R(\d{2,3})\)\s*$/;
const ROW = /^\|\s*(R\d{2,3})\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*([SML])\s*\|\s*(.*?)\s*\|\s*$/;

export const STATUS_ROWS = [
  { id: 'shipped', label: 'Shipped' },
  { id: 'partial', label: 'Shipped in part' },
  { id: 'open', label: 'Open' },
];

/** Strip the bold marks the register uses to flag shipped rows, for the generated tables. */
function plain(text) {
  return String(text).replace(/\*\*/g, '').replace(/`/g, '').trim();
}

function cell(text) {
  return plain(text).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function classifyRegisterRow(recommendation, note) {
  if (/Shipped \(in part\)/i.test(recommendation)) return 'partial';
  if (/\*\*Shipped\*\*/i.test(recommendation)) return 'shipped';
  return 'open';
}

/**
 * Parse the register into areas and rows. Throws when the register is not
 * shaped as expected (missing ids, duplicates, a row outside an area), so a
 * hand edit that breaks the table fails the test instead of skewing counts.
 */
export function parseRegister(markdown) {
  const lines = String(markdown).replace(/\r\n/g, '\n').split('\n');
  const areas = [];
  const rows = [];
  let area = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const heading = line.match(AREA_HEADING);
    if (heading) {
      area = { order: Number(heading[1]), title: heading[2], from: heading[3], to: heading[4] };
      areas.push(area);
      continue;
    }
    if (line.startsWith('## ')) {
      area = null;
      continue;
    }
    const match = line.match(ROW);
    if (!match) continue;
    if (!area) throw new Error(`Register row ${match[1]} on line ${i + 1} is outside an area heading`);
    rows.push({
      id: match[1],
      area: area.title,
      areaOrder: area.order,
      recommendation: match[2],
      why: match[3],
      size: match[4],
      note: match[5],
      status: classifyRegisterRow(match[2], match[5]),
    });
  }
  const ids = rows.map((r) => r.id);
  if (new Set(ids).size !== ids.length) throw new Error('Register has duplicate row ids');
  const expected = Array.from({ length: 100 }, (_, i) => `R${String(i + 1).padStart(2, '0')}`);
  const missing = expected.filter((id) => !ids.includes(id));
  if (missing.length > 0) throw new Error(`Register is missing rows: ${missing.join(', ')}`);
  const extra = ids.filter((id) => !expected.includes(id));
  if (extra.length > 0) throw new Error(`Register has rows outside R01–R100: ${extra.join(', ')}`);
  return { areas, rows };
}

export function registerCounts(rows) {
  const by = (status) => rows.filter((r) => r.status === status);
  return {
    total: rows.length,
    shipped: by('shipped'),
    partial: by('partial'),
    open: by('open'),
  };
}

export function renderStatusDoc(markdown) {
  const { areas, rows } = parseRegister(markdown);
  const counts = registerCounts(rows);
  const lines = [];
  lines.push('# Status — generated from the recommendations register');
  lines.push('');
  lines.push('> Generated from [`recommendations.md`](recommendations.md) by `scripts/write-status-doc.mjs`.');
  lines.push('> Do not edit this page by hand: change the register row and run the script.');
  lines.push('> `packages/content/test/content.test.ts` fails when this page, the register rows');
  lines.push('> or the counts in [`remaining-backlog.md`](remaining-backlog.md) disagree.');
  lines.push('');
  lines.push(
    `The [register](recommendations.md) holds **${counts.total} candidate additions** in **${areas.length} areas**: **${counts.shipped.length} shipped**, **${counts.partial.length} shipped in part** and **${counts.open.length} open**. The [remaining backlog](remaining-backlog.md) classifies the open items; the [roadmap](roadmap.md) is the narrative ledger.`,
  );
  lines.push('');
  lines.push('## By area');
  lines.push('');
  lines.push('| Area | Items | Shipped | Shipped in part | Open |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const area of areas) {
    const inArea = rows.filter((r) => r.areaOrder === area.order);
    const n = (status) => inArea.filter((r) => r.status === status).length;
    lines.push(`| ${area.order}. ${cell(area.title)} | ${inArea.length} | ${n('shipped')} | ${n('partial')} | ${n('open')} |`);
  }
  lines.push(
    `| **Total** | **${counts.total}** | **${counts.shipped.length}** | **${counts.partial.length}** | **${counts.open.length}** |`,
  );
  lines.push('');
  lines.push(`## Open items (${counts.open.length})`);
  lines.push('');
  lines.push('| ID | Area | Recommendation | Size | Boundary note |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const row of counts.open) {
    lines.push(`| ${row.id} | ${row.areaOrder}. ${cell(row.area)} | ${cell(row.recommendation)} | ${row.size} | ${cell(row.note)} |`);
  }
  lines.push('');
  lines.push(`## Shipped in part (${counts.partial.length})`);
  lines.push('');
  lines.push('| ID | Area | What the register records | Size |');
  lines.push('| --- | --- | --- | --- |');
  for (const row of counts.partial) {
    lines.push(`| ${row.id} | ${row.areaOrder}. ${cell(row.area)} | ${cell(row.recommendation)} ${cell(row.note)} | ${row.size} |`);
  }
  lines.push('');
  lines.push('## How to update');
  lines.push('');
  lines.push('Mark the row in [`recommendations.md`](recommendations.md) (for example `— **Shipped** (`.17`): what shipped`),');
  lines.push('run `node scripts/write-status-doc.mjs`, then update the counts and the section C table in');
  lines.push('[`remaining-backlog.md`](remaining-backlog.md) — `content.test.ts` lists what is out of step.');
  lines.push('');
  return lines.join('\n');
}
