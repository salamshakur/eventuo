import { CATEGORIES, type CategorySlug } from "@/lib/constants";

export interface ExtractedEvent {
  title: string;
  description?: string;
  startAt: Date;
  endAt?: Date;
  venueName?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  isFree: boolean;
  priceMin?: number;
  priceMax?: number;
  imageUrl?: string;
  url?: string;
  tags: CategorySlug[];
}

export interface ParsedEvents {
  events: ExtractedEvent[];
  total: number;
  skipped: number;
}

const MAX_TAGS = 3;
const categorySlugs = new Set<string>(CATEGORIES.map((c) => c.slug));

function isCategorySlug(value: string): value is CategorySlug {
  return categorySlugs.has(value);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function asText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

// Event links and images end up in href/src attributes, so only plain http(s)
// URLs are accepted — never javascript: or data: URLs from page content.
function asHttpUrl(value: unknown): string | undefined {
  const text = asText(value);
  if (!text) return undefined;
  try {
    const { protocol } = new URL(text);
    return protocol === "http:" || protocol === "https:" ? text : undefined;
  } catch {
    return undefined;
  }
}

function asDate(value: unknown): Date | undefined {
  const text = asText(value);
  if (!text) return undefined;
  // A bare date parses as UTC midnight, which lands on the previous evening in
  // Orlando — treat it as noon local time instead.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(`${text}T12:00:00`) : new Date(text);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function asPrice(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const number = typeof value === "number" ? value : Number(String(value).replace(/[$,]/g, ""));
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

function asZip(value: unknown): string | undefined {
  return asText(value)?.match(/\d{5}/)?.[0];
}

function asCategorySlugs(value: unknown): CategorySlug[] {
  if (!Array.isArray(value)) return [];
  const slugs = new Set<CategorySlug>();
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const slug = slugify(entry);
    if (isCategorySlug(slug)) slugs.add(slug);
  }
  return [...slugs].slice(0, MAX_TAGS);
}

function normalizeEvent(item: unknown): ExtractedEvent | null {
  if (typeof item !== "object" || item === null) return null;
  const raw = item as Record<string, unknown>;

  const title = asText(raw.title);
  const startAt = asDate(raw.startAt);
  if (!title || !startAt) return null;

  const endAt = asDate(raw.endAt);
  const isFree = raw.isFree === true;

  let priceMin = asPrice(raw.priceMin);
  let priceMax = asPrice(raw.priceMax);
  if (priceMin === undefined) priceMin = priceMax;
  if (priceMin !== undefined && priceMax !== undefined && priceMax < priceMin) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }

  return {
    title,
    description: asText(raw.description),
    startAt,
    endAt: endAt && endAt > startAt ? endAt : undefined,
    venueName: asText(raw.venueName),
    address: asText(raw.address),
    city: asText(raw.city),
    state: asText(raw.state),
    zip: asZip(raw.zip),
    isFree,
    priceMin: isFree ? undefined : priceMin,
    priceMax: isFree ? undefined : priceMax,
    imageUrl: asHttpUrl(raw.imageUrl),
    url: asHttpUrl(raw.url),
    tags: asCategorySlugs(raw.tags),
  };
}

function extractItems(text: string): unknown[] {
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();

  const candidates = [cleaned];
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start !== -1 && end > start) candidates.push(cleaned.slice(start, end + 1));

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (Array.isArray(parsed)) return parsed;
      if (typeof parsed === "object" && parsed !== null) {
        const events = (parsed as Record<string, unknown>).events;
        if (Array.isArray(events)) return events;
      }
    } catch {
      // try the next candidate
    }
  }

  throw new Error("The agent's response was not valid JSON.");
}

export function parseEventsFromText(text: string): ParsedEvents {
  const items = extractItems(text);
  const events: ExtractedEvent[] = [];
  for (const item of items) {
    const event = normalizeEvent(item);
    if (event) events.push(event);
  }
  return { events, total: items.length, skipped: items.length - events.length };
}
