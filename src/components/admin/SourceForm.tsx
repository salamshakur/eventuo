"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";

export function SourceForm({
  source,
}: {
  source?: { id: string; name: string; url: string; enabled: boolean };
}) {
  const router = useRouter();
  const [name, setName] = useState(source?.name ?? "");
  const [url, setUrl] = useState(source?.url ?? "");
  const [enabled, setEnabled] = useState(source?.enabled ?? true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const endpoint = source ? `/api/admin/sources/${source.id}` : "/api/admin/sources";
    const method = source ? "PATCH" : "POST";

    const response = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, url, enabled }),
    });

    setIsSubmitting(false);

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const fieldErrors = body?.error?.fieldErrors as Record<string, string[]> | undefined;
      const firstError = fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined;
      setError(firstError ?? "Something went wrong. Check your input and try again.");
      return;
    }

    router.push("/admin/sources");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-md flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className="text-sm font-medium text-foreground">
          Name
        </label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder="e.g. Orlando Weekly Events"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="url" className="text-sm font-medium text-foreground">
          Website URL
        </label>
        <Input
          id="url"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
          placeholder="https://example.com/events"
        />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Checkbox checked={enabled} onCheckedChange={(value) => setEnabled(value === true)} />
        Enabled (included in scheduled sync)
      </label>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {source ? "Save changes" : "Add source"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/admin/sources")}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
