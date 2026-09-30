"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEventFilters, type SortOption } from "@/lib/hooks/useEventFilters";

const SORT_LABELS: Record<SortOption, string> = {
  date: "Soonest",
  popularity: "Most popular",
};

export function SortDropdown() {
  const { sort, setSort } = useEventFilters();

  return (
    <Select
      items={SORT_LABELS}
      value={sort}
      onValueChange={(value) => setSort(value as SortOption)}
    >
      <SelectTrigger className="w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="date">Soonest</SelectItem>
        <SelectItem value="popularity">Most popular</SelectItem>
      </SelectContent>
    </Select>
  );
}
