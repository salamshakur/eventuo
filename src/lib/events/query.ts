import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

const eventInclude = {
  tags: { include: { tag: true } },
  source: true,
} satisfies Prisma.EventInclude;

export type EventWithRelations = Prisma.EventGetPayload<{ include: typeof eventInclude }>;

export interface EventQueryParams {
  dateFrom?: Date;
  dateTo?: Date;
  tags?: string[];
  sourceIds?: string[];
  freeOnly?: boolean;
  q?: string;
  sort?: "date" | "popularity";
  page?: number;
  pageSize?: number;
}

export interface EventQueryResult {
  events: EventWithRelations[];
  total: number;
  page: number;
  pageSize: number;
}

export async function queryEvents(params: EventQueryParams = {}): Promise<EventQueryResult> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = params.pageSize ?? 24;

  const where: Prisma.EventWhereInput = {};

  if (params.dateFrom || params.dateTo) {
    where.startAt = {
      ...(params.dateFrom ? { gte: params.dateFrom } : {}),
      ...(params.dateTo ? { lte: params.dateTo } : {}),
    };
  } else {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    where.startAt = { gte: startOfToday };
  }

  if (params.tags && params.tags.length > 0) {
    where.tags = { some: { tag: { slug: { in: params.tags } } } };
  }

  if (params.sourceIds && params.sourceIds.length > 0) {
    where.sourceId = { in: params.sourceIds };
  }

  if (params.freeOnly) {
    where.isFree = true;
  }

  const q = params.q?.trim();
  if (q) {
    where.OR = [{ title: { contains: q } }, { description: { contains: q } }];
  }

  const orderBy: Prisma.EventOrderByWithRelationInput =
    params.sort === "popularity" ? { popularityScore: "desc" } : { startAt: "asc" };

  const [events, total] = await Promise.all([
    db.event.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: eventInclude,
    }),
    db.event.count({ where }),
  ]);

  return { events, total, page, pageSize };
}

export async function getEventById(id: string): Promise<EventWithRelations | null> {
  return db.event.findUnique({ where: { id }, include: eventInclude });
}

export async function listTagsWithCounts() {
  const tags = await db.tag.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { events: true } } },
  });
  return tags
    .filter((t) => t._count.events > 0)
    .map((t) => ({ id: t.id, name: t.name, slug: t.slug, count: t._count.events }));
}

export async function listEnabledSources() {
  return db.source.findMany({
    where: { enabled: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
