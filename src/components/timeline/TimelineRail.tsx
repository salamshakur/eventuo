"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { DateGroup } from "@/lib/events/groupByDate";

const NODE_HEIGHT = 56;
const VISIBLE_NODES = 8;
const RAIL_HEIGHT = NODE_HEIGHT * VISIBLE_NODES;

export function TimelineRail({
  dateGroups,
  activeIndex,
  onSelect,
}: {
  dateGroups: DateGroup[];
  activeIndex: number;
  onSelect: (key: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    // Keep the active node roughly centered in the rail's own scroll window —
    // this is a separate scroll context from the page, so it never fights
    // the main window's scroll position.
    const target = activeIndex * NODE_HEIGHT - RAIL_HEIGHT / 2 + NODE_HEIGHT / 2;
    container.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
  }, [activeIndex]);

  return (
    <aside className="hidden w-28 shrink-0 lg:block">
      <div className="sticky top-32">
        <div
          ref={scrollRef}
          className="overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ height: RAIL_HEIGHT }}
        >
          <div className="relative">
            <div className="absolute top-2 bottom-2 left-[15px] w-px bg-border" />
            <div
              className="absolute left-[11px] h-2 w-2 rounded-full bg-indigo-600 transition-[top] duration-300 ease-out dark:bg-indigo-400"
              style={{ top: activeIndex * NODE_HEIGHT + 20 }}
            />
            <ul className="relative flex flex-col">
              {dateGroups.map((group, index) => {
                const active = index === activeIndex;
                return (
                  <li key={group.key} style={{ height: NODE_HEIGHT }} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelect(group.key)}
                      className={cn(
                        "flex h-full w-full items-center gap-2.5 pl-8 text-left transition-colors",
                        active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span className="text-xs font-semibold">{group.weekday}</span>
                      <span className={cn("text-sm", active && "font-bold")}>
                        {group.dayNumber}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </aside>
  );
}
