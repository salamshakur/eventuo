import { db } from "@/lib/db";

const TARGET_AREA_ID = "target-area";

export async function getTargetArea() {
  return db.setting.upsert({
    where: { id: TARGET_AREA_ID },
    update: {},
    create: { id: TARGET_AREA_ID, targetZip: "32801", radiusMiles: 15 },
  });
}

export async function updateTargetArea(input: { targetZip: string; radiusMiles: number }) {
  return db.setting.upsert({
    where: { id: TARGET_AREA_ID },
    update: input,
    create: { id: TARGET_AREA_ID, ...input },
  });
}
