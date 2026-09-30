import Link from "next/link";
import { db } from "@/lib/db";

export default async function AdminDashboardPage() {
  const [sourceCount, enabledCount, eventCount] = await Promise.all([
    db.source.count(),
    db.source.count({ where: { enabled: true } }),
    db.event.count(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Sources" value={sourceCount} />
        <StatCard label="Enabled sources" value={enabledCount} />
        <StatCard label="Events" value={eventCount} />
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/admin/sources"
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
        >
          Manage sources
        </Link>
        <Link
          href="/admin/settings"
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
        >
          Edit target area
        </Link>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold text-foreground">{value}</p>
    </div>
  );
}
