// Compares a draft prospectus with the final one and ranks what is new.
// Plain rules, no AI calls: the same two files always give the same list.

const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';
const DATE = new RegExp(`\\b(${MONTHS})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d\\d|19\\d\\d)\\b`, 'gi');

const flat = s => s.replace(/\s+/g, ' ').trim();
const words = s => s.toLowerCase().replace(/draft red herring prospectus|red herring prospectus/g, 'prospectus')
  .replace(/[^a-z0-9%.]+/g, ' ').replace(/\.(?!\d)/g, ' ').trim().split(' ');
// Numbers are masked so that a sentence with updated figures still matches its older version.
const shingles = w => {
  const m = w.map(x => /\d/.test(x) ? '#' : x), out = new Set();
  for (let i = 0; i + 2 < m.length; i++) out.add(m.slice(i, i + 3).join(' '));
  return out;
};

export const datesIn = s => [...s.matchAll(DATE)].map(m => new Date(`${m[1]} ${m[2]}, ${m[3]} UTC`)).filter(d => !isNaN(d));

/** Text with one form feed per page -> sentences with their PDF page number. */
export const sentences = text => text.split('\f').flatMap((p, i) =>
  flat(p).split(/(?<=[a-z\d)”"][.;:])\s+(?=[A-Z“"(\d])/).map(s => ({ page: i + 1, text: s.trim(), w: words(s) }))
    .filter(x => x.w.length >= 9 && x.w.length <= 220 && /[a-z]{4}/.test(x.text)));

/** The date printed on the cover, e.g. "Dated September 11, 2025". */
export const coverDate = text => {
  for (const p of text.split('\f').slice(0, 5)) {
    const m = flat(p).match(new RegExp(`dated:?\\s+((?:${MONTHS})\\s+\\d{1,2},?\\s+20\\d\\d)`, 'i'));
    if (m) return datesIn(m[1])[0];
  }
  return null;
};

/** Sentences of `to` with little or no counterpart anywhere in `from`. */
export const onlyIn = (to, from) => {
  const seen = new Set(from.flatMap(x => [...shingles(x.w)]));
  return to.filter(x => {
    const g = shingles(x.w);
    let hit = 0;
    for (const k of g) if (seen.has(k)) hit++;
    return hit / g.size < 0.6;
  });
};

const SIGNALS = [
  ['official action', 5, /summons|show cause notice|\bsuspended\b|\bsuspension\b|debarred|blacklisted|\bseized\b|search and seizure|\bpenalty of\b|prosecution|adjudication|\bFIR\b|enforcement directorate|revenue intelligence|raided|\brecall(ed)?\b|cancelled our|rejected (by|our)/i],
  ['complaint or allegation', 5, /whistle-?\s?blower|\bcomplaint\b|allegation|alleging|alleged/i],
  ['loss or default', 4, /\b(incurred|experienced|reported|recorded)\b.{0,30}\bloss(es)?\b|\bdefaulted\b|non-performing|downgrade|qualified opinion/i],
  ['people leaving', 3, /\bresigned\b|\bresignation of\b/i],
  ['accident or stoppage', 4, /\bfire (broke|accident|incident)|\bfatal|\bexplosion\b|shut ?down of our|\bstrike by\b|\bterminated\b/i],
  ['new business or deal', 3, /new line of business|do not have prior experience|has been awarded|letter of award|letter of intent|entered into an? (agreement|share purchase)|acquired/i],
];
const ABOUT_US = /\bour (company|subsidiar|promoter|director|registration|manufacturing|facility)|\bthe company\b|\bwe\b/i;
const MAYBE = /\b(may|could|might|would|cannot assure|no assurance|if we|any (such|failure|delay))\b/i;
const HAPPENED = /\b(received|issued|paid|suspended|filed|denied|directed|experienced|incurred|resigned|won|awarded|terminated|rejected|not accepted|disputed|submitted|commenced|settled)\b/i;
// The IPO's own paperwork, general law, accounting policy and tables are new in every final prospectus.
const ROUTINE = [
  /in-principle approval|bid\/ ?offer|anchor investor|book running|registrar to the|consent (letter|dated)|certificate dated|due diligence|resolution (passed|dated)|\bUPI\b|allotment|depositor(y|ies)|\bASBA\b|price band|offer price|material contracts/i,
  /\b(Act|Code|Rules|Regulations),? (19|20)\d\d\b.{0,80}\b(provides|prescribes|requires|empowers|aims|governs|replaces|amended|consolidates|seeks|notified)/i,
  /ind as|recognised (in|as|at)|fair value|carrying amount|lease liabilit|deferred tax|actuarial|financial instrument|amortis/i,
  /source: |industry report|market size|\bCAGR\b|\bGDP\b/i,
];
const digits = s => (s.match(/\d/g) ?? []).length / s.length;

export const score = (s, draftDate) => {
  const why = [];
  let n = 0;
  for (const [name, w, re] of SIGNALS) if (re.test(s)) { n += w; why.push(name); }
  const late = draftDate && datesIn(s).some(d => d > draftDate);
  if (late) { n += 3; why.push('dated after the draft'); }
  if (HAPPENED.test(s)) n += 2;
  if (ABOUT_US.test(s)) n += 2;
  if (/₹\s?[\d(]/.test(s)) n += 1;
  if (MAYBE.test(s) && !late) n -= 4;
  for (const re of ROUTINE) if (re.test(s)) n -= 4;
  if (digits(s) > 0.18 || /^(particulars|name of|nature of case|sr\.? no)/i.test(s) || (s.match(/ - |\bNil\b/g) ?? []).length > 5) n -= 8;
  return { score: n, why };
};

// Two passages that share an exact amount or an unusual date describe the same event.
const keys = s => new Set([...s.matchAll(/₹\s?[\d,]*\d\.\d\d|\b\d{7}\b/g)].map(m => m[0].replace(/\s/g, '')));
const sameFacts = (a, b) => { const k = keys(a); return [...keys(b)].some(x => k.has(x)); };
const overlap = (a, b) => { let n = 0; for (const k of a) if (b.has(k)) n++; return n / Math.min(a.size, b.size); };

/** New passages, best first. Neighbouring sentences and repeats are folded into one item. */
export const rankNew = (draftText, finalText, { draftDate = coverDate(draftText) } = {}) => {
  const fresh = onlyIn(sentences(finalText), sentences(draftText));
  const rated = fresh.map((x, i) => ({ ...x, i, ...score(x.text, draftDate) }))
    .filter(x => x.score >= 5 && x.why.some(w => w !== 'dated after the draft'))
    .sort((a, b) => b.score - a.score || a.page - b.page);
  const groups = [];
  for (const x of rated) {
    const g = shingles(x.w);
    const home = groups.find(o => overlap(g, o.g) > 0.5 || ((o.pages.has(x.page) && Math.abs(o.i - x.i) <= 3) || sameFacts(o.text, x.text)));
    if (home) { home.pages.add(x.page); home.also.push({ page: x.page, text: x.text }); continue; }
    groups.push({ i: x.i, g, page: x.page, text: x.text, score: x.score, why: x.why, pages: new Set([x.page]), also: [] });
  }
  // A company repeats what matters: in the risk factors, the litigation chapter and the accounts.
  for (const o of groups) o.score += Math.min(3, o.pages.size - 1);
  return {
    draftDate, newSentences: fresh.length,
    items: groups.sort((a, b) => b.score - a.score || a.page - b.page)
      .map((o, k) => ({ rank: k + 1, score: o.score, page: o.page, pages: [...o.pages].sort((a, b) => a - b), why: o.why, text: o.text, also: o.also })),
  };
};

const num = s => Number(s.replace(/[,₹\s]/g, ''));
// Amounts are read only from the "use of the money" table, which always ends in general corporate purposes.
const USE_OF_MONEY = /net proceeds.*general corporate purposes|general corporate purposes.*net proceeds/i;
const LABELS = [
  ['Offer for sale (shares)', /offer for sale of up to ([\d,]{5,})/i],
  ['Offer for sale by first seller (shares)', /comprising up to ([\d,]{5,}) equity shares/i],
  ['Offer for sale by second seller (shares)', /comprising up to [\d,]{5,} equity shares.{0,160}?and up to ([\d,]{5,}) equity shares/i],
  ['Fresh issue (shares)', /fresh issue of up to ([\d,]{5,})/i],
  ['Fresh issue (amount)', /fresh issue.{0,120}?aggregating (?:up )?to ₹\s?([\d,.]+\d)/i],
  ['Debt repayment', /(?:re-?payment|pre-?payment)[^₹]{0,200}?borrowings(?:(?!\d[\d,]*\.\d\d)[^₹]){0,80}?\s(\d[\d,]*\.\d\d)\b/i, USE_OF_MONEY],
  ['Working capital', /working capital requirements(?:(?!\d[\d,]*\.\d\d)[^₹]){0,60}?\s(\d[\d,]*\.\d\d)\b/i, USE_OF_MONEY],
  ['New project', /setting up (?:of )?a new project\s+(\d[\d,]*\.\d\d)/i, USE_OF_MONEY],
];

/** Headline figures that appear in both documents with different values. */
export const changedFigures = (draftText, finalText) => {
  const find = (text, re, only) => {
    const pages = text.split('\f');
    for (let i = 0; i < pages.length; i++) { const p = flat(pages[i]); const m = (!only || only.test(p)) && p.match(re); if (m) return { page: i + 1, raw: m[1], value: num(m[1]) }; }
    return null;
  };
  return LABELS.flatMap(([label, re, only]) => {
    const a = find(draftText, re, only), b = find(finalText, re, only);
    return a && b && a.value !== b.value ? [{ label, draft: a, final: b, change: +((b.value / a.value - 1) * 100).toFixed(1) }] : [];
  });
};
