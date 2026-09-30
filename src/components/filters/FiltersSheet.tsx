"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useEventFilters } from "@/lib/hooks/useEventFilters";
import type { TagOption } from "./TagFilterChips";
import type { SourceOption } from "./SourceFilterList";
import { FilterControls } from "./FilterControls";

export function FiltersSheet({
  tags,
  sources,
}: {
  tags: TagOption[];
  sources: SourceOption[];
}) {
  const [open, setOpen] = useState(false);
  const { activeFilterCount } = useEventFilters();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <SlidersHorizontal />
        Filters
        {activeFilterCount > 0 ? (
          <span className="ml-1 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
            {activeFilterCount}
          </span>
        ) : null}
      </Button>
      <SheetContent side="left" className="overflow-y-auto p-0">
        <SheetHeader>
          <SheetTitle>Filters</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-4">
          <FilterControls tags={tags} sources={sources} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
