import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth.ts";

export const exercises = pgTable(
  "exercises",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 80 }),
    nameEn: varchar("name_en", { length: 160 }).notNull(),
    nameRu: varchar("name_ru", { length: 160 }),
    muscleGroup: varchar("muscle_group", { length: 24 }).notNull(),
    secondaryMuscles: text("secondary_muscles"),
    equipment: varchar("equipment", { length: 24 }).notNull(),
    instructionsEn: text("instructions_en"),
    instructionsRu: text("instructions_ru"),
    isArchived: boolean("is_archived").default(false).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("exercises_slug_unique").on(t.slug),
    index("exercises_user_idx").on(t.userId),
  ],
);

export const workoutPlans = pgTable(
  "workout_plans",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    isArchived: boolean("is_archived").default(false).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (t) => [index("workout_plans_user_idx").on(t.userId)],
);

export const planDays = pgTable(
  "plan_days",
  {
    id: serial("id").primaryKey(),
    planId: integer("plan_id")
      .notNull()
      .references(() => workoutPlans.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    weekday: integer("weekday"),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("plan_days_position_unique").on(t.planId, t.position)],
);

export const planExercises = pgTable(
  "plan_exercises",
  {
    id: serial("id").primaryKey(),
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
    targetWeightKg: numeric("target_weight_kg", { precision: 6, scale: 2 }),
    incrementKg: numeric("increment_kg", { precision: 5, scale: 2 }).default("2.50").notNull(),
    progression: varchar("progression", { length: 10 }).notNull(),
    restSeconds: integer("rest_seconds"),
  },
  (t) => [uniqueIndex("plan_exercises_position_unique").on(t.planDayId, t.position)],
);

export const cycles = pgTable(
  "cycles",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: integer("plan_id")
      .notNull()
      .references(() => workoutPlans.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 160 }).notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    weeks: integer("weeks").notNull(),
    status: varchar("status", { length: 10 }).notNull(),
    completedAt: timestamp("completed_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (t) => [index("cycles_user_status_idx").on(t.userId, t.status)],
);

export const scheduledWorkouts = pgTable(
  "scheduled_workouts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cycleId: integer("cycle_id")
      .notNull()
      .references(() => cycles.id, { onDelete: "cascade" }),
    planDayId: integer("plan_day_id").references(() => planDays.id, { onDelete: "set null" }),
    name: varchar("name", { length: 120 }).notNull(),
    scheduledOn: date("scheduled_on", { mode: "string" }).notNull(),
    weekNumber: integer("week_number").notNull(),
    status: varchar("status", { length: 10 }).notNull(),
    originalOn: date("original_on", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("scheduled_cycle_day_unique").on(t.cycleId, t.scheduledOn),
    index("scheduled_user_day_idx").on(t.userId, t.scheduledOn),
    index("scheduled_user_status_idx").on(t.userId, t.status, t.scheduledOn),
  ],
);

export const workoutSessions = pgTable(
  "workout_sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scheduledWorkoutId: integer("scheduled_workout_id").references(() => scheduledWorkouts.id, {
      onDelete: "set null",
    }),
    name: varchar("name", { length: 160 }).notNull(),
    performedOn: date("performed_on", { mode: "string" }).notNull(),
    durationMin: integer("duration_min"),
    note: text("note"),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("workout_sessions_schedule_unique").on(t.scheduledWorkoutId),
    index("workout_sessions_day_idx").on(t.userId, t.performedOn),
  ],
);

export const sessionExercises = pgTable(
  "session_exercises",
  {
    id: serial("id").primaryKey(),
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

export const sessionSets = pgTable(
  "session_sets",
  {
    id: serial("id").primaryKey(),
    sessionExerciseId: integer("session_exercise_id")
      .notNull()
      .references(() => sessionExercises.id, { onDelete: "cascade" }),
    setIndex: integer("set_index").notNull(),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 }),
    reps: integer("reps").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("session_sets_index_unique").on(t.sessionExerciseId, t.setIndex)],
);

export const personalRecords = pgTable(
  "personal_records",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 16 }).notNull(),
    value: numeric("value", { precision: 10, scale: 2 }).notNull(),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 }),
    reps: integer("reps"),
    achievedOn: date("achieved_on", { mode: "string" }).notNull(),
    sessionId: integer("session_id").references(() => workoutSessions.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
  },
  (t) => [index("personal_records_user_exercise_idx").on(t.userId, t.exerciseId, t.kind)],
);
