"use client";

import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { EventDetail } from "./EventDetail";
import type { EventWithRelations } from "@/lib/events/query";

export function EventModal({ event }: { event: EventWithRelations }) {
  const router = useRouter();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
    >
      <DialogContent className="max-h-[90vh] w-full max-w-lg overflow-y-auto sm:max-w-lg">
        <DialogTitle className="sr-only">{event.title}</DialogTitle>
        <EventDetail event={event} />
      </DialogContent>
    </Dialog>
  );
}
