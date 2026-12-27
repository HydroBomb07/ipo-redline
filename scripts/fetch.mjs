// Downloads the official prospectuses and extracts their text, one form feed per page.
// Needs pdftotext (Poppler) on the PATH.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SOURCES, loadReports } from './lib.mjs';

fs.mkdirSync(SOURCES, { recursive: true });
const docs = loadReports().flatMap(r => [r.draft, r.final]);
await Promise.all(docs.map(async d => {
  const pdf = path.join(SOURCES, `${d.file}.pdf`);
  if (!fs.existsSync(pdf)) {
    const res = await fetch(d.url, { headers: { 'user-agent': 'Mozilla/5.0' } });
    const body = Buffer.from(await res.arrayBuffer());
    if (!res.ok || body.subarray(0, 5).toString() !== '%PDF-') throw new Error(`${d.url} did not return a PDF (${res.status})`);
    fs.writeFileSync(pdf, body);
  }
  execFileSync('pdftotext', ['-enc', 'UTF-8', pdf, path.join(SOURCES, `${d.file}.txt`)]);
  console.log('ready', d.file);
}));
