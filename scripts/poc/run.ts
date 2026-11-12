// Extraction proof of concept: run every strategy against every test source and
// compare. Background and method: docs/mvp-extraction-poc.md
//
//   npm run poc -- --probe                      no model calls: fetch, render, count
//   npm run poc                                 every source, every strategy
//   npm run poc -- --source dr-phillips --strategy http-text,rendered-text
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  extractFromPageText,
  extractWithHostedFetch,
  type ExtractedEvent,
  type ExtractionUsage,
} from "../../src/lib/extraction/claude";
import { extractJsonLdEvents, fetchHtml, htmlToText, renderHtml, type Page } from "./html";
import { score, type GoldFile, type Score } from "./score";

const STRATEGIES = ["json-ld", "hosted-fetch", "http-text", "rendered-text"] as const;
type Strategy = (typeof STRATEGIES)[number];

type TestSource = { id: string; name: string; url: string; notes?: string };
type Config = {
  area: { targetZip: string; radiusMiles: number };
  timeZone: string;
  sources: TestSource[];
};

type PageStats = { status: number; htmlBytes: number; textChars: number; truncated: boolean; jsonLdEvents: number };

type Outcome = {
  source: string;
  strategy: Strategy;
  ok: boolean;
  error?: string;
  ms: number;
  events: ExtractedEvent[];
  usage?: ExtractionUsage;
  model?: string;
  page?: PageStats;
  score?: Score;
};

const ROOT = path.resolve(__dirname, "../../poc");
const config = JSON.parse(readFileSync(path.join(ROOT, "sources.json"), "utf8")) as Config;

function option(name: string): string[] {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1].split(",") : [];
}

function pageStats(page: Page): PageStats & { text: string } {
  const { text, truncated } = htmlToText(page.html);
  return {
    status: page.status,
    htmlBytes: Buffer.byteLength(page.html),
    textChars: text.length,
    truncated,
    jsonLdEvents: extractJsonLdEvents(page.html, page.finalUrl).length,
    text,
  };
}

async function runStrategy(source: TestSource, strategy: Strategy): Promise<Omit<Outcome, "ms" | "score">> {
  const base = { source: source.id, strategy, ok: true };

  if (strategy === "hosted-fetch") {
    const { events, usage, model } = await extractWithHostedFetch(source, config.area);
    return { ...base, events, usage, model };
  }

  const page = strategy === "rendered-text" ? await renderHtml(source.url) : await fetchHtml(source.url);
  const { text, ...stats } = pageStats(page);

  if (strategy === "json-ld") {
    return { ...base, events: extractJsonLdEvents(page.html, page.finalUrl), page: stats };
  }
  if (page.status >= 400) throw new Error(`Page answered HTTP ${page.status}`);
  if (text.length < 200) throw new Error(`Page has almost no text (${text.length} characters)`);

  const { events, usage, model } = await extractFromPageText(source, config.area, text);
  return { ...base, events, usage, model, page: stats };
}

function loadGold(sourceId: string): GoldFile | null {
  const file = path.join(ROOT, "gold", `${sourceId}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as GoldFile) : null;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;

function summaryTable(outcomes: Outcome[]): string {
  const rows = outcomes.map((o) =>
    [
      o.source,
      o.strategy,
      o.ok ? String(o.events.length) : "failed",
      o.score ? `${percent(o.score.precision)} / ${percent(o.score.recall)}` : "no answer key",
      o.score ? percent(o.score.timeExact) : "",
      `${(o.ms / 1000).toFixed(1)}s`,
      o.usage ? `${o.usage.inputTokens} / ${o.usage.outputTokens}` : "",
      o.error ?? (o.page?.truncated ? "page text was cut to fit" : ""),
    ].join(" | ")
  );
  return [
    "Source | Strategy | Events | Precision / recall | Start time right | Time | Tokens in / out | Note",
    "--- | --- | --- | --- | --- | --- | --- | ---",
    ...rows,
  ].join("\n");
}

async function probe(sources: TestSource[]) {
  console.log("Source | Fetch | Text chars | JSON-LD events | Rendered text chars | Rendered JSON-LD events");
  console.log("--- | --- | --- | --- | --- | ---");
  for (const source of sources) {
    const cells: string[] = [source.id];
    for (const load of [fetchHtml, renderHtml]) {
      try {
        const stats = pageStats(await load(source.url));
        if (load === fetchHtml) cells.push(`HTTP ${stats.status}`);
        cells.push(String(stats.textChars), String(stats.jsonLdEvents));
      } catch (error) {
        const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
        cells.push(...(load === fetchHtml ? ["failed", message, ""] : [message, ""]));
      }
    }
    console.log(cells.join(" | "));
  }
}

async function main() {
  const wantedSources = option("source");
  const wantedStrategies = option("strategy");
  const sources = config.sources.filter((s) => !wantedSources.length || wantedSources.includes(s.id));
  const strategies = STRATEGIES.filter((s) => !wantedStrategies.length || wantedStrategies.includes(s));
  if (!sources.length || !strategies.length) throw new Error("No matching source or strategy.");

  if (process.argv.includes("--probe")) return probe(sources);

  const runDir = path.join(ROOT, "results", new Date().toISOString().replace(/[:.]/g, "-"));
  mkdirSync(runDir, { recursive: true });

  const outcomes: Outcome[] = [];
  for (const source of sources) {
    const gold = loadGold(source.id);
    for (const strategy of strategies) {
      const started = Date.now();
      const result = await runStrategy(source, strategy).catch((error: unknown) => ({
        source: source.id,
        strategy,
        ok: false,
        events: [],
        error: error instanceof Error ? error.message.split("\n")[0] : String(error),
      }));
      const outcome: Outcome = {
        ...result,
        ms: Date.now() - started,
        score: gold && result.ok ? score(result.events, gold.events, config.timeZone) : undefined,
      };
      outcomes.push(outcome);
      writeFileSync(path.join(runDir, `${source.id}.${strategy}.json`), JSON.stringify(outcome, null, 2));
      console.log(`${source.id} · ${strategy}: ${outcome.ok ? `${outcome.events.length} events` : outcome.error}`);
    }
  }

  const table = summaryTable(outcomes);
  writeFileSync(path.join(runDir, "summary.md"), `${table}\n`);
  console.log(`\n${table}\n\nSaved to ${path.relative(process.cwd(), runDir)}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
