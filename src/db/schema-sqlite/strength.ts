import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const exercises = sqliteTable(
  "exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug"),
    nameEn: text("name_en").notNull(),
    nameRu: text("name_ru"),
    muscleGroup: text("muscle_group").notNull(),
    secondaryMuscles: text("secondary_muscles"),
    equipment: text("equipment").notNull(),
    instructionsEn: text("instructions_en"),
    instructionsRu: text("instructions_ru"),
    isArchived: integer("is_archived", { mode: "boolean" }).default(false).notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [
    uniqueIndex("exercises_slug_unique").on(t.slug),
    index("exercises_user_idx").on(t.userId),
  ],
);

export const workoutPlans = sqliteTable(
  "workout_plans",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    isArchived: integer("is_archived", { mode: "boolean" }).default(false).notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [index("workout_plans_user_idx").on(t.userId)],
);

export const planDays = sqliteTable(
  "plan_days",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    planId: integer("plan_id")
      .notNull()
      .references(() => workoutPlans.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    weekday: integer("weekday"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [uniqueIndex("plan_days_position_unique").on(t.planId, t.position)],
);

export const planExercises = sqliteTable(
  "plan_exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    planDayId: integer("plan_day_id")
      .notNull()
      .references(() => planDays.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
    targetSets: integer("target_sets").notNull(),
    targetRepsMin: integer("target_reps_min").notNull(),
    targetRepsMax: integer("target_reps_max").notNull(),
    targetWeightKg: text("target_weight_kg"),
    incrementKg: text("increment_kg").default("2.50").notNull(),
    progression: text("progression").notNull(),
    restSeconds: integer("rest_seconds"),
  },
  (t) => [uniqueIndex("plan_exercises_position_unique").on(t.planDayId, t.position)],
);

export const cycles = sqliteTable(
  "cycles",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: integer("plan_id")
      .notNull()
      .references(() => workoutPlans.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    startDate: text("start_date").notNull(),
    weeks: integer("weeks").notNull(),
    status: text("status").notNull(),
    completedAt: text("completed_at"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [index("cycles_user_status_idx").on(t.userId, t.status)],
);

export const scheduledWorkouts = sqliteTable(
  "scheduled_workouts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cycleId: integer("cycle_id")
      .notNull()
      .references(() => cycles.id, { onDelete: "cascade" }),
    planDayId: integer("plan_day_id").references(() => planDays.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    scheduledOn: text("scheduled_on").notNull(),
    weekNumber: integer("week_number").notNull(),
    status: text("status").notNull(),
    originalOn: text("original_on"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [
    uniqueIndex("scheduled_cycle_day_unique").on(t.cycleId, t.scheduledOn),
    index("scheduled_user_day_idx").on(t.userId, t.scheduledOn),
    index("scheduled_user_status_idx").on(t.userId, t.status, t.scheduledOn),
  ],
);

export const workoutSessions = sqliteTable(
  "workout_sessions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scheduledWorkoutId: integer("scheduled_workout_id").references(() => scheduledWorkouts.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    performedOn: text("performed_on").notNull(),
    durationMin: integer("duration_min"),
    note: text("note"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [
    uniqueIndex("workout_sessions_schedule_unique").on(t.scheduledWorkoutId),
    index("workout_sessions_day_idx").on(t.userId, t.performedOn),
  ],
);

export const sessionExercises = sqliteTable(
  "session_exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: integer("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
    note: text("note"),
  },
  (t) => [uniqueIndex("session_exercises_position_unique").on(t.sessionId, t.position)],
);

export const sessionSets = sqliteTable(
  "session_sets",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionExerciseId: integer("session_exercise_id")
      .notNull()
      .references(() => sessionExercises.id, { onDelete: "cascade" }),
    setIndex: integer("set_index").notNull(),
    weightKg: text("weight_kg"),
    reps: integer("reps").notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [uniqueIndex("session_sets_index_unique").on(t.sessionExerciseId, t.setIndex)],
);

export const personalRecords = sqliteTable(
  "personal_records",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    value: text("value").notNull(),
    weightKg: text("weight_kg"),
    reps: integer("reps"),
    achievedOn: text("achieved_on").notNull(),
    sessionId: integer("session_id").references(() => workoutSessions.id, { onDelete: "set null" }),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [index("personal_records_user_exercise_idx").on(t.userId, t.exerciseId, t.kind)],
);
