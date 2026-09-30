import Link from "next/link";
import { db } from "@/lib/db";
import { SourceEnabledToggle } from "@/components/admin/SourceEnabledToggle";
import { DeleteSourceButton } from "@/components/admin/DeleteSourceButton";

export default async function AdminSourcesPage() {
  const sources = await db.source.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">Sources</h1>
        <Link
          href="/admin/sources/new"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/80"
        >
          Add source
        </Link>
      </div>

      {sources.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sources yet. Add your first one.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs font-semibold text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">URL</th>
                <th className="px-4 py-3">Enabled</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sources.map((source) => (
                <tr key={source.id}>
                  <td className="px-4 py-3 font-medium whitespace-nowrap text-foreground">
                    {source.name}
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-muted-foreground">
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      {source.url}
                    </a>
                  </td>
                  <td className="px-4 py-3">
                    <SourceEnabledToggle sourceId={source.id} enabled={source.enabled} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Link
                        href={`/admin/sources/${source.id}/edit`}
                        className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-indigo-600 hover:bg-accent dark:text-indigo-400"
                      >
                        Edit
                      </Link>
                      <DeleteSourceButton sourceId={source.id} sourceName={source.name} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
