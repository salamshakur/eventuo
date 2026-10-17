# Orlando Events

A personal site that shows upcoming events around an Orlando zip code as a scrolling, day-by-day timeline. You keep a list of source websites in the admin area; "Sync now" (or an optional daily scheduler) has Claude read each page and extract events, which are saved to a local SQLite database. Built-in demo data lets you try everything offline.

**Stack:** Next.js 16 (App Router, TypeScript), Tailwind v4 + shadcn/ui, Prisma 6.19.3 (pinned on purpose) with SQLite, and the Anthropic SDK.

## Prerequisites

- **Node.js 20+** and npm
- **1Password desktop app**, signed in, with the vault **SWE Projects** and an item **orlando-events** containing the fields `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET` and `ANTHROPIC_API_KEY`
- **1Password CLI:**
  ```bash
  brew install 1password-cli
  ```
  Then in the 1Password app: Settings → Developer → turn on **Integrate with 1Password CLI**. Check with `op vault list`.

## First-time setup

```bash
git clone https://github.com/salamshakur/orlando-events.git
cd orlando-events
npm install
npm run setup
npm run dev
```

Open <http://localhost:3000>. The admin area is at <http://localhost:3000/admin>; log in with `ADMIN_PASSWORD` from 1Password.

### What `npm run setup` does

1. Creates `.env` from `.env.example` using `op inject` (you'll get a Touch ID prompt). If `.env` already exists, this step is skipped.
2. Rewrites `DATABASE_URL` to the absolute path of `prisma/dev.db` in your current folder.
3. Runs `prisma migrate deploy` to create the tables.
4. Runs `prisma db seed` to add 60 fake events under a disabled "Sample Data" source.

## Using it

1. Go to `/admin` and log in.
2. Set your target zip code and radius under Settings.
3. Add source websites (name + URL) under Sources.
4. Click **Sync now** on a source. Claude reads the page and saves the events it finds.

## Environment variables

`.env` is gitignored. `.env.example` is committed and contains 1Password references, not real secrets.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLite file. Must be an absolute path, e.g. `file:/abs/path/prisma/dev.db`. Set automatically by setup. |
| `ADMIN_PASSWORD` | Admin login password. |
| `SESSION_SECRET` | Signs the admin session cookie. Keep it the same on every device. |
| `ANTHROPIC_API_KEY` | Used by Sync. |
| `CLAUDE_MODEL` | Optional. Defaults to `claude-opus-5-5`; `claude-sonnet-5-5` is cheaper. Add by hand to `.env`. |
| `SYNC_SCHEDULE_ENABLED` | Optional. `"true"` syncs enabled sources once a day while the server runs. Off by default. |

Restart the dev server after editing `.env`. To refresh secrets after changing them in 1Password, delete `.env` and run `npm run setup` again.

## Using more than one device

Secrets live in 1Password, so on each new device: install the 1Password CLI, clone the repo, then run `npm install && npm run setup`. The database (`prisma/dev.db`) is **not** synced; each device has its own events and sources.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run setup` | Create `.env`, run migrations, seed demo data |
| `npm run db:seed` | Re-seed demo events |
| `npm run db:studio` | Open Prisma Studio (data GUI) |
| `npm run db:migrate` | Create a migration after editing `prisma/schema.prisma` |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |

## Troubleshooting

- **"unable to open database file"**: `DATABASE_URL` isn't an absolute path. Delete `.env` and re-run `npm run setup`.
- **`op` errors during setup**: make sure the 1Password app is unlocked and the CLI integration is enabled; check the vault, item and field names match `.env.example`.
- **Do not upgrade Prisma** past 6.19.3 when prompted; the 8.x release candidate is unstable.
- Re-syncing a source adds its events again (no dedupe yet).

## Project layout

- `prisma/`: schema, seed script, and the SQLite file
- `src/lib/extraction/`: the Claude call and the editable prompt
- `src/lib/sync/`: sync logic and daily scheduler
- `src/lib/events/`: event queries and day grouping
- `src/components/`: timeline, filters, events, admin and UI components
- `src/proxy.ts`: guards `/admin` and `/api/admin`
- `scripts/`: setup script, placeholder-image generator, and `print-claude-request.ts` (prints the exact request sent to Claude)

See `CLAUDE.md` for design decisions and known gotchas.
