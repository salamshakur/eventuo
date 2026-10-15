import { db } from "@/lib/db";
import { CATEGORIES } from "@/lib/constants";
import { getTargetArea } from "@/lib/settings";
import { extractEvents, type ExtractedEvent } from "@/lib/extraction/claude";

export class SourceNotFoundError extends Error {
  constructor() {
    super("Source not found");
  }
}

export interface SyncResult {
  sourceId: string;
  sourceName: string;
  status: "success" | "partial" | "error";
  eventsFetched: number;
  eventsCreated: number;
  eventsSkipped: number;
  errorMessage?: string;
}

// Module state resets on every hot reload in dev, so keep it on globalThis.
const globalForSync = globalThis as unknown as { syncingSources?: Set<string> };
const syncingSources = (globalForSync.syncingSources ??= new Set<string>());

function toDate(value?: string | null): Date | undefined {
  const date = value ? new Date(value) : undefined;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
}

// Event links end up in href/src attributes, so only accept http(s).
function toHttpUrl(value?: string | null): string | undefined {
  return value && /^https?:\/\//i.test(value) ? value : undefined;
}

export async function storeEvents(sourceId: string, events: ExtractedEvent[]) {
  const valid = events.filter((event) => toDate(event.startAt));

  await db.$transaction(
    valid.map((event) => {
      const categories = CATEGORIES.filter((c) => event.tags.includes(c.name)).slice(0, 3);
      const firstCategory = categories[0];

      return db.event.create({
        data: {
          sourceId,
          title: event.title,
          description: event.description,
          startAt: toDate(event.startAt)!,
          endAt: toDate(event.endAt),
          venueName: event.venueName,
          address: event.address,
          city: event.city,
          state: event.state,
          zip: event.zip,
          isFree: event.isFree,
          priceMin: event.priceMin,
          priceMax: event.priceMax,
          url: toHttpUrl(event.url),
          // Fall back to the category placeholder so cards never render blank.
          imageUrl:
            toHttpUrl(event.imageUrl) ??
            (firstCategory ? `/images/categories/${firstCategory.slug}.svg` : undefined),
          tags: {
            create: categories.map(({ slug, name }) => ({
              tag: { connectOrCreate: { where: { slug }, create: { slug, name } } },
            })),
          },
        },
      });
    })
  );

  return { created: valid.length, skipped: events.length - valid.length };
}

export async function runSyncForSource(sourceId: string): Promise<SyncResult> {
  const source = await db.source.findUnique({ where: { id: sourceId } });
  if (!source) throw new SourceNotFoundError();

  const base = { sourceId: source.id, sourceName: source.name };
  const empty = { eventsFetched: 0, eventsCreated: 0, eventsSkipped: 0 };

  if (syncingSources.has(source.id)) {
    return { ...base, ...empty, status: "error", errorMessage: "A sync for this source is already running." };
  }

  syncingSources.add(source.id);
  const log = await db.syncLog.create({ data: { sourceId: source.id, status: "running" } });

  try {
    const events = await extractEvents(source, await getTargetArea());
    const { created, skipped } = await storeEvents(source.id, events);
    const status = skipped > 0 ? "partial" : "success";

    await db.syncLog.update({
      where: { id: log.id },
      data: {
        status,
        finishedAt: new Date(),
        eventsFetched: events.length,
        eventsCreated: created,
        eventsSkipped: skipped,
      },
    });
    await db.source.update({
      where: { id: source.id },
      data: { lastSyncAt: new Date(), lastSyncStatus: status },
    });

    return { ...base, status, eventsFetched: events.length, eventsCreated: created, eventsSkipped: skipped };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    await db.syncLog.update({
      where: { id: log.id },
      data: { status: "error", finishedAt: new Date(), errorMessage },
    });
    await db.source.update({
      where: { id: source.id },
      data: { lastSyncAt: new Date(), lastSyncStatus: "error" },
    });

    return { ...base, ...empty, status: "error", errorMessage };
  } finally {
    syncingSources.delete(source.id);
  }
}

// Sources run one at a time to stay well inside API rate limits.
export async function runSyncAll(): Promise<SyncResult[]> {
  const sources = await db.source.findMany({
    where: { enabled: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  const results: SyncResult[] = [];
  for (const source of sources) {
    results.push(await runSyncForSource(source.id));
  }
  return results;
}
