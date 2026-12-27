// Indian prospectuses number their risk factors, most important first.
// This lines up the two numbered lists and shows which risks are new near the top or climbed.
const flat = s => s.replace(/\s+/g, ' ').trim();
const COMMON = new Set(('which could would adversely affect business results operations financial condition company their these other material adverse effect ' +
  'impact subject future failure prospects certain there including further period ended fiscals fiscal months three million lakhs crore about under against involving').split(' '));
const topic = s => new Set((s.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(w => !COMMON.has(w)));

/**
 * The numbered headings of the risk factor chapter, with PDF pages.
 * Tables and footnotes inside the chapter are numbered too, so the first "5." is often wrong.
 * Real risks are followed by paragraphs, footnotes by the next footnote. So take every candidate
 * and keep the 1, 2, 3... chain whose members are spaced furthest apart.
 */
export const riskList = text => {
  const pages = text.split('\f').map(p => p.replace(/\r/g, ''));
  const start = pages.findIndex((p, i) => i > 8 && /RISK FACTORS/.test(flat(p).slice(0, 400)) && /involves a (high )?degree of risk/i.test(flat(p)));
  if (start < 0) return [];
  let stop = pages.findIndex((p, i) => i > start + 5 && /SECTION (III|IV)\b/.test(flat(p).slice(0, 200)));
  if (stop < 0) stop = Math.min(pages.length, start + 70);
  const begins = [];
  let all = '';
  for (let i = start; i < stop; i++) { begins.push(all.length); all += pages[i] + '\n'; }

  const found = [];
  for (const m of all.matchAll(/(?:^[ \t]*|(?<=[.)]\s))(\d{1,3})\.\s+(?=[A-Z“"])/gm)) {
    const at = m.index + m[0].length, near = flat(all.slice(at, at + 300));
    const prose = (near.slice(0, 70).match(/\b[a-z]{2,}\b/g) ?? []).length >= 3;
    const like = (prose ? 0 : -1.2) + (/\b(we|our|us|may|could)\b/i.test(near.slice(0, 200)) ? 0.5 : 0) - (/\b(calculated|computed|certified|divided)\b/i.test(near.slice(0, 160)) ? 1 : 0);
    found.push({ n: +m[1], at, like, total: -Infinity, prev: null });
  }
  let last = null;
  for (const [i, x] of found.entries()) {
    if (x.n === 1) x.total = x.like;
    for (let j = 0; j < i; j++) {
      const y = found[j];
      if (y.n !== x.n - 1 || y.total === -Infinity) continue;
      const t = y.total + Math.min(x.at - y.at, 1500) / 1500 + x.like;
      if (t > x.total) { x.total = t; x.prev = y; }
    }
    if (!last || x.total > last.total) last = x;
  }
  const chain = [];
  for (let x = last; x; x = x.prev) chain.unshift(x);
  return chain.map((x, i) => {
    const body = flat(all.slice(x.at, Math.min(x.at + 600, chain[i + 1]?.at ?? Infinity)));
    const end = body.slice(60).search(/[a-z\d)][.]\s+[A-Z“]/);
    return { rank: x.n, page: start + begins.filter(b => b <= x.at).length, heading: end >= 0 ? body.slice(0, end + 62).trim() : body.slice(0, 260) };
  });
};

export const riskMoves = (draftText, finalText, { top = 10, jump = 10 } = {}) => {
  const a = riskList(draftText), b = riskList(finalText);
  const at = a.map(x => topic(x.heading));
  const moves = b.slice(0, top).map(x => {
    const g = topic(x.heading);
    let best = { score: 0, i: -1 };
    at.forEach((t, i) => {
      let n = 0; for (const w of g) if (t.has(w)) n++;
      const score = n / Math.max(1, Math.min(g.size, t.size));
      if (score > best.score) best = { score, i };
    });
    const was = best.score >= 0.45 ? a[best.i] : null;
    return { ...x, match: +best.score.toFixed(2), was, kind: !was ? 'new' : was.rank - x.rank >= jump ? 'climbed' : 'same' };
  });
  return { draftCount: a.length, finalCount: b.length, moves };
};
