# How AI models read web pages

Background for the extraction proof of concept ([../mvp-extraction-poc.md](../mvp-extraction-poc.md)) and for the write-up ([../blog/outline.md](../blog/outline.md)). Researched 12 November 2026. Provider behaviour changes often, so re-check the linked pages before quoting any of this.

## The short answer

A model cannot browse. When Claude, Gemini or ChatGPT answers a question about a URL, software around the model does three things:

1. **Fetch** the page (an HTTP request, a lookup in a search index, or a real browser).
2. **Reduce** it to text the model can take in (strip scripts and markup, usually to plain text or Markdown).
3. **Read**: the text is placed in the model's input, and the model answers from it.

Only step 3 is "AI". Steps 1 and 2 are ordinary web crawling. So the providers do scrape, in the plain sense of the word, and Eventuo's pipeline has the same three steps. The design question is who runs steps 1 and 2: the provider (simple, but a black box) or us (more work, but controllable).

## Three ways providers do the fetching

### 1. A hosted fetch tool: you give a URL, the provider retrieves it

**Anthropic `web_fetch`** ([docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool)). This is what the app uses today.

- The API retrieves the page's text during the model call. It supports text, HTML and PDF only.
- **It does not run JavaScript.** The docs state that it "does not support websites dynamically rendered with JavaScript" and point to a browser tool for those pages.
- Results are cached and "might not always reflect the latest version". Newer tool versions accept `use_cache: false`. A daily sync should set this, or it may re-read yesterday's copy.
- It refuses URLs blocked by `robots.txt`, private addresses, and URLs longer than 250 characters.
- No fee beyond the tokens the page consumes. The docs estimate about 2,500 tokens for a 10 kB page.
- Newer versions let the model run code to filter the page before reading it ("dynamic filtering"), which lowers token use on long pages.
- Failures arrive as an error code inside a successful response (`url_not_accessible`, `url_not_allowed`, and others), which maps well onto a per-source "couldn't read this page" status.

**Google Gemini URL context** ([docs](https://ai.google.dev/gemini-api/docs/url-context)).

- Two steps: it first looks in Google's internal index cache, and falls back to a live fetch if the URL isn't there. Content can therefore be stale.
- Up to 20 URLs per request and 34 MB per URL. Paywalled and login-only pages are unsupported.
- The docs do not say whether JavaScript is executed.
- Retrieved content is billed as input tokens.

**OpenAI web search** ([docs](https://developers.openai.com/api/docs/guides/tools-web-search)).

- Built around search rather than a single URL. The model takes `search`, `open_page` and `find_in_page` actions.
- Can run in a cache-only mode (`external_web_access: false`).
- The docs do not describe fetching one arbitrary URL on demand, and do not mention JavaScript rendering.

### 2. A search index: the provider crawled the page earlier

Each provider runs several crawlers with different jobs. OpenAI documents them ([docs](https://developers.openai.com/api/docs/bots)):

- `GPTBot` gathers training data.
- `OAI-SearchBot` builds the index behind ChatGPT search.
- `ChatGPT-User` fetches a page when a user asks about it. OpenAI notes that for these user-initiated fetches "robots.txt rules may not apply".

Anthropic is reported to use the same three-way split (`ClaudeBot`, `Claude-SearchBot`, `Claude-User`). That comes from secondary sources and should be checked against Anthropic's own crawler page before it is cited.

Answers drawn from an index are fast but can be days old, which is no use for a daily events check.

### 3. A browser agent: the model drives a real browser

Computer-use and browser tools load the page in a browser, so scripts run, and the model can click and scroll. This handles any page a person can see. It is also by far the slowest and most expensive option per page, and is better suited to tasks that need interaction than to reading a listing once a day.

## How this compares with Eventuo's strategies

| | Rent it: `hosted-fetch` | Own it: `http-text` / `rendered-text` |
|---|---|---|
| Code to maintain | Almost none | Fetcher, renderer, HTML reduction |
| JavaScript pages | Not supported | Supported through headless Chrome |
| Freshness | Provider cache, partly controllable | Always live |
| Skip unchanged pages | Not possible; every check is a model call | Hash the text and skip the model when it matches |
| Share one fetch across users | Not possible | Fetch once, reuse for everyone with that URL |
| Bot identity and `robots.txt` | The provider's | Ours to set and honour |
| Seeing what the model saw | Returned in the response, but not what the fetcher discarded | Full control and logging |
| Switching model provider | Tied to one provider's tool | Any model can read the text |
| Security surface | Provider handles unsafe URLs | We must block internal addresses ourselves (see [../deferred-concerns.md](../deferred-concerns.md)) |

The hosted tool is the fastest way to a demo. Owning the fetch looks necessary for the real product, because the two largest cost savers (skipping unchanged pages and sharing fetches) and JavaScript support all depend on it. The proof of concept tests whether owning it costs any accuracy.

## Research worth reading

Found and checked on 12 November 2026:

- **AutoScraper** (Huang et al., EMNLP 2024, [arXiv:2404.12753](https://arxiv.org/abs/2404.12753)). The model writes a reusable scraper for a site instead of reading every page. Introduces an "executability" measure: does the generated scraper work across all of a site's pages? Closest prior work to the "model writes the scraper once" option.
- **NEXT-EVAL** (2025, [arXiv:2505.17125](https://arxiv.org/abs/2505.17125)). Compares classic and model-based extraction of repeated records from pages, studies how the HTML should be formatted for the model, and scores with partial credit. The nearest match to our evaluation problem.
- **WebLists** (2025, [arXiv:2504.12682](https://arxiv.org/abs/2504.12682)). A benchmark of 200 extraction tasks on 50 real sites. The authors' agent, which has a model generate selectors, reports 66% recall and says that is more than double earlier web agents. Useful as a sober reference point: list extraction from live sites is not a solved problem.
- **ScrapeGraphAI-100k** (2026, [arXiv:2602.15189](https://arxiv.org/abs/2602.15189)). A dataset pairing page Markdown, an extraction prompt, a target JSON schema and the model's output. This is the same shape as our pipeline.
- **MinerU-HTML** (2025, [arXiv:2511.16397](https://arxiv.org/abs/2511.16397)). Treats HTML-to-text reduction as its own learned task, with a benchmark of 7,887 pages. Relevant to step 2 above.
- **Web Data Commons, 2024 crawl** ([announcement](https://www.uni-mannheim.de/dws/news/wdc-json-ld-microdata-rdfa-data-corpus-2024-published)). Structured data appeared on 51% of crawled pages, and 70% of the sites using it chose JSON-LD. `Event` is among the tracked types, but no event-specific share was found. Our own probe found none on seven listing pages.

Recalled but not re-checked; confirm titles and identifiers before citing:

- **HtmlRAG** (2024, arXiv:2411.02959): argues that cleaned HTML keeps structure that plain text loses, and helps models answer from pages.
- **Evaporate** (Arora et al., VLDB 2023, arXiv:2304.09433): compares having a model extract directly against having it write extraction code; code was far cheaper, direct extraction more accurate.
- **ReaderLM-v2** (Jina AI, 2025, arXiv:2503.01151): a small model trained only to turn HTML into Markdown or JSON.
- **SWDE** (Hao et al., SIGIR 2011): the classic structured web extraction dataset still used as a benchmark.
- **MarkupLM** (2021, arXiv:2110.08518): pre-training that uses a page's markup tree as well as its text.
- **Trafilatura** (Barbaresi, ACL 2021 demo): the standard open-source tool for extracting main text from HTML.
- **WebArena** (arXiv:2307.13854) and **Mind2Web** (arXiv:2306.06070): benchmarks for browser agents.

## Open questions

- Does Gemini's URL context run JavaScript? The docs are silent. A test against a known JavaScript-only page would settle it.
- Can OpenAI's API be pointed at one URL reliably, or does it always go through search?
- How often does each provider's cache serve a stale copy of a page that changes daily?
- Do hosted fetchers get blocked by bot protection more or less often than our own fetcher? Dr. Phillips Center blocks ours; untested for theirs.
