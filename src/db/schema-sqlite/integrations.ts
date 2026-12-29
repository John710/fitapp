import { sql } from "drizzle-orm";
import { integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const integrationConnections = sqliteTable(
  "integration_connections",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    externalUserId: text("external_user_id").notNull(),
    accessTokenEncrypted: text("access_token_encrypted").notNull(),
    refreshTokenEncrypted: text("refresh_token_encrypted").notNull(),
    expiresAt: text("expires_at").notNull(),
    scopes: text(),
    connectedAt: text("connected_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    lastSyncAt: text("last_sync_at"),
    lastError: text("last_error"),
  },
  (table) => [
    primaryKey({ name: "integration_connections_pkey", columns: [table.userId, table.provider] }),
    uniqueIndex("integration_connections_external_idx").on(table.provider, table.externalUserId),
  ],
);
export const integrationOauthStates = sqliteTable("integration_oauth_states", {
  state: text("state").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  expiresAt: text("expires_at").notNull(),
});

export const homeAssistantConnections = sqliteTable("home_assistant_connections", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  sensors: text("sensors").notNull(),
  tokenEncrypted: text("token_encrypted").notNull(),
  lastSyncAt: text("last_sync_at"),
  lastError: text("last_error"),
});
