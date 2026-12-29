CREATE TABLE integration_connections (
  user_id INTEGER NOT NULL,
  provider TEXT NOT NULL,
  external_user_id TEXT NOT NULL,
  access_token_encrypted TEXT NOT NULL,
  refresh_token_encrypted TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  scopes TEXT,
  connected_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_sync_at TEXT,
  last_error TEXT,
  CONSTRAINT integration_connections_pkey PRIMARY KEY (user_id,provider),
  CONSTRAINT integration_connections_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX integration_connections_external_idx ON integration_connections (provider,external_user_id);
--> statement-breakpoint
CREATE TABLE integration_oauth_states (
  state TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  provider TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  CONSTRAINT integration_oauth_states_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
