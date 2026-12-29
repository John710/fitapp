import {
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

export const userAchievements = pgTable(
  "user_achievements",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: varchar("achievement_key", { length: 120 }).notNull(),
    kind: varchar("kind", { length: 24 }).notNull(),
    detail: text(),
    unlockedAt: timestamp("unlocked_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_achievements_key_unique").on(table.userId, table.key),
    index("user_achievements_user_date_idx").on(table.userId, table.unlockedAt),
  ],
);
