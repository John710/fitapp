import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  datetime,
  decimal,
  index,
  int,
  mysqlTable,
  primaryKey,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const familyGroups = mysqlTable("family_groups", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  ownerId: int("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
});
export const familyMembers = mysqlTable(
  "family_members",
  {
    groupId: int("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 10 }).default("member").notNull(),
    joinedAt: datetime("joined_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    primaryKey({ name: "family_members_pkey", columns: [table.groupId, table.userId] }),
    index("family_members_user_idx").on(table.userId),
  ],
);
export const familyInvites = mysqlTable(
  "family_invites",
  {
    id: int("id").autoincrement().primaryKey(),
    groupId: int("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 64 }).notNull(),
    createdBy: int("created_by").references(() => users.id, { onDelete: "set null" }),
    expiresAt: datetime("expires_at", { mode: "string" }).notNull(),
    usedBy: int("used_by").references(() => users.id, { onDelete: "set null" }),
    usedAt: datetime("used_at", { mode: "string" }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [uniqueIndex("family_invites_code_unique").on(table.code)],
);
export const familyGoals = mysqlTable(
  "family_goals",
  {
    id: int("id").autoincrement().primaryKey(),
    groupId: int("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 160 }).notNull(),
    metric: varchar("metric", { length: 24 }).notNull(),
    targetValue: decimal("target_value", { precision: 12, scale: 2 }).notNull(),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    createdBy: int("created_by").references(() => users.id, { onDelete: "set null" }),
    archivedAt: datetime("archived_at", { mode: "string" }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [index("family_goals_group_idx").on(table.groupId)],
);
export const familyMemberShares = mysqlTable(
  "family_member_shares",
  {
    groupId: int("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    weight: boolean("share_weight").default(false).notNull(),
    workouts: boolean("share_workouts").default(false).notNull(),
    nutrition: boolean("share_nutrition").default(false).notNull(),
    water: boolean("share_water").default(false).notNull(),
    steps: boolean("share_steps").default(false).notNull(),
    habits: boolean("share_habits").default(false).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    primaryKey({ name: "family_member_shares_pkey", columns: [table.groupId, table.userId] }),
  ],
);
