import {
  date,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth.ts";

export const activityEntries = pgTable(
  "activity_entries",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    performedOn: date("performed_on", { mode: "string" }).notNull(),
    kind: varchar("kind", { length: 12 }).notNull(),
    startedAt: timestamp("started_at", { mode: "string" }),
    durationMin: integer("duration_min").notNull(),
    distanceKm: numeric("distance_km", { precision: 7, scale: 2 }),
    avgHr: integer("avg_hr"),
    calories: integer("calories"),
    routePolyline: text("route_polyline"),
    note: text(),
    source: varchar("source", { length: 32 }).default("manual").notNull(),
    externalId: varchar("external_id", { length: 120 }),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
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
