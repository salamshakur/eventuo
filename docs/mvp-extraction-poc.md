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

All three share one output schema and one set of rules, so differences in results come from how the page was obtained.

| Strategy | How the page is obtained | Model call | Handles JavaScript pages |
|---|---|---|---|
| `hosted-fetch` | Anthropic's hosted `web_fetch` tool, inside the model call | Claude, with the fetch tool | No (documented limitation) |
| `http-text` | Our HTTP GET, HTML reduced to Markdown | Claude, no tools | No |
| `rendered-text` | Headless Chrome loads the page, then HTML reduced to Markdown | Claude, no tools | Yes |

`hosted-fetch` is what the app's "Sync now" does today.

A fourth option is not built yet: have the model **write a scraper once** per site (selectors or a small script), run that scraper daily for free, and regenerate it only when it stops returning events. It removes the daily model cost while keeping the "no hand-written scrapers" property. It is worth testing if daily model cost turns out to be the main obstacle.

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

Fetches and renders every test source and prints page sizes. It makes no model calls and costs nothing.

```bash
npm run poc
```

Runs every strategy on every source. Narrow it with `--source dr-phillips,ucf` or `--strategy http-text,rendered-text`. Results are written to `poc/results/<timestamp>/` (not committed), with a `summary.md` table. The first full run is kept in the repo at [../poc/runs/2026-11-14-first-run/](../poc/runs/2026-11-14-first-run/README.md).

**Cost warning:** the full run makes 19 model calls, takes about 12 minutes, and costs an estimated $4 at Opus 5.5 prices. Try one source and one strategy first. Plain-language explanation of each strategy and the exact prompts: [how-the-test-works.md](how-the-test-works.md).

Requirements: `ANTHROPIC_API_KEY` in `.env`, and Google Chrome installed (the `rendered-text` strategy drives it headlessly).

| File | Purpose |
|---|---|
| `poc/sources.json` | The test pages, plus the area and timezone used in the prompt |
| `poc/gold/<source-id>.json` | Hand-made answer key for one source |
| `scripts/poc/run.ts` | The runner |
| `scripts/poc/html.ts` | Fetching, rendering, HTML → Markdown |
| `scripts/poc/score.ts` | Matching results against an answer key |
| `scripts/poc/review.ts`, `review-template.html` | Builds the review sheet from a run |
| `scripts/poc/review-ui/` | The review cards' script and styles, shared by the sheet and the live page |
| `scripts/poc/live.ts`, `live-template.html` | The local live page and its server (`npm run poc:live`) |
| `scripts/poc/extract.ts` | Runs one strategy on one page; used by the batch runner and the live page |
| `scripts/poc/review-score.ts` | Turns a reviewer's `verdicts.json` into per-strategy numbers |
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

| Source | Plain fetch | Text from plain fetch | Text after rendering |
|---|---|---|---|
| Dr. Phillips Center | Blocked (HTTP 403) | – | Blocked (HTTP 403) |
| City of Orlando | OK | 90,438 chars | 93,488 chars |
| Visit Orlando | OK | 13,366 chars | 22,974 chars |
| UCF Events | OK | 13,459 chars | 13,370 chars |
| Orlando Weekly | OK | 41,000 chars | 46,924 chars |
| The Plaza Live | OK | 64,385 chars | 64,517 chars |
| Downtown Orlando | OK | 15,884 chars | 16,429 chars |

An eighth source was probed too and then dropped from the test set: its URL turned out to be a landing page rather than an event listing, so it measured nothing.

What this shows, before any model is involved:

- **Most of these pages are static enough.** Four of six return the same text, to within 4%, with or without a browser. Orlando Weekly gains 14% when rendered. Visit Orlando gains 72%, so a plain fetch probably misses events there.
- **Bot blocking is real.** One of seven sources refuses both a plain fetch and headless Chrome. The product needs a clear "couldn't read this page" state, as the mockup already shows.
- **Pages are bigger in tokens than their size suggests.** Anthropic's fetch docs give about 2,500 tokens for a 10 kB page ([source](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool)), about 4 characters per token. An earlier draft of this note applied that rate to our pages and was wrong: our cleaned text runs at about 2 characters per token, so these pages are about 4,500 to 44,000 tokens each. See "Token use and cost" below.

### 14 November 2026: first model run (Claude Opus 5.5, no answer keys yet)

All three strategies on all seven sources, one run each. The raw output is committed at [../poc/runs/2026-11-14-first-run/](../poc/runs/2026-11-14-first-run/README.md). **There are no answer keys yet, so precision and recall are not measured.** What follows is agreement between strategies plus a manual look at the outputs. It shows where the strategies differ, not which one is right.

Events returned (`—` means the strategy could not get the page):

| Source | `hosted-fetch` | `http-text` | `rendered-text` |
|---|---|---|---|
| Dr. Phillips Center | 0 | — (403) | — (403) |
| City of Orlando | 10 | 8 | 10 |
| Visit Orlando | 0 | 0 | 5 |
| UCF Events | 2 | 2 | 2 |
| Orlando Weekly | 1 | 1 | 1 |
| The Plaza Live | 54 | 53 | 54 |
| Downtown Orlando | 10 | 10 | 10 |

Grouped by strategy (7 sources):

| Strategy | Sources where it returned events | Could not read the page | Returned 0 events |
|---|---|---|---|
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

Estimated spend: about 676,000 input and 66,000 output tokens, roughly $4 at Opus 5.5 prices. This is estimated from the token counts, not read from a bill.

Not yet tested: accuracy against answer keys, run-to-run variation, cheaper models, a page with no events, whether anything was invented, and whether events beyond the first couple of days are being dropped (most pages returned only 14 and 15 November).

## Token use and cost

Where the first run's tokens went. The run used about 677,000 input and 65,500 output tokens, roughly $4.00 at Opus 5.5 prices ($4 per million input, $20 per million output): about $2.70 for input and $1.30 for output. Token counts for the pieces below were measured with Anthropic's token-counting endpoint on 21 November 2026, from the saved results and from the pages fetched again that day.

### Input: what we send

Every call sends the instructions and output format (about 330 tokens) plus the page. The page is nearly all of it.

| Strategy | Input tokens (7 sources) | Cost |
|---|---|---|
| `hosted-fetch` | about 427,000 | about $1.71 |
| `http-text` | about 122,000 | about $0.49 |
| `rendered-text` | about 129,000 | about $0.51 |

- **The hosted fetch tool accounts for 63% of all input.** On four of the five pages where it found events, it used 4 to 8 times the input of the plain fetch for the same page (UCF 43,696 against 5,561; The Plaza Live 162,166 against 35,048). On the largest page, City of Orlando, it used less (33,201 against 42,968). That fits its documented dynamic filtering, which filters a long page with code before the model reads it, but I have not confirmed why the small pages cost so much more. Even Dr. Phillips, where it fetched nothing, cost 26,544.
- **Our page text is about 2 characters per token, not 4.** The Markdown keeps every link and image address, and long web addresses are expensive in tokens. In the three pages re-measured, link addresses alone were 52% of the tokens on UCF, 53% on Downtown Orlando and 36% on The Plaza Live. The Plaza Live's image lines added another 41%; removing both cut it by 65% (33,719 tokens down to 11,693).

### Output: what Claude writes

Output is billed at five times the input rate, and it is mostly the events themselves.

- **81% of billed output tokens are the event JSON.** Counting the returned JSON exactly gave 52,325 of the 64,683 output tokens in the runs that returned events. The other 19% is not shown separately; it is likely the model's reasoning, since thinking is always on for this model and is billed as output, but the usage report does not split it out.
- **An event costs about 220 to 255 tokens to write**, and most of that is fields. Measured by removing each field in turn:

| Field | Share of the JSON, The Plaza Live (53 events) | Share, Downtown Orlando (10 events) |
|---|---|---|
| `imageUrl` | 30% (77 tokens per event) | 4% |
| `url` (link to the event) | 14% | 17% |
| `description` | 10% | 17% |
| `startAt` | 9% | 10% |
| everything else (title, venue, address parts, price, tags, free flag, end time) | 37% | 52% |

Keeping only title, start, end, venue and the free flag would cut the JSON by 75% on The Plaza Live and 69% on Downtown Orlando.

- **Long pages cost the most.** The Plaza Live has 53 to 54 events and cost about $0.44 on the plain fetch (35,048 input and 15,091 output tokens), against about $0.04 for UCF's two events.

### Ways to cut the cost

Ordered by how much the measurements above support them. None has been applied yet; the ones marked untested need a run to confirm.

| Lever | Why it should help | Evidence and trade-off |
|---|---|---|
| Stop asking for fields we don't use | Output is billed at five times the input rate, and fields are most of it | Measured: five core fields cut the JSON 69 to 75%. [product.md](product.md) says Eventuo links back and does not republish images, so `imageUrl` (30% on The Plaza Live) is not needed. `description` and `tags` depend on the design. |
| Own the fetch instead of `hosted-fetch` | The hosted tool is 63% of input | Measured. Plain fetch matched it on every page where both read it. Also needed to skip unchanged pages. |
| Skip pages that haven't changed | A page that is the same as yesterday needs no model call | Untested. Needs us to hold the text, so it cannot be done with `hosted-fetch`. |
| Shorten addresses before sending | Link and image addresses are 36 to 65% of input tokens | Measured upper bound (the figures above remove them completely). A real version would swap each address for a short code and expand it again in our code, keeping the event link. Untested. |
| A cheaper model | Haiku 5.5 is listed at $0.10 and $0.50 per million tokens, about 40 times cheaper than Opus 5.5; Sonnet 5.5 at $2 and $10, about half | Prices are from the model price table of 3 November 2026. Accuracy is the open question, and the review sheet is how to measure it. Try it with `CLAUDE_MODEL=claude-haiku-5-5 npm run poc:live`. |
| Lower reasoning effort | About a fifth of output is not event text, probably reasoning | Untested. Extraction is a simple task, so low effort may lose nothing. |
| Only ask for events in a window (for example the next 30 days) | A page that lists months of events costs for every one | Untested. Changes what the product shows. |
| The Message Batches API | Listed as half price for work that can wait up to a day, which fits a once-a-day sync | Untested. Not usable for the live page. |

Prompt caching is not worth pursuing: the shared instructions are only about 330 tokens, and the page differs every time.

For scale: on the plain fetch, the six pages that returned text averaged about $0.15 each at Opus 5.5 prices. Ten sources checked daily would be about $1.50 a day, or $45 a month, for one user. This is why the levers above matter before there are many users.

## What the first run measures, and what it doesn't

The first run compared **how many events** each strategy returned, and whether the titles and dates overlapped when I looked at the outputs. It did **not** check whether the details of each event are right: start time, venue, address, price, link. Counts can agree while the content is wrong (three strategies can each return ten events with the wrong times), and a count can include events the page never listed. So the first run shows that strategies read the same pages similarly. It does not show that what they read is correct.

Today the only way to measure correctness is a hand-written answer key (see "Writing an answer key"). `scripts/poc/score.ts` then checks date, title and start time; it does not yet check venue, address, price or link. Precision and recall from answer keys remain the measure of accuracy.

Ways to learn more about content with less manual work. The review sheet is built (see below); the others are not. Each answers a narrower question than an answer key does:

| Option | What it does | What it can and can't tell us |
|---|---|---|
| Review sheet (built) | A web page lists every returned event next to a link to its source page, and a person marks each as right, wrong detail, or not on the page. | Judging a list is faster than writing one from scratch. Finds wrong and invented events (precision), and counts misses only if the reviewer lists them. |
| Grounding check | Automatically tests whether each returned title, date, time and price appears in the page text the model was given. | Flags invented or garbled details with no human. Can't prove a detail belongs to the right event. Only works where we hold the text (`http-text`, `rendered-text`), not `hosted-fetch`. |
| Field-by-field comparison | Compares the same event across strategies field by field, not just counts. | Shows where strategies disagree. Agreement is not truth. |
| Full key on a few pages | A complete key, including venue, price and link, for three or four pages. | The strongest evidence on those pages, and the most manual effort. |

### Reviewing a run (the review sheet)

The review sheet turns "list every event on the page" into "judge this list", which is quicker. There are two ways to use it.

**Quick way: the live page (one URL at a time).** For checking a page you choose, without running every source:

```bash
npm run poc:live
```

It opens a local page. Paste any URL (or pick a saved one), choose which strategies to use (plain fetch is ticked by default), and press Run. About 10 to 40 seconds later the extracted events appear as cards below, and you check them against the page and mark them right there. Marks save automatically. Each run is stored in `poc/live/<run>/` (gitignored) and can be reopened from the "Earlier run" list. Each strategy you tick is one Claude call: about 5 to 10 cents for a small page, up to about 45 cents for one with 50+ events, plus about 10 cents for the hosted fetch (estimates from the first run). The page shows this before you run.

Things to know about the live page:

- It is local only. It listens on 127.0.0.1, requires a token that only the page it served has, and fetches whatever URL you type with no protection against internal addresses. Don't expose it to a network.
- The prompt still assumes the Orlando area and Eastern time, so events outside it are dropped. Use the ZIP and radius boxes for Orlando-area pages; a page for another city will look empty.
- A folder in `poc/live/` works with the scoring command below, so a reviewed live run can be scored like any other.

**Batch way: a run folder.** For checking a whole run of the test script:

```bash
npm run poc:review -- poc/results/<run folder>
```

1. Open `review.html` in that folder in a browser (the live page does this step for you). Each returned event is a card next to a link to its source page. Events several strategies returned identically appear once, marked with which strategies returned them. If strategies disagree on a detail (say the start time), each version is its own card.
2. Mark each card **Right**, **Wrong detail** (tick which: time, date, venue, price, link, other), **Not on the page**, or **Unsure**. Marks are saved in the browser as you go.
3. At the bottom of each source, list events that are on the page but that no strategy returned.
4. Press **Download verdicts.json** and save it in the run folder (the live page saves it for you). Then:

```bash
npm run poc:review-score -- poc/results/<run folder>
```

This writes `review-results.md` with, per strategy, how many events were right, wrong or invented, which details were wrong, and how many of the known real events it found. Commit `verdicts.json` and `review-results.md` with the run; `review.html` is rebuilt on demand and is gitignored.

What the numbers mean:

- **Precision** is right ÷ judged. It includes the correctness of every field you check, so an event with a wrong time counts against it.
- **Share of events found** only knows about events some strategy returned or you listed as missed, so it is a lower bound. It cannot see events nobody noticed.
- Unsure and unreviewed cards are left out.

Limits to know about:

- **Review a run the same day you make it.** The sheet compares against the live page, and event pages change daily. A run saves the text the model was given in `pages/` (for `http-text` and `rendered-text`), linked from the sheet, as a fallback. The first run's raw output was committed without those files and its pages have since moved on, so it cannot be reviewed meaningfully now.
- It is a lot of cards for a long page. The first run produced 154 cards across 7 sources, and The Plaza Live alone has about 54 events. Reviewing a smaller set of sources is reasonable.
- The sheet shows what the model returned. A reviewer can only mark a field wrong if they check it, so check the time and venue, not only the title.

## Choosing test sources

The first run used eight sources. It was more than a first look needed. A source earns its place by showing a different problem, so aim for a small set where each source stands for one case:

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
