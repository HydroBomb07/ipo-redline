import fs from 'node:fs';
import path from 'node:path';
import { ROOT, VERIFIED, loadReports, reportHash } from './lib.mjs';

const OUT = path.join(ROOT, 'dist');
const SITE = 'https://hydrobomb07.github.io/ipo-redline/';
const REPO = 'https://github.com/HydroBomb07/ipo-redline';
const reports = loadReports();
const verified = fs.existsSync(VERIFIED) ? JSON.parse(fs.readFileSync(VERIFIED, 'utf8')) : {};
for (const r of reports) if (verified[r.slug]?.reportHash !== reportHash(r))
  throw new Error(`${r.slug} has changed since its quotes were checked. Run: npm run verify`);

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const redline = line => line.map(p => typeof p === 'string' ? esc(p)
  : p.del ? `<del${short(p.del)}><span class="sr">draft: </span>${esc(p.del)}</del> `
  : `<ins${short(p.ins)}><span class="sr">final: </span>${esc(p.ins)}</ins>`).join('');
const short = s => s.length < 16 ? ' class="keep"' : '';
const plain = line => line.map(p => typeof p === 'string' ? p : p.ins ?? '').join('');
const totalChecks = reports.reduce((n, r) => n + verified[r.slug].checks, 0);

const page = ({ title, description, body, depth = '' }) => `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}share-card.png">
<meta property="og:image:alt" content="Four risks that climbed between the draft and final prospectus">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#dfe7f5">
<link rel="icon" href="${depth}icon.svg" type="image/svg+xml">
<link rel="preload" href="${depth}fonts/anek-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${depth}styles.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><a class="brand" href="${depth || './'}">IPO <span>Redline</span></a><a href="${depth || './'}#method">How we check</a></header>
<main id="main">
${body}
</main>
<footer>
<p><strong>This is not investment advice.</strong> IPO Redline shows what changed between two public documents. It does not tell you to apply or to avoid. We are not registered with SEBI and have no link to these companies.</p>
<p>We pick the changes we think matter most, so this is not a full list. Read the final prospectus before you decide.</p>
<p>Found a mistake? Write to <a href="mailto:whatthefreakiness@gmail.com">whatthefreakiness@gmail.com</a> and we will check it against the page.</p>
<p><a href="${REPO}">See the code and the full list of risks that moved</a></p>
</footer>
</body>
</html>`;

const sheet = (r, side, s) => {
  const name = side === 'draft' ? 'Draft' : 'Final';
  const head = `<h3>${name}<span>${esc(r[side].date)}</span></h3>`;
  if (s.absent) return `<div class="sheet ${side} blank">${head}<p>${esc(s.note ?? 'Not in the draft. This happened after it was filed.')}</p></div>`;
  const text = s.table
    ? `<p class="figure">${esc(s.display)}</p><p class="kind">Figures from a table</p>`
    : `<blockquote>“${s.quote.map(esc).join(' […] ')}”</blockquote>`;
  const mb = verified[r.slug].documents[side].megabytes;
  return `<div class="sheet ${side}">${head}${text}<p class="cite"><a href="${esc(r[side].url)}#page=${s.page}">PDF page ${s.page}<span class="sr"> of the ${side} prospectus</span></a> (${mb} MB)</p></div>`;
};

const RULE = 'https://www.livelaw.in/law-firms/law-firm-articles-/the-drhp-rulebook-law-firms-articles-293635';
const rank = (r, m) => `<li><span class="move">${m.from ? `<del class="keep"><span class="sr">draft: </span>No. ${m.from}</del> ` : ''}<ins class="keep"><span class="sr">final: </span>No. ${m.to}</ins></span><span>${esc(m.label)}${m.from ? '' : ' <em>(not on the draft’s list of risks)</em>'}<span class="cite">${m.from ? `Draft <a href="${esc(r.draft.url)}#page=${m.fromPage}">page ${m.fromPage}</a>, final` : 'Final'} <a href="${esc(r.final.url)}#page=${m.toPage}">page ${m.toPage}</a></span></span></li>`;
const ranking = r => r.climbs?.length ? `<section class="ranking"><h2>What moved up its own list of risks</h2>
<p>Companies must <a href="${RULE}">list their risks with the most important first</a>. So a risk that jumps up the list is one the company now ranks as more important. We do not know why it moved.</p>
<ul>${r.climbs.map(m => rank(r, m)).join('')}</ul></section>` : '';

const reportPage = r => {
  const d = verified[r.slug].documents;
  const others = reports.filter(o => o !== r);
  return page({
    depth: '../', title: `${r.company} IPO: what changed since the draft`,
    description: `${plain(r.changes[0].line)}. See the draft and final prospectus side by side, with page numbers.`,
    body: `<section class="intro">
<h1>${esc(r.company)}</h1>
<p class="lede">${esc(r.business)}. ${r.status ? esc(r.status) : `Bidding runs ${esc(r.bidding)}`}.</p>
<p>We picked ${r.changes.length} changes that matter from the ${d.draft.pages}-page draft and the ${d.final.pages}-page final prospectus.</p>
</section>
${r.changes.map(c => `<article class="change" id="${c.id}">
<h2 class="redline">${redline(c.line)}</h2>
<div class="words"><p>${esc(c.explain)}</p>${c.company ? `<p class="reply"><strong>The company’s side.</strong> ${esc(c.company)}</p>` : ''}${c.note ? `<p>${esc(c.note)}</p>` : ''}</div>
<div class="pair">${sheet(r, 'draft', c.draft)}${sheet(r, 'final', c.final)}</div>
</article>`).join('\n')}
${ranking(r)}
<nav class="others" aria-label="Other reports"><h2>Other reports</h2><ul>${others.map(o => `<li><a href="../${o.slug}/"><strong>${esc(o.company)}</strong><span class="redline">${redline(o.changes[0].line)}</span></a></li>`).join('')}</ul></nav>`,
  });
};

const home = page({
  title: 'IPO Redline: what companies changed before their IPO',
  description: 'Companies file a draft prospectus, then a final one. See what changed, with both pages quoted.',
  body: `<section class="hero">
<h1>Companies rewrite their IPO papers before you can apply. Here is what changed.</h1>
<ul class="lines">${reports.map(r => `<li><a href="${r.slug}/"><span class="who">${esc(r.company)}</span><span class="redline">${redline(r.changes[0].line)}</span><span class="more">See ${r.changes.length} changes</span></a></li>`).join('')}</ul>
<p class="key"><del>Blue, struck out</del> was in the draft. <ins>Red</ins> is new in the final. The sentences are our summaries. Each report shows the original wording.</p>
</section>
<section class="found">
<h2>Companies rank their own risks. Watch what climbs.</h2>
<p>A prospectus must <a href="${RULE}">list its risks with the most important first</a>. We compared the top 10 in the final with the full list in the draft, for seven IPOs. In every one, at least one risk was new to the list or had jumped 10 places or more. Here is what moved in the four we wrote up.</p>
<ul class="climbs">${reports.flatMap(r => (r.climbs ?? []).map(m => rank(r, { ...m, label: `${r.company}: ${m.label.replace(/^(The|Its|Possible|Notices) /, w => w.toLowerCase())}` }))).join('')}</ul>
<p>A higher rank is not proof of wrongdoing. The regulator or the lawyers may have asked for the new order. And seven IPOs cannot speak for all of them.</p>
</section>
<section class="method" id="method">
<h2>How we check</h2>
<ol>
<li><strong>We start with the official PDFs.</strong> They come from the stock exchanges or the company’s own website.</li>
<li><strong>Software compares the two versions.</strong> It flags hundreds of differences, most of them routine, and lines up the two lists of risks.</li>
<li><strong>We choose what to show, with help from AI.</strong> We look for changes that affect who gets the money, what the business earns, or what could go wrong.</li>
<li><strong>Software checks the evidence.</strong> The site will not publish unless every quote is on the page we cite. It made ${totalChecks} checks for these ${reports.length} reports.</li>
</ol>
<p>The check proves the words are on the page. It cannot prove our explanation is right, so follow the page link and read it yourself.</p>
</section>`,
});

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(path.join(ROOT, 'src'), OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), home);
for (const r of reports) {
  fs.mkdirSync(path.join(OUT, r.slug));
  fs.writeFileSync(path.join(OUT, r.slug, 'index.html'), reportPage(r));
}
console.log(`Built ${reports.length + 1} pages.`);
