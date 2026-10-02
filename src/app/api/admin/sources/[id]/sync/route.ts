import { NextResponse } from "next/server";
import { runSyncForSource, SourceNotFoundError } from "@/lib/sync/runSync";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const result = await runSyncForSource(id);
    return NextResponse.json(result, { status: result.status === "error" ? 502 : 200 });
  } catch (error) {
    if (error instanceof SourceNotFoundError) {
      return NextResponse.json({ error: "Source not found" }, { status: 404 });
    }
    throw error;
  }
}
