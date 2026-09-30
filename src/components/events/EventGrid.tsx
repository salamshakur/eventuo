import type { EventWithRelations } from "@/lib/events/query";
import { EventCard } from "./EventCard";

export function EventGrid({ events }: { events: EventWithRelations[] }) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-24 text-center">
        <p className="text-lg font-medium text-foreground">No events found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Check back soon, or adjust your filters.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </div>
  );
}
