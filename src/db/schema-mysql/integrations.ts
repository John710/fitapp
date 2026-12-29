import { sql } from "drizzle-orm";
import {
  datetime,
  int,
  mysqlTable,
  primaryKey,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const integrationConnections = mysqlTable(
  "integration_connections",
  {
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 16 }).notNull(),
    externalUserId: varchar("external_user_id", { length: 120 }).notNull(),
    accessTokenEncrypted: text("access_token_encrypted").notNull(),
    refreshTokenEncrypted: text("refresh_token_encrypted").notNull(),
    expiresAt: datetime("expires_at", { mode: "string" }).notNull(),
    scopes: text(),
    connectedAt: datetime("connected_at", { mode: "string" })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    lastSyncAt: datetime("last_sync_at", { mode: "string" }),
    lastError: varchar("last_error", { length: 255 }),
  },
  (table) => [
    primaryKey({ name: "integration_connections_pkey", columns: [table.userId, table.provider] }),
    uniqueIndex("integration_connections_external_idx").on(table.provider, table.externalUserId),
  ],
);
export const integrationOauthStates = mysqlTable("integration_oauth_states", {
  state: varchar("state", { length: 64 }).primaryKey(),
  userId: int("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 16 }).notNull(),
  expiresAt: datetime("expires_at", { mode: "string" }).notNull(),
});

export const homeAssistantConnections = mysqlTable("home_assistant_connections", {
  userId: int("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  sensors: text("sensors").notNull(),
  tokenEncrypted: text("token_encrypted").notNull(),
  lastSyncAt: datetime("last_sync_at", { mode: "string" }),
  lastError: varchar("last_error", { length: 32 }),
});
