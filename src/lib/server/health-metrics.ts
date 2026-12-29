import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/index";
import { upsert } from "@/db/upsert";
import { utcTimestamp } from "@/lib/dates";
import { importedActivityInput } from "@/lib/server/activity";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { sleepInput } from "@/lib/server/wellbeing/schemas";

const { dailyMetrics } = schema;
export const healthSources = [
  "apple_health",
  "health_connect",
  "gadgetbridge",
  "shortcut",
  "home_assistant",
  "other",
] as const;
const decimal = z.number().min(0).multipleOf(0.01);
export const dailyHealthInput = z
  .strictObject({
    date: diaryDate,
    steps: z.int().min(0).max(250_000).optional(),
    active_kcal: decimal.max(30_000).optional(),
    total_kcal: decimal.max(40_000).optional(),
    resting_hr: z.int().min(25).max(250).optional(),
    stress_avg: decimal.max(100).optional(),
    spo2_avg: decimal.max(100).optional(),
  })
  .refine(({ date: _date, ...fields }) => Object.keys(fields).length > 0);

export const healthInput = z
  .strictObject({
    source: z.enum(healthSources),
    daily: z.array(dailyHealthInput).max(500).default([]),
    sleep: z
      .array(sleepInput.safeExtend({ wake_date: diaryDate }))
      .max(500)
      .default([]),
    weight: z
      .array(
        z.strictObject({
          date: diaryDate,
          weight_kg: z.number().min(20).max(500).multipleOf(0.01),
        }),
      )
      .max(500)
      .default([]),
    activities: z.array(importedActivityInput).max(500).default([]),
  })
  .refine(
    ({ daily, sleep, weight, activities }) =>
      daily.length + sleep.length + weight.length + activities.length > 0 &&
      new Set(daily.map(({ date }) => date)).size === daily.length &&
      new Set(sleep.map(({ wake_date }) => wake_date)).size === sleep.length &&
      new Set(weight.map(({ date }) => date)).size === weight.length &&
      new Set(activities.map(({ external_id }) => external_id)).size === activities.length,
  );

type HealthSource = (typeof healthSources)[number] | "xiaomi";
type DailyInput = z.infer<typeof dailyHealthInput>;

export async function saveDailyHealthMetric(
  userId: number,
  entry: DailyInput,
  source: HealthSource,
) {
  const values = {
    steps: entry.steps,
    stepsSource: entry.steps === undefined ? undefined : source,
    activeKcal: entry.active_kcal?.toFixed(2),
    totalKcal: entry.total_kcal?.toFixed(2),
    restingHr: entry.resting_hr,
    restingHrSource: entry.resting_hr === undefined ? undefined : source,
    stressAvg: entry.stress_avg?.toFixed(2),
    spo2Avg: entry.spo2_avg?.toFixed(2),
    updatedAt: utcTimestamp(),
  };
  if (source === "xiaomi") {
    const fill = {
      steps:
        entry.steps === undefined
          ? undefined
          : sql`coalesce(${dailyMetrics.steps}, ${entry.steps})`,
      stepsSource:
        entry.steps === undefined
          ? undefined
          : sql`case when ${dailyMetrics.steps} is null then ${source} else ${dailyMetrics.stepsSource} end`,
      restingHr:
        entry.resting_hr === undefined
          ? undefined
          : sql`coalesce(${dailyMetrics.restingHr}, ${entry.resting_hr})`,
      restingHrSource:
        entry.resting_hr === undefined
          ? undefined
          : sql`case when ${dailyMetrics.restingHr} is null then ${source} else ${dailyMetrics.restingHrSource} end`,
      activeKcal:
        values.activeKcal === undefined
          ? undefined
          : sql`coalesce(${dailyMetrics.activeKcal}, ${values.activeKcal})`,
      totalKcal:
        values.totalKcal === undefined
          ? undefined
          : sql`coalesce(${dailyMetrics.totalKcal}, ${values.totalKcal})`,
      stressAvg:
        values.stressAvg === undefined
          ? undefined
          : sql`coalesce(${dailyMetrics.stressAvg}, ${values.stressAvg})`,
      spo2Avg:
        values.spo2Avg === undefined
          ? undefined
          : sql`coalesce(${dailyMetrics.spo2Avg}, ${values.spo2Avg})`,
    };
    // MySQL evaluates updates in their assignment order, so preserve provenance first.
    const { stepsSource, restingHrSource, ...metrics } = fill;
    await upsert(
      dailyMetrics,
      { userId, day: entry.date, ...values },
      [dailyMetrics.userId, dailyMetrics.day],
      { stepsSource, restingHrSource, ...metrics },
    );
    return;
  }
  const writes = {
    ...values,
    steps:
      entry.steps === undefined
        ? undefined
        : sql`case when ${dailyMetrics.stepsSource} = 'manual' then ${dailyMetrics.steps} else ${entry.steps} end`,
    stepsSource:
      entry.steps === undefined
        ? undefined
        : sql`case when ${dailyMetrics.stepsSource} = 'manual' then 'manual' else ${source} end`,
    restingHr:
      entry.resting_hr === undefined
        ? undefined
        : sql`case when ${dailyMetrics.restingHrSource} = 'manual' then ${dailyMetrics.restingHr} else ${entry.resting_hr} end`,
    restingHrSource:
      entry.resting_hr === undefined
        ? undefined
        : sql`case when ${dailyMetrics.restingHrSource} = 'manual' then 'manual' else ${source} end`,
  };
  await upsert(
    dailyMetrics,
    { userId, day: entry.date, ...values },
    [dailyMetrics.userId, dailyMetrics.day],
    writes,
  );
}

export async function readDailyHealthMetric(userId: number, date: string) {
  const [row] = await db
    .select()
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.day, date)));
  if (!row) return null;
  return {
    date: row.day,
    steps: row.steps,
    steps_source: row.stepsSource,
    resting_hr: row.restingHr,
    active_kcal: row.activeKcal === null ? null : Number(row.activeKcal),
    total_kcal: row.totalKcal === null ? null : Number(row.totalKcal),
    stress_avg: row.stressAvg === null ? null : Number(row.stressAvg),
    spo2_avg: row.spo2Avg === null ? null : Number(row.spo2Avg),
  };
}
