import { boolean, integer, pgTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";
import { users } from "./auth.ts";

export const telegramLinks = pgTable(
  "telegram_links",
  {
    userId: integer("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    chatId: varchar("chat_id", { length: 24 }).notNull(),
    username: varchar("username", { length: 64 }),
    notificationsEnabled: boolean("notifications_enabled").default(true).notNull(),
    linkedAt: timestamp("linked_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("telegram_links_chat_unique").on(table.chatId)],
);
export const telegramCodes = pgTable(
  "telegram_codes",
  {
    userId: integer("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    fingerprint: varchar("fingerprint", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
  },
  (table) => [uniqueIndex("telegram_codes_hash_unique").on(table.fingerprint)],
);
