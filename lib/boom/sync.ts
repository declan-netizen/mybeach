import { db } from "@/lib/db";
import { syncLog } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

// Full sync pipeline (mock adapter → snapshots) is wired in lib/boom/mock-adapter.ts
// and called from here; see BUILD_SPEC.md "Boom API sync" and "Daily snapshots".
export async function runSync(source: "cron" | "manual") {
  const [log] = await db.insert(syncLog).values({ source, status: "running" }).returning();
  try {
    const { syncFromBoom } = await import("./pipeline");
    await syncFromBoom();
    await db.update(syncLog).set({ status: "success", finishedAt: new Date() }).where(eq(syncLog.id, log.id));
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db.update(syncLog).set({ status: "failed", finishedAt: new Date(), error: message }).where(eq(syncLog.id, log.id));
    return { ok: false, error: message };
  }
}
