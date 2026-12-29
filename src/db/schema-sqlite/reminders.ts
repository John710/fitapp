import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const reminders = sqliteTable(
  "reminders",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    refId: integer("ref_id"),
    channel: text("channel").default("push").notNull(),
    timeLocal: text("time_local").notNull(),
    weekday: integer("weekday"),
    enabled: integer("enabled", { mode: "boolean" }).default(true).notNull(),
    settings: text(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [index("reminders_user_enabled_idx").on(table.userId, table.enabled)],
);

export const reminderDeliveries = sqliteTable(
  "reminder_deliveries",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    reminderId: integer("reminder_id")
      .notNull()
      .references(() => reminders.id, { onDelete: "cascade" }),
    fireDate: text("fire_date").notNull(),
    slot: text("slot").notNull(),
    status: text("status").notNull(),
    sentAt: text("sent_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("reminder_delivery_slot_unique").on(table.reminderId, table.fireDate, table.slot),
  ],
);
