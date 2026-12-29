/* FitApp - user health profile (PostgreSQL). The three dialect copies are shape-identical conversions of each other. */

import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  integer,
  numeric,
  pgTable,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth.ts";

export const userProfiles = pgTable(
  "user_profiles",
  {
    userId: integer("user_id").primaryKey(),
    sex: varchar({ length: 12 }).default("unspecified").notNull(),
    birthDate: date("birth_date", { mode: "string" }),
    heightCm: numeric("height_cm", { precision: 5, scale: 1 }),
    activityLevel: varchar("activity_level", { length: 16 }).default("moderate").notNull(),
    timezone: varchar({ length: 64 }).default("UTC").notNull(),
    onboardingCompletedAt: timestamp("onboarding_completed_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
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
