import Link from "next/link";
import { format } from "date-fns";
import type { EventWithRelations } from "@/lib/events/query";
import { TagChip } from "./TagChip";

const MAX_VISIBLE_TAGS = 3;

function formatPrice(event: EventWithRelations): string {
  if (event.isFree) return "Free";
  if (event.priceMin == null) return "Paid";
  if (event.priceMax != null && event.priceMax !== event.priceMin) {
    return `$${event.priceMin}–$${event.priceMax}`;
  }
  return `$${event.priceMin}`;
}

export function EventCard({ event }: { event: EventWithRelations }) {
  const tags = event.tags.map((t) => t.tag);
  const visibleTags = tags.slice(0, MAX_VISIBLE_TAGS);
  const extraTagCount = tags.length - visibleTags.length;

  return (
    <Link
      href={`/events/${event.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="relative aspect-16/10 w-full overflow-hidden bg-muted">
        {event.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={event.imageUrl}
            alt=""
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : null}
        <span className="absolute top-3 right-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur">
          {formatPrice(event)}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-medium tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
          {format(event.startAt, "EEE, MMM d · h:mm a")}
        </p>
        <h3 className="line-clamp-2 text-base font-semibold text-foreground">{event.title}</h3>
        {event.venueName ? (
          <p className="text-sm text-muted-foreground">
            {event.venueName}
            {event.city ? ` · ${event.city}` : ""}
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
          {visibleTags.map((tag) => (
            <TagChip key={tag.id} label={tag.name} />
          ))}
          {extraTagCount > 0 ? (
            <span className="text-xs text-muted-foreground">+{extraTagCount} more</span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
