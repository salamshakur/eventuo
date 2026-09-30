import type { DateGroup } from "@/lib/events/groupByDate";
import { EventGrid } from "@/components/events/EventGrid";

export function DaySection({
  group,
  registerRef,
}: {
  group: DateGroup;
  registerRef: (key: string, el: HTMLElement | null) => void;
}) {
  return (
    <section
      data-date-key={group.key}
      ref={(el) => registerRef(group.key, el)}
      className="scroll-mt-40"
    >
      <h2 className="mb-4 text-xl font-bold text-foreground">{group.label}</h2>
      <EventGrid events={group.events} />
    </section>
  );
}
