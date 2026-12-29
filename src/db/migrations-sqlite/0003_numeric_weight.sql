CREATE TABLE weight_entries_new (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  user_id integer NOT NULL,
  measured_on text NOT NULL,
  weight_kg text NOT NULL,
  note text,
  source text DEFAULT 'manual' NOT NULL,
  created_at text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE cascade,
  CONSTRAINT weight_entries_weight_kg_check CHECK(CAST(weight_kg AS REAL) BETWEEN 20 AND 500),
  CONSTRAINT weight_entries_source_check CHECK(source IN ('manual', 'bot', 'api', 'health'))
);
--> statement-breakpoint
INSERT INTO weight_entries_new (id, user_id, measured_on, weight_kg, note, source, created_at, updated_at)
SELECT id, user_id, measured_on, weight_kg, note, source, created_at, updated_at FROM weight_entries;
--> statement-breakpoint
DROP TABLE weight_entries;
--> statement-breakpoint
ALTER TABLE weight_entries_new RENAME TO weight_entries;
--> statement-breakpoint
CREATE UNIQUE INDEX weight_entries_user_id_measured_on_unique ON weight_entries(user_id, measured_on);
