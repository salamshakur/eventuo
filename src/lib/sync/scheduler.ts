import { db } from "@/lib/db";
import { runSyncForSource } from "./runSync";

const DAY_MS = 24 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 60 * 60 * 1000;
const FIRST_CHECK_DELAY_MS = 15 * 1000;

// A failed sync also stamps lastSyncAt, so a broken source waits a full day
// before its next attempt instead of being retried every hour.
export async function runDueSyncs(): Promise<void> {
  const cutoff = new Date(Date.now() - DAY_MS);
  const due = await db.source.findMany({
    where: { enabled: true, OR: [{ lastSyncAt: null }, { lastSyncAt: { lt: cutoff } }] },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  for (const source of due) {
    await runSyncForSource(source.id);
  }
}

const globalForScheduler = globalThis as unknown as { syncSchedulerStarted?: boolean };

export function startScheduler(): void {
  if (globalForScheduler.syncSchedulerStarted) return;

  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn("[sync] SYNC_SCHEDULE_ENABLED is on but ANTHROPIC_API_KEY is not set — scheduler not started.");
    return;
  }

  globalForScheduler.syncSchedulerStarted = true;
  const tick = () =>
    runDueSyncs().catch((error) => console.error("[sync] scheduled run failed:", error));

  setTimeout(tick, FIRST_CHECK_DELAY_MS);
  setInterval(tick, CHECK_INTERVAL_MS);
  console.log("[sync] daily scheduler started (checks hourly for sources not synced in 24h).");
}
