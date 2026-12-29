import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const waterTargets = sqliteTable(
  "water_targets",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    effectiveFrom: text("effective_from").notNull(),
    amountMl: integer("amount_ml").notNull(),
  },
  (table) => [
    primaryKey({ name: "water_targets_pkey", columns: [table.userId, table.effectiveFrom] }),
  ],
);

export const waterEntries = sqliteTable(
  "water_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    loggedOn: text("logged_on").notNull(),
    amountMl: integer("amount_ml").notNull(),
    source: text("source").default("web").notNull(),
    requestId: text("request_id"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    index("water_entries_day_idx").on(table.userId, table.loggedOn),
    uniqueIndex("water_entries_request_unique").on(table.userId, table.requestId),
  ],
);

export const supplements = sqliteTable(
  "supplements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    dosage: text("dosage"),
    scheduleNote: text("schedule_note"),
    isActive: integer("is_active", { mode: "boolean" }).default(true).notNull(),
    position: integer("position").default(0).notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [index("supplements_user_idx").on(table.userId)],
);

export const supplementLogs = sqliteTable(
  "supplement_logs",
  {
    supplementId: integer("supplement_id")
      .notNull()
      .references(() => supplements.id, { onDelete: "cascade" }),
    loggedOn: text("logged_on").notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    primaryKey({ name: "supplement_logs_pkey", columns: [table.supplementId, table.loggedOn] }),
  ],
);

export const habits = sqliteTable(
  "habits",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    icon: text("icon"),
    targetType: text("target_type").notNull(),
    weeklyTarget: integer("weekly_target"),
    position: integer("position").default(0).notNull(),
    isArchived: integer("is_archived", { mode: "boolean" }).default(false).notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [index("habits_user_idx").on(table.userId)],
);

export const habitLogs = sqliteTable(
  "habit_logs",
  {
    habitId: integer("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    loggedOn: text("logged_on").notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [primaryKey({ name: "habit_logs_pkey", columns: [table.habitId, table.loggedOn] })],
);

export const sleepEntries = sqliteTable(
  "sleep_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    wakeDate: text("wake_date").notNull(),
    bedtimeAt: text("bedtime_at"),
    wakeAt: text("wake_at"),
    durationMin: integer("duration_min").notNull(),
    quality: integer("quality"),
    source: text("source").default("manual").notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [uniqueIndex("sleep_entries_day_unique").on(table.userId, table.wakeDate)],
);

export const dailyCheckins = sqliteTable(
  "daily_checkins",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    mood: integer("mood"),
    energy: integer("energy"),
    recovery: integer("recovery"),
    pain: integer("pain"),
    note: text("note"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [primaryKey({ name: "daily_checkins_pkey", columns: [table.userId, table.day] })],
);

export const dailyMetrics = sqliteTable(
  "daily_metrics",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    restingHr: integer("resting_hr"),
    steps: integer("steps"),
    stepsSource: text("steps_source"),
    activeKcal: text("active_kcal"),
    totalKcal: text("total_kcal"),
    restingHrSource: text("resting_hr_source"),
    stressAvg: text("stress_avg"),
    spo2Avg: text("spo2_avg"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [primaryKey({ name: "daily_metrics_pkey", columns: [table.userId, table.day] })],
);

export const bodyMeasurements = sqliteTable(
  "body_measurements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredOn: text("measured_on").notNull(),
    site: text("site").notNull(),
    valueCm: text("value_cm").notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("body_measurements_day_unique").on(table.userId, table.measuredOn, table.site),
    index("body_measurements_site_idx").on(table.userId, table.site, table.measuredOn),
  ],
);

export const bodyCompositions = sqliteTable(
  "body_compositions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredOn: text("measured_on").notNull(),
    bodyFatPct: text("body_fat_pct"),
    musclePct: text("muscle_pct"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [uniqueIndex("body_compositions_day_unique").on(table.userId, table.measuredOn)],
);

export const progressPhotos = sqliteTable(
  "progress_photos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    takenOn: text("taken_on").notNull(),
    pose: text("pose").notNull(),
    storageKey: text("storage_key").notNull(),
    mime: text("mime").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("progress_photos_storage_unique").on(table.storageKey),
    index("progress_photos_day_idx").on(table.userId, table.takenOn),
  ],
);
