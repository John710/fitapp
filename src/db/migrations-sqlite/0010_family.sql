CREATE TABLE family_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  owner_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_groups_owner_fk FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE family_members (
  group_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_members_pkey PRIMARY KEY (group_id,user_id),
  CONSTRAINT family_members_group_fk FOREIGN KEY (group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  CONSTRAINT family_members_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX family_members_user_idx ON family_members (user_id);
--> statement-breakpoint
CREATE TABLE family_invites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL,
  code TEXT NOT NULL,
  created_by INTEGER,
  expires_at TEXT NOT NULL,
  used_by INTEGER,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_invites_group_fk FOREIGN KEY (group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  CONSTRAINT family_invites_creator_fk FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT family_invites_used_fk FOREIGN KEY (used_by) REFERENCES users(id) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX family_invites_code_unique ON family_invites (code);
--> statement-breakpoint
CREATE TABLE family_goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  metric TEXT NOT NULL,
  target_value TEXT NOT NULL,
  starts_on TEXT NOT NULL,
  ends_on TEXT NOT NULL,
  created_by INTEGER,
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_goals_group_fk FOREIGN KEY (group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  CONSTRAINT family_goals_creator_fk FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE INDEX family_goals_group_idx ON family_goals (group_id);
--> statement-breakpoint
CREATE TABLE family_member_shares (
  group_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  share_weight INTEGER NOT NULL DEFAULT 0,
  share_workouts INTEGER NOT NULL DEFAULT 0,
  share_nutrition INTEGER NOT NULL DEFAULT 0,
  share_water INTEGER NOT NULL DEFAULT 0,
  share_steps INTEGER NOT NULL DEFAULT 0,
  share_habits INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_member_shares_pkey PRIMARY KEY (group_id,user_id),
  CONSTRAINT family_member_shares_group_fk FOREIGN KEY (group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  CONSTRAINT family_member_shares_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
