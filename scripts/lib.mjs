import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCES = path.join(ROOT, 'sources');
export const VERIFIED = path.join(ROOT, 'data', 'verified.json');

export const loadReports = () => {
  const dir = path.join(ROOT, 'data', 'reports');
  return fs.readdirSync(dir).filter(f => f.endsWith('.json'))
    .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
    .sort((a, b) => a.order - b.order);
};

// Line breaks and spacing differ between PDFs, so compare on collapsed whitespace.
export const squash = s => s.replace(/\s+/g, ' ').trim();
export const hash = x => crypto.createHash('sha256').update(x).digest('hex');
export const reportHash = r => hash(JSON.stringify(r));

/** Every claim in a report that must be found in, or absent from, a source document. */
export const claims = report => {
  const out = [];
  const present = (side, page, text) => out.push({ kind: 'present', side, page, text });
  for (const [side, page, text] of report.facts ?? []) present(side, page, text);
  for (const m of report.climbs ?? []) {
    // A climb must show the same words under both numbers. A new risk is numbered in the final only.
    const at = (n, text) => /^\d+\. /.test(text) ? text : `${n}. ${text}`;
    present('final', m.toPage, at(m.to, m.check));
    if (m.from) present('draft', m.fromPage, at(m.from, m.check));
  }
  for (const c of report.changes) {
    for (const side of ['draft', 'final']) {
      const s = c[side];
      for (const text of s.absent ?? []) out.push({ kind: 'absent', side, text });
      for (const text of [...(s.quote ?? []), ...(s.check ?? [])]) present(side, s.page, text);
      if (!s.absent?.length && !s.quote?.length && !s.check?.length)
        throw new Error(`${report.slug}/${c.id}: the ${side} side has nothing to check`);
    }
    for (const key of ['explainCheck', 'companyCheck', 'noteCheck'])
      for (const [side, page, text] of c[key] ?? []) present(side, page, text);
    if (c.company && !c.companyCheck?.length) throw new Error(`${report.slug}/${c.id}: company response has no check`);
  }
  return out;
};
