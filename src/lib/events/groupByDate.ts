import { format, isToday, isTomorrow, startOfDay } from "date-fns";
import type { EventWithRelations } from "./query";

export interface DateGroup {
  key: string; // yyyy-MM-dd
  date: Date;
  label: string; // "Today", "Tomorrow", or "Thursday, October 1"
  shortLabel: string; // "Sep 30" — used in the chip strip
  weekday: string; // "MON" — used in the rail
  dayNumber: string; // "28" — used in the rail
  events: EventWithRelations[];
}

export function groupEventsByDate(events: EventWithRelations[]): DateGroup[] {
  const map = new Map<string, EventWithRelations[]>();

  for (const event of events) {
    const key = format(startOfDay(event.startAt), "yyyy-MM-dd");
    const list = map.get(key);
    if (list) list.push(event);
    else map.set(key, [event]);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, groupEvents]) => {
      const date = groupEvents[0].startAt;
      return {
        key,
        date,
        label: isToday(date)
          ? "Today"
          : isTomorrow(date)
            ? "Tomorrow"
            : format(date, "EEEE, MMMM d"),
        shortLabel: format(date, "MMM d"),
        weekday: format(date, "EEE").toUpperCase(),
        dayNumber: format(date, "d"),
        events: groupEvents,
      };
    });
}
