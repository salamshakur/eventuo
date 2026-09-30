"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { DateGroup } from "@/lib/events/groupByDate";

export function DateChipStrip({
  dateGroups,
  activeKey,
  onSelect,
}: {
  dateGroups: DateGroup[];
  activeKey: string | undefined;
  onSelect: (key: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect(() => {
    if (!activeKey) return;
    const container = containerRef.current;
    const chip = chipRefs.current.get(activeKey);
    if (!container || !chip) return;

    // Scroll only the chip strip's own horizontal axis — never touch window
    // scroll, since the active chip can be far above/below the current
    // viewport while the user is reading a day section further down the page.
    const containerRect = container.getBoundingClientRect();
    const chipRect = chip.getBoundingClientRect();
    const offset =
      chipRect.left - containerRect.left - containerRect.width / 2 + chipRect.width / 2;

    container.scrollBy({ left: offset, behavior: "smooth" });
  }, [activeKey]);

  return (
    <div ref={containerRef} className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
      {dateGroups.map((group) => {
        const active = group.key === activeKey;
        return (
          <button
            key={group.key}
            ref={(el) => {
              if (el) chipRefs.current.set(group.key, el);
              else chipRefs.current.delete(group.key);
            }}
            type="button"
            onClick={() => onSelect(group.key)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-transparent text-foreground hover:bg-accent"
            )}
          >
            {group.label === "Today" || group.label === "Tomorrow" ? group.label : group.shortLabel}
          </button>
        );
      })}
    </div>
  );
}
