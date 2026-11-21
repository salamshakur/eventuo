// Builds a review sheet from a finished run: one web page where a person marks
// each returned event as right, wrong or invented, next to a link to the source.
//
//   npm run poc:review -- poc/runs/2026-11-14-first-run
//   npm run poc:review -- poc/results/<timestamp>
//
// Writes review.html into that folder. Open it, mark the events, press
// "Download verdicts.json", and save that file in the same folder. Then
// `npm run poc:review-score -- <folder>` turns the verdicts into numbers.
// Why and how: docs/mvp-extraction-poc.md ("What the first run measures").
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ExtractedEvent } from "../../src/lib/extraction/claude";
import { localParts, TITLE_MATCH_THRESHOLD, titleSimilarity } from "./score";

export type RunFile = { source: string; strategy: string; ok: boolean; events: ExtractedEvent[] };
export type Config = { timeZone: string; sources: { id: string; name: string; url: string }[] };

type Cluster = { id: string; title: string; date: string; versions: Map<string, ReviewItem> };

// One thing for the reviewer to judge: a distinct version of an event. If two
// strategies return the same event with different start times, that is two items.
export type ReviewItem = {
  id: string;
  clusterId: string;
  source: string;
  title: string;
  startIso: string;
  startText: string;
  timeGiven: boolean;
  endText: string | null;
  venue: string | null;
  address: string | null;
  price: string;
  url: string | null;
  description: string | null;
  strategies: Record<string, number>;
};

const STRATEGY_ORDER = ["hosted-fetch", "http-text", "rendered-text"];

const hash = (text: string) => createHash("sha1").update(text).digest("hex").slice(0, 12);
const clean = (value: string | null) => (value ? value.trim().toLowerCase().replace(/\s+/g, " ") : "");
const httpUrl = (value: string | null) => (value && /^https?:\/\//i.test(value) ? value : null);

function instant(value: string | null): string {
  if (!value) return "";
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? value : String(time);
}

function priceText(event: ExtractedEvent): string {
  if (event.isFree) return "Free";
  if (event.priceMin == null && event.priceMax == null) return "Not stated";
  const min = event.priceMin ?? event.priceMax;
  return event.priceMax != null && event.priceMax !== min ? `$${min} to $${event.priceMax}` : `$${min}`;
}

function startText(value: string, timeZone: string): { text: string; timeGiven: boolean } {
  const parts = localParts(value, timeZone);
  const parsed = new Date(value);
  if (!parts || Number.isNaN(parsed.getTime())) return { text: value, timeGiven: false };
  const day = parsed.toLocaleDateString("en-US", { timeZone, weekday: "short", month: "short", day: "numeric", year: "numeric" });
  if (parts.time === "00:00" || parts.time === null) return { text: day, timeGiven: false };
  const clock = parsed.toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
  return { text: `${day}, ${clock}`, timeGiven: true };
}

export function buildItems(runs: RunFile[], timeZone: string): Map<string, Cluster[]> {
  const bySource = new Map<string, Cluster[]>();
  const ordered = [...runs].sort(
    (a, b) => STRATEGY_ORDER.indexOf(a.strategy) - STRATEGY_ORDER.indexOf(b.strategy)
  );

  for (const run of ordered) {
    if (!run.ok) continue;
    const clusters = bySource.get(run.source) ?? [];
    bySource.set(run.source, clusters);

    for (const event of run.events) {
      const date = localParts(event.startAt, timeZone)?.date ?? event.startAt;
      let cluster = clusters.find(
        (c) => c.date === date && titleSimilarity(c.title, event.title) >= TITLE_MATCH_THRESHOLD
      );
      if (!cluster) {
        cluster = { id: hash(`${run.source}|${date}|${clean(event.title)}`), title: event.title, date, versions: new Map() };
        clusters.push(cluster);
      }

      const versionKey = JSON.stringify([
        instant(event.startAt),
        instant(event.endAt),
        clean(event.venueName),
        clean(event.address),
        event.isFree,
        event.priceMin,
        event.priceMax,
        httpUrl(event.url),
      ]);
      let item = cluster.versions.get(versionKey);
      if (!item) {
        const start = startText(event.startAt, timeZone);
        item = {
          id: hash(`${cluster.id}|${versionKey}`),
          clusterId: cluster.id,
          source: run.source,
          title: event.title,
          startIso: event.startAt,
          startText: start.text,
          timeGiven: start.timeGiven,
          endText: event.endAt ? startText(event.endAt, timeZone).text : null,
          venue: event.venueName,
          address: [event.address, event.city, event.state, event.zip].filter(Boolean).join(", ") || null,
          price: priceText(event),
          url: httpUrl(event.url),
          description: event.description,
          strategies: {},
        };
        cluster.versions.set(versionKey, item);
      }
      item.strategies[run.strategy] = (item.strategies[run.strategy] ?? 0) + 1;
    }
  }
  return bySource;
}

export type ReviewData = {
  run: string;
  sources: {
    id: string;
    name: string;
    url: string;
    failed: string[];
    pages: { strategy: string; file: string }[];
    clusters: { id: string; items: ReviewItem[] }[];
  }[];
};

// The data the review page draws, from a set of finished runs. `pageHref` turns a
// saved page-text file name into a link, or null if that file was not saved.
export function buildReviewData(
  runs: RunFile[],
  config: Config,
  run: string,
  pageHref: (file: string) => string | null
): ReviewData {
  const bySource = buildItems(runs, config.timeZone);
  const sources = config.sources
    .filter((source) => runs.some((r) => r.source === source.id))
    .map((source) => ({
      id: source.id,
      name: source.name,
      url: source.url,
      failed: runs.filter((r) => r.source === source.id && !r.ok).map((r) => r.strategy),
      pages: STRATEGY_ORDER.flatMap((strategy) => {
        const file = pageHref(`${source.id}.${strategy}.md`);
        return file ? [{ strategy, file }] : [];
      }),
      clusters: (bySource.get(source.id) ?? []).map((cluster) => ({ id: cluster.id, items: [...cluster.versions.values()] })),
    }));
  return { run, sources };
}

const UI_DIR = path.resolve(__dirname, "review-ui");

// The page's own stylesheet and script, for pages that must work as one file.
export const reviewUi = () => ({
  css: readFileSync(path.join(UI_DIR, "review-ui.css"), "utf8"),
  js: readFileSync(path.join(UI_DIR, "review-ui.js"), "utf8"),
});

// "<" is escaped so event text from a model can never close a script tag.
export function embedJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(new RegExp("\\u2028", "g"), "\\u2028")
    .replace(new RegExp("\\u2029", "g"), "\\u2029");
}

function main() {
  const dir = process.argv[2];
  if (!dir || !existsSync(dir)) {
    console.error("Usage: npm run poc:review -- <run folder>   e.g. poc/runs/2026-11-14-first-run");
    process.exit(1);
  }

  const config = JSON.parse(readFileSync(path.resolve(__dirname, "../../poc/sources.json"), "utf8")) as Config;
  const runs = readdirSync(dir)
    .filter((file) => file.endsWith(".json") && file !== "verdicts.json")
    .map((file) => JSON.parse(readFileSync(path.join(dir, file), "utf8")) as RunFile);
  if (!runs.length) {
    console.error(`No run files found in ${dir}`);
    process.exit(1);
  }

  const data = buildReviewData(runs, config, path.basename(path.resolve(dir)), (file) =>
    existsSync(path.join(dir, "pages", file)) ? `pages/${file}` : null
  );

  const { css, js } = reviewUi();
  const template = readFileSync(path.resolve(__dirname, "review-template.html"), "utf8");
  const html = template
    .replace("/*__CSS__*/", () => css)
    .replace("/*__JS__*/", () => js)
    .replace("__DATA__", () => embedJson(data));
  const out = path.join(dir, "review.html");
  writeFileSync(out, html);

  const items = data.sources.reduce((n, s) => n + s.clusters.reduce((m, c) => m + c.items.length, 0), 0);
  console.log(`Wrote ${out}\n${items} items to review across ${data.sources.length} sources.`);
}

if (require.main === module) main();
