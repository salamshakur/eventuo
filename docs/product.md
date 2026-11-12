# Eventuo: product

Eventuo is an AI-powered personal events calendar. The promise: **"Tell us where to look, and your calendar fills itself."**

This project started as *Orlando Events*, a single-user site showing events near one Orlando ZIP code. It was renamed to Eventuo in November 2026, when the goal widened to the product described here.

## Sources for this document

- Design mockup (16 boards, mobile and desktop): <https://claude.ai/artifact/PJWvhCRzHCJJ6oPXRF8Gv3>
- Planning chat (concept, legal notes, security notes, the design prompt): <https://claude.ai/share/5c145d18-f235-498d-84f6-68bcada48d96>

The mockup shows the features we want. Its look and feel is not final; the interface will be redesigned later.

## How it works

1. A user adds any website URLs they care about: venue pages, city calendars, club sites, band pages.
2. Once a day, Eventuo reads each page and extracts the upcoming events.
3. New events go to a review inbox. The user adds or dismisses them, and added events appear on their calendar.
4. A user can also pick interest tags (Live Music, Food & Drink, Tech Meetups, and so on). Eventuo then looks for matching events nearby and proposes those too.

Eventuo stores the facts of an event (what, when, where) and always links back to the original page. It does not republish a venue's descriptions or images.

## Features

| Area | What it does |
|---|---|
| Onboarding | Three steps: set location, pick interest tags, add a first URL. Ends on "Eventuo will check your sources every morning." |
| Calendar (home) | Month view with a scrollable agenda below. A "New since yesterday" section at the top. Each card shows title, time, venue, a source badge and a quiet "AI-found" mark. |
| Review inbox | Newly found events waiting for approval. Add or dismiss one at a time, or "Add all". Uncertain items carry a hint such as "Time unclear — check source". |
| Event detail | Title, time, venue with map, short summary, a prominent "View original page" link, Add to Google or Apple Calendar, editable date and venue fields, and "Not interested in events like this". A user's edits survive the next daily check. |
| Sources | The user's URLs, each with a status: Healthy (last checked, events found), No events found, or Couldn't read page (with a reason and a retry). Pasting a URL previews the site's title and icon. Interest tags with on/off toggles and a radius slider. |
| Settings | Daily check time, notifications, connected calendars, and a calendar subscription link (iCal). |
| States | Empty calendar for a new user, "checking your sources", a source that failed, and a day with no new events. |

## Where the code is today

The repository still contains the Orlando Events app. It works, but it is a different shape from the product above.

| Area | Today | Eventuo |
|---|---|---|
| Users | One shared admin password | Accounts; each user has their own sources and calendar |
| Sources | One admin-managed list | Per-user URLs with a visible health status |
| Extraction | Claude reads the page with Anthropic's hosted web-fetch tool | Decided by the proof of concept ([mvp-extraction-poc.md](mvp-extraction-poc.md)) |
| Review | None; extracted events are saved straight away | Review inbox with confidence hints |
| Calendar | Day-by-day scrolling timeline | Month view plus agenda |
| Location | One ZIP and radius for the whole site; the prompt names Orlando and Eastern time | Per-user location and timezone |
| Tags | 14 fixed categories used as filters | Interest tags that drive discovery |
| Duplicates | Re-syncing a source adds its events again | Deduplicated on title, date and venue |
| Unchanged pages | Re-read every time | Skipped when the page content hasn't changed |
| Calendar export | None | Google, Apple, and an iCal subscription link |
| Hosting | Runs locally only | Deployed |

## Order of work

The first item decides how much of the rest is worth building.

1. **Prove extraction works.** Can a model turn an arbitrary events page into correct events, without a scraper written per site? See [mvp-extraction-poc.md](mvp-extraction-poc.md).
2. URL → extraction → review inbox → calendar, for one user.
3. Skip unchanged pages, and fetch a URL once when several users share it.
4. iCal export and subscription.
5. Tag-based discovery through event APIs (Ticketmaster, Eventbrite) and a search API.
6. Accounts, onboarding, and the redesigned interface.

Security, legal and cost questions are parked until step 1 has an answer. They are recorded in [deferred-concerns.md](deferred-concerns.md).
