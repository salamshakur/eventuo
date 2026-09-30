"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { useEventFilters } from "@/lib/hooks/useEventFilters";

export interface SourceOption {
  id: string;
  name: string;
}

export function SourceFilterList({ sources }: { sources: SourceOption[] }) {
  const { sourceIds, toggleSource } = useEventFilters();

  if (sources.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Source
      </span>
      <div className="flex flex-col gap-2">
        {sources.map((source) => (
          <label key={source.id} className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={sourceIds.includes(source.id)}
              onCheckedChange={() => toggleSource(source.id)}
            />
            {source.name}
          </label>
        ))}
      </div>
    </div>
  );
}
