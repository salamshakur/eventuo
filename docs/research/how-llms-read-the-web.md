# How AI models read web pages

Background for the extraction proof of concept ([../mvp-extraction-poc.md](../mvp-extraction-poc.md)) and for the write-up ([../blog/outline.md](../blog/outline.md)).

**How this note is sourced.** Every factual claim below links to the page it came from, and each link was read on 20 November 2026. Where a claim is our own reasoning, it is labelled as such. Papers were checked against their arXiv or ACL Anthology abstract pages only, not the full text, so any result quoted is the authors' own claim. Provider behaviour changes often; re-check the links before quoting anything.

*Revised 20 November 2026.* An earlier draft took some details from search-result summaries instead of the source pages. Those were re-checked and these did not hold up, so they are corrected or removed: NEXT-EVAL's abstract does not mention "partial credit"; WebLists' abstract gives 200 tasks but no count of websites; and AutoScraper's abstract does not name its two stages. Papers that could not be checked at the source were dropped.

## The short answer

The provider documentation describes fetching a page as a step performed by a tool or service, separate from the model:

- Anthropic describes web fetch as a server tool: the API retrieves the page's content during the request and inserts it into the conversation ([Anthropic: web fetch tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool)).
- OpenAI's web search records what the model did as actions of type `search`, `open_page` and `find_in_page` ([OpenAI: web search](https://developers.openai.com/api/docs/guides/tools-web-search)).
- Google's URL context tool first looks for a page in an internal index cache and falls back to a live fetch ([Google: URL context](https://aistudio.google.com/docs/url-context)).

**Our reading of this (analysis, not a claim from the sources):** the work splits into three steps: fetch the page, reduce it to text, and have the model read the text. Only the last step is the model. Eventuo's pipeline has the same three steps, so the design question is which steps to rent from a provider and which to own.

## What each provider documents

### Anthropic web fetch ([docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

This is what the app's "Sync now" and the `hosted-fetch` strategy use.

- **No JavaScript rendering.** The page states: "The web fetch tool currently does not support websites dynamically rendered with JavaScript." For pages that need a real browser (JavaScript rendering, clicking, filling forms), it points to a browser use tool, "a client tool where your application drives the browser and returns page text or screenshots to Claude."
- **Content types.** Only text, HTML and PDF; other types return an `unsupported_content_type` error.
- **Caching.** The tool caches results, so "the content returned might not always reflect the latest version available at the URL." A `use_cache: false` option exists in `web_fetch_20260309` and later versions.
- **Blocked URLs.** The `url_not_allowed` error covers URLs blocked by domain rules or by "Anthropic-side restrictions, such as private addresses, `robots.txt`, and URLs that appear to contain a credential."
- **Which URLs it will fetch.** Only URLs that already appeared in the conversation (user messages, client tool results, or earlier search or fetch results).
- **Errors arrive as a normal response.** A failed fetch returns HTTP 200 with an error code in the body, such as `url_not_accessible`.
- **Dynamic filtering.** With `web_fetch_20260209` or later, Claude can write and run code to filter fetched content before it reaches the context window. The page says this runs on the code execution tool, which the API enables automatically.
- **Cost.** No charge beyond standard token costs. The page's own estimates: about 2,500 tokens for an average 10 kB webpage and about 25,000 for a 100 kB documentation page.

### Google Gemini URL context ([docs](https://aistudio.google.com/docs/url-context))

The page moved: `ai.google.dev/gemini-api/docs/url-context` now redirects to the link above.

- The tool "first attempts to fetch the content from an internal index cache," and "automatically falls back to do a live fetch."
- It can process up to 20 URLs per request, with a maximum of 34 MB of content from a single URL.

### OpenAI web search ([docs](https://developers.openai.com/api/docs/guides/tools-web-search))

- A response that used the tool includes actions of type `search`, `open_page` and `find_in_page`.
- Setting `external_web_access: false` on the `web_search` tool runs it in an offline, cache-only mode.

### Local models (to be continued)

Not researched yet. A local model has no provider fetch tool, so it would only ever be the "own it" route: we fetch and render, the model reads text. To cover: which models and servers are realistic, context-window limits for long pages, and speed per page.

### Who is fetching, and robots.txt

- **Anthropic** says it uses three robots: ClaudeBot (collects web content that could contribute to model training), Claude-User (accesses websites when individuals ask Claude questions) and Claude-SearchBot (improves search result quality). It says its bots honour `robots.txt` directives ([Anthropic: crawler FAQ](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)).
- **OpenAI** says of ChatGPT-User: "Because these actions are initiated by a user, robots.txt rules may not apply" ([OpenAI: bots](https://developers.openai.com/api/docs/bots)).

## How this compares with Eventuo's strategies

**This section is our analysis.** The cited facts come from the pages above; the conclusions are ours, and the proof of concept exists to test them.

| | Rent it: `hosted-fetch` | Own it: `http-text` / `rendered-text` |
|---|---|---|
| JavaScript pages | Not supported, per Anthropic's docs | Supported by `rendered-text`, which drives headless Chrome |
| Freshness | Provider cache, which can serve an older copy (`use_cache` can be turned off in newer tool versions) | Always a live download |
| Blocked URLs and `robots.txt` | Anthropic refuses some URLs, including those blocked by `robots.txt` and private addresses | Ours to decide and implement, including protection against internal addresses (see [../deferred-concerns.md](../deferred-concerns.md)) |
| Skipping unchanged pages | Not possible; each check is a model call | Possible: compare the text with yesterday's and skip the model if identical |
| One fetch shared by many users | Not possible | Possible |
| Seeing what the model read | Not exposed to us in the strategy we tested | We hold the exact text |
| Code to maintain | Almost none | Fetcher, renderer, HTML reduction |

The last three rows describe what owning the fetch makes possible. They are design reasoning, not findings.

## Papers

Each was checked on 20 November 2026 against its abstract page. Notes say only what that page states.

**Closest to our problem**

- **AutoScraper: A Progressive Understanding Web Agent for Web Scraper Generation** (Huang et al., accepted to EMNLP 2024; [arXiv:2404.12753](https://arxiv.org/abs/2404.12753)). A two-stage framework in which a model generates reusable scrapers instead of reading every page. It introduces an "executability" metric. The nearest prior work to the "model writes the scraper once" option in the MVP document.
- **NEXT-EVAL: Next Evaluation of Traditional and LLM Web Data Record Extraction** (Kim, Kim and Jeong, 2025; [arXiv:2505.17125](https://arxiv.org/abs/2505.17125)). Compares deterministic heuristic algorithms with off-the-shelf LLMs for extracting data records from web pages. It tests three ways of presenting the HTML to the LLM: HTML slimming, hierarchical JSON and flat JSON. It proposes evaluation metrics that its abstract describes as structure-aware.
- **WebLists: Extracting Structured Information From Complex Interactive Websites Using Executable LLM Agents** (Bohra et al., 2025; [arXiv:2504.12682](https://arxiv.org/abs/2504.12682)). A benchmark of 200 data-extraction tasks drawn from four business use cases. The authors report their BardeenAgent reaches 66% recall overall.
- **ScrapeGraphAI-100k: Dataset for Schema-Constrained LLM Generation** (Brach et al., 2026; [arXiv:2602.15189](https://arxiv.org/abs/2602.15189)). A dataset where each instance pairs Markdown-converted page content with a prompt, a schema and the LLM's response. The same shape as our pipeline.

**Turning HTML into something a model can read**

- **AICC: Parse HTML Finer, Make Models Better** (Ma et al., 2025; [arXiv:2511.16397](https://arxiv.org/abs/2511.16397)). A 7.3T AI-ready corpus built with a 0.6B-parameter model that treats HTML content extraction as sequence labeling. The paper introduces MainWebBench, 7,887 annotated web pages.
- **HtmlRAG: HTML is Better Than Plain Text for Modeling Retrieved Knowledge in RAG Systems** (Tan et al., WWW 2025; [arXiv:2411.02959](https://arxiv.org/abs/2411.02959)). Argues for giving models HTML rather than plain text.
- **ReaderLM-v2: Small Language Model for HTML to Markdown and JSON** (Wang et al., 2025; [arXiv:2503.01151](https://arxiv.org/abs/2503.01151)). A 1.5B-parameter model that converts HTML to Markdown or JSON.
- **Trafilatura: A Web Scraping Library and Command-Line Tool for Text Discovery and Extraction** (Barbaresi, ACL 2021 system demonstrations; [ACL Anthology](https://aclanthology.org/2021.acl-demo.15/)). A tool for extracting text from web pages.
- **MarkupLM: Pre-training of Text and Markup Language for Visually-rich Document Understanding** (Li et al., ACL 2022; [arXiv:2110.08518](https://arxiv.org/abs/2110.08518)). Jointly pre-trains on text and markup.

**Code or direct reading**

- **Language Models Enable Simple Systems for Generating Structured Views of Heterogeneous Data Lakes** (Arora et al.; [arXiv:2304.09433](https://arxiv.org/abs/2304.09433)). Introduces the EVAPORATE system. Its abstract reports that having a model write extraction code is cheap but far less accurate than having it process each document directly, the same trade-off as reading a page every day versus generating a scraper once.

**Browser agents** (background, not extraction benchmarks)

- **WebArena: A Realistic Web Environment for Building Autonomous Agents** (Zhou et al.; [arXiv:2307.13854](https://arxiv.org/abs/2307.13854)).
- **Mind2Web: Towards a Generalist Agent for the Web** (Deng et al., NeurIPS 2023 Spotlight; [arXiv:2306.06070](https://arxiv.org/abs/2306.06070)).

## Open questions

- The Gemini URL context page does not say whether JavaScript runs during a live fetch. A test against a known JavaScript-only page would settle it.
- The OpenAI web search page does not say whether a single arbitrary URL can be fetched on demand, or whether it always goes through search.
- How often does a provider's cache serve a stale copy of a page that changes daily?
- Do hosted fetchers get blocked more or less often than our own fetcher? Dr. Phillips Center blocks ours; untested for theirs.
