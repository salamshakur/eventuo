import { notFound } from "next/navigation";
import { getEventById } from "@/lib/events/query";
import { EventModal } from "@/components/events/EventModal";

export default async function EventModalPage({ params }: PageProps<"/events/[id]">) {
  const { id } = await params;
  const event = await getEventById(id);

  if (!event) notFound();

  return <EventModal event={event} />;
}
