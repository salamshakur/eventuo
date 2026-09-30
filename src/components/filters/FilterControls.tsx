"use client";

import { Button } from "@/components/ui/button";
import { useEventFilters } from "@/lib/hooks/useEventFilters";
import { TagFilterChips, type TagOption } from "./TagFilterChips";
import { SourceFilterList, type SourceOption } from "./SourceFilterList";
import { FreeToggle } from "./FreeToggle";

export function FilterControls({
  tags,
  sources,
}: {
  tags: TagOption[];
  sources: SourceOption[];
}) {
  const { activeFilterCount, clearAll } = useEventFilters();

  return (
    <div className="flex flex-col gap-5">
      <TagFilterChips tags={tags} />
      <SourceFilterList sources={sources} />
      <FreeToggle />
      {activeFilterCount > 0 ? (
        <Button variant="outline" size="sm" onClick={clearAll} className="self-start">
          Clear all filters
        </Button>
      ) : null}
    </div>
  );
}
