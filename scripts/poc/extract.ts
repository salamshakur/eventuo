// Runs one extraction strategy on one page. Shared by the batch runner
// (run.ts) and the live review page (live.ts).
import {
  extractFromPageText,
  extractWithHostedFetch,
  type ExtractedEvent,
  type ExtractionUsage,
} from "../../src/lib/extraction/claude";
import { fetchHtml, htmlToText, renderHtml, type Page } from "./html";
import type { Score } from "./score";

export const STRATEGIES = ["hosted-fetch", "http-text", "rendered-text"] as const;
export type Strategy = (typeof STRATEGIES)[number];

export type TestSource = { id: string; name: string; url: string; notes?: string };
export type Area = { targetZip: string; radiusMiles: number };

export type PageStats = { status: number; htmlBytes: number; textChars: number; truncated: boolean };

export type Outcome = {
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

export function pageStats(page: Page): PageStats & { text: string } {
  const { text, truncated } = htmlToText(page.html);
  return {
    status: page.status,
    htmlBytes: Buffer.byteLength(page.html),
    textChars: text.length,
    truncated,
    text,
  };
}

type Extraction = Omit<Outcome, "ms" | "score"> & { pageText?: string };

async function extract(source: TestSource, strategy: Strategy, area: Area): Promise<Extraction> {
  const base = { source: source.id, strategy, ok: true };

  if (strategy === "hosted-fetch") {
    const { events, usage, model } = await extractWithHostedFetch(source, area);
    return { ...base, events, usage, model };
  }

  const page = strategy === "rendered-text" ? await renderHtml(source.url) : await fetchHtml(source.url);
  const { text, ...stats } = pageStats(page);

  if (page.status >= 400) throw new Error(`Page answered HTTP ${page.status}`);
  if (text.length < 200) throw new Error(`Page has almost no text (${text.length} characters)`);

  const { events, usage, model } = await extractFromPageText(source, area, text);
  return { ...base, events, usage, model, page: stats, pageText: text };
}

// Never throws: a failure comes back as an outcome with ok: false and the reason.
export async function runTimed(
  source: TestSource,
  strategy: Strategy,
  area: Area
): Promise<Omit<Outcome, "score"> & { pageText?: string }> {
  const started = Date.now();
  try {
    return { ...(await extract(source, strategy, area)), ms: Date.now() - started };
  } catch (error) {
    return {
      source: source.id,
      strategy,
      ok: false,
      events: [],
      error: error instanceof Error ? error.message.split("\n")[0] : String(error),
      ms: Date.now() - started,
    };
  }
}
