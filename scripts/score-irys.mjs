// Recounts the direct-question half of the Irys test from the saved answers in data/irys/.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const key = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/compare/examples.json'), 'utf8'));
let same = 0, total = 0;
for (const [slug, { company, result }] of Object.entries(key)) {
  const rows = fs.readFileSync(path.join(ROOT, 'data/irys', `${slug}-direct.txt`), 'utf8').split('\n')
    .map(l => l.split('\t')).filter(c => /^\d+$/.test(c[0]) && c.length >= 3);
  if (rows.length !== 10) throw new Error(`${slug}: expected 10 rows, found ${rows.length}`);
  const wrong = [];
  for (const [final, , draft] of rows) {
    const theirs = /^not on/i.test(draft) ? null : parseInt(draft, 10);
    const m = result.moves[final - 1], ours = m.was?.rank ?? null;
    // The program calls APPL's No. 1 new. Reading both pages shows it is the draft's No. 1, reworded.
    const checked = slug === 'appl' && m.rank === 1 ? 1 : ours;
    const ok = theirs === checked;
    total++; if (ok) same++; else wrong.push(`No. ${final}: Irys ${theirs}, checked list ${checked}`);
  }
  console.log(`${company}: ${10 - wrong.length} of 10${wrong.length ? ' (' + wrong.join('; ') + ')' : ''}`);
}
console.log(`Total: ${same} of ${total} draft ranks match our checked list.`);
