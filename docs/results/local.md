# Results: Local model

**To be continued.** Nothing has been run on a local model yet. All results so far are Claude only: see [claude.md](claude.md).

## What to fill in

Use the same sources, strategies and scoring as the Claude run, so the pages can be compared. Method: [../mvp-extraction-poc.md](../mvp-extraction-poc.md).

| Item | Status |
|---|---|
| Model and version used | not run |
| Hosted-fetch equivalent | none; a local model has no hosted fetch, so only `http-text` and `rendered-text` apply |
| `http-text` and `rendered-text` (we fetch, the model reads text) | not run |
| Events returned per source and strategy | not run |
| Precision and recall against answer keys | not run (no answer keys exist yet, for any model) |
| Input and output tokens, cost, speed | not run |
| Failures: blocked, empty, invented events | not run |

## Notes for whoever picks this up

- Which model, and how it is served (for example Ollama or llama.cpp), is undecided.
- Cost is not per token here, so record hardware and time per page instead, and whether long pages (The Plaza Live, 54 events) fit in the model's context window.
- This is the case where owning the fetch matters most, since no provider tool exists.
