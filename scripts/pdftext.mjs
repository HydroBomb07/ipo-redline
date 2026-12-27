// Turns one page of pdf.js text items into lines, close to what pdftotext gives.
// Used by the compare page in the browser, so visitors' PDFs never leave their device.
export const pageText = items => {
  let out = '', y = null, x = null;
  for (const t of items) {
    if (!t.str && !t.hasEOL) continue;
    const [, , , h, tx, ty] = t.transform;
    if (y !== null && Math.abs(ty - y) > Math.max(2, Math.abs(h) * 0.4)) { if (!out.endsWith('\n')) out += '\n'; }
    else if (x !== null && tx - x > Math.max(1, Math.abs(h) * 0.15) && !/\s$/.test(out)) out += ' ';
    out += t.str;
    if (t.str) { y = ty; x = tx + t.width; }
    if (t.hasEOL && !out.endsWith('\n')) out += '\n';
  }
  return out;
};
