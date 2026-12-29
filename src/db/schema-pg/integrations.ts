import {
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth.ts";

export const integrationConnections = pgTable(
  "integration_connections",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 16 }).notNull(),
    externalUserId: varchar("external_user_id", { length: 120 }).notNull(),
    accessTokenEncrypted: text("access_token_encrypted").notNull(),
    refreshTokenEncrypted: text("refresh_token_encrypted").notNull(),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
    scopes: text(),
    connectedAt: timestamp("connected_at", { mode: "string" }).defaultNow().notNull(),
    lastSyncAt: timestamp("last_sync_at", { mode: "string" }),
    lastError: varchar("last_error", { length: 255 }),
  },
  (table) => [
    primaryKey({ name: "integration_connections_pkey", columns: [table.userId, table.provider] }),
    uniqueIndex("integration_connections_external_idx").on(table.provider, table.externalUserId),
  ],
);
export const integrationOauthStates = pgTable("integration_oauth_states", {
  state: varchar("state", { length: 64 }).primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 16 }).notNull(),
  expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
});

export const homeAssistantConnections = pgTable("home_assistant_connections", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  sensors: text("sensors").notNull(),
  tokenEncrypted: text("token_encrypted").notNull(),
  lastSyncAt: timestamp("last_sync_at", { mode: "string" }),
  lastError: varchar("last_error", { length: 32 }),
});
