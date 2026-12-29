CREATE TABLE home_assistant_connections (
    user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    sensors TEXT NOT NULL,
    token_encrypted TEXT NOT NULL,
    last_sync_at TIMESTAMP,
    last_error VARCHAR(32)
);
