"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";

export type SortOption = "date" | "popularity";

export function useEventFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const q = searchParams.get("q") ?? "";
  const tags = useMemo(
    () => searchParams.get("tags")?.split(",").filter(Boolean) ?? [],
    [searchParams]
  );
  const sourceIds = useMemo(
    () => searchParams.get("sourceIds")?.split(",").filter(Boolean) ?? [],
    [searchParams]
  );
  const free = searchParams.get("free") === "1";
  const sort: SortOption = searchParams.get("sort") === "popularity" ? "popularity" : "date";

  const update = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") params.delete(key);
        else params.set(key, value);
      }
      const queryString = params.toString();
      router.push(queryString ? `${pathname}?${queryString}` : pathname);
    },
    [pathname, router, searchParams]
  );

  const toggleTag = useCallback(
    (slug: string) => {
      const next = tags.includes(slug) ? tags.filter((t) => t !== slug) : [...tags, slug];
      update({ tags: next.length ? next.join(",") : null });
    },
    [tags, update]
  );

  const toggleSource = useCallback(
    (id: string) => {
      const next = sourceIds.includes(id) ? sourceIds.filter((s) => s !== id) : [...sourceIds, id];
      update({ sourceIds: next.length ? next.join(",") : null });
    },
    [sourceIds, update]
  );

  const setQuery = useCallback((value: string) => update({ q: value || null }), [update]);
  const setFree = useCallback((value: boolean) => update({ free: value ? "1" : null }), [update]);
  const setSort = useCallback(
    (value: SortOption) => update({ sort: value === "date" ? null : value }),
    [update]
  );

  const clearAll = useCallback(() => {
    router.push(pathname);
  }, [pathname, router]);

  const activeFilterCount = (q ? 1 : 0) + tags.length + sourceIds.length + (free ? 1 : 0);

  return {
    q,
    tags,
    sourceIds,
    free,
    sort,
    toggleTag,
    toggleSource,
    setQuery,
    setFree,
    setSort,
    clearAll,
    activeFilterCount,
  };
}
