// Getting a page and reducing it to something worth sending to a model.
// Used only by the extraction proof of concept (docs/mvp-extraction-poc.md).
import { NodeHtmlMarkdown } from "node-html-markdown";
import type { ExtractedEvent } from "../../src/lib/extraction/claude";

// An honest user agent: we want to learn which sites turn an unknown bot away.
const USER_AGENT = "Mozilla/5.0 (compatible; EventuoBot/0.1; extraction proof of concept)";
const FETCH_TIMEOUT_MS = 20_000;
const RENDER_SETTLE_MS = 10_000;

// ~75k tokens. Longer pages are cut, and the result records that they were.
export const MAX_TEXT_CHARS = 300_000;

export type Page = { html: string; status: number; finalUrl: string; ms: number };

export async function fetchHtml(url: string): Promise<Page> {
  const started = Date.now();
  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml" },
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const html = await response.text();
  return { html, status: response.status, finalUrl: response.url, ms: Date.now() - started };
}

// Loads the page in headless Chrome so client-side JavaScript runs first.
// playwright-core ships no browser; it drives the Google Chrome already installed.
export async function renderHtml(url: string): Promise<Page> {
  const started = Date.now();
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ userAgent: USER_AGENT });
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
    // Sites that poll forever never go idle; take what has rendered by then.
    await page.waitForLoadState("networkidle", { timeout: RENDER_SETTLE_MS }).catch(() => {});
    const html = await page.content();
    return { html, status: response?.status() ?? 0, finalUrl: page.url(), ms: Date.now() - started };
  } finally {
    await browser.close();
  }
}

const markdown = new NodeHtmlMarkdown({ keepDataImages: false });

// HTML → Markdown: drops scripts, styles and markup, keeps text, links and
// image URLs. This is the same reduction hosted "reader" services do.
export function htmlToText(html: string): { text: string; truncated: boolean } {
  const cleaned = html
    .replace(/<(script|style|noscript|svg|iframe|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const text = markdown
    .translate(cleaned)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text.length > MAX_TEXT_CHARS
    ? { text: text.slice(0, MAX_TEXT_CHARS), truncated: true }
    : { text, truncated: false };
}

// ---- schema.org structured data (no model involved) ----

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : value == null ? [] : [value]);
const asString = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

function asNumber(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number.parseFloat(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function isEventType(type: unknown): boolean {
  return asArray(type).some((t) => typeof t === "string" && /Event$/.test(t));
}

// JSON-LD nests things in arrays and "@graph" lists; walk all of it.
function collectEvents(node: unknown, found: Json[]): void {
  if (Array.isArray(node)) {
    for (const item of node) collectEvents(item, found);
  } else if (isObject(node)) {
    if (isEventType(node["@type"])) found.push(node);
    collectEvents(node["@graph"], found);
    collectEvents(node["itemListElement"], found);
    collectEvents(node["item"], found);
    collectEvents(node["subEvent"], found);
  }
}

function absoluteUrl(value: unknown, baseUrl: string): string | null {
  const raw = asString(isObject(value) ? value["url"] : Array.isArray(value) ? value[0] : value);
  if (!raw) return null;
  try {
    return new URL(raw, baseUrl).toString();
  } catch {
    return null;
  }
}

function toEvent(node: Json, baseUrl: string): ExtractedEvent | null {
  const title = asString(node["name"]);
  const startAt = asString(node["startDate"]);
  if (!title || !startAt) return null;

  const location = asArray(node["location"]).find(isObject);
  const address = location ? location["address"] : null;
  const prices = asArray(node["offers"])
    .filter(isObject)
    .flatMap((offer) => [offer["price"], offer["lowPrice"], offer["highPrice"]].map(asNumber))
    .filter((price): price is number => price !== null);
  const priceMin = prices.length ? Math.min(...prices) : null;
  const priceMax = prices.length ? Math.max(...prices) : null;

  return {
    title,
    description: asString(node["description"]),
    startAt,
    endAt: asString(node["endDate"]),
    venueName: location ? asString(location["name"]) : asString(node["location"]),
    address: isObject(address) ? asString(address["streetAddress"]) : asString(address),
    city: isObject(address) ? asString(address["addressLocality"]) : null,
    state: isObject(address) ? asString(address["addressRegion"]) : null,
    zip: isObject(address) ? asString(address["postalCode"]) : null,
    isFree: node["isAccessibleForFree"] === true || priceMax === 0,
    priceMin,
    priceMax,
    url: absoluteUrl(node["url"], baseUrl),
    imageUrl: absoluteUrl(node["image"], baseUrl),
    tags: [],
  };
}

export function extractJsonLdEvents(html: string, baseUrl: string): ExtractedEvent[] {
  const found: Json[] = [];
  const blocks = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, body] of blocks) {
    try {
      collectEvents(JSON.parse(body), found);
    } catch {
      // Malformed JSON-LD is common in the wild; skip the block.
    }
  }

  const now = Date.now();
  return found
    .map((node) => toEvent(node, baseUrl))
    .filter((event): event is ExtractedEvent => event !== null)
    .filter((event) => {
      const start = new Date(event.startAt).getTime();
      return Number.isNaN(start) || start >= now - 24 * 60 * 60 * 1000;
    });
}
