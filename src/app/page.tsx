import { SiteHeader } from "@/components/SiteHeader";
import { TopBar } from "@/components/filters/TopBar";
import { TimelineBrowse } from "@/components/timeline/TimelineBrowse";
import { queryEvents, listTagsWithCounts, listEnabledSources } from "@/lib/events/query";
import { groupEventsByDate } from "@/lib/events/groupByDate";

const TIMELINE_EVENT_LIMIT = 400;

function parseList(value?: string): string[] | undefined {
  if (!value) return undefined;
  const items = value.split(",").filter(Boolean);
  return items.length > 0 ? items : undefined;
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const get = (key: string): string | undefined => {
    const value = sp[key];
    return Array.isArray(value) ? value[0] : value;
  };

  const [tags, sources, result] = await Promise.all([
    listTagsWithCounts(),
    listEnabledSources(),
    queryEvents({
      q: get("q"),
      tags: parseList(get("tags")),
      sourceIds: parseList(get("sourceIds")),
      freeOnly: get("free") === "1",
      sort: get("sort") === "popularity" ? "popularity" : "date",
      pageSize: TIMELINE_EVENT_LIMIT,
    }),
  ]);

  const { events, total } = result;
  const dateGroups = groupEventsByDate(events);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Upcoming Events</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {total} event{total === 1 ? "" : "s"} found
          </p>
        </div>

        <div className="mb-6">
          <TopBar tags={tags} sources={sources} />
        </div>

        <TimelineBrowse dateGroups={dateGroups} />
      </main>
    </div>
  );
}
