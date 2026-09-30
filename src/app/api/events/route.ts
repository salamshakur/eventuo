import { NextRequest, NextResponse } from "next/server";
import { queryEvents } from "@/lib/events/query";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;

  const tags = sp.get("tags");
  const sourceIds = sp.get("sourceIds");

  const result = await queryEvents({
    q: sp.get("q") ?? undefined,
    tags: tags ? tags.split(",").filter(Boolean) : undefined,
    sourceIds: sourceIds ? sourceIds.split(",").filter(Boolean) : undefined,
    freeOnly: sp.get("free") === "1",
    sort: sp.get("sort") === "popularity" ? "popularity" : "date",
    page: sp.get("page") ? Number(sp.get("page")) : undefined,
    pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
  });

  return NextResponse.json(result);
}
