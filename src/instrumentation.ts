export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.SYNC_SCHEDULE_ENABLED !== "true") return;

  const { startScheduler } = await import("./lib/sync/scheduler");
  startScheduler();
}
