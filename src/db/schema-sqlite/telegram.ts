import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const telegramLinks = sqliteTable(
  "telegram_links",
  {
    userId: integer("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    chatId: text("chat_id").notNull(),
    username: text("username"),
    notificationsEnabled: integer("notifications_enabled", { mode: "boolean" })
      .default(true)
      .notNull(),
    linkedAt: text("linked_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [uniqueIndex("telegram_links_chat_unique").on(table.chatId)],
);
export const telegramCodes = sqliteTable(
  "telegram_codes",
  {
    userId: integer("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    fingerprint: text("fingerprint").notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [uniqueIndex("telegram_codes_hash_unique").on(table.fingerprint)],
);
