# Write-up: outline

A planned blog post (or short paper) about the extraction question behind Eventuo. Nothing here is drafted prose yet; the argument depends on results from [../mvp-extraction-poc.md](../mvp-extraction-poc.md) that do not exist yet.

## Purpose

To show how a senior or principal engineer approaches a product whose core depends on an AI model: identify the one assumption everything rests on, test it cheaply before building around it, measure instead of trusting a demo, and say plainly where it fails.

Readers: engineers and engineering managers evaluating whether to build on model-based extraction, and hiring managers reading for judgment.

## Thesis (provisional)

> A model can replace hand-written scrapers for reading event pages, but "the AI just does it" hides a pipeline. The fetching is ordinary crawling, the model only does the reading, and the engineering work that matters is deciding which parts to own.

Revise this once results are in. If the results contradict it, the post is about that instead, and is probably more interesting for it.

## Working titles

- Can a model replace your scrapers? Testing it before building on it
- "The AI just reads the page": what that sentence hides
- One prompt, any events page: a proof of concept with numbers

## Outline

1. **The product in two sentences, and the bet under it.** Users add any URL; the calendar fills itself. That only works if a model can read pages nobody wrote code for.
2. **Why not scrapers.** Selectors and private APIs break when sites change, and cannot cover URLs typed in by users. State the cost honestly: scrapers are cheap to run and exact when they work.
3. **How assistants read a URL.** The fetch, reduce, read steps. What each provider's fetch tool documents and what it leaves out (no JavaScript in Anthropic's; cache-first in Gemini's). Source: [../research/how-llms-read-the-web.md](../research/how-llms-read-the-web.md).
4. **The experiment.** Four strategies, one schema, one prompt. How the answer keys were made and why a person had to make them. What counts as a match.
5. **Results.** Accuracy by strategy and by page type. Where times go wrong. What happens on a page with no events. Cost and speed per page. Variation between repeated runs.
6. **What surprised us.** Already in hand: most pages did not need a browser; one site blocked us outright, and the hosted fetch tool returned an empty result for it with no error.
7. **The design that follows.** Which steps we own and why. The decision table from the proof-of-concept document, filled in with real outcomes.
8. **What is still unsolved.** Bot blocking, injection, cost at scale, duplicates, recurring events. Link to [../deferred-concerns.md](../deferred-concerns.md).
9. **What I would tell another team.** Three or four transferable points.

## Evidence still needed

| Needed for | What | Status |
|---|---|---|
| Section 5 | Precision, recall and time accuracy per strategy, on at least 10 labelled sources | Blocked on a working API key |
| Section 5 | The same runs repeated three times | Not started |
| Section 5 | A cheap model against a large one, same pages | Not started |
| Section 5 | A page with no events, to test for invented ones | Not started |
| Section 3 | Whether Gemini's and OpenAI's tools run JavaScript, tested directly | Not started |
| Section 6 | Page probe of test sources | Done for all 7 sources, 12 Nov 2026 |
| Section 7 | Cost per user per month under each design | Needs section 5 numbers |

## Figures

- The fetch, reduce, read pipeline, marking which steps each strategy rents and which it owns.
- Accuracy by strategy, grouped by page type (static, rendered, calendar grid).
- Cost per page by model.
- One real page next to what the model returned, with the errors marked.

## Standards for the piece

- Every number comes from a saved run in `poc/results/`, with its date and model.
- Report failures and the blocked site alongside the successes.
- Do not generalise from Orlando venue sites to "the web". State the size and makeup of the test set.
- Cite primary sources (provider docs, papers). The recalled-but-unchecked papers in the research note must be verified first.
- Name the test sites only for publicly visible facts, and do not publish their content.
- Keep the security section to what was actually built and tested.

## Possible follow-up posts

- The security design: user-supplied URLs and untrusted page content.
- Having the model write the scraper instead of reading the page every day.
- What it costs to run this for 1,000 users.
