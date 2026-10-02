import { NextResponse } from "next/server";
import { runSyncAll } from "@/lib/sync/runSync";

export async function POST() {
  const results = await runSyncAll();
  return NextResponse.json({ results });
}
