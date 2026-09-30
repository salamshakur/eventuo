"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function TargetAreaForm({
  initialZip,
  initialRadius,
}: {
  initialZip: string;
  initialRadius: number;
}) {
  const router = useRouter();
  const [zip, setZip] = useState(initialZip);
  const [radius, setRadius] = useState(String(initialRadius));
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    setIsSubmitting(true);

    const response = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetZip: zip, radiusMiles: Number(radius) }),
    });

    setIsSubmitting(false);

    if (!response.ok) {
      setError("Enter a valid 5-digit zip code and a radius between 1 and 100 miles.");
      return;
    }

    setSuccess(true);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="targetZip" className="text-sm font-medium text-foreground">
          Target zip code
        </label>
        <Input
          id="targetZip"
          value={zip}
          onChange={(e) => setZip(e.target.value)}
          required
          maxLength={5}
          inputMode="numeric"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="radiusMiles" className="text-sm font-medium text-foreground">
          Radius (miles)
        </label>
        <Input
          id="radiusMiles"
          type="number"
          min={1}
          max={100}
          value={radius}
          onChange={(e) => setRadius(e.target.value)}
          required
        />
      </div>

      <p className="text-xs text-muted-foreground">
        Changes apply the next time sources are synced — existing events aren&apos;t refiltered
        retroactively.
      </p>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {success ? <p className="text-sm text-emerald-600 dark:text-emerald-400">Saved.</p> : null}

      <Button type="submit" disabled={isSubmitting} className="self-start">
        Save
      </Button>
    </form>
  );
}
