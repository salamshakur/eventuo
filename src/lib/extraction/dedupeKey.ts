import { createHash } from "crypto";

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function computeDedupeKey(input: {
  title: string;
  startAt: string; // ISO datetime
  venueName?: string | null;
}): string {
  const raw = `${normalize(input.title)}|${input.startAt.slice(0, 10)}|${normalize(input.venueName ?? "")}`;
  return createHash("sha1").update(raw).digest("hex");
}
