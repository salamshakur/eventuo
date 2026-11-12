import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { CATEGORIES } from "@/lib/constants";
import { buildPrompt, PAGE_TEXT_PROMPT } from "./prompt";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

const categoryNames = CATEGORIES.map((c) => c.name).join(", ");

// The shape Claude must answer in (structured output). Fields the page doesn't
// give come back as null. Tags are free text here (the SDK turns enums into
// description text anyway); runSync keeps only the ones that match a category.
const eventSchema = z.object({
  title: z.string(),
  description: z.string().nullable().describe("One or two sentence summary"),
  startAt: z.string().describe("ISO 8601 with UTC offset, e.g. 2026-10-14T19:30:00-04:00"),
  endAt: z.string().nullable().describe("ISO 8601 with UTC offset"),
  venueName: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  zip: z.string().nullable(),
  isFree: z.boolean(),
  priceMin: z.number().nullable().describe("US dollars"),
  priceMax: z.number().nullable().describe("US dollars"),
  url: z.string().nullable().describe("Link to this specific event, if the page has one"),
  imageUrl: z.string().nullable().describe("An image URL that appears on the page"),
  tags: z.array(z.string()).describe(`1 to 3 categories, chosen only from: ${categoryNames}`),
});

const eventsSchema = z.object({ events: z.array(eventSchema) });

export type ExtractedEvent = z.infer<typeof eventSchema>;

export type ExtractionUsage = { inputTokens: number; outputTokens: number; webFetches: number };
export type ExtractionResult = { events: ExtractedEvent[]; usage: ExtractionUsage; model: string };

type Source = { name: string; url: string };
type Area = { targetZip: string; radiusMiles: number };

function promptValues(source: Source, area: Area) {
  return { sourceName: source.name, sourceUrl: source.url, zip: area.targetZip, radius: area.radiusMiles };
}

// The exact request sent to Claude (also what to paste into Postman).
// Claude reads the page itself with Anthropic's hosted web_fetch tool.
export function buildRequest(source: Source, area: Area) {
  return {
    model: MODEL,
    max_tokens: 16000,
    tools: [{ type: "web_fetch_20260209" as const, name: "web_fetch" as const, max_uses: 3 }],
    messages: [{ role: "user" as const, content: buildPrompt(promptValues(source, area)) }],
    output_config: { format: zodOutputFormat(eventsSchema) },
  };
}

// Same schema and rules, but the page text is fetched (or browser-rendered) by
// us and passed in the message, so Claude has no tools at all.
export function buildPageTextRequest(source: Source, area: Area, pageText: string) {
  return {
    model: MODEL,
    max_tokens: 16000,
    messages: [
      {
        role: "user" as const,
        content: [
          { type: "text" as const, text: `<page url="${source.url}">\n${pageText}\n</page>` },
          { type: "text" as const, text: buildPrompt(promptValues(source, area), PAGE_TEXT_PROMPT) },
        ],
      },
    ],
    output_config: { format: zodOutputFormat(eventsSchema) },
  };
}

type ExtractionRequest = ReturnType<typeof buildRequest> | ReturnType<typeof buildPageTextRequest>;

async function send(request: ExtractionRequest): Promise<ExtractionResult> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set. Add it to .env and restart the server.");
  }

  const client = new Anthropic();
  const response = await client.messages.parse(request).catch((error) => {
    if (error instanceof Anthropic.APIError) {
      throw new Error(`Claude API error ${error.status}: ${error.error?.error?.message ?? error.message}`);
    }
    // parse() throws when the reply isn't valid JSON for the schema — usually because it was cut off.
    if (error instanceof Anthropic.AnthropicError) {
      throw new Error("Claude's reply couldn't be read (it may have been cut off if the page lists very many events).");
    }
    throw error;
  });

  if (!response.parsed_output) {
    throw new Error(
      response.stop_reason === "refusal"
        ? "Claude declined to answer."
        : "Claude didn't finish reading the page — try again."
    );
  }

  return {
    events: response.parsed_output.events,
    model: response.model,
    usage: {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      webFetches: response.usage.server_tool_use?.web_fetch_requests ?? 0,
    },
  };
}

export function extractWithHostedFetch(source: Source, area: Area): Promise<ExtractionResult> {
  return send(buildRequest(source, area));
}

export function extractFromPageText(source: Source, area: Area, pageText: string): Promise<ExtractionResult> {
  return send(buildPageTextRequest(source, area, pageText));
}

// What the app's sync uses today.
export async function extractEvents(source: Source, area: Area): Promise<ExtractedEvent[]> {
  return (await extractWithHostedFetch(source, area)).events;
}
