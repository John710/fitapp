import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth.ts";

export const waterTargets = pgTable(
  "water_targets",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    amountMl: integer("amount_ml").notNull(),
  },
  (table) => [
    primaryKey({ name: "water_targets_pkey", columns: [table.userId, table.effectiveFrom] }),
  ],
);

export const waterEntries = pgTable(
  "water_entries",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    loggedOn: date("logged_on", { mode: "string" }).notNull(),
    amountMl: integer("amount_ml").notNull(),
    source: varchar("source", { length: 12 }).default("web").notNull(),
    requestId: varchar("request_id", { length: 36 }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    index("water_entries_day_idx").on(table.userId, table.loggedOn),
    uniqueIndex("water_entries_request_unique").on(table.userId, table.requestId),
  ],
);

export const supplements = pgTable(
  "supplements",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    dosage: varchar("dosage", { length: 120 }),
    scheduleNote: varchar("schedule_note", { length: 255 }),
    isActive: boolean("is_active").default(true).notNull(),
    position: integer("position").default(0).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [index("supplements_user_idx").on(table.userId)],
);

export const supplementLogs = pgTable(
  "supplement_logs",
  {
    supplementId: integer("supplement_id")
      .notNull()
      .references(() => supplements.id, { onDelete: "cascade" }),
    loggedOn: date("logged_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ name: "supplement_logs_pkey", columns: [table.supplementId, table.loggedOn] }),
  ],
);

export const habits = pgTable(
  "habits",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    icon: varchar("icon", { length: 40 }),
    targetType: varchar("target_type", { length: 8 }).notNull(),
    weeklyTarget: integer("weekly_target"),
    position: integer("position").default(0).notNull(),
    isArchived: boolean("is_archived").default(false).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [index("habits_user_idx").on(table.userId)],
);

export const habitLogs = pgTable(
  "habit_logs",
  {
    habitId: integer("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    loggedOn: date("logged_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ name: "habit_logs_pkey", columns: [table.habitId, table.loggedOn] })],
);

export const sleepEntries = pgTable(
  "sleep_entries",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    wakeDate: date("wake_date", { mode: "string" }).notNull(),
    bedtimeAt: timestamp("bedtime_at", { mode: "string" }),
    wakeAt: timestamp("wake_at", { mode: "string" }),
    durationMin: integer("duration_min").notNull(),
    quality: integer("quality"),
    source: varchar("source", { length: 16 }).default("manual").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("sleep_entries_day_unique").on(table.userId, table.wakeDate)],
);

export const dailyCheckins = pgTable(
  "daily_checkins",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    mood: integer("mood"),
    energy: integer("energy"),
    recovery: integer("recovery"),
    pain: integer("pain"),
    note: text("note"),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ name: "daily_checkins_pkey", columns: [table.userId, table.day] })],
);

export const dailyMetrics = pgTable(
  "daily_metrics",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    restingHr: integer("resting_hr"),
    steps: integer("steps"),
    stepsSource: varchar("steps_source", { length: 32 }),
    activeKcal: numeric("active_kcal", { precision: 10, scale: 2 }),
    totalKcal: numeric("total_kcal", { precision: 10, scale: 2 }),
    restingHrSource: varchar("resting_hr_source", { length: 32 }),
    stressAvg: numeric("stress_avg", { precision: 5, scale: 2 }),
    spo2Avg: numeric("spo2_avg", { precision: 5, scale: 2 }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ name: "daily_metrics_pkey", columns: [table.userId, table.day] })],
);

export const bodyMeasurements = pgTable(
  "body_measurements",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredOn: date("measured_on", { mode: "string" }).notNull(),
    site: varchar("site", { length: 12 }).notNull(),
    valueCm: numeric("value_cm", { precision: 5, scale: 1 }).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("body_measurements_day_unique").on(table.userId, table.measuredOn, table.site),
    index("body_measurements_site_idx").on(table.userId, table.site, table.measuredOn),
  ],
);

export const bodyCompositions = pgTable(
  "body_compositions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredOn: date("measured_on", { mode: "string" }).notNull(),
    bodyFatPct: numeric("body_fat_pct", { precision: 4, scale: 1 }),
    musclePct: numeric("muscle_pct", { precision: 4, scale: 1 }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("body_compositions_day_unique").on(table.userId, table.measuredOn)],
);

export const progressPhotos = pgTable(
  "progress_photos",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    takenOn: date("taken_on", { mode: "string" }).notNull(),
    pose: varchar("pose", { length: 8 }).notNull(),
    storageKey: varchar("storage_key", { length: 255 }).notNull(),
    mime: varchar("mime", { length: 32 }).notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("progress_photos_storage_unique").on(table.storageKey),
    index("progress_photos_day_idx").on(table.userId, table.takenOn),
  ],
);
