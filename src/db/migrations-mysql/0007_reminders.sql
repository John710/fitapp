CREATE TABLE reminders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  kind VARCHAR(24) NOT NULL,
  ref_id INTEGER,
  channel VARCHAR(10) NOT NULL DEFAULT 'push',
  time_local VARCHAR(5) NOT NULL,
  weekday INTEGER,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  settings TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT reminder_user_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX reminders_user_enabled_idx ON reminders (user_id,enabled);
--> statement-breakpoint
CREATE TABLE reminder_deliveries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reminder_id INTEGER NOT NULL,
  fire_date DATE NOT NULL,
  slot VARCHAR(8) NOT NULL,
  status VARCHAR(10) NOT NULL,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT reminder_deliveries_reminder_id_fk FOREIGN KEY (reminder_id) REFERENCES reminders(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX reminder_delivery_slot_unique ON reminder_deliveries (reminder_id,fire_date,slot);
