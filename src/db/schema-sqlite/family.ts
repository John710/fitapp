import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const familyGroups = sqliteTable("family_groups", {
  id: integer().primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  ownerId: integer("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});
export const familyMembers = sqliteTable(
  "family_members",
  {
    groupId: integer("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").default("member").notNull(),
    joinedAt: text("joined_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    primaryKey({ name: "family_members_pkey", columns: [table.groupId, table.userId] }),
    index("family_members_user_idx").on(table.userId),
  ],
);
export const familyInvites = sqliteTable(
  "family_invites",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    groupId: integer("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    expiresAt: text("expires_at").notNull(),
    usedBy: integer("used_by").references(() => users.id, { onDelete: "set null" }),
    usedAt: text("used_at"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [uniqueIndex("family_invites_code_unique").on(table.code)],
);
export const familyGoals = sqliteTable(
  "family_goals",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    groupId: integer("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    metric: text("metric").notNull(),
    targetValue: text("target_value").notNull(),
    startsOn: text("starts_on").notNull(),
    endsOn: text("ends_on").notNull(),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    archivedAt: text("archived_at"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [index("family_goals_group_idx").on(table.groupId)],
);
export const familyMemberShares = sqliteTable(
  "family_member_shares",
  {
    groupId: integer("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    weight: integer("share_weight", { mode: "boolean" }).default(false).notNull(),
    workouts: integer("share_workouts", { mode: "boolean" }).default(false).notNull(),
    nutrition: integer("share_nutrition", { mode: "boolean" }).default(false).notNull(),
    water: integer("share_water", { mode: "boolean" }).default(false).notNull(),
    steps: integer("share_steps", { mode: "boolean" }).default(false).notNull(),
    habits: integer("share_habits", { mode: "boolean" }).default(false).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    primaryKey({ name: "family_member_shares_pkey", columns: [table.groupId, table.userId] }),
  ],
);
