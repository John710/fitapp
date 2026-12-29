CREATE TABLE family_groups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  owner_id INTEGER NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_groups_owner_fk FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE family_members (
  group_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'member',
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_members_pkey PRIMARY KEY (group_id,user_id),
  CONSTRAINT family_members_group_fk FOREIGN KEY (group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  CONSTRAINT family_members_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX family_members_user_idx ON family_members (user_id);
--> statement-breakpoint
CREATE TABLE family_invites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INTEGER NOT NULL,
  code VARCHAR(64) NOT NULL,
  created_by INTEGER,
  expires_at DATETIME NOT NULL,
  used_by INTEGER,
  used_at DATETIME,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_invites_group_fk FOREIGN KEY (group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  CONSTRAINT family_invites_creator_fk FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT family_invites_used_fk FOREIGN KEY (used_by) REFERENCES users(id) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX family_invites_code_unique ON family_invites (code);
--> statement-breakpoint
CREATE TABLE family_goals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INTEGER NOT NULL,
  title VARCHAR(160) NOT NULL,
  metric VARCHAR(24) NOT NULL,
  target_value DECIMAL(12,2) NOT NULL,
  starts_on DATE NOT NULL,
  ends_on DATE NOT NULL,
  created_by INTEGER,
  archived_at DATETIME,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_goals_group_fk FOREIGN KEY (group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  CONSTRAINT family_goals_creator_fk FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE INDEX family_goals_group_idx ON family_goals (group_id);
--> statement-breakpoint
CREATE TABLE family_member_shares (
  group_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  share_weight BOOLEAN NOT NULL DEFAULT FALSE,
  share_workouts BOOLEAN NOT NULL DEFAULT FALSE,
  share_nutrition BOOLEAN NOT NULL DEFAULT FALSE,
  share_water BOOLEAN NOT NULL DEFAULT FALSE,
  share_steps BOOLEAN NOT NULL DEFAULT FALSE,
  share_habits BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT family_member_shares_pkey PRIMARY KEY (group_id,user_id),
  CONSTRAINT family_member_shares_group_fk FOREIGN KEY (group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  CONSTRAINT family_member_shares_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
