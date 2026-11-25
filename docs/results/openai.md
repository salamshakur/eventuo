# Results: OpenAI (ChatGPT / GPT)

**To be continued.** Nothing has been run on OpenAI models yet. All results so far are Claude only: see [claude.md](claude.md).

## What to fill in

Use the same sources, strategies and scoring as the Claude run, so the pages can be compared. Method: [../mvp-extraction-poc.md](../mvp-extraction-poc.md).

| Item | Status |
|---|---|
| Model and version used | not run |
| Hosted-fetch equivalent | OpenAI's `web_search` tool, described in [../research/how-llms-read-the-web.md](../research/how-llms-read-the-web.md); not yet tried |
| `http-text` and `rendered-text` (we fetch, the model reads text) | not run |
| Events returned per source and strategy | not run |
| Precision and recall against answer keys | not run (no answer keys exist yet, for any model) |
| Input and output tokens, cost, speed | not run |
| Failures: blocked, empty, invented events | not run |

## Notes for whoever picks this up

- The app's model calls live in `src/lib/extraction/` and use the Anthropic SDK today. Running another provider means adding an OpenAI call that returns the same output schema.
- Prices and model names must be checked at the time of the run; none are recorded here.
