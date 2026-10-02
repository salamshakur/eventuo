import { db } from "@/lib/db";
import { CATEGORIES } from "@/lib/constants";
import { getTargetArea } from "@/lib/settings";
import { extractEventsFromSource } from "@/lib/extraction/gemini";
import type { ExtractedEvent } from "@/lib/extraction/parse";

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

const categoryNameBySlug = new Map<string, string>(CATEGORIES.map((c) => [c.slug, c.name]));

// Module state resets on every hot reload in dev, so keep it on globalThis.
const globalForSync = globalThis as unknown as { syncingSources?: Set<string> };
const syncingSources = (globalForSync.syncingSources ??= new Set<string>());

export async function storeEvents(sourceId: string, events: ExtractedEvent[]): Promise<number> {
  if (events.length === 0) return 0;

  await db.$transaction(
    events.map((event) => {
      const firstTag = event.tags[0];
      return db.event.create({
        data: {
          sourceId,
          title: event.title,
          description: event.description,
          startAt: event.startAt,
          endAt: event.endAt,
          venueName: event.venueName,
          address: event.address,
          city: event.city,
          state: event.state,
          zip: event.zip,
          isFree: event.isFree,
          priceMin: event.priceMin,
          priceMax: event.priceMax,
          // Fall back to the category placeholder so cards never render blank.
          imageUrl: event.imageUrl ?? (firstTag ? `/images/categories/${firstTag}.svg` : undefined),
          url: event.url,
          tags: {
            create: event.tags.map((slug) => ({
              tag: {
                connectOrCreate: {
                  where: { slug },
                  create: { slug, name: categoryNameBySlug.get(slug) ?? slug },
                },
              },
            })),
          },
        },
      });
    })
  );

  return events.length;
}

export async function runSyncForSource(sourceId: string): Promise<SyncResult> {
  const source = await db.source.findUnique({ where: { id: sourceId } });
  if (!source) throw new SourceNotFoundError();

  const base = { sourceId: source.id, sourceName: source.name };

  if (syncingSources.has(source.id)) {
    return {
      ...base,
      status: "error",
      eventsFetched: 0,
      eventsCreated: 0,
      eventsSkipped: 0,
      errorMessage: "A sync for this source is already running.",
    };
  }

  syncingSources.add(source.id);
  const log = await db.syncLog.create({ data: { sourceId: source.id, status: "running" } });

  try {
    const targetArea = await getTargetArea();
    const parsed = await extractEventsFromSource(source, targetArea);
    const created = await storeEvents(source.id, parsed.events);
    const status = parsed.skipped > 0 ? "partial" : "success";

    await db.syncLog.update({
      where: { id: log.id },
      data: {
        status,
        finishedAt: new Date(),
        eventsFetched: parsed.total,
        eventsCreated: created,
        eventsSkipped: parsed.skipped,
      },
    });
    await db.source.update({
      where: { id: source.id },
      data: { lastSyncAt: new Date(), lastSyncStatus: status },
    });

    return {
      ...base,
      status,
      eventsFetched: parsed.total,
      eventsCreated: created,
      eventsSkipped: parsed.skipped,
    };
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

    return { ...base, status: "error", eventsFetched: 0, eventsCreated: 0, eventsSkipped: 0, errorMessage };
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
