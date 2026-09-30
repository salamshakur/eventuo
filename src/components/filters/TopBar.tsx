import type { TagOption } from "./TagFilterChips";
import type { SourceOption } from "./SourceFilterList";
import { SearchInput } from "./SearchInput";
import { SortDropdown } from "./SortDropdown";
import { FiltersSheet } from "./FiltersSheet";

export function TopBar({ tags, sources }: { tags: TagOption[]; sources: SourceOption[] }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchInput />
      <FiltersSheet tags={tags} sources={sources} />
      <div className="ml-auto">
        <SortDropdown />
      </div>
    </div>
  );
}
