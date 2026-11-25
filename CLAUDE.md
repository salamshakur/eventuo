@AGENTS.md

# Eventuo

An AI-powered personal events calendar ("tell us where to look, and your calendar fills itself"). Renamed from *Orlando Events* in November 2026; the GitHub repo is `salamshakur/eventuo`.

**Where the project is going, and what matters now:**

- [docs/product.md](docs/product.md) — the target product, its features (from the design mockup), and a table of how far today's code is from it.
- [docs/mvp-extraction-poc.md](docs/mvp-extraction-poc.md) — **the current priority.** Prove that a model can extract events from arbitrary pages (static and JavaScript-rendered) without per-site scrapers. Method, how to run, results so far. Results are kept per model in `docs/results/` (`claude.md` has the only run so far; `gemini.md`, `openai.md`, `local.md` are placeholders).
- [docs/how-the-test-works.md](docs/how-the-test-works.md) — plain-language guide to the four strategies, the exact prompts, vocabulary (source, strategy, run, probe, smoke test), and the size and cost of a run. **Tell the user the number of model calls and the estimated cost before running `npm run poc` in full.**
- [docs/research/how-llms-read-the-web.md](docs/research/how-llms-read-the-web.md) — how provider fetch tools work, and papers.
- [docs/deferred-concerns.md](docs/deferred-concerns.md) — security, prompt injection, legal, cost. Parked on purpose until the proof of concept has an answer; don't start on them unasked.
- [docs/blog/outline.md](docs/blog/outline.md) — the planned write-up. Every claim in it must trace to a saved run.
- The interface will be redesigned later; don't invest in UI polish now.

**What the code is today:** still the earlier single-user app. Personal site that shows upcoming events around an Orlando zip code as a scrolling, day-by-day timeline. You keep a list of source websites in the admin; "Sync now" (or an opt-in daily scheduler) has Claude read each page and return events, which are saved to SQLite. Offline demo data is built in.

## Run it

Prerequisites: Node 20+, the [1Password CLI](https://developer.1password.com/docs/cli/) (`brew install 1password-cli`) with Settings → Developer → "Integrate with 1Password CLI" turned on in the desktop app.

```bash
npm install                  # also runs `prisma generate`
npm run setup                # creates .env from 1Password, runs migrations, seeds 60 fake events
npm run dev                  # http://localhost:3000 — admin at /admin
```

Other: `npm run db:studio` (data GUI), `npm run db:migrate` (new migration after editing the schema).
Check work with `npx tsc --noEmit` and `npx eslint src scripts --max-warnings=0`.

## Environment (`.env`, gitignored — restart the dev server after editing)

`.env.example` is a **1Password template**, not a placeholder file: it holds `op://` references (vault "SWE Projects", item "orlando-events" — still under the old name; the references use IDs, so renaming the item is safe) for `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET` and `ANTHROPIC_API_KEY`. `scripts/setup-env.sh` runs `op inject -i .env.example -o .env`, then overwrites `DATABASE_URL` with the current folder's absolute path. It skips if `.env` already exists; to pick up a rotated secret, delete `.env` and re-run `npm run setup`. Don't put `op://` text in comments in `.env.example` (inject tries to resolve it), and don't add `op inject` to `postinstall`.

- `DATABASE_URL` — SQLite file. **Must be an absolute path** (`file:/abs/path/prisma/dev.db`). A relative path resolves differently for the Prisma CLI and for Next/Turbopack and fails with "unable to open database file". Machine-specific, so the setup script rewrites it.
- `ADMIN_PASSWORD`, `SESSION_SECRET` — admin login (signed JWT cookie via `jose`). Keep identical across devices.
- `ANTHROPIC_API_KEY` — used by Sync.
- Optional, not in the template (add by hand to `.env`): `CLAUDE_MODEL` (default `claude-opus-5-5`), `SYNC_SCHEDULE_ENABLED="true"` to turn on the daily scheduler (off by default).
- The database (`prisma/dev.db`) is per-device and not synced.

## Stack

Next.js 16 (App Router, TypeScript), Tailwind v4 + shadcn/ui (built on Base UI, not Radix), Prisma **6.19.3 pinned on purpose** (a plain `npm install prisma` pulled an unstable 8.0 release candidate), SQLite, jose, next-themes, date-fns, zod 4, `@anthropic-ai/sdk`.

## Where things are

- `prisma/schema.prisma` — `Source`, `Setting` (singleton id `target-area`: zip + radius), `Event`, `Tag`, `EventTag`, `SyncLog`. Client is generated into `src/generated/prisma` (gitignored; import from `@/generated/prisma/client`).
- `prisma/seed.ts` — deterministic demo data (mulberry32 seed 42). It only deletes events of source id `seed-sample-source`.
- `src/lib/events/` — `query.ts` (filtering via URL params `q`, `tags`, `sourceIds`, `free`) and `groupByDate.ts`.
- `src/components/timeline/` — `TimelineBrowse` (IntersectionObserver scroll-spy), `TimelineRail`, `DateChipStrip`, `DaySection`. Event detail is a full page plus an intercepted modal (`src/app/@modal`).
- `src/lib/extraction/claude.ts` + `prompt.ts` — the Claude calls and the editable prompts. Two paths share one schema and one set of rules: `extractWithHostedFetch` (Claude fetches the page with the hosted `web_fetch` tool; this is what sync uses via `extractEvents`) and `extractFromPageText` (we pass page text in; no tools).
- `scripts/poc/` — the extraction proof of concept: `run.ts` (runner, `npm run poc`), `html.ts` (fetch, headless-Chrome render through `playwright-core`, HTML → Markdown), `score.ts` (matching against answer keys), `extract.ts` (runs one strategy on one page; shared), `live.ts` + `live-template.html` (`npm run poc:live`: a local-only page where you paste one URL, run it and review the results on the spot; saves runs in `poc/live/`, gitignored), `review-ui/` (the cards' shared script and styles), `review.ts` + `review-template.html` (builds `review.html`, a sheet where a person marks each returned event right/wrong/invented), `review-score.ts` (turns the downloaded `verdicts.json` into numbers). Review a run the same day it is made. Test pages are in `poc/sources.json`, hand-made answer keys in `poc/gold/`, scratch run outputs in `poc/results/` (gitignored), and the committed first full run in `poc/runs/2026-11-14-first-run/`.
- `src/lib/sync/runSync.ts`, `scheduler.ts`; `src/instrumentation.ts` starts the scheduler.
- `src/proxy.ts` — guards `/admin` and `/api/admin` (Next 16 renamed `middleware` to `proxy`; the export is `proxy`).
- `scripts/print-claude-request.ts` — prints the exact request the app sends to Claude, for pasting into Postman.

## Decisions (don't undo without asking)

- **No geocoding or distance math.** Location filtering is Claude's job via the prompt (zip + radius from `Setting`). There are no lat/lng columns.
- A source is just `{name, url, enabled}`; there is one extraction path.
- **No dedupe, no stored raw payload, no popularity/sort.** Re-syncing a source adds its events again — deferred deliberately by the owner.
- Sync never touches the seed data. A failed sync keeps existing events, writes a `SyncLog`, and stamps the source's last-sync status. One in-memory lock per source stops double syncs.
- The homepage loads events unpaginated (cap 400) and groups them by day; filters live in a Sheet, not a sidebar.
- Admin auth is one shared password and a stateless JWT. Logout can't revoke a token — rotate `SESSION_SECRET` to invalidate all of them.
- Event `url`/`imageUrl` are accepted only if http(s). Events without an image fall back to `public/images/categories/<slug>.svg`.

## Gotchas

- The Anthropic SDK turns zod `enum`s into description text, so `tags` are free strings and `runSync` keeps only names that match `CATEGORIES`.
- `prisma migrate dev` refuses to run non-interactively when it would drop columns holding data. Use `migrate deploy`, or delete `prisma/dev.db` (it's disposable — reseed).
- Scroll sync: the chip strip and rail scroll their own containers only. Calling `scrollIntoView` on an off-screen chip drags the whole window back to the top. The rail's parent must stretch to full content height for `sticky` to keep working, and the last section needs bottom padding so scroll-spy can reach it.
- An event with no known price shows "Paid" (the schema only tracks free vs. not free).

## Status

- Done: browse timeline, filters, event detail, admin (sources, settings, Sync now), Claude extraction and sync, light/dark theme, GitHub repo (private).
- The live Claude call (hosted web fetch + structured output) was verified on 14 Nov 2026 through the proof of concept. A first unscored run (Claude only) is recorded in `docs/results/claude.md`; there are no answer keys yet, so accuracy is unmeasured. `GET /api/dev/claude-check` (dev only) confirms the API key works.
- Answer keys in `poc/gold/` must be written by a person from the live page, never generated by a model.
- `scripts/poc/html.ts` fetches whatever URL it is given with no protection against internal addresses. Keep it to URLs in `poc/sources.json` or typed by the owner into the local-only `poc:live` page (127.0.0.1, token-protected); don't wire it to any other user input or expose it to a network.
- Not built: a sync-logs page in the admin, loading/error states, keyboard and focus polish, dedupe, deployment (currently local only).
