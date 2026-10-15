// The text sent to Claude for every sync. Edit it freely — the {{placeholders}}
// are filled in by buildPrompt(). The shape of Claude's answer (field names,
// allowed tags) is defined by the schema in claude.ts, not here.
export const EVENT_PROMPT = `Use the web_fetch tool to read this page, then list the upcoming events on it.

Page: {{sourceUrl}} ({{sourceName}})
Area: within {{radius}} miles of ZIP code {{zip}} in the Orlando, FL area. Use your own knowledge of the area and leave out events clearly outside it.
Today is {{today}} — skip events that already happened.

Only use what is actually on the page. Never invent events, dates, prices or links; use null for anything the page doesn't say. Times are Orlando local time (America/New_York) with the UTC offset, e.g. 2026-10-14T19:30:00-04:00.`;

type PromptValues = {
  sourceName: string;
  sourceUrl: string;
  zip: string;
  radius: number;
  today?: string;
};

export function buildPrompt(values: PromptValues): string {
  const today = values.today ?? new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const filled: Record<string, string> = { ...values, radius: String(values.radius), today };
  return EVENT_PROMPT.replace(/\{\{(\w+)\}\}/g, (_, key: string) => filled[key] ?? "");
}
