import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { SourceForm } from "@/components/admin/SourceForm";

export default async function EditSourcePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const source = await db.source.findUnique({ where: { id } });

  if (!source) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-foreground">Edit source</h1>
      <SourceForm source={source} />
    </div>
  );
}
