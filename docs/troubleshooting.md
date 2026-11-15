# Troubleshooting

Problems met while building the extraction proof of concept, and what fixed them.

## `401 invalid x-api-key` from the Claude API

**What happened (12 to 14 November 2026).** Every model call failed with `Claude API error 401: invalid x-api-key`, both through the test harness and with a direct `curl` to `api.anthropic.com`, using both `x-api-key` and Bearer headers. So the key itself was being rejected; the app and the test code were not at fault.

**Cause.** The key stored in 1Password was invalid. It was replaced, and the new one worked.

**A wrong guess to avoid.** I first suspected the key's format because it began `sk-ant-svc`, not the `sk-ant-api03-` I expected. The working replacement also begins `sk-ant-svc`, so the prefix was not the problem. The two keys differed after the first 12 characters. Do not judge a key by its prefix; test it.

**How to check a key quickly.** Start the app and call the dev-only endpoint (for example from Postman):

```bash
npm run dev
```

```
GET http://localhost:3000/api/dev/claude-check
```

It sends Claude one tiny message and reports what happened. It also shows `key.startsWith` (the first 13 characters) and `key.length`, which is enough to tell whether the server loaded the key you meant to use.

| Response | Meaning |
|---|---|
| `"ok": true` with `"reply": "pong"` | The key works |
| `"problem": "Claude rejected the key."` (401) | The key is invalid, revoked, or the wrong one is loaded |
| `"problem": "The key was accepted but the request failed."` (502) | The key is fine; something else failed, such as credit or model access |
| `"problem": "ANTHROPIC_API_KEY is not set…"` (500) | `.env` has no key |

The endpoint answers 404 in a production build.

**Changing the key.** `.env` is read only at startup and is created from 1Password by setup. To pick up a changed key:

```bash
rm .env && npm run setup
```

Then restart `npm run dev`. If `.env` comes back with the same key, the change did not reach the 1Password item that `.env.example` points to. Check with:

```bash
op read "op://SWE Projects/Eventuo/ANTHROPIC_API_KEY" | cut -c1-13
```

(The item was titled "orlando-events" when this was written and has since been renamed "Eventuo"; the references in `.env.example` use IDs, so the title does not matter to setup.)

## `git commit` fails with "1Password: Could not connect to socket"

Commits in this repo are signed through 1Password's SSH agent. If the 1Password app is not open, signing fails and the commit is not created (nothing is lost; files stay staged). Open the 1Password app, wait until it is running, and commit again. It may ask for approval.

## A test source returns 403 or "fetch failed"

Some sites refuse automated visitors. Dr. Phillips Center returns HTTP 403 to both a plain fetch and headless Chrome. This is the site's choice, not a bug. The product should show a clear "couldn't read this page" state for these. Do not try to evade the block.

## A source returns 0 events

Zero can mean three different things, and the results alone do not say which:

1. The page really has no upcoming events.
2. The URL is the wrong page. An early test URL was a landing page that only linked to the real calendar, so all four strategies returned 0 for it. Open the URL and confirm it lists events itself.
3. The page could not be read, but no error was raised. The hosted tool returned 0 events for Dr. Phillips, which blocks our fetchers.

Open the page in a browser and check before trusting a zero.

## A long run seems stuck

`npm run poc` runs everything one step at a time and prints a line only when a run finishes. The full run takes about 12 minutes. If it is started with its output piped to a file, the file stays empty until the command ends. To see progress, look in `poc/results/<latest folder>/`, where each finished run adds one JSON file. See [how-the-test-works.md](how-the-test-works.md) for sizes and cost.
