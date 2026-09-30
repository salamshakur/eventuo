import { format } from "date-fns";
import { CalendarDays, MapPin, Tag as TagIcon, Ticket } from "lucide-react";
import type { EventWithRelations } from "@/lib/events/query";
import { TagChip } from "./TagChip";

function formatPrice(event: EventWithRelations): string {
  if (event.isFree) return "Free";
  if (event.priceMin == null) return "Paid";
  if (event.priceMax != null && event.priceMax !== event.priceMin) {
    return `$${event.priceMin}–$${event.priceMax}`;
  }
  return `$${event.priceMin}`;
}

export function EventDetail({ event }: { event: EventWithRelations }) {
  const tags = event.tags.map((t) => t.tag);

  return (
    <div className="flex flex-col gap-5">
      {event.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={event.imageUrl}
          alt=""
          className="aspect-[16/9] w-full rounded-xl object-cover"
        />
      ) : null}

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
          {format(event.startAt, "EEEE, MMMM d · h:mm a")}
        </p>
        <h1 className="text-2xl font-bold text-foreground">{event.title}</h1>
      </div>

      <div className="flex flex-col gap-2.5 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0" />
          <span>{formatPrice(event)}</span>
          <Ticket className="ml-2 h-4 w-4 shrink-0" />
        </div>
        {event.venueName || event.address ? (
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {event.venueName}
              {event.address ? <>, {event.address}</> : null}
              {event.city ? <>, {event.city}</> : null}
              {event.state ? <>, {event.state}</> : null}
              {event.zip ? <> {event.zip}</> : null}
            </span>
          </div>
        ) : null}
        {tags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <TagIcon className="h-4 w-4 shrink-0" />
            {tags.map((tag) => (
              <TagChip key={tag.id} label={tag.name} />
            ))}
          </div>
        ) : null}
      </div>

      {event.description ? (
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
          {event.description}
        </p>
      ) : null}

      {event.url ? (
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/80"
        >
          View original listing
        </a>
      ) : null}

      <p className="text-xs text-muted-foreground">Source: {event.source.name}</p>
    </div>
  );
}
