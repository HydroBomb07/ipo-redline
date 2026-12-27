// Checks every quote and figure against the page it cites, then records the result.
// The site will not build unless the record matches the current reports.
import fs from 'node:fs';
import path from 'node:path';
import { SOURCES, VERIFIED, claims, hash, loadReports, reportHash, squash } from './lib.mjs';

const cache = {};
const pagesOf = file => cache[file] ??= fs.readFileSync(path.join(SOURCES, `${file}.txt`), 'utf8').split('\f').map(squash);
const record = {}; let bad = 0, total = 0;

for (const r of loadReports()) {
  const list = claims(r);
  for (const c of list) {
    total++;
    const pages = pagesOf(r[c.side].file), needle = squash(c.text);
    const ok = c.kind === 'present'
      ? (pages[c.page - 1] ?? '').includes(needle)
      : !pages.join(' ').toLowerCase().includes(needle.toLowerCase());
    if (!ok) { bad++; console.error(`FAIL ${r.slug} ${c.side}${c.page ? ` p${c.page}` : ''} should be ${c.kind}: ${c.text}`); }
  }
  record[r.slug] = {
    reportHash: reportHash(r), checks: list.length,
    documents: Object.fromEntries(['draft', 'final'].map(s => [s, {
      pages: pagesOf(r[s].file).length - 1,
      megabytes: Math.round(fs.statSync(path.join(SOURCES, `${r[s].file}.pdf`)).size / 1e6),
      sha256: hash(fs.readFileSync(path.join(SOURCES, `${r[s].file}.pdf`))),
    }])),
  };
}
if (bad) { console.error(`${bad} of ${total} checks failed. Record not updated.`); process.exit(1); }
fs.writeFileSync(VERIFIED, JSON.stringify(record, null, 2) + '\n');
console.log(`All ${total} checks passed.`);
