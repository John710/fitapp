CREATE TABLE integration_connections (
  user_id INTEGER NOT NULL,
  provider VARCHAR(16) NOT NULL,
  external_user_id VARCHAR(120) NOT NULL,
  access_token_encrypted TEXT NOT NULL,
  refresh_token_encrypted TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  scopes TEXT,
  connected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_sync_at TIMESTAMP,
  last_error VARCHAR(255),
  CONSTRAINT integration_connections_pkey PRIMARY KEY (user_id,provider),
  CONSTRAINT integration_connections_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX integration_connections_external_idx ON integration_connections (provider,external_user_id);
--> statement-breakpoint
CREATE TABLE integration_oauth_states (
  state VARCHAR(64) PRIMARY KEY,
  user_id INTEGER NOT NULL,
  provider VARCHAR(16) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  CONSTRAINT integration_oauth_states_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
