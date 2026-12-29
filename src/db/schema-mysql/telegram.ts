import { sql } from "drizzle-orm";
import { boolean, datetime, int, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const telegramLinks = mysqlTable(
  "telegram_links",
  {
    userId: int("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    chatId: varchar("chat_id", { length: 24 }).notNull(),
    username: varchar("username", { length: 64 }),
    notificationsEnabled: boolean("notifications_enabled").default(true).notNull(),
    linkedAt: datetime("linked_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [uniqueIndex("telegram_links_chat_unique").on(table.chatId)],
);
export const telegramCodes = mysqlTable(
  "telegram_codes",
  {
    userId: int("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    fingerprint: varchar("fingerprint", { length: 64 }).notNull(),
    expiresAt: datetime("expires_at", { mode: "string" }).notNull(),
  },
  (table) => [uniqueIndex("telegram_codes_hash_unique").on(table.fingerprint)],
);
