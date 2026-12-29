import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  datetime,
  decimal,
  index,
  int,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const exercises = mysqlTable(
  "exercises",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id").references(() => users.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 80 }),
    nameEn: varchar("name_en", { length: 160 }).notNull(),
    nameRu: varchar("name_ru", { length: 160 }),
    muscleGroup: varchar("muscle_group", { length: 24 }).notNull(),
    secondaryMuscles: text("secondary_muscles"),
    equipment: varchar("equipment", { length: 24 }).notNull(),
    instructionsEn: text("instructions_en"),
    instructionsRu: text("instructions_ru"),
    isArchived: boolean("is_archived").default(false).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [
    uniqueIndex("exercises_slug_unique").on(t.slug),
    index("exercises_user_idx").on(t.userId),
  ],
);

export const workoutPlans = mysqlTable(
  "workout_plans",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    isArchived: boolean("is_archived").default(false).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [index("workout_plans_user_idx").on(t.userId)],
);

export const planDays = mysqlTable(
  "plan_days",
  {
    id: int("id").autoincrement().primaryKey(),
    planId: int("plan_id")
      .notNull()
      .references(() => workoutPlans.id, { onDelete: "cascade" }),
    position: int("position").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    weekday: int("weekday"),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [uniqueIndex("plan_days_position_unique").on(t.planId, t.position)],
);

export const planExercises = mysqlTable(
  "plan_exercises",
  {
    id: int("id").autoincrement().primaryKey(),
    planDayId: int("plan_day_id")
      .notNull()
      .references(() => planDays.id, { onDelete: "cascade" }),
    exerciseId: int("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "restrict" }),
    position: int("position").notNull(),
    targetSets: int("target_sets").notNull(),
    targetRepsMin: int("target_reps_min").notNull(),
    targetRepsMax: int("target_reps_max").notNull(),
    targetWeightKg: decimal("target_weight_kg", { precision: 6, scale: 2 }),
    incrementKg: decimal("increment_kg", { precision: 5, scale: 2 }).default("2.50").notNull(),
    progression: varchar("progression", { length: 10 }).notNull(),
    restSeconds: int("rest_seconds"),
  },
  (t) => [uniqueIndex("plan_exercises_position_unique").on(t.planDayId, t.position)],
);

export const cycles = mysqlTable(
  "cycles",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: int("plan_id")
      .notNull()
      .references(() => workoutPlans.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 160 }).notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    weeks: int("weeks").notNull(),
    status: varchar("status", { length: 10 }).notNull(),
    completedAt: datetime("completed_at", { mode: "string" }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [index("cycles_user_status_idx").on(t.userId, t.status)],
);

export const scheduledWorkouts = mysqlTable(
  "scheduled_workouts",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cycleId: int("cycle_id")
      .notNull()
      .references(() => cycles.id, { onDelete: "cascade" }),
    planDayId: int("plan_day_id").references(() => planDays.id, { onDelete: "set null" }),
    name: varchar("name", { length: 120 }).notNull(),
    scheduledOn: date("scheduled_on", { mode: "string" }).notNull(),
    weekNumber: int("week_number").notNull(),
    status: varchar("status", { length: 10 }).notNull(),
    originalOn: date("original_on", { mode: "string" }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [
    uniqueIndex("scheduled_cycle_day_unique").on(t.cycleId, t.scheduledOn),
    index("scheduled_user_day_idx").on(t.userId, t.scheduledOn),
    index("scheduled_user_status_idx").on(t.userId, t.status, t.scheduledOn),
  ],
);

export const workoutSessions = mysqlTable(
  "workout_sessions",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scheduledWorkoutId: int("scheduled_workout_id").references(() => scheduledWorkouts.id, {
      onDelete: "set null",
    }),
    name: varchar("name", { length: 160 }).notNull(),
    performedOn: date("performed_on", { mode: "string" }).notNull(),
    durationMin: int("duration_min"),
    note: text("note"),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [
    uniqueIndex("workout_sessions_schedule_unique").on(t.scheduledWorkoutId),
    index("workout_sessions_day_idx").on(t.userId, t.performedOn),
  ],
);

export const sessionExercises = mysqlTable(
  "session_exercises",
  {
    id: int("id").autoincrement().primaryKey(),
    sessionId: int("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseId: int("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "restrict" }),
    position: int("position").notNull(),
    note: text("note"),
  },
  (t) => [uniqueIndex("session_exercises_position_unique").on(t.sessionId, t.position)],
);

export const sessionSets = mysqlTable(
  "session_sets",
  {
    id: int("id").autoincrement().primaryKey(),
    sessionExerciseId: int("session_exercise_id")
      .notNull()
      .references(() => sessionExercises.id, { onDelete: "cascade" }),
    setIndex: int("set_index").notNull(),
    weightKg: decimal("weight_kg", { precision: 6, scale: 2 }),
    reps: int("reps").notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [uniqueIndex("session_sets_index_unique").on(t.sessionExerciseId, t.setIndex)],
);

export const personalRecords = mysqlTable(
  "personal_records",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    exerciseId: int("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 16 }).notNull(),
    value: decimal("value", { precision: 10, scale: 2 }).notNull(),
    weightKg: decimal("weight_kg", { precision: 6, scale: 2 }),
    reps: int("reps"),
    achievedOn: date("achieved_on", { mode: "string" }).notNull(),
    sessionId: int("session_id").references(() => workoutSessions.id, { onDelete: "set null" }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (t) => [index("personal_records_user_exercise_idx").on(t.userId, t.exerciseId, t.kind)],
);
