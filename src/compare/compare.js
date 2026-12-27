// Compares two prospectuses inside the visitor's browser. Nothing is uploaded.
import { riskList, riskMoves } from './risks.js';
import { pageText } from './pdftext.js';

const $ = id => document.getElementById(id);
const form = $('form'), status = $('status'), result = $('result');
const flat = s => s.replace(/\s+/g, ' ');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
class Problem extends Error {}

let pdfjs;
const loadReader = async () => {
  pdfjs ??= await import('./vendor/pdf.min.js');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.js', import.meta.url).href;
  return pdfjs;
};

/** Reads from the cover to the end of the risk chapter, and no further. */
const readRisks = async (file, name, onPage) => {
  const lib = await loadReader();
  let doc;
  try {
    doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, verbosity: 0 }).promise;
  } catch (e) {
    throw new Problem(e?.name === 'PasswordException' ? `The ${name} PDF has a password. Save a copy without one, then try again.`
      : `We could not open the ${name} file. Check that it is a PDF and that it downloaded fully.`);
  }
  try {
    const pages = [];
    let start = -1;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const text = pageText((await page.getTextContent()).items);
      page.cleanup();
      pages.push(text);
      if (start < 0 && i > 9 && /RISK FACTORS/.test(flat(text).slice(0, 400)) && /involves a (high )?degree of risk/i.test(flat(text))) start = i;
      if (start > 0 && i >= start + 72) break;
      if (i === 15 && pages.join('').replace(/\s/g, '').length < 3000)
        throw new Problem(`The ${name} PDF looks like a scan, so there is no text to read. Try the copy on the exchange or company website.`);
      if (i % 4 === 0) onPage(i);
    }
    return { text: pages.join('\f'), start, isDraft: /DRAFT RED HERRING PROSPECTUS/i.test(flat(pages.slice(0, 3).join(' '))) };
  } finally { doc.destroy(); }
};

const row = m => {
  const move = el('span', { className: 'move' });
  if (m.was) move.append(el('del', { className: 'keep' }, el('span', { className: 'sr' }, 'draft: '), `No. ${m.was.rank}`), ' ');
  move.append(el('ins', { className: 'keep' }, el('span', { className: 'sr' }, 'final: '), `No. ${m.rank}`));
  const words = m.heading.length > 240 ? m.heading.slice(0, 240).replace(/\s\S*$/, '') + '…' : m.heading;
  return el('li', {}, move, el('span', {}, `“${words}”`,
    el('span', { className: 'cite' }, m.was ? `Draft page ${m.was.page}, final page ${m.page}` : `No match in the draft’s list. Final page ${m.page}`)));
};

const show = (r, { title, notes = [] }) => {
  const moved = r.moves.filter(m => m.kind !== 'same'), rest = r.moves.filter(m => m.kind === 'same');
  const h = el('h2', { tabIndex: -1 }, title);
  result.replaceChildren(h, ...notes.map(n => el('p', { className: 'warn' }, n)));
  result.append(el('p', {}, moved.length
    ? `${moved.length} of the final’s top ${r.moves.length} risks ${moved.length === 1 ? 'is' : 'are'} new to the list or climbed 10 places or more. The draft listed ${r.draftCount} risks and the final lists ${r.finalCount}.`
    : `None of the final’s top ${r.moves.length} risks is new or climbed 10 places. The draft listed ${r.draftCount} risks and the final lists ${r.finalCount}.`));
  if (moved.length) result.append(el('ul', {}, ...moved.map(row)));
  if (rest.length) result.append(el('details', {}, el('summary', {}, `The other ${rest.length} in the top ${r.moves.length}`), el('ul', {}, ...rest.map(row))));
  result.append(el('p', {}, 'Software matched these headings by their words. A risk that was rewritten can look new, so open both pages before you rely on it.'));
  result.hidden = false;
  h.focus({ preventScroll: true });
  result.scrollIntoView({ block: 'start' });
};

/** The risk chapters as text with page marks, ready to give to Irys or any other assistant. */
const chapter = (text, list) => {
  const pages = text.split('\f');
  return pages.slice(list[0].page - 1, list.at(-1).page + 1).map((p, i) => `[PDF page ${list[0].page + i}]\n${p}`).join('\n\n');
};
const addDownloads = (draft, final) => {
  const link = (label, text, name) => el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: name }, label);
  const next = $('next');
  next.querySelector('.files').replaceChildren(link('Save the draft’s risk chapter', draft, 'draft-risks.txt'), link('Save the final’s risk chapter', final, 'final-risks.txt'));
  next.hidden = false;
};

form.addEventListener('submit', async e => {
  e.preventDefault();
  const a = $('draft').files[0], b = $('final').files[0], button = form.querySelector('button');
  result.hidden = true; $('next').hidden = true; status.className = '';
  if (!a || !b) { status.className = 'warn'; status.textContent = `Choose the ${!a ? 'draft' : 'final'} PDF first.`; return; }
  button.disabled = true;
  try {
    status.textContent = 'Opening the PDFs…';
    const draft = await readRisks(a, 'draft', n => { status.textContent = `Reading the draft, page ${n}…`; });
    const final = await readRisks(b, 'final', n => { status.textContent = `Reading the final, page ${n}…`; });
    const la = riskList(draft.text), lb = riskList(final.text);
    for (const [list, name] of [[la, 'draft'], [lb, 'final']])
      if (list.length < 15) throw new Problem(`We could not find the numbered list of risks in the ${name} PDF. This works on Indian IPO prospectuses that have a “Risk Factors” chapter.`);
    if (!draft.isDraft && final.isDraft) throw new Problem('The two files look swapped. The one you chose as the final says “Draft Red Herring Prospectus” on its cover. Swap them and try again.');
    const r = riskMoves(draft.text, final.text), notes = [];
    if (draft.isDraft && final.isDraft) notes.push('Both files say “Draft Red Herring Prospectus” on the cover. Check that the second one is the final.');
    if (r.moves.filter(m => m.kind === 'new').length > 5) notes.push('Most of these risks have no match in the draft. Check that both files are from the same company.');
    status.textContent = '';
    show(r, { title: 'What moved in your two files', notes });
    addDownloads(chapter(draft.text, la), chapter(final.text, lb));
  } catch (err) {
    status.className = 'warn';
    status.textContent = err instanceof Problem ? err.message : 'Something went wrong while reading these files. Reload the page and try again, or send us the links to the two PDFs.';
    if (!(err instanceof Problem)) console.error(err);
  } finally { button.disabled = false; }
});

const examples = $('examples');
examples.addEventListener('click', async e => {
  const slug = e.target.closest('button')?.dataset.example;
  if (!slug) return;
  $('next').hidden = true; status.className = ''; status.textContent = '';
  try {
    const all = await (await fetch('./examples.json')).json();
    show(all[slug].result, { title: `What moved: ${all[slug].company}`, notes: all[slug].note ? [all[slug].note] : [] });
  } catch { status.className = 'warn'; status.textContent = 'The example did not load. Check your connection and try again.'; }
});

$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('question').textContent); $('copy').textContent = 'Copied'; }
  catch { getSelection().selectAllChildren($('question')); $('copy').textContent = 'Selected. Now copy it'; }
});

form.querySelector('button').disabled = false;
