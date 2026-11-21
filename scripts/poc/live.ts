// A local page for trying one URL and reviewing what Claude extracts, on the spot.
//
//   npm run poc:live            then open the address it prints
//   npm run poc:live -- --port 3300 --no-open
//
// Paste a URL, pick strategies, press Run, and the events appear as cards to mark
// right, wrong or invented. Each run is saved in poc/live/<run>/ (gitignored), in
// the same layout as a batch run, so `npm run poc:review-score -- poc/live/<run>`
// works on it. Background: docs/mvp-extraction-poc.md ("Reviewing a run").
//
// This is for you, on your machine. It binds to 127.0.0.1, answers only requests
// that carry a token from the page it served, and fetches whatever URL it is given
// with no protection against internal addresses. Do not expose it to a network.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { runTimed, STRATEGIES, type Area, type Strategy, type TestSource } from "./extract";
import { buildReviewData, embedJson, reviewUi, type Config, type RunFile } from "./review";

type SourcesFile = Config & { area: Area; sources: TestSource[] };

const ROOT = path.resolve(__dirname, "../..");
const LIVE_DIR = path.join(ROOT, "poc", "live");
const sourcesFile = JSON.parse(readFileSync(path.join(ROOT, "poc", "sources.json"), "utf8")) as SourcesFile;
const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

const TOKEN = randomBytes(24).toString("hex");
const SAFE_NAME = /^[A-Za-z0-9._-]+$/;

const STRATEGY_INFO = [
  { id: "http-text", label: "Plain fetch", hint: "We download the page and Claude reads the text. Fast; misses pages built with JavaScript.", default: true },
  { id: "rendered-text", label: "Browser render", hint: "Opens the page in Chrome first, so JavaScript runs. Slower.", default: false },
  { id: "hosted-fetch", label: "Hosted fetch", hint: "Claude fetches the page itself (what Sync now does today). Adds about 10 cents.", default: false },
];

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

function send(res: ServerResponse, status: number, body: string, type: string, extra: Record<string, string> = {}) {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra });
  res.end(body);
}
const sendJson = (res: ServerResponse, status: number, body: unknown) =>
  send(res, status, JSON.stringify(body), "application/json; charset=utf-8");

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 200_000) {
        reject(new HttpError(413, "Request too large"));
        req.destroy();
      } else {
        chunks.push(chunk);
      }
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new HttpError(400, "Body is not valid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function parseUrl(value: unknown): URL {
  if (typeof value !== "string" || value.length > 2000) throw new HttpError(400, "Enter a URL.");
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new HttpError(400, "That is not a valid URL. Include https://");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new HttpError(400, "Only http and https URLs are supported.");
  return url;
}

function parseArea(zip: unknown, radius: unknown): Area {
  const targetZip = String(zip ?? "").trim() || sourcesFile.area.targetZip;
  const radiusMiles = Number.parseInt(String(radius ?? "").trim() || String(sourcesFile.area.radiusMiles), 10);
  if (!/^\d{5}$/.test(targetZip)) throw new HttpError(400, "ZIP must be five digits.");
  if (!Number.isInteger(radiusMiles) || radiusMiles < 1 || radiusMiles > 100) throw new HttpError(400, "Radius must be 1 to 100 miles.");
  return { targetZip, radiusMiles };
}

function runDir(id: string): string {
  if (!SAFE_NAME.test(id)) throw new HttpError(400, "Bad run id.");
  const dir = path.join(LIVE_DIR, id);
  if (!existsSync(dir)) throw new HttpError(404, "No such run.");
  return dir;
}

type Meta = { url: string; name: string; sourceId: string; createdAt: string; area: Area };
type StoredRun = RunFile & {
  ms: number;
  usage?: { inputTokens: number; outputTokens: number };
  error?: string;
  page?: { truncated: boolean };
};

function summarize(files: StoredRun[]) {
  return files.map((f) => ({
    strategy: f.strategy,
    ok: f.ok,
    events: f.events.length,
    ms: f.ms,
    usage: f.usage,
    error: f.error,
    truncated: f.page?.truncated,
  }));
}

// Everything the page needs to draw a run, whether it was just made or reopened.
function loadRun(id: string) {
  const dir = runDir(id);
  const meta = JSON.parse(readFileSync(path.join(dir, "run.json"), "utf8")) as Meta;
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".json") && f !== "run.json" && f !== "verdicts.json")
    .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as StoredRun);
  const source = { id: meta.sourceId, name: meta.name, url: meta.url };
  const data = buildReviewData(files, { timeZone: sourcesFile.timeZone, sources: [source] }, id, (file) =>
    existsSync(path.join(dir, "pages", file)) ? `/runs/${id}/pages/${file}` : null
  );
  const verdictsPath = path.join(dir, "verdicts.json");
  return {
    runId: id,
    url: meta.url,
    data,
    results: summarize(files),
    verdicts: existsSync(verdictsPath) ? (JSON.parse(readFileSync(verdictsPath, "utf8")) as unknown) : null,
  };
}

let busy = false;

async function handleRun(body: unknown) {
  const input = (body ?? {}) as { url?: unknown; strategies?: unknown; zip?: unknown; radius?: unknown };
  const url = parseUrl(input.url);
  const area = parseArea(input.zip, input.radius);
  const strategies = Array.isArray(input.strategies) ? input.strategies.filter((s): s is Strategy => STRATEGIES.includes(s as Strategy)) : [];
  if (!strategies.length) throw new HttpError(400, "Pick at least one strategy.");
  if (busy) throw new HttpError(409, "A run is already in progress. Wait for it to finish.");

  busy = true;
  try {
    const host = url.hostname.toLowerCase();
    const sourceId = host.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page";
    const id = `${new Date().toISOString().replace(/[:.]/g, "-")}-${sourceId}`;
    const dir = path.join(LIVE_DIR, id);
    mkdirSync(path.join(dir, "pages"), { recursive: true });

    const source: TestSource = { id: sourceId, name: host, url: url.toString() };
    const meta: Meta = { url: source.url, name: host, sourceId, createdAt: new Date().toISOString(), area };
    writeFileSync(path.join(dir, "run.json"), JSON.stringify(meta, null, 2) + "\n");

    const outcomes = await Promise.all([...new Set(strategies)].map((strategy) => runTimed(source, strategy, area)));
    for (const { pageText, ...outcome } of outcomes) {
      writeFileSync(path.join(dir, `${sourceId}.${outcome.strategy}.json`), JSON.stringify(outcome, null, 2) + "\n");
      if (pageText) writeFileSync(path.join(dir, "pages", `${sourceId}.${outcome.strategy}.md`), pageText);
    }
    console.log(`run ${id}: ${outcomes.map((o) => `${o.strategy} ${o.ok ? `${o.events.length} events` : "failed"}`).join(", ")}`);
    return loadRun(id);
  } finally {
    busy = false;
  }
}

function handleVerdicts(body: unknown) {
  const input = (body ?? {}) as { runId?: unknown; verdicts?: unknown };
  if (typeof input.runId !== "string" || typeof input.verdicts !== "object" || input.verdicts === null) {
    throw new HttpError(400, "Expected runId and verdicts.");
  }
  const dir = runDir(input.runId);
  writeFileSync(path.join(dir, "verdicts.json"), JSON.stringify(input.verdicts, null, 2) + "\n");
  return { saved: true };
}

function listRuns() {
  if (!existsSync(LIVE_DIR)) return [];
  return readdirSync(LIVE_DIR)
    .filter((id) => SAFE_NAME.test(id) && existsSync(path.join(LIVE_DIR, id, "run.json")) && statSync(path.join(LIVE_DIR, id)).isDirectory())
    .sort()
    .reverse()
    .slice(0, 50)
    .map((id) => ({ id, url: (JSON.parse(readFileSync(path.join(LIVE_DIR, id, "run.json"), "utf8")) as Meta).url }));
}

function page(): string {
  const { css, js } = reviewUi();
  const live = embedJson({
    token: TOKEN,
    model: MODEL,
    area: sourcesFile.area,
    strategies: STRATEGY_INFO,
    sources: sourcesFile.sources.map((s) => ({ name: s.name, url: s.url })),
  });
  return readFileSync(path.resolve(__dirname, "live-template.html"), "utf8")
    .replace("/*__CSS__*/", () => css)
    .replace("/*__JS__*/", () => js)
    .replace("__LIVE__", () => live);
}

async function route(req: IncomingMessage, res: ServerResponse, port: number) {
  // Only the browser tab we served may talk to us (blocks other sites and DNS rebinding).
  const host = req.headers.host ?? "";
  if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) throw new HttpError(403, "Forbidden host");
  const origin = req.headers.origin;
  if (origin && origin !== `http://${host}`) throw new HttpError(403, "Forbidden origin");

  const url = new URL(req.url ?? "/", `http://${host}`);
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'";

  if (req.method === "GET" && url.pathname === "/") return send(res, 200, page(), "text/html; charset=utf-8", { "content-security-policy": csp });

  const saved = url.pathname.match(/^\/runs\/([^/]+)\/pages\/([^/]+\.md)$/);
  if (req.method === "GET" && saved) {
    if (!SAFE_NAME.test(saved[2])) throw new HttpError(400, "Bad file name.");
    const file = path.join(runDir(saved[1]), "pages", saved[2]);
    if (!existsSync(file)) throw new HttpError(404, "No such file.");
    return send(res, 200, readFileSync(file, "utf8"), "text/plain; charset=utf-8");
  }

  if (!url.pathname.startsWith("/api/")) throw new HttpError(404, "Not found");
  if (req.headers["x-live-token"] !== TOKEN) throw new HttpError(403, "Missing or wrong token. Reload the page.");

  if (req.method === "GET" && url.pathname === "/api/runs") return sendJson(res, 200, { runs: listRuns() });
  const one = url.pathname.match(/^\/api\/runs\/([^/]+)$/);
  if (req.method === "GET" && one) return sendJson(res, 200, loadRun(decodeURIComponent(one[1])));
  if (req.method === "POST" && url.pathname === "/api/run") return sendJson(res, 200, await handleRun(await readBody(req)));
  if (req.method === "POST" && url.pathname === "/api/verdicts") return sendJson(res, 200, handleVerdicts(await readBody(req)));
  throw new HttpError(404, "Not found");
}

function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY is not set. Run `npm run setup`, or use `npm run poc:live` (it reads .env).");
    process.exit(1);
  }
  const port = Number.parseInt(argValue("port") ?? "3200", 10);

  const server = createServer((req, res) => {
    route(req, res, port).catch((error: unknown) => {
      const status = error instanceof HttpError ? error.status : 500;
      if (status === 500) console.error(error);
      sendJson(res, status, { error: error instanceof HttpError ? error.message : "Something went wrong. See the terminal." });
    });
  });
  server.on("error", (error: NodeJS.ErrnoException) => {
    console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. Try --port ${port + 1}.` : error.message);
    process.exit(1);
  });
  server.listen(port, "127.0.0.1", () => {
    const address = `http://127.0.0.1:${port}/`;
    console.log(`Eventuo live review: ${address}\nLocal only. Each strategy you run is a Claude call that costs a few cents. Ctrl+C to stop.`);
    if (!process.argv.includes("--no-open") && process.platform === "darwin") spawn("open", [address], { stdio: "ignore", detached: true }).unref();
  });
}

main();
