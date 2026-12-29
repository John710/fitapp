CREATE TABLE water_targets (
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  effective_from text NOT NULL,
  amount_ml integer NOT NULL,
  CONSTRAINT water_targets_pkey PRIMARY KEY (user_id, effective_from)
);
--> statement-breakpoint
CREATE TABLE water_entries (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  logged_on text NOT NULL,
  amount_ml integer NOT NULL,
  source text NOT NULL DEFAULT 'web',
  request_id text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX water_entries_day_idx ON water_entries (user_id, logged_on);
--> statement-breakpoint
CREATE UNIQUE INDEX water_entries_request_unique ON water_entries (user_id, request_id);
--> statement-breakpoint
CREATE TABLE supplements (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  dosage text,
  schedule_note text,
  is_active integer NOT NULL DEFAULT TRUE,
  position integer NOT NULL DEFAULT 0,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX supplements_user_idx ON supplements (user_id);
--> statement-breakpoint
CREATE TABLE supplement_logs (
  supplement_id integer NOT NULL REFERENCES supplements(id) ON DELETE CASCADE,
  logged_on text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT supplement_logs_pkey PRIMARY KEY (supplement_id, logged_on)
);
--> statement-breakpoint
CREATE TABLE habits (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  icon text,
  target_type text NOT NULL,
  weekly_target integer,
  position integer NOT NULL DEFAULT 0,
  is_archived integer NOT NULL DEFAULT FALSE,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX habits_user_idx ON habits (user_id);
--> statement-breakpoint
CREATE TABLE habit_logs (
  habit_id integer NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  logged_on text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT habit_logs_pkey PRIMARY KEY (habit_id, logged_on)
);
--> statement-breakpoint
CREATE TABLE sleep_entries (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wake_date text NOT NULL,
  bedtime_at text,
  wake_at text,
  duration_min integer NOT NULL,
  quality integer,
  source text NOT NULL DEFAULT 'manual',
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX sleep_entries_day_unique ON sleep_entries (user_id, wake_date);
--> statement-breakpoint
CREATE TABLE daily_checkins (
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day text NOT NULL,
  mood integer,
  energy integer,
  recovery integer,
  pain integer,
  note text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT daily_checkins_pkey PRIMARY KEY (user_id, day)
);
--> statement-breakpoint
CREATE TABLE daily_metrics (
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day text NOT NULL,
  resting_hr integer,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT daily_metrics_pkey PRIMARY KEY (user_id, day)
);
--> statement-breakpoint
CREATE TABLE body_measurements (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  measured_on text NOT NULL,
  site text NOT NULL,
  value_cm text NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX body_measurements_site_idx ON body_measurements (user_id, site, measured_on);
--> statement-breakpoint
CREATE UNIQUE INDEX body_measurements_day_unique ON body_measurements (user_id, measured_on, site);
--> statement-breakpoint
CREATE TABLE body_compositions (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  measured_on text NOT NULL,
  body_fat_pct text,
  muscle_pct text,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX body_compositions_day_unique ON body_compositions (user_id, measured_on);
--> statement-breakpoint
CREATE TABLE progress_photos (
  id integer PRIMARY KEY AUTOINCREMENT,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  taken_on text NOT NULL,
  pose text NOT NULL,
  storage_key text NOT NULL,
  mime text NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  size_bytes integer NOT NULL,
  created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX progress_photos_day_idx ON progress_photos (user_id, taken_on);
--> statement-breakpoint
CREATE UNIQUE INDEX progress_photos_storage_unique ON progress_photos (storage_key);
