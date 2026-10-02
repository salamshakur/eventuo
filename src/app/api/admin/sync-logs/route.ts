import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const sourceId = sp.get("sourceId") ?? undefined;
  const limit = Math.min(Math.max(Number(sp.get("limit")) || 50, 1), 200);

  const logs = await db.syncLog.findMany({
    where: { sourceId },
    orderBy: { startedAt: "desc" },
    take: limit,
    include: { source: { select: { name: true } } },
  });

  return NextResponse.json(logs);
}
