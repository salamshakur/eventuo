# Deferred concerns

These are known and deliberately parked until the extraction proof of concept ([mvp-extraction-poc.md](mvp-extraction-poc.md)) has an answer. Most come from the planning chat (<https://claude.ai/share/5c145d18-f235-498d-84f6-68bcada48d96>). None is legal advice.

## Security

**Unsafe URLs (server-side request forgery).** A user-supplied URL is dangerous before any model sees it. Someone can enter an internal address, such as a cloud metadata endpoint or `localhost`, and our server would fetch it.

- Allow only `http` and `https`.
- Resolve the hostname ourselves, reject private, loopback and link-local ranges, and connect to the address we checked.
- Re-check every redirect; cap redirects at about five.
- Limit time (about 15 seconds), size (a few MB) and content type (HTML or text).
- Run the fetcher isolated from the database, secrets and internal network.

> The proof-of-concept fetcher in `scripts/poc/html.ts` has none of these protections. Run it only against URLs we chose ourselves. It must not be wired to user input as it stands.

**Prompt injection in page content.** Assume some pages will contain text aimed at the model. The goal is that a successful injection can do nothing worse than put a junk event on the calendar of the one user who added that page.

- The extraction model gets no tools, no secrets and no other user's data. It reads text and returns events in a fixed schema.
- Treat its output as untrusted: validate against the schema, require dates in a sane window, cap string lengths and events per source, strip HTML, and render event text as plain text.
- Accept only `http(s)` links, and flag links that point to a different domain than the source.
- The review inbox is a safety layer as well as an accuracy one.
- If an assistant that can act for the user is ever added, never feed it raw page content.

Note that the app's current path gives the model a fetch tool. Moving to a no-tools call, as the `http-text` and `rendered-text` strategies do, is also the safer design.

**Tags.** Predetermined tags are sent as IDs and mapped to search text on the server, so user text never reaches a prompt. Custom tags, if added, should be short, limited to letters, digits and spaces, and used only as search queries.

## Legal

- Scraping publicly accessible pages has generally been found defensible in the US. Pages behind a login are a different matter; never fetch them.
- A site's terms of service can still support a civil claim, especially where we agreed to them by creating an account.
- Facts (title, date, venue) are not protected by copyright. A venue's promotional text and images are. Store the facts, link back, and do not republish descriptions or images.
- Privacy law applies if we collect personal data. Avoid storing organiser emails and phone numbers.
- Be a polite crawler: an honest user agent, respect `robots.txt`, rate limits, and takedown requests.
- A user choosing a URL to be checked once a day for their own calendar is close to what a browser or feed reader does. Mass-crawling on our own initiative to build a public event database would be on much weaker ground.
- For tag discovery, do not scrape search engine results. Use official event APIs and a paid search API.

## Operations and cost

- **Bot blocking.** Some sites refuse automated fetches. One of seven test sources already does. Show a clear "couldn't read this page" status; do not try to evade the block.
- **Dates and times** are expected to be the largest source of extraction errors: missing years, ambiguous time zones, "doors 7pm / show 8pm". Editing an event's date must be easy.
- **Cost grows with users × URLs.** The two main savers are skipping pages whose content hasn't changed, and fetching a URL once when many users share it. Both need us to own the fetch.
- **Duplicates.** The same event appears every day and across sources. Match on normalised title, date and venue.
- **Recurring events** ("every Tuesday in March") need a decision: one event with a rule, or one event per date.

## Product

- **The name.** Check that "Eventuo" is free as a trademark and a domain before investing in it. Event apps are a crowded field.
- **Time zones.** The current prompt assumes Eastern time. Each user or source needs its own.
