CREATE TABLE telegram_links (
  user_id INTEGER PRIMARY KEY,
  chat_id VARCHAR(24) NOT NULL,
  username VARCHAR(64),
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  linked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT telegram_links_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX telegram_links_chat_unique ON telegram_links (chat_id);
--> statement-breakpoint
CREATE TABLE telegram_codes (
  user_id INTEGER PRIMARY KEY,
  fingerprint VARCHAR(64) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  CONSTRAINT telegram_codes_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX telegram_codes_hash_unique ON telegram_codes (fingerprint);
