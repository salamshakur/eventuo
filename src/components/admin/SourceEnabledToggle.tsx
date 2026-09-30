"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";

export function SourceEnabledToggle({
  sourceId,
  enabled,
}: {
  sourceId: string;
  enabled: boolean;
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(enabled);
  const [isSaving, setIsSaving] = useState(false);

  async function handleChange(value: boolean) {
    setChecked(value);
    setIsSaving(true);
    await fetch(`/api/admin/sources/${sourceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: value }),
    });
    setIsSaving(false);
    router.refresh();
  }

  return (
    <Checkbox
      checked={checked}
      onCheckedChange={(value) => handleChange(value === true)}
      disabled={isSaving}
      aria-label={checked ? "Disable source" : "Enable source"}
    />
  );
}
