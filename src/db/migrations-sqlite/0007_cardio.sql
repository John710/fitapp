CREATE TABLE activity_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  performed_on TEXT NOT NULL,
  kind TEXT NOT NULL,
  started_at TEXT,
  duration_min INTEGER NOT NULL,
  distance_km TEXT,
  avg_hr INTEGER,
  calories INTEGER,
  route_polyline TEXT,
  note TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  external_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT activity_entries_user_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT activity_entries_duration_check CHECK (duration_min > 0),
  CONSTRAINT activity_entries_kind_check CHECK (kind IN ('run','walk','cycle','swim','strength','other'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX activity_entries_external_unique ON activity_entries (user_id,source,external_id);
--> statement-breakpoint
CREATE INDEX activity_entries_user_day_idx ON activity_entries (user_id,performed_on);
