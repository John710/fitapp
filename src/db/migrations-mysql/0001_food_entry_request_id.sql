ALTER TABLE food_entries
  ADD COLUMN client_request_id varchar(36),
  ADD UNIQUE INDEX food_entries_user_request_id_unique (user_id, client_request_id);
