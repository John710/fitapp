import { and, eq, gte, lte } from "drizzle-orm";
import { db, schema } from "@/db/index";
import type { DashboardDay } from "@/lib/dashboard-metrics";
import { addDays } from "@/lib/dates";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { reportDays } from "@/lib/server/reports";

const { dailyMetrics, bodyCompositions, bodyMeasurements, supplements, supplementLogs } = schema;
const numeric = (value: string | null | undefined) => (value == null ? null : Number(value));

export async function getDashboardTrends(userId: number, days: 7 | 30) {
  const { today } = await getTargetContext(userId);
  const from = addDays(today, 1 - days);
  const [report, health, body, measurements, taken] = await Promise.all([
    reportDays(userId, from, today),
    db
      .select()
      .from(dailyMetrics)
      .where(
        and(
          eq(dailyMetrics.userId, userId),
          gte(dailyMetrics.day, from),
          lte(dailyMetrics.day, today),
        ),
      ),
    db
      .select()
      .from(bodyCompositions)
      .where(
        and(
          eq(bodyCompositions.userId, userId),
          gte(bodyCompositions.measuredOn, from),
          lte(bodyCompositions.measuredOn, today),
        ),
      ),
    db
      .select()
      .from(bodyMeasurements)
      .where(
        and(
          eq(bodyMeasurements.userId, userId),
          gte(bodyMeasurements.measuredOn, from),
          lte(bodyMeasurements.measuredOn, today),
        ),
      ),
    db
      .select({ date: supplementLogs.loggedOn })
      .from(supplementLogs)
      .innerJoin(supplements, eq(supplements.id, supplementLogs.supplementId))
      .where(
        and(
          eq(supplements.userId, userId),
          gte(supplementLogs.loggedOn, from),
          lte(supplementLogs.loggedOn, today),
        ),
      ),
  ]);
  const healthByDay = new Map(health.map((entry) => [entry.day, entry]));
  const bodyByDay = new Map(body.map((entry) => [entry.measuredOn, entry]));
  const measurementsByDay = Map.groupBy(measurements, (entry) => entry.measuredOn);
  const supplementsByDay = Map.groupBy(taken, (entry) => entry.date);

  const readings: DashboardDay[] = report.map((entry) => {
    const { date, nutrition, checkin } = entry;
    const metric = healthByDay.get(date);
    const composition = bodyByDay.get(date);
    return {
      date,
      values: {
        steps: entry.steps,
        activeKcal: numeric(metric?.activeKcal),
        totalKcal: numeric(metric?.totalKcal),
        activityMinutes: entry.activity_minutes || null,
        workouts: entry.workouts || null,
        cardioSessions: entry.cardio_sessions || null,
        cardioDistance: entry.cardio_distance,
        cardioPulse: entry.cardio_pulse,
        cardioCalories: entry.cardio_calories,
        volume: entry.strength_volume || null,
        sleep: entry.sleep_minutes,
        sleepQuality: entry.sleep_quality,
        restingHeartRate: metric?.restingHr ?? null,
        spo2: numeric(metric?.spo2Avg),
        stress: numeric(metric?.stressAvg),
        mood: checkin?.mood ?? null,
        energy: checkin?.energy ?? null,
        recovery: checkin?.recovery ?? null,
        pain: checkin?.pain ?? null,
        kcal: nutrition?.kcal ?? null,
        protein: nutrition?.protein_g ?? null,
        fat: nutrition?.fat_g ?? null,
        carbs: nutrition?.carbs_g ?? null,
        water: entry.water_ml || null,
        habits: entry.habits_completed || null,
        supplements: supplementsByDay.get(date)?.length ?? null,
        weight: entry.weight_trend,
        bodyFat: numeric(composition?.bodyFatPct),
        muscle: numeric(composition?.musclePct),
        ...Object.fromEntries(
          (measurementsByDay.get(date) ?? []).map(({ site, valueCm }) => [site, Number(valueCm)]),
        ),
      },
    };
  });
  return { days: readings };
}
