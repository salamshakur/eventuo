"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DateGroup } from "@/lib/events/groupByDate";
import { TimelineRail } from "./TimelineRail";
import { DateChipStrip } from "./DateChipStrip";
import { DaySection } from "./DaySection";

export function TimelineBrowse({ dateGroups }: { dateGroups: DateGroup[] }) {
  const [activeKey, setActiveKey] = useState<string | undefined>(dateGroups[0]?.key);
  const sectionsRef = useRef<Map<string, HTMLElement>>(new Map());

  const registerRef = useCallback((key: string, el: HTMLElement | null) => {
    if (el) sectionsRef.current.set(key, el);
    else sectionsRef.current.delete(key);
  }, []);

  useEffect(() => {
    const sections = Array.from(sectionsRef.current.values());
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length === 0) return;
        const topMost = visible.reduce((a, b) =>
          a.boundingClientRect.top < b.boundingClientRect.top ? a : b
        );
        const key = topMost.target.getAttribute("data-date-key");
        if (key) setActiveKey(key);
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );

    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [dateGroups]);

  const scrollToDate = useCallback((key: string) => {
    sectionsRef.current.get(key)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  if (dateGroups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-24 text-center">
        <p className="text-lg font-medium text-foreground">No events found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Check back soon, or adjust your filters.
        </p>
      </div>
    );
  }

  const activeIndex = Math.max(
    0,
    dateGroups.findIndex((group) => group.key === activeKey)
  );

  return (
    <div className="flex flex-col gap-4">
      <DateChipStrip dateGroups={dateGroups} activeKey={activeKey} onSelect={scrollToDate} />
      <div className="flex gap-6">
        <TimelineRail dateGroups={dateGroups} activeIndex={activeIndex} onSelect={scrollToDate} />
        <div className="flex min-w-0 flex-1 flex-col gap-10 pb-[60vh]">
          {dateGroups.map((group) => (
            <DaySection key={group.key} group={group} registerRef={registerRef} />
          ))}
        </div>
      </div>
    </div>
  );
}
