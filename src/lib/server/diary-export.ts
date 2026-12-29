import { eq, getTableColumns } from "drizzle-orm";
import type { AnySQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import { db, schema } from "@/db/index";

const tables = {
  achievements: schema.userAchievements,
  family_memberships: schema.familyMembers,
  family_shares: schema.familyMemberShares,
  reminders: schema.reminders,
  activity: schema.activityEntries,
  health_profile: schema.userProfiles,
  food_entries: schema.foodEntries,
  products: schema.products,
  recipes: schema.recipes,
  nutrition_targets: schema.nutritionTargets,
  day_flags: schema.dayFlags,
  meal_marks: schema.mealMarks,
  weight: schema.weightEntries,
  measurements: schema.bodyMeasurements,
  body_composition: schema.bodyCompositions,
  sleep: schema.sleepEntries,
  checkins: schema.dailyCheckins,
  water: schema.waterEntries,
  water_targets: schema.waterTargets,
  habits: schema.habits,
  supplements: schema.supplements,
  exercises: schema.exercises,
  workout_plans: schema.workoutPlans,
  cycles: schema.cycles,
  scheduled_workouts: schema.scheduledWorkouts,
  workout_sessions: schema.workoutSessions,
  personal_records: schema.personalRecords,
  daily_metrics: schema.dailyMetrics,
  goals: schema.goals,
};

type ExportRow = Record<string, unknown>;
type Dataset = { headers: string[]; rows: ExportRow[] };

function entry<T extends SQLiteTable>(table: T, rows: ExportRow[]): Dataset {
  return { headers: Object.keys(getTableColumns(table)), rows };
}

export async function exportUserDiary(userId: number) {
  const {
    recipes,
    recipeItems,
    habits,
    habitLogs,
    supplements,
    supplementLogs,
    workoutPlans,
    planDays,
    planExercises,
    progressPhotos,
    workoutSessions,
    sessionExercises,
    sessionSets,
    users,
  } = schema;
  const [
    direct,
    recipeRows,
    habitRows,
    supplementRows,
    days,
    exercises,
    performed,
    sets,
    photos,
    identity,
  ] = await Promise.all([
    Promise.all(
      Object.entries(tables).map(async ([name, table]) => {
        const owned: SQLiteTable & { userId: AnySQLiteColumn } = table;
        return [
          name,
          entry(table, await db.select().from(owned).where(eq(owned.userId, userId))),
        ] as const;
      }),
    ),
    db
      .select(getTableColumns(recipeItems))
      .from(recipeItems)
      .innerJoin(recipes, eq(recipeItems.recipeId, recipes.id))
      .where(eq(recipes.userId, userId)),
    db
      .select(getTableColumns(habitLogs))
      .from(habitLogs)
      .innerJoin(habits, eq(habits.id, habitLogs.habitId))
      .where(eq(habits.userId, userId)),
    db
      .select(getTableColumns(supplementLogs))
      .from(supplementLogs)
      .innerJoin(supplements, eq(supplements.id, supplementLogs.supplementId))
      .where(eq(supplements.userId, userId)),
    db
      .select(getTableColumns(planDays))
      .from(workoutPlans)
      .innerJoin(planDays, eq(workoutPlans.id, planDays.planId))
      .where(eq(workoutPlans.userId, userId)),
    db
      .select(getTableColumns(planExercises))
      .from(workoutPlans)
      .innerJoin(planDays, eq(workoutPlans.id, planDays.planId))
      .innerJoin(planExercises, eq(planDays.id, planExercises.planDayId))
      .where(eq(workoutPlans.userId, userId)),
    db
      .select(getTableColumns(sessionExercises))
      .from(workoutSessions)
      .innerJoin(sessionExercises, eq(workoutSessions.id, sessionExercises.sessionId))
      .where(eq(workoutSessions.userId, userId)),
    db
      .select(getTableColumns(sessionSets))
      .from(workoutSessions)
      .innerJoin(sessionExercises, eq(workoutSessions.id, sessionExercises.sessionId))
      .innerJoin(sessionSets, eq(sessionExercises.id, sessionSets.sessionExerciseId))
      .where(eq(workoutSessions.userId, userId)),
    db
      .select({
        id: progressPhotos.id,
        taken_on: progressPhotos.takenOn,
        pose: progressPhotos.pose,
      })
      .from(progressPhotos)
      .where(eq(progressPhotos.userId, userId)),
    db
      .select({ name: users.name, username: users.displayUsername, language: users.language })
      .from(users)
      .where(eq(users.id, userId)),
  ]);
  const ownedTables = Object.fromEntries(direct) as Record<keyof typeof tables, Dataset>;
  return {
    ...ownedTables,
    recipe_items: entry(recipeItems, recipeRows),
    habit_logs: entry(habitLogs, habitRows),
    supplement_logs: entry(supplementLogs, supplementRows),
    plan_days: entry(planDays, days),
    plan_exercises: entry(planExercises, exercises),
    session_exercises: entry(sessionExercises, performed),
    session_sets: entry(sessionSets, sets),
    photo_metadata: { headers: ["id", "taken_on", "pose"], rows: photos },
    account_profile: { headers: ["name", "username", "language"], rows: identity },
  } satisfies Record<string, Dataset>;
}

function csvCell(value: unknown) {
  let text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (typeof value === "string" && /^[\s]*[=+@-]|^[\t\n\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function exportToCsv(dataset: Dataset) {
  const header = dataset.headers.map(csvCell).join(",");
  const rows = dataset.rows.map((row) =>
    dataset.headers.map((column) => csvCell(row[column])).join(","),
  );
  return `\uFEFF${[header, ...rows].join("\r\n")}\r\n`;
}
