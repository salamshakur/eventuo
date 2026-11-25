# Results: Claude

All measurements on this page were made with **Claude only** (Claude Opus 5.5, through the Anthropic API). Nothing here has been run on Gemini, ChatGPT or a local model, so none of it should be read as a comparison between providers. Those get their own pages: [Gemini](gemini.md), [OpenAI](openai.md), [local models](local.md).

The test method, strategies and sources are model-neutral and live in [../mvp-extraction-poc.md](../mvp-extraction-poc.md). The page probe of 12 November made no model calls and is also kept there.

### 14 November 2026: first model run (Claude Opus 5.5, no answer keys yet)

All three strategies on all seven sources, one run each. The raw output is committed at [../poc/runs/2026-11-14-first-run/](../../poc/runs/2026-11-14-first-run/README.md). **There are no answer keys yet, so precision and recall are not measured.** What follows is agreement between strategies plus a manual look at the outputs. It shows where the strategies differ, not which one is right.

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
| Stop asking for fields we don't use | Output is billed at five times the input rate, and fields are most of it | Measured: five core fields cut the JSON 69 to 75%. [product.md](../product.md) says Eventuo links back and does not republish images, so `imageUrl` (30% on The Plaza Live) is not needed. `description` and `tags` depend on the design. |
| Own the fetch instead of `hosted-fetch` | The hosted tool is 63% of input | Measured. Plain fetch matched it on every page where both read it. Also needed to skip unchanged pages. |
| Skip pages that haven't changed | A page that is the same as yesterday needs no model call | Untested. Needs us to hold the text, so it cannot be done with `hosted-fetch`. |
| Shorten addresses before sending | Link and image addresses are 36 to 65% of input tokens | Measured upper bound (the figures above remove them completely). A real version would swap each address for a short code and expand it again in our code, keeping the event link. Untested. |
| A cheaper model | Haiku 5.5 is listed at $0.10 and $0.50 per million tokens, about 40 times cheaper than Opus 5.5; Sonnet 5.5 at $2 and $10, about half | Prices are from the model price table of 3 November 2026. Accuracy is the open question, and the review sheet is how to measure it. Try it with `CLAUDE_MODEL=claude-haiku-5-5 npm run poc:live`. |
| Lower reasoning effort | About a fifth of output is not event text, probably reasoning | Untested. Extraction is a simple task, so low effort may lose nothing. |
| Only ask for events in a window (for example the next 30 days) | A page that lists months of events costs for every one | Untested. Changes what the product shows. |
| The Message Batches API | Listed as half price for work that can wait up to a day, which fits a once-a-day sync | Untested. Not usable for the live page. |

Prompt caching is not worth pursuing: the shared instructions are only about 330 tokens, and the page differs every time.

For scale: on the plain fetch, the six pages that returned text averaged about $0.15 each at Opus 5.5 prices. Ten sources checked daily would be about $1.50 a day, or $45 a month, for one user. This is why the levers above matter before there are many users.
