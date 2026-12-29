import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const userAchievements = sqliteTable(
  "user_achievements",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text("achievement_key").notNull(),
    kind: text("kind").notNull(),
    detail: text(),
    unlockedAt: text("unlocked_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("user_achievements_key_unique").on(table.userId, table.key),
    index("user_achievements_user_date_idx").on(table.userId, table.unlockedAt),
  ],
);
