import { and, count, eq, gte, lte, ne, sql, sum } from "drizzle-orm";
import { z } from "zod";
import { insertReturning, updateReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { utcTimestamp } from "@/lib/dates";
import { catalogId } from "@/lib/server/food-catalog/schemas";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getExercise } from "@/lib/server/strength/catalogue";
import { isoMonday } from "@/lib/strength";

const { activityEntries, dailyMetrics, goals, sessionExercises, sessionSets, workoutSessions } =
  schema;
const title = z.string().trim().min(1).max(160);
const base = { title, target_date: diaryDate.nullable().optional() };
const activityValues = {
  workouts_per_week: z.int().min(1).max(100),
  steps_per_day: z.int().min(1).max(250_000),
  active_minutes_per_week: z.int().min(1).max(10_080),
};
const activityMetric = z.enum(["workouts_per_week", "steps_per_day", "active_minutes_per_week"]);
export const fitnessGoalInput = z.discriminatedUnion("type", [
  z
    .strictObject({
      ...base,
      type: z.literal("activity"),
      metric: activityMetric,
      target_value: z.int(),
    })
    .refine((value) => activityValues[value.metric].safeParse(value.target_value).success),
  z.strictObject({
    ...base,
    type: z.literal("strength"),
    metric: z.literal("exercise_weight_kg"),
    exercise_id: catalogId,
    target_value: z.number().min(0.01).max(9999.99).multipleOf(0.01),
  }),
]);
export type FitnessGoalInput = z.infer<typeof fitnessGoalInput>;
export const fitnessGoalPatch = z
  .strictObject({
    title: title.optional(),
    target_date: diaryDate.nullable().optional(),
    status: z.literal("archived").optional(),
  })
  .refine((value) => Object.keys(value).length > 0);
type GoalRow = typeof goals.$inferSelect;
type GoalPatch = z.infer<typeof fitnessGoalPatch>;
const owned = (userId: number) => and(eq(goals.userId, userId), ne(goals.type, "weight"));

async function progress(row: GoalRow, today: string): Promise<number> {
  const { userId } = row;
  if (row.metric === "steps_per_day") {
    const [day] = await db
      .select({ steps: dailyMetrics.steps })
      .from(dailyMetrics)
      .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.day, today)));
    return day?.steps ?? 0;
  }
  if (row.metric === "exercise_weight_kg") {
    if (row.exerciseId === null) return 0;
    const [load] = await db
      .select({ value: sql<number | null>`max(cast(${sessionSets.weightKg} as decimal(10, 2)))` })
      .from(sessionSets)
      .innerJoin(sessionExercises, eq(sessionSets.sessionExerciseId, sessionExercises.id))
      .innerJoin(workoutSessions, eq(sessionExercises.sessionId, workoutSessions.id))
      .where(
        and(
          eq(workoutSessions.userId, userId),
          eq(sessionExercises.exerciseId, row.exerciseId),
          gte(workoutSessions.performedOn, row.startDate),
          lte(workoutSessions.performedOn, today),
        ),
      );
    return Number(load?.value ?? 0);
  }
  const from = isoMonday(today);
  const [[week], [other]] = await Promise.all([
    db
      .select({ minutes: sum(workoutSessions.durationMin), workouts: count() })
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.userId, userId),
          gte(workoutSessions.performedOn, from),
          lte(workoutSessions.performedOn, today),
        ),
      ),
    db
      .select({ minutes: sum(activityEntries.durationMin), workouts: count() })
      .from(activityEntries)
      .where(
        and(
          eq(activityEntries.userId, userId),
          gte(activityEntries.performedOn, from),
          lte(activityEntries.performedOn, today),
        ),
      ),
  ]);
  return row.metric === "workouts_per_week"
    ? week.workouts + other.workouts
    : Number(week.minutes ?? 0) + Number(other.minutes ?? 0);
}

async function present(row: GoalRow, today: string) {
  const value = await progress(row, today);
  return {
    id: row.id,
    type: row.type,
    metric: row.metric,
    title: row.title,
    target_value: Number(row.targetValue),
    start_date: row.startDate,
    target_date: row.targetDate,
    exercise_id: row.exerciseId,
    achieved_at: row.achievedAt,
    status: row.status,
    current_value: value,
    percent: Math.min(100, Math.round((100 * value) / Number(row.targetValue))),
  };
}

export async function reconcileStrengthGoals(userId: number, today: string) {
  const rows = await db
    .select()
    .from(goals)
    .where(and(eq(goals.userId, userId), eq(goals.type, "strength"), eq(goals.status, "active")));
  for (const row of rows) {
    if ((await progress(row, today)) >= Number(row.targetValue)) {
      const now = utcTimestamp();
      await db
        .update(goals)
        .set({ status: "achieved", achievedAt: now, updatedAt: now })
        .where(and(eq(goals.userId, userId), eq(goals.id, row.id), eq(goals.status, "active")));
    }
  }
}

export async function listFitnessGoals(userId: number, today: string, includeArchived: boolean) {
  await reconcileStrengthGoals(userId, today);
  const rows = await db
    .select()
    .from(goals)
    .where(and(owned(userId), includeArchived ? undefined : ne(goals.status, "archived")));
  return Promise.all(rows.map((row) => present(row, today)));
}

export async function getFitnessGoal(userId: number, id: number, today: string) {
  await reconcileStrengthGoals(userId, today);
  const [row] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, id), owned(userId)));
  return row ? present(row, today) : null;
}

export async function createFitnessGoal(userId: number, today: string, input: FitnessGoalInput) {
  if (input.target_date && input.target_date < today) return null;
  if (input.type === "strength") {
    const exercise = await getExercise(userId, input.exercise_id, "en");
    if (!exercise || exercise.is_archived) return null;
  }
  const row = await insertReturning(
    goals,
    {
      userId,
      title: input.title,
      type: input.type,
      metric: input.metric,
      startDate: today,
      targetDate: input.target_date ?? null,
      targetValue: input.target_value.toFixed(2),
      exerciseId: input.type === "strength" ? input.exercise_id : null,
    },
    goals.id,
  );
  return getFitnessGoal(userId, row.id, today);
}

export async function updateFitnessGoal(
  userId: number,
  id: number,
  today: string,
  input: GoalPatch,
) {
  if (input.target_date && input.target_date < today) return null;
  const row = await updateReturning(
    goals,
    goals.id,
    id,
    {
      title: input.title,
      targetDate: input.target_date,
      status: input.status,
      updatedAt: utcTimestamp(),
    },
    owned(userId),
  );
  return row ? present(row, today) : null;
}

export async function removeFitnessGoal(userId: number, id: number) {
  const result = await db
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, id), owned(userId)))
    .limit(1);
  if (!result.length) return false;
  await db.delete(goals).where(and(eq(goals.id, id), owned(userId)));
  return true;
}
