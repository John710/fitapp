import { sql } from "drizzle-orm";
import { boolean, datetime, int, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const aiSettings = mysqlTable("ai_settings", {
  userId: int("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 20 }).notNull(),
  baseUrl: varchar("base_url", { length: 255 }).notNull(),
  model: varchar("model", { length: 120 }).notNull(),
  apiKeyEncrypted: text("api_key_encrypted"),
  enabled: boolean("enabled").default(false).notNull(),
  updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
});
