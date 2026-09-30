import { SourceForm } from "@/components/admin/SourceForm";

export default function NewSourcePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-foreground">Add source</h1>
      <SourceForm />
    </div>
  );
}
