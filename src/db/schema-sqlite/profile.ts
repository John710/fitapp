/* FitApp - user health profile (SQLite). The three dialect copies are shape-identical conversions of each other. */

import { sql } from "drizzle-orm";
import { check, foreignKey, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const userProfiles = sqliteTable(
  "user_profiles",
  {
    userId: integer("user_id").primaryKey(),
    sex: text().default("unspecified").notNull(),
    birthDate: text("birth_date"),
    heightCm: text("height_cm"),
    activityLevel: text("activity_level").default("moderate").notNull(),
    timezone: text().default("UTC").notNull(),
    onboardingCompletedAt: text("onboarding_completed_at"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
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
      sql`height_cm IS NULL OR CAST(height_cm AS REAL) BETWEEN 80 AND 250`,
    ),
  ],
);
