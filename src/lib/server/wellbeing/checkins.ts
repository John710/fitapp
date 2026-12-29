import { and, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import { insertReturning } from "@/db/helpers";
import { db, schema, writeBatch } from "@/db/index";
import { upsert } from "@/db/upsert";
import { dateInTimeZone, utcTimestamp } from "@/lib/dates";
import { isUniqueViolation } from "@/lib/sql-errors";
import type { checkinInput, sleepInput } from "./schemas";

const { sleepEntries, dailyCheckins, dailyMetrics } = schema;
type SleepInput = z.infer<typeof sleepInput>;
type CheckinInput = z.infer<typeof checkinInput>;

export async function getSleep(userId: number, wakeDate: string) {
  const [row] = await db
    .select()
    .from(sleepEntries)
    .where(and(eq(sleepEntries.userId, userId), eq(sleepEntries.wakeDate, wakeDate)));
  return row
    ? {
        wake_date: row.wakeDate,
        duration_min: row.durationMin,
        bedtime_at: row.bedtimeAt,
        wake_at: row.wakeAt,
        quality: row.quality,
        source: row.source,
        updated_at: row.updatedAt,
      }
    : null;
}

export async function addSleepDuration(userId: number, wakeDate: string, durationMin: number) {
  try {
    await insertReturning(
      sleepEntries,
      {
        userId,
        wakeDate,
        durationMin,
        source: "manual",
        updatedAt: utcTimestamp(),
      },
      sleepEntries.id,
    );
    return true;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return false;
  }
}

export async function saveSleep(
  userId: number,
  wakeDate: string,
  timezone: string,
  data: SleepInput | null,
  source = "manual",
) {
  if (!data) {
    await db
      .delete(sleepEntries)
      .where(and(eq(sleepEntries.userId, userId), eq(sleepEntries.wakeDate, wakeDate)));
    return true;
  }
  const bedtime = data.bedtime_at ? new Date(data.bedtime_at) : null;
  const wake = data.wake_at ? new Date(data.wake_at) : null;
  const duration =
    source !== "manual" && data.duration_min !== undefined
      ? data.duration_min
      : bedtime && wake
        ? Math.round((wake.getTime() - bedtime.getTime()) / 60_000)
        : data.duration_min;
  if (
    !duration ||
    duration < 1 ||
    duration > 1440 ||
    (wake && dateInTimeZone(timezone, wake) !== wakeDate)
  )
    return false;
  const set = {
    source,
    bedtimeAt: bedtime ? utcTimestamp(bedtime) : null,
    wakeAt: wake ? utcTimestamp(wake) : null,
    durationMin: duration,
    quality: data.quality ?? null,
    updatedAt: utcTimestamp(),
  };
  const updates =
    source === "manual"
      ? set
      : {
          source: sql`case when ${sleepEntries.source} = 'manual' then ${sleepEntries.source} else ${source} end`,
          bedtimeAt: sql`case when ${sleepEntries.source} = 'manual' then ${sleepEntries.bedtimeAt} else ${set.bedtimeAt} end`,
          wakeAt: sql`case when ${sleepEntries.source} = 'manual' then ${sleepEntries.wakeAt} else ${set.wakeAt} end`,
          durationMin: sql`case when ${sleepEntries.source} = 'manual' then ${sleepEntries.durationMin} else ${duration} end`,
          quality: sql`case when ${sleepEntries.source} = 'manual' then ${sleepEntries.quality} else ${set.quality} end`,
          updatedAt: sql`case when ${sleepEntries.source} = 'manual' then ${sleepEntries.updatedAt} else ${set.updatedAt} end`,
        };
  await upsert(
    sleepEntries,
    { userId, wakeDate, ...set },
    [sleepEntries.userId, sleepEntries.wakeDate],
    updates,
  );
  return true;
}

export async function getCheckin(userId: number, day: string) {
  const [[checkin], [metrics]] = await Promise.all([
    db
      .select()
      .from(dailyCheckins)
      .where(and(eq(dailyCheckins.userId, userId), eq(dailyCheckins.day, day))),
    db
      .select({ restingHr: dailyMetrics.restingHr })
      .from(dailyMetrics)
      .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.day, day))),
  ]);
  if (!checkin && metrics?.restingHr == null) return null;
  return {
    day,
    mood: checkin?.mood ?? null,
    energy: checkin?.energy ?? null,
    recovery: checkin?.recovery ?? null,
    pain: checkin?.pain ?? null,
    note: checkin?.note ?? null,
    resting_hr: metrics?.restingHr ?? null,
  };
}

export async function saveCheckin(userId: number, day: string, data: CheckinInput | null) {
  const updatedAt = utcTimestamp();
  if (!data) {
    await writeBatch([
      db
        .delete(dailyCheckins)
        .where(and(eq(dailyCheckins.userId, userId), eq(dailyCheckins.day, day))),
      db
        .update(dailyMetrics)
        .set({ restingHr: null, restingHrSource: null, updatedAt })
        .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.day, day))),
    ]);
    return;
  }
  const { resting_hr, ...fields } = data;
  const updates = [];
  if (Object.keys(fields).length) {
    const set = { ...fields, updatedAt };
    updates.push(
      upsert(
        dailyCheckins,
        { userId, day, ...set },
        [dailyCheckins.userId, dailyCheckins.day],
        set,
      ),
    );
  }
  if (resting_hr !== undefined) {
    const set = {
      restingHr: resting_hr,
      restingHrSource: resting_hr === null ? null : "manual",
      updatedAt,
    };
    updates.push(
      upsert(dailyMetrics, { userId, day, ...set }, [dailyMetrics.userId, dailyMetrics.day], set),
    );
  }
  await writeBatch(updates);
}
