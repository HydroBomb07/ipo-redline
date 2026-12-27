// node scripts/compare.mjs draft.pdf final.pdf --name some-company [--blackboard]
// Writes out/<name>/changes.json and changes.md. With --blackboard, also stores the
// facts on Irys's Blackboard, where the final document's figures supersede the draft's.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, squash } from './lib.mjs';
import { rankNew, changedFigures } from './engine.mjs';
import { riskMoves } from './risks.mjs';
import { openBlackboard } from './blackboard.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--name');
const name = at >= 0 ? args[at + 1] : 'comparison';
const files = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
if (files.length !== 2 || !/^[a-z0-9-]+$/.test(name ?? '')) {
  console.error('Usage: node scripts/compare.mjs draft.pdf final.pdf --name some-company [--blackboard]');
  process.exit(1);
}

const read = f => f.endsWith('.txt') ? fs.readFileSync(f, 'utf8')
  : execFileSync('pdftotext', ['-raw', '-enc', 'UTF-8', f, '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
const [draft, final] = files.map(read);
// A scanned PDF has pages but no text. Reporting "no changes" for it would be a lie.
for (const [i, t] of [draft, final].entries()) {
  const p = t.split('\f').slice(0, -1), empty = p.filter(x => x.trim().length < 100).length;
  if (p.length < 20 || empty / p.length > 0.2) {
    console.error(`${files[i]}: ${empty} of ${p.length} pages have no readable text. Try another copy of the file.`);
    process.exit(1);
  }
}
const { draftDate, newSentences, items } = rankNew(draft, final);
const figures = changedFigures(draft, final);
const risks = riskMoves(draft, final);

// Nothing leaves the engine unless its words are on the page it cites.
const pages = final.split('\f').map(squash);
const unproven = items.filter(x => !pages[x.page - 1]?.includes(x.text));
if (unproven.length) throw new Error(`${unproven.length} passages were not found on their cited page`);

const out = path.join(ROOT, 'out', name);
fs.mkdirSync(out, { recursive: true });
const result = { name, draftDate: draftDate?.toISOString().slice(0, 10) ?? null, newSentences, figures, risks, items };
fs.writeFileSync(path.join(out, 'changes.json'), JSON.stringify(result, null, 2));
fs.writeFileSync(path.join(out, 'changes.md'), [
  `# ${name}: what changed`, '',
  `Draft dated ${result.draftDate ?? 'unknown'}. ${newSentences} sentences are new in the final prospectus; ${items.length} passed the filter.`,
  'This is a reading list, not a finished report. Read each passage on its page before repeating it.', '',
  ...(figures.length ? ['## Figures that changed', '', '| Figure | Draft | Final | Change |', '|---|---|---|---|',
    ...figures.map(f => `| ${f.label} | ${f.draft.raw} (p. ${f.draft.page}) | ${f.final.raw} (p. ${f.final.page}) | ${f.change}% |`), ''] : []),
  ...(risks.finalCount ? [`## The company's own top ${risks.moves.length} risks, and where they ranked in the draft`, '',
    '| Final | Draft | Risk |', '|---|---|---|',
    ...risks.moves.map(m => `| ${m.rank} (p. ${m.page}) | ${m.was ? `${m.was.rank} (p. ${m.was.page})` : 'no match'} | ${m.kind === 'same' ? '' : `**${m.kind}** `}${m.heading.replace(/\|/g, '/')} |`), ''] : []),
  '## New in the final, most important first', '',
  ...items.map(x => `${x.rank}. **Page ${x.pages.join(', ')}** (${x.why.join('; ')}): ${x.text}`), '',
].join('\n'));
console.log(`${name}: ${newSentences} new sentences, ${items.length} ranked, ${figures.length} changed figures -> out/${name}/`);

if (args.includes('--blackboard')) {
  const bb = await openBlackboard(out);
  try {
    const { blackboard_id: id } = await bb.call('bb_create', { task: `What changed between the draft and final prospectus of ${name}?` });
    const add = async (entries, worker_id) => entries.length
      ? (await bb.call('bb_add_entries', { blackboard_id: id, entries, worker_id })).created_entries : [];
    const doc = async (docName, text) => (await bb.call('bb_add_document', { blackboard_id: id, name: docName, text: squash(text.split('\f')[0]), sections: ['Cover'] }));
    await doc('draft', draft); await doc('final', final);

    // Pass 1: what the draft said. Pass 2: the final replaces it, and adds what is new.
    const fact = (f, side, more) => ({
      type: 'observation', label: f.label, content: `${f.label}: ${f[side].raw} (${side} prospectus)`, confidence: 0.9,
      source: { document: side === 'draft' ? 'doc_1' : 'doc_2', section: `PDF page ${f[side].page}`, evidence: f[side].raw }, ...more,
    });
    const old = await add(figures.map(f => fact(f, 'draft')), 'draft-reader');
    await bb.call('bb_iterate', { blackboard_id: id });
    await add(figures.map((f, i) => fact(f, 'final', { supersedes_entries: [old[i].id] })), 'final-reader');
    await add(items.map(x => ({
      type: 'observation', label: x.why[0], content: x.text, confidence: 0.8, tags: ['new-in-final', ...x.why],
      source: { document: 'doc_2', section: `PDF page ${x.page}`, evidence: x.text.slice(0, 200) },
    })), 'final-reader');
    for (const doc_id of ['doc_1', 'doc_2']) await bb.call('bb_mark_read', { blackboard_id: id, doc_id });

    // Read it back the way another agent would, and check that no outdated figure is still active.
    const { must_include_entries: live } = await bb.call('bb_synthesis', { blackboard_id: id });
    const stale = live.filter(e => old.some(o => o.id === e.id));
    if (stale.length) throw new Error(`${stale.length} draft figures are still active on the board`);
    if (live.length !== figures.length + items.length) throw new Error(`Expected ${figures.length + items.length} active entries, found ${live.length}`);
    await bb.call('bb_export', { blackboard_id: id, path: path.join(out, 'blackboard.html') });
    console.log(`Blackboard ${id}: ${old.length} draft figures superseded, ${live.length} current facts -> out/${name}/blackboard.html`);
  } finally { await bb.close(); }
}
