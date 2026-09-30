"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { useEventFilters } from "@/lib/hooks/useEventFilters";

export function FreeToggle() {
  const { free, setFree } = useEventFilters();

  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      <Checkbox checked={free} onCheckedChange={(checked) => setFree(checked === true)} />
      Free events only
    </label>
  );
}
