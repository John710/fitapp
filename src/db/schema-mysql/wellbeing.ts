import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  datetime,
  decimal,
  index,
  int,
  mysqlTable,
  primaryKey,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const waterTargets = mysqlTable(
  "water_targets",
  {
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    amountMl: int("amount_ml").notNull(),
  },
  (table) => [
    primaryKey({ name: "water_targets_pkey", columns: [table.userId, table.effectiveFrom] }),
  ],
);

export const waterEntries = mysqlTable(
  "water_entries",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    loggedOn: date("logged_on", { mode: "string" }).notNull(),
    amountMl: int("amount_ml").notNull(),
    source: varchar("source", { length: 12 }).default("web").notNull(),
    requestId: varchar("request_id", { length: 36 }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    index("water_entries_day_idx").on(table.userId, table.loggedOn),
    uniqueIndex("water_entries_request_unique").on(table.userId, table.requestId),
  ],
);

export const supplements = mysqlTable(
  "supplements",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    dosage: varchar("dosage", { length: 120 }),
    scheduleNote: varchar("schedule_note", { length: 255 }),
    isActive: boolean("is_active").default(true).notNull(),
    position: int("position").default(0).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [index("supplements_user_idx").on(table.userId)],
);

export const supplementLogs = mysqlTable(
  "supplement_logs",
  {
    supplementId: int("supplement_id")
      .notNull()
      .references(() => supplements.id, { onDelete: "cascade" }),
    loggedOn: date("logged_on", { mode: "string" }).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    primaryKey({ name: "supplement_logs_pkey", columns: [table.supplementId, table.loggedOn] }),
  ],
);

export const habits = mysqlTable(
  "habits",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    icon: varchar("icon", { length: 40 }),
    targetType: varchar("target_type", { length: 8 }).notNull(),
    weeklyTarget: int("weekly_target"),
    position: int("position").default(0).notNull(),
    isArchived: boolean("is_archived").default(false).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [index("habits_user_idx").on(table.userId)],
);

export const habitLogs = mysqlTable(
  "habit_logs",
  {
    habitId: int("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    loggedOn: date("logged_on", { mode: "string" }).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [primaryKey({ name: "habit_logs_pkey", columns: [table.habitId, table.loggedOn] })],
);

export const sleepEntries = mysqlTable(
  "sleep_entries",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    wakeDate: date("wake_date", { mode: "string" }).notNull(),
    bedtimeAt: datetime("bedtime_at", { mode: "string" }),
    wakeAt: datetime("wake_at", { mode: "string" }),
    durationMin: int("duration_min").notNull(),
    quality: int("quality"),
    source: varchar("source", { length: 16 }).default("manual").notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [uniqueIndex("sleep_entries_day_unique").on(table.userId, table.wakeDate)],
);

export const dailyCheckins = mysqlTable(
  "daily_checkins",
  {
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    mood: int("mood"),
    energy: int("energy"),
    recovery: int("recovery"),
    pain: int("pain"),
    note: text("note"),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [primaryKey({ name: "daily_checkins_pkey", columns: [table.userId, table.day] })],
);

export const dailyMetrics = mysqlTable(
  "daily_metrics",
  {
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    restingHr: int("resting_hr"),
    steps: int("steps"),
    stepsSource: varchar("steps_source", { length: 32 }),
    activeKcal: decimal("active_kcal", { precision: 10, scale: 2 }),
    totalKcal: decimal("total_kcal", { precision: 10, scale: 2 }),
    restingHrSource: varchar("resting_hr_source", { length: 32 }),
    stressAvg: decimal("stress_avg", { precision: 5, scale: 2 }),
    spo2Avg: decimal("spo2_avg", { precision: 5, scale: 2 }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [primaryKey({ name: "daily_metrics_pkey", columns: [table.userId, table.day] })],
);

export const bodyMeasurements = mysqlTable(
  "body_measurements",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredOn: date("measured_on", { mode: "string" }).notNull(),
    site: varchar("site", { length: 12 }).notNull(),
    valueCm: decimal("value_cm", { precision: 5, scale: 1 }).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("body_measurements_day_unique").on(table.userId, table.measuredOn, table.site),
    index("body_measurements_site_idx").on(table.userId, table.site, table.measuredOn),
  ],
);

export const bodyCompositions = mysqlTable(
  "body_compositions",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredOn: date("measured_on", { mode: "string" }).notNull(),
    bodyFatPct: decimal("body_fat_pct", { precision: 4, scale: 1 }),
    musclePct: decimal("muscle_pct", { precision: 4, scale: 1 }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [uniqueIndex("body_compositions_day_unique").on(table.userId, table.measuredOn)],
);

export const progressPhotos = mysqlTable(
  "progress_photos",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    takenOn: date("taken_on", { mode: "string" }).notNull(),
    pose: varchar("pose", { length: 8 }).notNull(),
    storageKey: varchar("storage_key", { length: 255 }).notNull(),
    mime: varchar("mime", { length: 32 }).notNull(),
    width: int("width").notNull(),
    height: int("height").notNull(),
    sizeBytes: int("size_bytes").notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("progress_photos_storage_unique").on(table.storageKey),
    index("progress_photos_day_idx").on(table.userId, table.takenOn),
  ],
);
