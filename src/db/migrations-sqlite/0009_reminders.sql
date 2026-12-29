CREATE TABLE reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  ref_id INTEGER,
  channel TEXT NOT NULL DEFAULT 'push',
  time_local TEXT NOT NULL,
  weekday INTEGER,
  enabled INTEGER NOT NULL DEFAULT 1,
  settings TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT reminder_user_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX reminders_user_enabled_idx ON reminders (user_id,enabled);
--> statement-breakpoint
CREATE TABLE reminder_deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reminder_id INTEGER NOT NULL,
  fire_date TEXT NOT NULL,
  slot TEXT NOT NULL,
  status TEXT NOT NULL,
  sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT reminder_deliveries_reminder_id_fk FOREIGN KEY (reminder_id) REFERENCES reminders(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX reminder_delivery_slot_unique ON reminder_deliveries (reminder_id,fire_date,slot);
