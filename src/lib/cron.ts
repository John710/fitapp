/**
 * FitApp — the background jobs, started once from instrumentation.ts.
 *
 * The scheduler isolates errors and prevents an overlapping run of each job.
 */
import { lt } from "drizzle-orm";
import cron from "node-cron";
import { db } from "../db/index.ts";
import { schema } from "../db/schema.ts";
import { utcTimestamp } from "./dates.ts";
import { reconcileAllAchievements } from "./server/achievements";
import { syncAllHomeAssistant } from "./server/home-assistant";
import { syncAllIntegrations } from "./server/integrations";
import { dispatchReminders } from "./server/reminders";
import { startTelegramPolling } from "./server/telegram";

const jobs: ReturnType<typeof cron.schedule>[] = [];

/** Deletes expired OFF cache rows (products and searches). Safe to run any time. */
export async function pruneExpiredCache(now: Date = new Date()): Promise<void> {
  const cutoff = utcTimestamp(now);
  await db.delete(schema.offProductsCache).where(lt(schema.offProductsCache.expiresAt, cutoff));
  await db.delete(schema.offSearchCache).where(lt(schema.offSearchCache.expiresAt, cutoff));
}

/** Registers all jobs once (the instrumentation guard against a double start). */
export function scheduleJobs(): void {
  if (jobs.length > 0) return;

  const schedule = (expression: string, task: () => Promise<void>) => {
    let running = false;
    const job = cron.schedule(expression, async () => {
      if (running) {
        console.warn(`Cron job ${expression} is still running, skipping overlap`);
        return;
      }
      running = true;
      try {
        await task();
      } catch (err) {
        console.error(err);
      } finally {
        running = false;
      }
    });
    jobs.push(job);
    return job;
  };

  // Daily at 04:00 UTC — expired OFF cache rows (architecture §9, cache:prune).
  schedule("0 4 * * *", async () => {
    console.info("Pruning expired OFF cache rows");
    await pruneExpiredCache();
  });
  schedule("15 * * * *", reconcileAllAchievements);
  schedule("* * * * *", dispatchReminders);
  startTelegramPolling();
  schedule("30 * * * *", syncAllIntegrations);
  const homeAssistant = schedule("4-59/5 * * * *", syncAllHomeAssistant);
  void homeAssistant.execute().catch(() => console.error("Could not start Home Assistant sync"));
}
