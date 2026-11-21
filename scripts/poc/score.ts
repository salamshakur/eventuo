// Compares extracted events with a hand-labelled answer key ("gold" file).
import type { ExtractedEvent } from "../../src/lib/extraction/claude";

export type GoldEvent = { title: string; startAt: string; venueName?: string | null };
export type GoldFile = { capturedOn: string; labelledBy: string; notes?: string; events: GoldEvent[] };

export type Score = {
  gold: number;
  extracted: number;
  matched: number;
  precision: number; // of what we extracted, how much is real
  recall: number; // of what is really on the page, how much we found
  f1: number;
  timeExact: number; // of the matched events, how many have the right start time
};

export const TITLE_MATCH_THRESHOLD = 0.5;

// "2026-11-13" and "19:00" in the given timezone. A date with no time has no clock part.
export function localParts(value: string, timeZone: string): { date: string; time: string | null } | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return { date: value, time: null };
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const date = parsed.toLocaleDateString("en-CA", { timeZone });
  const time = parsed.toLocaleTimeString("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" });
  return { date, time };
}

function words(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9 ]+/g, " ")
      .split(/\s+/)
      .filter(Boolean)
  );
}

// Share of words the two titles have in common (Jaccard), so "Jazz Night" and
// "Jazz Night at the Abbey" still pair up.
export function titleSimilarity(a: string, b: string): number {
  const left = words(a);
  const right = words(b);
  if (!left.size || !right.size) return 0;
  const shared = [...left].filter((word) => right.has(word)).length;
  const contained = shared === Math.min(left.size, right.size);
  return contained ? 1 : shared / (left.size + right.size - shared);
}

export function score(extracted: ExtractedEvent[], gold: GoldEvent[], timeZone: string): Score {
  const remaining = extracted.map((event) => ({ event, parts: localParts(event.startAt, timeZone) }));
  let matched = 0;
  let timeExact = 0;

  for (const goldEvent of gold) {
    const goldParts = localParts(goldEvent.startAt, timeZone);
    if (!goldParts) continue;

    let best = -1;
    let bestSimilarity = TITLE_MATCH_THRESHOLD;
    remaining.forEach(({ event, parts }, index) => {
      if (parts?.date !== goldParts.date) return;
      const similarity = titleSimilarity(event.title, goldEvent.title);
      if (similarity >= bestSimilarity) {
        best = index;
        bestSimilarity = similarity;
      }
    });

    if (best >= 0) {
      matched += 1;
      if (remaining[best].parts?.time === goldParts.time) timeExact += 1;
      remaining.splice(best, 1);
    }
  }

  const precision = extracted.length ? matched / extracted.length : 0;
  const recall = gold.length ? matched / gold.length : 0;
  return {
    gold: gold.length,
    extracted: extracted.length,
    matched,
    precision,
    recall,
    f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0,
    timeExact: matched ? timeExact / matched : 0,
  };
}
