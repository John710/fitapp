import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const activityEntries = sqliteTable(
  "activity_entries",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    performedOn: text("performed_on").notNull(),
    kind: text("kind").notNull(),
    startedAt: text("started_at"),
    durationMin: integer("duration_min").notNull(),
    distanceKm: text("distance_km"),
    avgHr: integer("avg_hr"),
    calories: integer("calories"),
    routePolyline: text("route_polyline"),
    note: text(),
    source: text("source").default("manual").notNull(),
    externalId: text("external_id"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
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
