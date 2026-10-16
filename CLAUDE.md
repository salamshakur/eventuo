@AGENTS.md

# Orlando Events

Personal site that shows upcoming events around an Orlando zip code as a scrolling, day-by-day timeline. You keep a list of source websites in the admin; "Sync now" (or an opt-in daily scheduler) has Claude read each page and return events, which are saved to SQLite. Offline demo data is built in.

## Run it

```bash
npm install                  # also runs `prisma generate`
cp .env.example .env         # then fill it in (see below)
npx prisma migrate deploy    # create the tables
npm run db:seed              # 60 fake events under a disabled "Sample Data" source
npm run dev                  # http://localhost:3000 — admin at /admin
```

Other: `npm run db:studio` (data GUI), `npm run db:migrate` (new migration after editing the schema).
Check work with `npx tsc --noEmit` and `npx eslint src scripts --max-warnings=0`.

## Environment (`.env`, gitignored — restart the dev server after editing)

- `DATABASE_URL` — SQLite file. **Must be an absolute path** (`file:/abs/path/prisma/dev.db`). A relative path resolves differently for the Prisma CLI and for Next/Turbopack and fails with "unable to open database file".
- `ADMIN_PASSWORD`, `SESSION_SECRET` — admin login (signed JWT cookie via `jose`).
- `ANTHROPIC_API_KEY` — used by Sync. `CLAUDE_MODEL` optional (default `claude-opus-5-5`). `SYNC_SCHEDULE_ENABLED="true"` turns on the daily scheduler (off by default).

## Stack

Next.js 16 (App Router, TypeScript), Tailwind v4 + shadcn/ui (built on Base UI, not Radix), Prisma **6.19.3 pinned on purpose** (a plain `npm install prisma` pulled an unstable 8.0 release candidate), SQLite, jose, next-themes, date-fns, zod 4, `@anthropic-ai/sdk`.

## Where things are

- `prisma/schema.prisma` — `Source`, `Setting` (singleton id `target-area`: zip + radius), `Event`, `Tag`, `EventTag`, `SyncLog`. Client is generated into `src/generated/prisma` (gitignored; import from `@/generated/prisma/client`).
- `prisma/seed.ts` — deterministic demo data (mulberry32 seed 42). It only deletes events of source id `seed-sample-source`.
- `src/lib/events/` — `query.ts` (filtering via URL params `q`, `tags`, `sourceIds`, `free`) and `groupByDate.ts`.
- `src/components/timeline/` — `TimelineBrowse` (IntersectionObserver scroll-spy), `TimelineRail`, `DateChipStrip`, `DaySection`. Event detail is a full page plus an intercepted modal (`src/app/@modal`).
- `src/lib/extraction/claude.ts` + `prompt.ts` — the Claude call and the editable `EVENT_PROMPT`.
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
- **Not yet verified with a real API key**: the live Claude call (web fetch + structured output together). Everything else was tested with stubbed responses.
- Not built: a sync-logs page in the admin, loading/error states, keyboard and focus polish, dedupe, deployment (currently local only).
