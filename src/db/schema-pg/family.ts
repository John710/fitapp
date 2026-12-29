import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  serial,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth.ts";

export const familyGroups = pgTable("family_groups", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  ownerId: integer("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
});
export const familyMembers = pgTable(
  "family_members",
  {
    groupId: integer("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 10 }).default("member").notNull(),
    joinedAt: timestamp("joined_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ name: "family_members_pkey", columns: [table.groupId, table.userId] }),
    index("family_members_user_idx").on(table.userId),
  ],
);
export const familyInvites = pgTable(
  "family_invites",
  {
    id: serial("id").primaryKey(),
    groupId: integer("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 64 }).notNull(),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
    usedBy: integer("used_by").references(() => users.id, { onDelete: "set null" }),
    usedAt: timestamp("used_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("family_invites_code_unique").on(table.code)],
);
export const familyGoals = pgTable(
  "family_goals",
  {
    id: serial("id").primaryKey(),
    groupId: integer("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 160 }).notNull(),
    metric: varchar("metric", { length: 24 }).notNull(),
    targetValue: numeric("target_value", { precision: 12, scale: 2 }).notNull(),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    archivedAt: timestamp("archived_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [index("family_goals_group_idx").on(table.groupId)],
);
export const familyMemberShares = pgTable(
  "family_member_shares",
  {
    groupId: integer("group_id")
      .notNull()
      .references(() => familyGroups.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    weight: boolean("share_weight").default(false).notNull(),
    workouts: boolean("share_workouts").default(false).notNull(),
    nutrition: boolean("share_nutrition").default(false).notNull(),
    water: boolean("share_water").default(false).notNull(),
    steps: boolean("share_steps").default(false).notNull(),
    habits: boolean("share_habits").default(false).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ name: "family_member_shares_pkey", columns: [table.groupId, table.userId] }),
  ],
);
