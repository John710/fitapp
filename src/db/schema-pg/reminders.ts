import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth.ts";

export const reminders = pgTable(
  "reminders",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 24 }).notNull(),
    refId: integer("ref_id"),
    channel: varchar("channel", { length: 10 }).default("push").notNull(),
    timeLocal: varchar("time_local", { length: 5 }).notNull(),
    weekday: integer("weekday"),
    enabled: boolean("enabled").default(true).notNull(),
    settings: text(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [index("reminders_user_enabled_idx").on(table.userId, table.enabled)],
);

export const reminderDeliveries = pgTable(
  "reminder_deliveries",
  {
    id: serial("id").primaryKey(),
    reminderId: integer("reminder_id")
      .notNull()
      .references(() => reminders.id, { onDelete: "cascade" }),
    fireDate: date("fire_date", { mode: "string" }).notNull(),
    slot: varchar("slot", { length: 8 }).notNull(),
    status: varchar("status", { length: 10 }).notNull(),
    sentAt: timestamp("sent_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("reminder_delivery_slot_unique").on(table.reminderId, table.fireDate, table.slot),
  ],
);
