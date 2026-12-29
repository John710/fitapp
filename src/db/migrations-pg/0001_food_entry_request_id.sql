ALTER TABLE food_entries ADD COLUMN client_request_id varchar(36);
--> statement-breakpoint
CREATE UNIQUE INDEX food_entries_user_request_id_unique ON food_entries (user_id, client_request_id);
