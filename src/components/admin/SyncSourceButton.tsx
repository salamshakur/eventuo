"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function SyncSourceButton({ sourceId }: { sourceId: string }) {
  const router = useRouter();
  const [isSyncing, setIsSyncing] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  async function handleSync() {
    setIsSyncing(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/admin/sources/${sourceId}/sync`, { method: "POST" });
      const body = await response.json().catch(() => null);

      if (!response.ok || body?.status === "error") {
        setMessage({ text: body?.errorMessage ?? body?.error ?? "Sync failed.", isError: true });
      } else {
        const count = body.eventsCreated as number;
        setMessage({ text: `Added ${count} event${count === 1 ? "" : "s"}.`, isError: false });
      }
    } catch {
      setMessage({ text: "Could not reach the server.", isError: true });
    } finally {
      setIsSyncing(false);
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="outline" size="sm" onClick={handleSync} disabled={isSyncing}>
        {isSyncing ? "Syncing…" : "Sync now"}
      </Button>
      {message ? (
        <p
          className={`max-w-56 text-xs ${message.isError ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}`}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
