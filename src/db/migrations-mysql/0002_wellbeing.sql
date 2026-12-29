CREATE TABLE water_targets (
  user_id integer NOT NULL,
  effective_from date NOT NULL,
  amount_ml integer NOT NULL,
  CONSTRAINT water_targets_pkey PRIMARY KEY (user_id, effective_from),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE water_entries (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  logged_on date NOT NULL,
  amount_ml integer NOT NULL,
  source varchar(12) NOT NULL DEFAULT 'web',
  request_id varchar(36),
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX water_entries_day_idx ON water_entries (user_id, logged_on);
--> statement-breakpoint
CREATE UNIQUE INDEX water_entries_request_unique ON water_entries (user_id, request_id);
--> statement-breakpoint
CREATE TABLE supplements (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  name varchar(120) NOT NULL,
  dosage varchar(120),
  schedule_note varchar(255),
  is_active boolean NOT NULL DEFAULT TRUE,
  position integer NOT NULL DEFAULT 0,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX supplements_user_idx ON supplements (user_id);
--> statement-breakpoint
CREATE TABLE supplement_logs (
  supplement_id integer NOT NULL,
  logged_on date NOT NULL,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT supplement_logs_pkey PRIMARY KEY (supplement_id, logged_on),
  FOREIGN KEY (supplement_id) REFERENCES supplements(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE habits (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  name varchar(120) NOT NULL,
  icon varchar(40),
  target_type varchar(8) NOT NULL,
  weekly_target integer,
  position integer NOT NULL DEFAULT 0,
  is_archived boolean NOT NULL DEFAULT FALSE,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX habits_user_idx ON habits (user_id);
--> statement-breakpoint
CREATE TABLE habit_logs (
  habit_id integer NOT NULL,
  logged_on date NOT NULL,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT habit_logs_pkey PRIMARY KEY (habit_id, logged_on),
  FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE sleep_entries (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  wake_date date NOT NULL,
  bedtime_at datetime,
  wake_at datetime,
  duration_min integer NOT NULL,
  quality integer,
  source varchar(16) NOT NULL DEFAULT 'manual',
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX sleep_entries_day_unique ON sleep_entries (user_id, wake_date);
--> statement-breakpoint
CREATE TABLE daily_checkins (
  user_id integer NOT NULL,
  day date NOT NULL,
  mood integer,
  energy integer,
  recovery integer,
  pain integer,
  note text,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT daily_checkins_pkey PRIMARY KEY (user_id, day),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE daily_metrics (
  user_id integer NOT NULL,
  day date NOT NULL,
  resting_hr integer,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT daily_metrics_pkey PRIMARY KEY (user_id, day),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE body_measurements (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  measured_on date NOT NULL,
  site varchar(12) NOT NULL,
  value_cm decimal(5,1) NOT NULL,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX body_measurements_site_idx ON body_measurements (user_id, site, measured_on);
--> statement-breakpoint
CREATE UNIQUE INDEX body_measurements_day_unique ON body_measurements (user_id, measured_on, site);
--> statement-breakpoint
CREATE TABLE body_compositions (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  measured_on date NOT NULL,
  body_fat_pct decimal(4,1),
  muscle_pct decimal(4,1),
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX body_compositions_day_unique ON body_compositions (user_id, measured_on);
--> statement-breakpoint
CREATE TABLE progress_photos (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  taken_on date NOT NULL,
  pose varchar(8) NOT NULL,
  storage_key varchar(255) NOT NULL,
  mime varchar(32) NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  size_bytes integer NOT NULL,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX progress_photos_day_idx ON progress_photos (user_id, taken_on);
--> statement-breakpoint
CREATE UNIQUE INDEX progress_photos_storage_unique ON progress_photos (storage_key);
