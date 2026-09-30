import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getTargetArea, updateTargetArea } from "@/lib/settings";

const settingsInput = z.object({
  targetZip: z.string().regex(/^\d{5}$/, "Must be a 5-digit zip code"),
  radiusMiles: z.number().int().min(1).max(100),
});

export async function GET() {
  const setting = await getTargetArea();
  return NextResponse.json(setting);
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = settingsInput.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const setting = await updateTargetArea(parsed.data);
  return NextResponse.json(setting);
}
