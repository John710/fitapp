CREATE TABLE user_achievements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  achievement_key VARCHAR(120) NOT NULL,
  kind VARCHAR(24) NOT NULL,
  detail TEXT,
  unlocked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT user_achievements_user_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX user_achievements_key_unique ON user_achievements (user_id,achievement_key);
--> statement-breakpoint
CREATE INDEX user_achievements_user_date_idx ON user_achievements (user_id,unlocked_at);
