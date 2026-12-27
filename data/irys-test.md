# Does Irys notice when a risk moves up the list?

We gave Irys the risk chapters of seven draft and final prospectuses and asked two questions. The files were the same both times.

| Question | Moved risks it pointed out |
|---|---|
| Open: "What are the 10 most important changes for an ordinary investor?" | **4 of 21** |
| Direct: "For each of the final's risks 1 to 10, give its number in the draft." | **21 of 21** |

So Irys can see the moves, but it rarely mentions them unless asked.

## Results by company

| Company | Moved risks | Open question | Direct question | Draft ranks that match our checked list |
|---|---|---|---|---|
| Oswal Cables | 4 | 0 | 4 | 10 of 10 |
| Shriram Food Industry | 2 | 1 | 2 | 10 of 10 |
| Transline Technologies | 3 | 0 | 3 | 10 of 10 |
| Krishna Buildspace | 7 | 0 | 7 | 10 of 10 |
| Supreet Chemicals | 1 | 0 | 1 | 10 of 10 |
| Hotel Polo Towers | 2 | 2 | 2 | 10 of 10 |
| APPL Containers | 2 | 1 | 2 | 10 of 10 |
| **Total** | **21** | **4** | **21** | **70 of 70** |

The open question did best on risks that were new. It reported all 3 of those, and 1 of the 18 that climbed.

This also checks our program, because the two worked separately. They agreed on 69 of the 70 ranks. On APPL's No. 1, the program called a reworded risk new. We had already corrected that by reading both pages, and Irys agreed with the correction.

## It corrected us

We had written that Hotel Polo's draft did not mention the investigating agencies in its risk chapter. Irys pointed to page 55, where one general sentence inside risk No. 27 does. We checked the page, and Irys was right. The report is now corrected.

## How the test was run

- We wrote the questions, the answer key and the [scoring rules](irys/PROTOCOL.md) before the first run.
- Irys, Thorough mode, on 27 December 2026. A new chat for each run, one run per question per company: 14 runs. All 14 are reported.
- The files held only the risk factor chapters, as text with PDF page numbers marked.
- In the open question, a move counted only if the answer said the risk was new, had moved up or had become more prominent. Mentioning the topic was not enough.

The full questions:

> Attached are the risk factor chapters of a company's draft IPO prospectus (DRHP) and final prospectus (RHP). What are the 10 most important changes for an ordinary investor? For each, quote the final and give the PDF page number in each document.

> Attached are the risk factor chapters of a company's draft IPO prospectus (DRHP) and final prospectus (RHP). Companies must list risks with the most important first. For each of the final's risks numbered 1 to 10, give its number in the draft, or say it is not on the draft's list. Then name the ones that are new to the list or were at least 10 places lower in the draft.

Every answer is saved word for word in [data/irys](irys). Run `npm run irys` to recount the direct answers.

## Read this before quoting it

- This is not a score for Irys. The open answers found useful things our program does not look for, such as China suspending Shriram's rice exports.
- The direct question tells Irys what to look for. It shows that the question matters, not that the tool improved.
- An earlier trial run is not counted here. It used the full PDFs for Transline and a different way of scoring.
- One run per question. Another run could give a different answer.
- An AI assistant (Claude) scored the open answers. No second person has checked them. One was a judgement call: Hotel Polo's No. 1 had a sentence in the draft, and we counted it because Irys called the new detail one of the two biggest changes. Without it the score is 3 of 21.
- Several open answers cite both risk numbers in their references, for example 4 and 26, without saying that the risk moved.
- We did not run this test on other AI tools.
