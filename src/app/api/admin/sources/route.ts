import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const sourceInput = z.object({
  name: z.string().min(1, "Name is required").max(200),
  url: z.string().url("Must be a valid URL"),
  enabled: z.boolean().optional().default(true),
});

export async function GET() {
  const sources = await db.source.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(sources);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = sourceInput.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const source = await db.source.create({ data: parsed.data });
  return NextResponse.json(source, { status: 201 });
}
