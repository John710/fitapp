/* FitApp - body: weight entries and goals (SQLite). The three dialect copies are shape-identical conversions of each other. */

import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";
import { exercises } from "./strength.ts";

export const weightEntries = sqliteTable(
  "weight_entries",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer("user_id").notNull(),
    measuredOn: text("measured_on").notNull(),
    weightKg: text("weight_kg").notNull(),
    note: text(),
    source: text().default("manual").notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("weight_entries_user_id_measured_on_unique").on(table.userId, table.measuredOn),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "weight_entries_user_id_fkey",
    }).onDelete("cascade"),
    check("weight_entries_weight_kg_check", sql`CAST(weight_kg AS REAL) BETWEEN 20 AND 500`),
    check("weight_entries_source_check", sql`source IN ('manual', 'bot', 'api', 'health')`),
  ],
);

export const goals = sqliteTable(
  "goals",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer("user_id").notNull(),
    type: text().notNull(),
    exerciseId: integer("exercise_id").references(() => exercises.id, { onDelete: "set null" }),
    metric: text().notNull(),
    title: text().notNull(),
    targetValue: text("target_value").notNull(),
    startValue: text("start_value"),
    startDate: text("start_date").notNull(),
    targetDate: text("target_date"),
    status: text().default("active").notNull(),
    achievedAt: text("achieved_at"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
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
