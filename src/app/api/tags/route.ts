import { NextResponse } from "next/server";
import { listTagsWithCounts } from "@/lib/events/query";

export async function GET() {
  const tags = await listTagsWithCounts();
  return NextResponse.json(tags);
}
