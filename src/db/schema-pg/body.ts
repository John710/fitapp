/* FitApp - body: weight entries and goals (PostgreSQL). The three dialect copies are shape-identical conversions of each other. */

import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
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
import { exercises } from "./strength.ts";

export const weightEntries = pgTable(
  "weight_entries",
  {
    id: serial().primaryKey().notNull(),
    userId: integer("user_id").notNull(),
    measuredOn: date("measured_on", { mode: "string" }).notNull(),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 }).notNull(),
    note: text(),
    source: varchar({ length: 16 }).default("manual").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("weight_entries_user_id_measured_on_unique").on(table.userId, table.measuredOn),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "weight_entries_user_id_fkey",
    }).onDelete("cascade"),
    check("weight_entries_weight_kg_check", sql`weight_kg >= 20 AND weight_kg <= 500`),
    check("weight_entries_source_check", sql`source IN ('manual', 'bot', 'api', 'health')`),
  ],
);

export const goals = pgTable(
  "goals",
  {
    id: serial().primaryKey().notNull(),
    userId: integer("user_id").notNull(),
    type: varchar({ length: 16 }).notNull(),
    exerciseId: integer("exercise_id").references(() => exercises.id, { onDelete: "set null" }),
    metric: varchar({ length: 32 }).notNull(),
    title: varchar({ length: 160 }).notNull(),
    targetValue: numeric("target_value", { precision: 12, scale: 2 }).notNull(),
    startValue: numeric("start_value", { precision: 12, scale: 2 }),
    startDate: date("start_date", { mode: "string" }).notNull(),
    targetDate: date("target_date", { mode: "string" }),
    status: varchar({ length: 12 }).default("active").notNull(),
    achievedAt: timestamp("achieved_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    index("goals_user_id_type_status_idx").on(table.userId, table.type, table.status),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "goals_user_id_fkey",
    }).onDelete("cascade"),
    check("goals_type_check", sql`type IN ('weight', 'activity', 'strength')`),
    check("goals_status_check", sql`status IN ('active', 'achieved', 'archived')`),
  ],
);
