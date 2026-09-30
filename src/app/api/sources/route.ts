import { NextResponse } from "next/server";
import { listEnabledSources } from "@/lib/events/query";

export async function GET() {
  const sources = await listEnabledSources();
  return NextResponse.json(sources);
}
