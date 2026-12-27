// Quick regression test for the engine on short made-up documents. Run: npm test
import assert from 'node:assert/strict';
import { rankNew, changedFigures } from './engine.mjs';
import { riskList, riskMoves } from './risks.mjs';
import { pageText } from './pdftext.mjs';

const filler = n => Array.from({ length: n }, (_, i) => `Page ${i} of ordinary prospectus text that says nothing in particular.`);
const risks = list => 'RISK FACTORS An investment in Equity Shares involves a high degree of risk.\n' + list.map((r, i) => `${i + 1}. ${r}`).join('\n');
const A = 'We depend on a small number of customers for most of our sales.';
const B = 'Monsoon flooding has closed our Surat warehouse several times.';
const C = 'The regulator fined our Company over late environmental filings.';
const others = Array.from({ length: 11 }, (_, i) => `${['Labour', 'Currency', 'Insurance', 'Power', 'Freight', 'Patent', 'Lease', 'Audit', 'Software', 'Export', 'Tariff'][i]} matters number ${['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'][i]} could disrupt us.`);
const draft = [`Dated September 11, 2025 Offer for sale of up to 5,000,000 equity shares`, ...filler(9), risks([A, ...others, B]), ''].join('\f');
const final = [`Dated December 19, 2026 Offer for sale of up to 4,000,000 equity shares`, ...filler(9), risks([A, B, C, ...others]),
  'Our Company received a show cause notice dated January 8, 2026 from the customs department.\nWe may in the future receive a show cause notice from any authority and this could adversely affect us.', ''].join('\f');

const r = rankNew(draft, final);
assert.equal(r.draftDate.toISOString().slice(0, 10), '2025-09-11');
assert.match(r.items[0].text, /January 8, 2026/, 'a dated official notice should rank first');
assert.equal(r.items[0].page, 12);
assert.ok(!r.items.some(x => /in the future receive/.test(x.text)), 'a hypothetical risk is not an event');
assert.equal(rankNew(draft, draft).items.length, 0, 'identical documents have no changes');

const [f] = changedFigures(draft, final);
assert.deepEqual([f.draft.value, f.final.value, f.change], [5000000, 4000000, -20]);
assert.equal(changedFigures(draft, draft).length, 0);

assert.equal(riskList(draft).length, 13);
const m = riskMoves(draft, final).moves;
assert.equal(m[0].kind, 'same');
assert.deepEqual([m[1].kind, m[1].was.rank], ['climbed', 13]);
assert.equal(m[2].kind, 'new');

// The browser reader must rebuild lines and spaces from positioned pieces of text.
const piece = (str, x, y, width, hasEOL = false) => ({ str, width, hasEOL, transform: [10, 0, 0, 10, x, y] });
assert.equal(pageText([piece('1.', 0, 700, 8), piece('We depend', 20, 700, 45), piece('on it.', 68, 700, 25), piece('Next line', 0, 688, 40), piece('.', 40, 688, 3)]),
  '1. We depend on it.\nNext line.');
assert.equal(pageText([]), '');
console.log('Engine tests passed.');
