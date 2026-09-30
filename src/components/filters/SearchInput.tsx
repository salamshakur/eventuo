"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useEventFilters } from "@/lib/hooks/useEventFilters";

export function SearchInput() {
  const { q, setQuery } = useEventFilters();
  const [value, setValue] = useState(q);
  const [prevQ, setPrevQ] = useState(q);

  // Resync local state when the URL's `q` changes from outside this input
  // (e.g. "Clear all filters"), following React's render-time reset pattern.
  if (q !== prevQ) {
    setPrevQ(q);
    setValue(q);
  }

  useEffect(() => {
    const handle = setTimeout(() => {
      if (value !== q) setQuery(value);
    }, 350);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search events..."
        className="pl-9"
        aria-label="Search events"
      />
    </div>
  );
}
