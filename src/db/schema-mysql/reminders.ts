import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  datetime,
  index,
  int,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const reminders = mysqlTable(
  "reminders",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 24 }).notNull(),
    refId: int("ref_id"),
    channel: varchar("channel", { length: 10 }).default("push").notNull(),
    timeLocal: varchar("time_local", { length: 5 }).notNull(),
    weekday: int("weekday"),
    enabled: boolean("enabled").default(true).notNull(),
    settings: text(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [index("reminders_user_enabled_idx").on(table.userId, table.enabled)],
);

export const reminderDeliveries = mysqlTable(
  "reminder_deliveries",
  {
    id: int("id").autoincrement().primaryKey(),
    reminderId: int("reminder_id")
      .notNull()
      .references(() => reminders.id, { onDelete: "cascade" }),
    fireDate: date("fire_date", { mode: "string" }).notNull(),
    slot: varchar("slot", { length: 8 }).notNull(),
    status: varchar("status", { length: 10 }).notNull(),
    sentAt: datetime("sent_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("reminder_delivery_slot_unique").on(table.reminderId, table.fireDate, table.slot),
  ],
);
