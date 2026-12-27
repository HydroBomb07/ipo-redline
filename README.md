# IPO Redline

Indian companies file a draft IPO prospectus (DRHP), then a final one (RHP) just before bidding opens. IPO Redline shows what changed, with both pages quoted side by side.

**See it live:** https://hydrobomb07.github.io/ipo-redline/

It is for ordinary investors who will not read two 500-page documents. It is not investment advice.

**Main finding:** a prospectus must list its risks with the most important first. In all seven IPOs we compared, at least one of the final's top 10 risks was new to the list or had climbed 10 places or more since the draft. [See every row and page number](data/risk-ranking.md).

**Compare your own two PDFs:** https://hydrobomb07.github.io/ipo-redline/compare/. The files are read in your browser and are never uploaded.

**If you use AI to read a prospectus, ask about the order.** We asked Irys for the most important changes, and it pointed out 4 of 21 moved risks. When we asked where each risk ranked in the draft, it found all 21. [See the test and every answer](data/irys-test.md).

## Run the site yourself

Needs Node 20 or later. There are no packages to install. The compare page includes a copy of Mozilla's pdf.js.

```
npm run build      # makes the site in dist/
npm run preview    # opens it at http://localhost:4321
```

## Get the full reading list

The web page compares the two lists of risks. This command also finds new passages and changed figures. It needs `pdftotext`, which is part of Poppler.

```
npm run compare -- draft.pdf final.pdf --name my-company --blackboard
```

This writes three files to `out/my-company/`:

- `changes.md`: a reading list of what is new, with page numbers
- `changes.json`: the same, for other programs
- `blackboard.html`: the facts and their history, from the Irys Blackboard

It uses plain rules, not AI, so the same two files always give the same answer. It stops with a message if a PDF is a scan it cannot read.

## How it uses Irys Stateful Swarms

`--blackboard` starts the Irys [Blackboard MCP server](https://www.npmjs.com/package/@iqidis/blackboard-mcp) through `npx`, which downloads it the first time.

1. The draft's figures go in as facts, each with its page.
2. The final's figures go in and mark the draft's as superseded.
3. We read the board back and fail if any outdated draft figure is still active.

So an old number stays in the history but cannot be mistaken for the current one.

## How accurate is it?

We fixed the ranking rules, then ran them on four IPOs they had never seen. We checked the top five passages for each one.

| IPO | Really new in the final |
|---|---|
| Krishna Buildspace | 4 of 5 |
| Supreet Chemicals | 0 of 3 |
| Hotel Polo Towers | 3 of 5 |
| APPL Containers | 4 of 5 |
| **Total** | **11 of 18 (61%)** |

So it is a reading list, not a finished report. It also ranked Hotel Polo's SEBI penalty only 11th. The risk ranking caught it, at No. 2.

An AI assistant judged those passages by searching the draft. No second person has checked them. The risk ranking code was changed after we looked at these IPOs, so its results are findings, not an accuracy test. Irys later ranked the same 70 risks separately and [agreed on 69](data/irys-test.md). On the other, Irys was right and our program was wrong.

## How the quote check works

```
npm run fetch      # downloads the official PDFs
npm run verify     # checks every quote against its page
npm test           # tests the comparison rules
```

Each report in `data/reports/` lists its quotes, figures and page numbers. `verify` looks for each one on the exact page it cites. Where a report says something was not in the draft, `verify` confirms that set phrases do not appear there.

The result is saved in `data/verified.json` with a fingerprint of each report and PDF. If a report is edited after the check, `build` refuses to run.

**What it does not prove:** that our plain-language explanation is right, or that we picked the right changes. A person has to judge both.

## Current limits

- The changes on the site were chosen and written with AI help.
- Extracted PDF tables can come out garbled, so table figures are labelled on the site.
- A fact that was reworded can look new.

Found a mistake? Write to whatthefreakiness@gmail.com.

## Licence

Code: MIT. The Anek font is under the SIL Open Font License (`src/fonts/OFL.txt`). pdf.js is under the Apache License 2.0 (`src/compare/vendor/LICENSE.txt`). The prospectuses belong to their publishers. This repo links to them and does not include them.
