import { getTargetArea } from "@/lib/settings";
import { TargetAreaForm } from "@/components/admin/TargetAreaForm";

export default async function AdminSettingsPage() {
  const targetArea = await getTargetArea();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-foreground">Settings</h1>
      <TargetAreaForm initialZip={targetArea.targetZip} initialRadius={targetArea.radiusMiles} />
    </div>
  );
}
