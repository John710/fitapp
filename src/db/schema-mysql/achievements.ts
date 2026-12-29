import { sql } from "drizzle-orm";
import {
  datetime,
  index,
  int,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const userAchievements = mysqlTable(
  "user_achievements",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: varchar("achievement_key", { length: 120 }).notNull(),
    kind: varchar("kind", { length: 24 }).notNull(),
    detail: text(),
    unlockedAt: datetime("unlocked_at", { mode: "string" })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("user_achievements_key_unique").on(table.userId, table.key),
    index("user_achievements_user_date_idx").on(table.userId, table.unlockedAt),
  ],
);
