import { and, asc, eq, gte, lte, sum } from "drizzle-orm";
import { db, schema } from "@/db/index";
import { addDays, diffDays } from "@/lib/dates";
import { diaryNutrients, sumFoodEntries } from "@/lib/food-diary";
import { getActivitySummary } from "@/lib/server/activity";
import { getFoodDiaryRange } from "@/lib/server/food-diary/store";
import { getWeightOverview } from "@/lib/server/weight/store";
import { strengthMetrics } from "@/lib/strength";

const {
  dailyCheckins,
  habitLogs,
  habits,
  personalRecords,
  sessionExercises,
  sessionSets,
  sleepEntries,
  waterEntries,
  waterTargets,
  workoutSessions,
} = schema;

function optionalSum(values: (number | null)[]) {
  const present = values.filter((value): value is number => value !== null);
  return present.length ? present.reduce((sum, value) => sum + value, 0) : null;
}

export async function reportDays(userId: number, from: string, to: string) {
  const [diary, water, targets, sleep, checkins, marks, workouts, sets, records, activity] =
    await Promise.all([
      getFoodDiaryRange(userId, from, to),
      // The period data below stays scoped to the report owner.
      db
        .select({ date: waterEntries.loggedOn, ml: sum(waterEntries.amountMl) })
        .from(waterEntries)
        .where(
          and(
            eq(waterEntries.userId, userId),
            gte(waterEntries.loggedOn, from),
            lte(waterEntries.loggedOn, to),
          ),
        )
        .groupBy(waterEntries.loggedOn),
      db
        .select()
        .from(waterTargets)
        .where(and(eq(waterTargets.userId, userId), lte(waterTargets.effectiveFrom, to)))
        .orderBy(asc(waterTargets.effectiveFrom)),
      db
        .select({
          date: sleepEntries.wakeDate,
          minutes: sleepEntries.durationMin,
          quality: sleepEntries.quality,
        })
        .from(sleepEntries)
        .where(
          and(
            eq(sleepEntries.userId, userId),
            gte(sleepEntries.wakeDate, from),
            lte(sleepEntries.wakeDate, to),
          ),
        ),
      db
        .select({
          date: dailyCheckins.day,
          mood: dailyCheckins.mood,
          energy: dailyCheckins.energy,
          recovery: dailyCheckins.recovery,
          pain: dailyCheckins.pain,
        })
        .from(dailyCheckins)
        .where(
          and(
            eq(dailyCheckins.userId, userId),
            gte(dailyCheckins.day, from),
            lte(dailyCheckins.day, to),
          ),
        ),
      db
        .select({ date: habitLogs.loggedOn, id: habits.id })
        .from(habits)
        .innerJoin(habitLogs, eq(habits.id, habitLogs.habitId))
        .where(
          and(
            eq(habits.userId, userId),
            gte(habitLogs.loggedOn, from),
            lte(habitLogs.loggedOn, to),
          ),
        ),
      db
        .select({ date: workoutSessions.performedOn, minutes: workoutSessions.durationMin })
        .from(workoutSessions)
        .where(
          and(
            eq(workoutSessions.userId, userId),
            gte(workoutSessions.performedOn, from),
            lte(workoutSessions.performedOn, to),
          ),
        ),
      db
        .select({
          date: workoutSessions.performedOn,
          weight: sessionSets.weightKg,
          reps: sessionSets.reps,
        })
        .from(workoutSessions)
        .innerJoin(sessionExercises, eq(workoutSessions.id, sessionExercises.sessionId))
        .innerJoin(sessionSets, eq(sessionExercises.id, sessionSets.sessionExerciseId))
        .where(
          and(
            eq(workoutSessions.userId, userId),
            gte(workoutSessions.performedOn, from),
            lte(workoutSessions.performedOn, to),
          ),
        ),
      db
        .select({ date: personalRecords.achievedOn })
        .from(personalRecords)
        .where(
          and(
            eq(personalRecords.userId, userId),
            gte(personalRecords.achievedOn, from),
            lte(personalRecords.achievedOn, to),
          ),
        ),
      getActivitySummary(userId, from, to),
    ]);
  const weight = await getWeightOverview(userId, diary.today, from, to);
  const waterByDay = new Map(water.map((row) => [row.date, Number(row.ml)]));
  const sleepByDay = new Map(sleep.map((row) => [row.date, row]));
  const checkinsByDay = new Map(checkins.map((row) => [row.date, row]));
  const marksByDay = Map.groupBy(marks, (row) => row.date);
  const workoutsByDay = Map.groupBy(workouts, (row) => row.date);
  const setsByDay = Map.groupBy(sets, (row) => row.date);
  const recordsByDay = Map.groupBy(records, (row) => row.date);
  const cardioByDay = Map.groupBy(activity.activity, (row) => row.performed_on);
  const stepsByDay = new Map(activity.days.map((row) => [row.date, row.steps]));
  const weightByDay = new Map(weight.series.map((row) => [row.measured_on, row.trend]));
  let targetIndex = 0;
  return diary.days.map((row) => {
    const { date, mode } = row;
    while (targets[targetIndex]?.effectiveFrom <= date) targetIndex++;
    const waterTarget = targets[targetIndex - 1]?.amountMl ?? null;
    const waterMl = waterByDay.get(date) ?? 0;
    const performed = workoutsByDay.get(date) ?? [];
    const cardio = cardioByDay.get(date) ?? [];
    const evaluated = mode === "normal" && row.entries.length > 0;
    return {
      date,
      mode,
      food_logged: mode === "soft" ? row.marks.length > 0 : evaluated,
      nutrition: evaluated ? row.totals : null,
      nutrition_target: evaluated ? row.target : null,
      weight_trend: weightByDay.get(date) ?? null,
      water_ml: waterMl,
      water_target_ml: waterTarget,
      water_goal_met: mode !== "break" && waterTarget !== null && waterMl >= waterTarget,
      workouts: performed.length,
      cardio_sessions: cardio.length,
      cardio_distance: optionalSum(cardio.map((item) => item.distance_km)),
      cardio_calories: optionalSum(cardio.map((item) => item.calories)),
      cardio_pulse: average(cardio.flatMap((item) => (item.avg_hr === null ? [] : [item.avg_hr]))),
      steps: stepsByDay.get(date) ?? null,
      activity_minutes:
        performed.reduce((total, item) => total + (item.minutes ?? 0), 0) +
        cardio.reduce((total, item) => total + item.duration_min, 0),
      strength_volume: strengthMetrics(
        (setsByDay.get(date) ?? []).map(({ weight, reps }) => ({
          weight_kg: weight === null ? null : Number(weight),
          reps,
        })),
      ).session_volume,
      personal_records: recordsByDay.get(date)?.length ?? 0,
      sleep_minutes: sleepByDay.get(date)?.minutes ?? null,
      sleep_quality: sleepByDay.get(date)?.quality ?? null,
      checkin: checkinsByDay.get(date) ?? null,
      habits_completed: marksByDay.get(date)?.length ?? 0,
    };
  });
}

type Days = Awaited<ReturnType<typeof reportDays>>;
function average(values: number[]) {
  return values.length
    ? Math.round((values.reduce((sum, value) => sum + value, 0) * 100) / values.length) / 100
    : null;
}

export function summarizeReport(days: Days) {
  const evaluated = days.flatMap(({ nutrition }) => (nutrition ? [nutrition] : []));
  const withTargets = days.flatMap(({ nutrition_target }) =>
    nutrition_target ? [nutrition_target] : [],
  );
  const trends = days.flatMap(({ weight_trend }) => (weight_trend === null ? [] : [weight_trend]));
  const total = sumFoodEntries(evaluated);
  return {
    logged_days: days.filter(({ food_logged }) => food_logged).length,
    evaluated_days: evaluated.length,
    nutrition_total: total,
    nutrition_average: Object.fromEntries(
      diaryNutrients.map((key) => [
        key,
        evaluated.length ? Math.round((total[key] * 100) / evaluated.length) / 100 : null,
      ]),
    ),
    target_average: Object.fromEntries(
      diaryNutrients.map((key) => [key, average(withTargets.map((target) => target[key]))]),
    ),
    weight_change:
      trends.length > 1 ? Math.round((trends[trends.length - 1] - trends[0]) * 100) / 100 : null,
    weight_latest: trends.at(-1) ?? null,
    sleep_minutes_average: average(
      days.flatMap(({ sleep_minutes }) => (sleep_minutes === null ? [] : [sleep_minutes])),
    ),
    sleep_quality_average: average(
      days.flatMap(({ sleep_quality }) => (sleep_quality === null ? [] : [sleep_quality])),
    ),
    water_target_days: days.filter(({ water_goal_met }) => water_goal_met).length,
    workouts: days.reduce((sum, row) => sum + row.workouts, 0),
    strength_volume:
      Math.round(days.reduce((sum, row) => sum + row.strength_volume, 0) * 100) / 100,
    activity_minutes: days.reduce((sum, row) => sum + row.activity_minutes, 0),
    habits_completed: days.reduce((sum, row) => sum + row.habits_completed, 0),
  };
}

export async function getReport(userId: number, from: string, to: string) {
  const days = await reportDays(userId, from, to);
  return { from, to, days, summary: summarizeReport(days) };
}

export async function compareReports(userId: number, from: string, to: string) {
  const duration = diffDays(from, to) + 1;
  const [current, previous] = await Promise.all([
    getReport(userId, from, to),
    getReport(userId, addDays(from, -duration), addDays(from, -1)),
  ]);
  const metrics = {
    calories: [current.summary.nutrition_average.kcal, previous.summary.nutrition_average.kcal],
    weight: [current.summary.weight_latest, previous.summary.weight_latest],
    sleep: [current.summary.sleep_minutes_average, previous.summary.sleep_minutes_average],
    workouts: [current.summary.workouts, previous.summary.workouts],
    waterDays: [current.summary.water_target_days, previous.summary.water_target_days],
  };
  const change = Object.fromEntries(
    Object.entries(metrics).map(([key, [now, prior]]) => [
      key,
      {
        absolute: now === null || prior === null ? null : Math.round((now - prior) * 100) / 100,
        percent:
          now === null || prior === null || prior === 0
            ? null
            : Math.round(((now - prior) * 10000) / Math.abs(prior)) / 100,
      },
    ]),
  );
  return { current, previous, change };
}
