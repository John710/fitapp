import { sql } from "drizzle-orm";
import {
  date,
  datetime,
  decimal,
  index,
  int,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const activityEntries = mysqlTable(
  "activity_entries",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    performedOn: date("performed_on", { mode: "string" }).notNull(),
    kind: varchar("kind", { length: 12 }).notNull(),
    startedAt: datetime("started_at", { mode: "string" }),
    durationMin: int("duration_min").notNull(),
    distanceKm: decimal("distance_km", { precision: 7, scale: 2 }),
    avgHr: int("avg_hr"),
    calories: int("calories"),
    routePolyline: text("route_polyline"),
    note: text(),
    source: varchar("source", { length: 32 }).default("manual").notNull(),
    externalId: varchar("external_id", { length: 120 }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("activity_entries_external_unique").on(
      table.userId,
      table.source,
      table.externalId,
    ),
    index("activity_entries_user_day_idx").on(table.userId, table.performedOn),
  ],
);
