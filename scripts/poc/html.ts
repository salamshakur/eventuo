// Getting a page and reducing it to something worth sending to a model.
// Used only by the extraction proof of concept (docs/mvp-extraction-poc.md).
import { NodeHtmlMarkdown } from "node-html-markdown";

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
