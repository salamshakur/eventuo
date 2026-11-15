# MVP: can a model read any events page?

This is the one question the MVP has to answer. Everything else in [product.md](product.md) depends on it.

## The question

> Given an arbitrary web page that lists events, can an AI model extract those events accurately, with no code written for that specific site?

It splits into two cases:

- **Static pages**, where a plain HTTP GET returns the events in the HTML.
- **JavaScript-rendered pages**, where the HTML is an empty shell and the events appear only after scripts run in a browser.

## Why this approach

The alternative is a scraper per source: CSS selectors, or calls to a site's private API. That breaks whenever a site changes its markup or endpoints, and it cannot scale to URLs that users type in. If a model can read the page the way a person does, there is nothing per-site to maintain.

Claude, Gemini and ChatGPT already answer questions about a URL you give them, so some version of this clearly works. [research/how-llms-read-the-web.md](research/how-llms-read-the-web.md) covers how they do it. The short version: none of them has a special ability to "scrape". Each one fetches the page, reduces it to text, and has the model read the text. We can run those same steps ourselves, so the real choice is which steps to rent and which to own.

## Strategies under test

All four share one output schema and one set of rules, so differences in results come from how the page was obtained.

| Strategy | How the page is obtained | Model call | Handles JavaScript pages |
|---|---|---|---|
| `json-ld` | Our HTTP GET; read schema.org `Event` data embedded in the page | None | No |
| `hosted-fetch` | Anthropic's hosted `web_fetch` tool, inside the model call | Claude, with the fetch tool | No (documented limitation) |
| `http-text` | Our HTTP GET, HTML reduced to Markdown | Claude, no tools | No |
| `rendered-text` | Headless Chrome loads the page, then HTML reduced to Markdown | Claude, no tools | Yes |

`hosted-fetch` is what the app's "Sync now" does today. `json-ld` is the free baseline: when a site publishes structured event data, no model is needed.

A fifth option is not built yet: have the model **write a scraper once** per site (selectors or a small script), run that scraper daily for free, and regenerate it only when it stops returning events. It removes the daily model cost while keeping the "no hand-written scrapers" property. It is worth testing if daily model cost turns out to be the main obstacle.

## What we measure

For each source and strategy:

- **Recall**: of the events really on the page, the share we found.
- **Precision**: of the events we returned, the share that are real. Invented events count against this.
- **Start time right**: of the matched events, the share whose start time is correct to the minute. Dates and times are expected to be the largest source of errors.
- **Cost**: input and output tokens.
- **Speed**: seconds per source.
- **Failures**: blocked, empty, or cut-off pages, with the reason.

Precision and recall need an answer key. An event counts as matched when it falls on the same local date as a key entry and the titles share at least half their words.

## Running it

```bash
npm run poc -- --probe
```

Fetches and renders every test source and prints page sizes and structured-data counts. It makes no model calls and costs nothing.

```bash
npm run poc
```

Runs every strategy on every source. Narrow it with `--source dr-phillips,ucf` or `--strategy http-text,rendered-text`. Results are written to `poc/results/<timestamp>/` (not committed), with a `summary.md` table.

**Cost warning:** the full run makes 19 model calls, takes about 12 minutes, and costs an estimated $4 at Opus 5.5 prices. Try one source and one strategy first. Plain-language explanation of each strategy and the exact prompts: [how-the-test-works.md](how-the-test-works.md).

Requirements: `ANTHROPIC_API_KEY` in `.env`, and Google Chrome installed (the `rendered-text` strategy drives it headlessly).

| File | Purpose |
|---|---|
| `poc/sources.json` | The test pages, plus the area and timezone used in the prompt |
| `poc/gold/<source-id>.json` | Hand-made answer key for one source |
| `scripts/poc/run.ts` | The runner |
| `scripts/poc/html.ts` | Fetching, rendering, HTML → Markdown, structured-data parsing |
| `scripts/poc/score.ts` | Matching results against an answer key |
| `src/lib/extraction/` | The model calls and prompt, shared with the app |

### Writing an answer key

A person has to do this by reading the live page. A key written by a model would only measure whether models agree with each other.

1. Open the source URL in a browser.
2. List every upcoming event shown on that page (not on pages it links to).
3. Save it as `poc/gold/<source-id>.json`, then run the proof of concept the same day, before the page changes.

```json
{
  "capturedOn": "2026-11-13",
  "labelledBy": "your name",
  "events": [
    { "title": "Jazz Night", "startAt": "2026-11-14T20:00:00-05:00", "venueName": "The Abbey" },
    { "title": "Farmers Market", "startAt": "2026-11-15" }
  ]
}
```

Use a date with no time when the page gives none.

## Results so far

### 12 November 2026: page probe (no model calls)

Eight Orlando-area sources were probed, fetched with a user agent that identifies itself as a bot.

| Source | Plain fetch | Text from plain fetch | Text after rendering | Structured `Event` data |
|---|---|---|---|---|
| Dr. Phillips Center | Blocked (HTTP 403) | – | Blocked (HTTP 403) | – |
| City of Orlando | OK | 90,438 chars | 93,488 chars | None |
| Visit Orlando | OK | 13,366 chars | 22,974 chars | None |
| UCF Events | OK | 13,459 chars | 13,370 chars | None |
| Orlando Weekly | OK | 41,000 chars | 46,924 chars | None |
| The Plaza Live | OK | 64,385 chars | 64,517 chars | None |
| Downtown Orlando | OK | 15,884 chars | 16,429 chars | None |

An eighth source was probed too and then dropped from the test set: its URL turned out to be a landing page rather than an event listing, so it measured nothing.

What this shows, before any model is involved:

- **Structured data will not carry the product.** None of the six listing pages we could read embeds schema.org `Event` data. Sites tend to put it on individual event pages, if anywhere.
- **Most of these pages are static enough.** Four of six return the same text, to within 4%, with or without a browser. Orlando Weekly gains 14% when rendered. Visit Orlando gains 72%, so a plain fetch probably misses events there.
- **Bot blocking is real.** One of seven sources refuses both a plain fetch and headless Chrome. The product needs a clear "couldn't read this page" state, as the mockup already shows.
- **Pages are small.** At roughly four characters per token these are about 1,500 to 23,000 tokens each, so model cost per page is modest.

### 14 November 2026: first model run (Claude Opus 5.5, no answer keys yet)

All four strategies on all seven sources, one run each (results in `poc/results/`, not committed). **There are no answer keys yet, so precision and recall are not measured.** What follows is agreement between strategies plus a manual look at the outputs. It shows where the strategies differ, not which one is right.

Events returned (`—` means the strategy could not get the page):

| Source | `json-ld` | `hosted-fetch` | `http-text` | `rendered-text` |
|---|---|---|---|---|
| Dr. Phillips Center | — | 0 | — (403) | — (403) |
| City of Orlando | 0 | 10 | 8 | 10 |
| Visit Orlando | 0 | 0 | 0 | 5 |
| UCF Events | 0 | 2 | 2 | 2 |
| Orlando Weekly | 0 | 1 | 1 | 1 |
| The Plaza Live | 0 | 54 | 53 | 54 |
| Downtown Orlando | 0 | 10 | 10 | 10 |

Grouped by strategy (7 sources):

| Strategy | Sources where it returned events | Could not read the page | Returned 0 events |
|---|---|---|---|
| `json-ld` | 0 | Dr. Phillips | the other 6 |
| `hosted-fetch` | 5 (City of Orlando, UCF, Orlando Weekly, The Plaza Live, Downtown Orlando) | none | Dr. Phillips, Visit Orlando |
| `http-text` | 5 (the same five) | Dr. Phillips (403) | Visit Orlando |
| `rendered-text` | 6 (the five above plus Visit Orlando) | Dr. Phillips (403) | none |

`rendered-text` was the only strategy that got events from every page it could read.

What each site showed:

| Source | What it showed |
|---|---|
| Dr. Phillips Center | The site blocks automated visitors (HTTP 403) on both our routes. The hosted tool returned 0 events with no error, a silent failure. |
| City of Orlando | The three routes disagreed on which 8 to 10 events to return. Needs an answer key to say who is right. |
| Visit Orlando | Builds its list with JavaScript. Only the browser route found events. |
| UCF Events | All routes agreed, and the only source with real start times. |
| Orlando Weekly | All routes agreed (one event). |
| The Plaza Live | Nearly agreed (54, 53, 54). The longest page and the slowest run, about 100 seconds per route. |
| Downtown Orlando | All routes agreed (10 events). |

Tokens, summed over the sources each strategy could read:

| Strategy | Input tokens | Output tokens | Time per page |
|---|---|---|---|
| `hosted-fetch` | about 427,000 | about 21,000 | 13 to 31 s (103 s for The Plaza Live) |
| `http-text` | about 122,000 | about 21,500 | 3 to 21 s (101 s for The Plaza Live) |
| `rendered-text` | about 129,000 | about 23,000 | 7 to 26 s (107 s for The Plaza Live) |

The whole run took about twelve minutes, because sources and strategies run one after another.

What it suggests (nothing here is scored):

- **Owning the fetch looks viable.** Where all three routes agree (UCF, Orlando Weekly, Downtown Orlando, and The Plaza Live to within one event), `http-text` and `rendered-text` match the hosted tool while using a quarter to a third of its input tokens. The hosted tool adds roughly 26,000 input tokens to every call before it reads a page; on Dr. Phillips, where it fetched nothing, it still used 26,544. This looks like setup overhead for the tool's dynamic filtering, which I have not confirmed.
- **JavaScript-rendered pages are real.** Visit Orlando returned 5 events only when rendered. Both plain-text routes, including the hosted tool, returned none, which matches Anthropic's documented limitation. It is one site, so it shows the failure exists, not how common it is.
- **A blocked page can look like success.** Dr. Phillips returned HTTP 403 to both of our fetchers, and the hosted tool returned 0 events with no error. An empty result must be treated as "couldn't read" until shown otherwise, or the sync log will say "success".
- **The routes disagree on City of Orlando.** Each returned a different mix of 8 to 10 events, and each stopped at about ten, which may be the page's own limit. Deciding which set is right needs an answer key.
- **Most events have no time, and midnight is used as a stand-in.** Most come back as `T00:00`, which is the model filling in a time the page doesn't give. The schema needs a way to say "no time", or the calendar will show these events at midnight. UCF is the exception and gave real times (17:30, 19:30).
- **Long pages are slow whichever route is used.** The Plaza Live lists 54 shows, and about 100 seconds spent writing them out dominates each route. A daily sync of a big page is slow and is where most output cost goes.
- **`json-ld` found nothing anywhere**, as the probe predicted.

Estimated spend: about 676,000 input and 66,000 output tokens, roughly $4 at Opus 5.5 prices. This is estimated from the token counts, not read from a bill.

Not yet tested: accuracy against answer keys, run-to-run variation, cheaper models, a page with no events, whether anything was invented, and whether events beyond the first couple of days are being dropped (most pages returned only 14 and 15 November).

## Choosing test sources

The first run used eight sources and four strategies. It was more than a first look needed. A source earns its place by showing a different problem, so aim for a small set where each source stands for one case:

| Case | Example from this set |
|---|---|
| Plain page that every route reads | UCF Events, Downtown Orlando |
| Page that needs JavaScript | Visit Orlando |
| Site that blocks bots | Dr. Phillips Center |
| Very long page | The Plaza Live |
| Page where routes disagree | City of Orlando |
| Page with no events (to catch invented ones) | not yet in the set |
| Page with recurring events ("every Tuesday") | not yet in the set |

Before adding a source, open its URL and confirm the page lists events itself. One early source was dropped because its URL was a landing page that only linked to the calendar, so the test measured nothing. Run new sources narrowly first (one source, one strategy) and widen only when that looks right.

## Next steps

1. Decide how an event with no time is represented.
2. Write answer keys for at least five sources, including Visit Orlando (needs rendering) and one long page (City of Orlando).
3. Widen the test set past Orlando: a Squarespace venue site, a page built on a JavaScript framework, a calendar-grid page, a page with recurring events ("every Tuesday"), and a page with no events at all (to catch invention).
4. Repeat each run three times. Model output varies between runs, and a strategy that is right two times out of three is not good enough.
5. Compare models. Claude Opus 5.5 costs about 40 times as much per token as Claude Haiku 5.5; if the cheap model is accurate enough, daily cost stops being a concern.
6. Write up the findings ([blog/outline.md](blog/outline.md)).

## How the results decide the design

| If we find | Then |
|---|---|
| `http-text` matches `hosted-fetch` on accuracy | Own the fetch. We get caching, change detection and our own bot identity, and can skip the model when a page hasn't changed. |
| `rendered-text` clearly beats `http-text` on some sites | Fetch plainly first, and render only when the plain text is thin or the result is empty. Rendering is slower and heavier to host. |
| Accuracy is high but times are often wrong | Keep the review inbox mandatory and surface "time unclear" hints. |
| A cheap model is nearly as accurate | Use it by default and keep the larger model for pages that fail validation. |
| Models invent events on empty pages | Add validation that each event's title or date appears in the page text before saving it. |
| Accuracy is poor across the board | Revisit the idea: fall back to official event APIs and feeds, or test the "model writes the scraper" option. |
