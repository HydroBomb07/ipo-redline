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

const page = ({ title, description, body, depth = '', script = '' }) => `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}share-card.png">
<meta property="og:image:alt" content="Three risks that climbed between the draft and final prospectus. Asked what changed, Irys pointed out 4 of 21 moves. Asked about the order, it found all 21.">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#dfe7f5">
<link rel="icon" href="${depth}icon.svg" type="image/svg+xml">
<link rel="preload" href="${depth}fonts/anek-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${depth}styles.css">${script && `\n<script type="module" src="${script}"></script>`}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><a class="brand" href="${depth || './'}">IPO <span>Redline</span></a><nav><a href="${depth}compare/">Compare your own</a><a href="${depth || './'}#method">How we check</a></nav></header>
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
const RETAIL = 'https://www.businesstoday.in/markets/ipo-corner/story/jio-bccl-tempens-esds-among-top-subscribed-ipos-of-2026-even-as-retailers-remained-selective-569960-2026-11-27';
const rank = (r, m) => `<li><span class="move">${m.from ? `<del class="keep"><span class="sr">draft: </span>No. ${m.from}</del> ` : ''}<ins class="keep"><span class="sr">final: </span>No. ${m.to}</ins></span><span>${esc(m.label)}${m.from ? '' : ` <em>(${esc(m.draftNote ?? 'not on the draft’s list of risks')})</em>`}<span class="cite">${m.from ? `Draft <a href="${esc(r.draft.url)}#page=${m.fromPage}">page ${m.fromPage}</a>, final` : 'Final'} <a href="${esc(r.final.url)}#page=${m.toPage}">page ${m.toPage}</a></span></span></li>`;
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
<p class="own"><a href="compare/">Compare any draft and final prospectus yourself</a></p>
</section>
<section class="found">
<h2>Companies rank their own risks. Watch what climbs.</h2>
<p>A prospectus must <a href="${RULE}">list its risks with the most important first</a>. We compared the top 10 in the final with the full list in the draft, for seven IPOs. In every one, at least one risk was new to the list or had jumped 10 places or more. Here is what moved in the four we wrote up.</p>
<ul class="climbs">${reports.flatMap(r => (r.climbs ?? []).map(m => rank(r, { ...m, label: `${r.company}: ${m.label.replace(/^(The|Its|Possible|Notices) /, w => w.toLowerCase())}` }))).join('')}</ul>
<p>A higher rank is not proof of wrongdoing. The regulator or the lawyers may have asked for the new order. And seven IPOs cannot speak for all of them.</p>
</section>
<section class="method ask">
<h2>Using AI to read a prospectus? Ask about the order.</h2>
<p>We gave Irys, a legal AI tool, the risk chapters of all seven IPOs and asked two questions.</p>
<ul class="climbs">
<li><span class="move">4 of 21</span><span>moved risks pointed out when we asked for the most important changes</span></li>
<li><span class="move">21 of 21</span><span>found when we asked where each risk ranked in the draft</span></li>
</ul>
<p>So the tool can see the moves, but it rarely mentions them unless you ask. It also caught a mistake in our Hotel Polo report, which we fixed. This was one run per question. <a href="${REPO}/blob/main/data/irys-test.md">Read every answer</a>.</p>
<p>Many people could use this. In the first half of this financial year, an average IPO drew <a href="${RETAIL}">17.71 lakh applications from retail investors</a>, by one market platform’s count.</p>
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

const examples = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'compare', 'examples.json'), 'utf8'));
const comparePage = page({
  depth: '../', script: 'compare.js', title: 'Compare two prospectuses: IPO Redline',
  description: 'Choose a draft and a final IPO prospectus. See which risks the company moved up its list. The files stay on your device.',
  body: `<section class="intro">
<h1>Compare any draft and final prospectus</h1>
<p class="lede">Choose the two PDFs. You will see which risks are new, or moved up, in the final’s top 10.</p>
<p>The files stay on your device. The page reads them here, and nothing is uploaded.</p>
</section>
<form id="form">
<label for="draft">Draft prospectus (DRHP)<input id="draft" type="file" accept="application/pdf,.pdf"></label>
<label for="final">Final prospectus (RHP)<input id="final" type="file" accept="application/pdf,.pdf"></label>
<button type="submit" disabled>Compare the risks</button>
<p id="status" role="status"></p>
</form>
<noscript><p class="warn">This page needs JavaScript to read your PDFs. The <a href="../">four reports</a> work without it.</p></noscript>
<section class="examples" id="examples"><h2>No PDFs to hand? Open one we have done</h2>
<p>${Object.entries(examples).map(([slug, x]) => `<button type="button" data-example="${slug}">${esc(x.company)}</button>`).join(' ')}</p></section>
<section class="ranking" id="result" hidden></section>
<section class="next" id="next" hidden><h2>Want to know what the changes mean?</h2>
<p>Give both risk chapters to an AI tool such as <a href="https://www.irys.ai/">Irys</a> and ask about the order. If you only ask what is important, it may not mention that a risk moved.</p>
<p class="files"></p>
<blockquote id="question">Companies must list risks with the most important first. For each of the final’s risks numbered 1 to 10, give its number in the draft, or say it is not on the draft’s list. Then explain what changed in the ones that are new or were at least 10 places lower.</blockquote>
<p><button type="button" id="copy">Copy the question</button></p></section>`,
});

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(path.join(ROOT, 'src'), OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), home);
// The compare page runs the same matching code as the command line.
for (const f of ['risks', 'pdftext']) fs.copyFileSync(path.join(ROOT, 'scripts', f + '.mjs'), path.join(OUT, 'compare', f + '.js'));
fs.writeFileSync(path.join(OUT, 'compare', 'index.html'), comparePage);
for (const r of reports) {
  fs.mkdirSync(path.join(OUT, r.slug));
  fs.writeFileSync(path.join(OUT, r.slug, 'index.html'), reportPage(r));
}
console.log(`Built ${reports.length + 2} pages.`);
