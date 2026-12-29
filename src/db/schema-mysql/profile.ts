/* FitApp - user health profile (MySQL). The three dialect copies are shape-identical conversions of each other. */

import { sql } from "drizzle-orm";
import {
  check,
  date,
  datetime,
  decimal,
  foreignKey,
  int,
  mysqlTable,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const userProfiles = mysqlTable(
  "user_profiles",
  {
    userId: int("user_id").primaryKey(),
    sex: varchar({ length: 12 }).default("unspecified").notNull(),
    birthDate: date("birth_date", { mode: "string" }),
    heightCm: decimal("height_cm", { precision: 5, scale: 1 }),
    activityLevel: varchar("activity_level", { length: 16 }).default("moderate").notNull(),
    timezone: varchar({ length: 64 }).default("UTC").notNull(),
    onboardingCompletedAt: datetime("onboarding_completed_at", { mode: "string" }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "user_profiles_user_id_fkey",
    }).onDelete("cascade"),
    check("user_profiles_sex_check", sql`sex IN ('female', 'male', 'unspecified')`),
    check(
      "user_profiles_activity_level_check",
      sql`activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')`,
    ),
    check(
      "user_profiles_height_check",
      sql`height_cm IS NULL OR (height_cm >= 80 AND height_cm <= 250)`,
    ),
  ],
);
