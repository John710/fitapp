CREATE TABLE user_achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  achievement_key TEXT NOT NULL,
  kind TEXT NOT NULL,
  detail TEXT,
  unlocked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT user_achievements_user_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX user_achievements_key_unique ON user_achievements (user_id,achievement_key);
--> statement-breakpoint
CREATE INDEX user_achievements_user_date_idx ON user_achievements (user_id,unlocked_at);
