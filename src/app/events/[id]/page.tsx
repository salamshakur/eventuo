import { notFound } from "next/navigation";
import { getEventById } from "@/lib/events/query";
import { EventDetail } from "@/components/events/EventDetail";
import { SiteHeader } from "@/components/SiteHeader";

export default async function EventPage({ params }: PageProps<"/events/[id]">) {
  const { id } = await params;
  const event = await getEventById(id);

  if (!event) notFound();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <EventDetail event={event} />
      </main>
    </div>
  );
}
