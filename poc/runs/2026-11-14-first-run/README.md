# First extraction run, 14 November 2026

The raw output of the first full run of the extraction proof of concept ([docs/mvp-extraction-poc.md](../../../docs/mvp-extraction-poc.md)). Kept so the numbers in the write-up can be checked against the data.

## What was run

- **Command:** `npm run poc`, on the evening of 14 November 2026 US Eastern time. The script's own folder name, `2026-11-15T03-16-19-313Z`, is in UTC.
- **Model:** `claude-opus-5-5`, for every call.
- **Sources:** the seven in `poc/sources.json` at the time.
- **Strategies:** `hosted-fetch`, `http-text` and `rendered-text`, explained in [docs/how-the-test-works.md](../../../docs/how-the-test-works.md).
- **Result:** 21 runs, 19 of which called the model. Two (Dr. Phillips Center with `http-text` and `rendered-text`) were refused by the site with HTTP 403 before reaching it.

## What is in this folder

| File | What it is |
|---|---|
| `<source>.<strategy>.json` | One run. Holds every event the model returned, token usage, elapsed time in milliseconds, the model name, and (for `http-text` and `rendered-text`) page statistics such as status and text length. A run that failed has `"ok": false` and an `error`. |
| `summary.md` | The table the script printed: events found, time and tokens per run. |

## How it was prepared

- The per-run files and `summary.md` come straight from the script's output, with these exceptions. The same run also covered a strategy and a source that were later dropped from the project; their files are left out, and the rows are filtered out of `summary.md`. One counter field belonging to the dropped strategy was deleted from the page statistics in 12 of the remaining files. Nothing else was changed.
- The model was asked for events from live pages. Those pages have changed since, so re-running will not reproduce these numbers.

## What this run does not show

There is no answer key, so nothing here is scored for accuracy. The run compares how many events each strategy returned, not whether each event's details are right. See "What the first run measures, and what it doesn't" in the write-up.
