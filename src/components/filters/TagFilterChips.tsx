"use client";

import { cn } from "@/lib/utils";
import { useEventFilters } from "@/lib/hooks/useEventFilters";

export interface TagOption {
  id: string;
  name: string;
  slug: string;
  count: number;
}

export function TagFilterChips({ tags }: { tags: TagOption[] }) {
  const { tags: selectedTags, toggleTag } = useEventFilters();

  if (tags.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Tags
      </span>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((tag) => {
          const active = selectedTags.includes(tag.slug);
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() => toggleTag(tag.slug)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-transparent text-foreground hover:bg-accent"
              )}
            >
              {tag.name} <span className="opacity-60">({tag.count})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
