CREATE TABLE home_assistant_connections (
    user_id INTEGER PRIMARY KEY,
    sensors TEXT NOT NULL,
    token_encrypted TEXT NOT NULL,
    last_sync_at DATETIME,
    last_error VARCHAR(32),
    CONSTRAINT home_assistant_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
