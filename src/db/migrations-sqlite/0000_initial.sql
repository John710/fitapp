CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`language` text DEFAULT 'ru' NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`username` text,
	`display_username` text,
	`two_factor_enabled` integer DEFAULT false,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`vapid_public_key` text,
	`vapid_private_key` text,
	`vapid_subject` text,
	`shoutrrr_url` text,
	`notification_prefs` text,
	`avatar` text,
	`bootstrap_key` text,
	`role` text DEFAULT 'user' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_bootstrap_unique` ON `users` (`bootstrap_key`);
--> statement-breakpoint
CREATE TABLE `session` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `session_user_id_idx` ON `session` (`user_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);
--> statement-breakpoint
CREATE TABLE `account` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` integer NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_user_id_idx` ON `account` (`user_id`);
--> statement-breakpoint
CREATE TABLE `verification` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);
--> statement-breakpoint
CREATE TABLE `two_factor` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`secret` text NOT NULL,
	`backup_codes` text NOT NULL,
	`user_id` integer NOT NULL,
	`verified` integer DEFAULT true,
	`failed_verification_count` integer DEFAULT 0,
	`locked_until` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `two_factor_secret_idx` ON `two_factor` (`secret`);
--> statement-breakpoint
CREATE INDEX `two_factor_user_id_idx` ON `two_factor` (`user_id`);
--> statement-breakpoint
CREATE TABLE `api_tokens` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`name` text NOT NULL,
	`token_hash` text NOT NULL,
	`last4` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`last_used_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT `api_tokens_token_hash_key` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE INDEX `api_tokens_user_id_idx` ON `api_tokens` (`user_id`);
--> statement-breakpoint
CREATE TABLE `invites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`role` text DEFAULT 'user' NOT NULL,
	`created_by` integer,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`expires_at` text,
	`used_at` text,
	`used_by` integer,
	`reservation_token` text,
	`reserved_until` text,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`used_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT `invites_code_key` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE INDEX `invites_code_idx` ON `invites` (`code`);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`data` text DEFAULT '{}',
	`is_read` integer DEFAULT false NOT NULL,
	`active_dedupe_key` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`user_id` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notifications_created_at_idx` ON `notifications` (`created_at`);
--> statement-breakpoint
CREATE INDEX `notifications_is_read_idx` ON `notifications` (`is_read`);
--> statement-breakpoint
CREATE INDEX `notifications_user_id_created_at_idx` ON `notifications` (`user_id`,`created_at`);
--> statement-breakpoint
CREATE INDEX `notifications_user_id_idx` ON `notifications` (`user_id`);
--> statement-breakpoint
CREATE INDEX `notifications_user_id_is_read_idx` ON `notifications` (`user_id`,`is_read`);
--> statement-breakpoint
CREATE INDEX `notifications_user_id_type_created_at_idx` ON `notifications` (`user_id`,`type`,`created_at`);
--> statement-breakpoint
CREATE UNIQUE INDEX `notification_active_dedupe_unique` ON `notifications` (`user_id`,`active_dedupe_key`);
--> statement-breakpoint
CREATE TABLE `push_subscriptions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`endpoint` text NOT NULL,
	`p256Dh` text NOT NULL,
	`auth` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`user_id` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `push_subscriptions_endpoint_unique_index` ON `push_subscriptions` (`endpoint`);
--> statement-breakpoint
CREATE INDEX `push_subscriptions_user_id_idx` ON `push_subscriptions` (`user_id`);
--> statement-breakpoint
CREATE TABLE `notification_state` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`state_key` text NOT NULL,
	`value_json` text NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notification_state_key_unique` ON `notification_state` (`state_key`);
--> statement-breakpoint
CREATE TABLE `user_profiles` (
	`user_id` integer PRIMARY KEY NOT NULL,
	`sex` text DEFAULT 'unspecified' NOT NULL,
	`birth_date` text,
	`height_cm` text,
	`activity_level` text DEFAULT 'moderate' NOT NULL,
	`timezone` text DEFAULT 'UTC' NOT NULL,
	`onboarding_completed_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "user_profiles_sex_check" CHECK(sex IN ('female', 'male', 'unspecified')),
	CONSTRAINT "user_profiles_activity_level_check" CHECK(activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')),
	CONSTRAINT "user_profiles_height_check" CHECK(height_cm IS NULL OR (height_cm >= 80 AND height_cm <= 250))
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`name` text NOT NULL,
	`brand` text,
	`barcode` text,
	`source` text DEFAULT 'custom' NOT NULL,
	`unit_kind` text DEFAULT 'g' NOT NULL,
	`kcal` text NOT NULL,
	`protein_g` text DEFAULT '0' NOT NULL,
	`carbs_g` text DEFAULT '0' NOT NULL,
	`fat_g` text DEFAULT '0' NOT NULL,
	`fiber_g` text,
	`sugar_g` text,
	`saturated_fat_g` text,
	`salt_g` text,
	`serving_name` text,
	`serving_grams` text,
	`is_favorite` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "products_source_check" CHECK(source IN ('custom', 'off')),
	CONSTRAINT "products_unit_kind_check" CHECK(unit_kind IN ('g', 'ml')),
	CONSTRAINT "products_kcal_check" CHECK(kcal >= 0),
	CONSTRAINT "products_macros_check" CHECK(protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0),
	CONSTRAINT "products_serving_grams_check" CHECK(serving_grams IS NULL OR serving_grams > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_user_id_barcode_unique` ON `products` (`user_id`,`barcode`);
--> statement-breakpoint
CREATE INDEX `products_user_id_is_favorite_idx` ON `products` (`user_id`,`is_favorite`);
--> statement-breakpoint
CREATE TABLE `recipes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`servings` text DEFAULT '1' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "recipes_servings_check" CHECK(servings > 0)
);
--> statement-breakpoint
CREATE INDEX `recipes_user_id_idx` ON `recipes` (`user_id`);
--> statement-breakpoint
CREATE TABLE `recipe_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`recipe_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`quantity_g` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "recipe_items_quantity_g_check" CHECK(quantity_g > 0)
);
--> statement-breakpoint
CREATE INDEX `recipe_items_recipe_id_idx` ON `recipe_items` (`recipe_id`);
--> statement-breakpoint
CREATE INDEX `recipe_items_product_id_idx` ON `recipe_items` (`product_id`);
--> statement-breakpoint
CREATE TABLE `off_products_cache` (
	`barcode` text PRIMARY KEY NOT NULL,
	`found` integer DEFAULT false NOT NULL,
	`payload` text,
	`fetched_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`expires_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `off_products_cache_expires_at_idx` ON `off_products_cache` (`expires_at`);
--> statement-breakpoint
CREATE TABLE `off_search_cache` (
	`query_key` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`fetched_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`expires_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `off_search_cache_expires_at_idx` ON `off_search_cache` (`expires_at`);
--> statement-breakpoint
CREATE TABLE `food_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`logged_on` text NOT NULL,
	`meal_slot` text NOT NULL,
	`name` text NOT NULL,
	`product_id` integer,
	`recipe_id` integer,
	`quantity_g` text,
	`servings` text,
	`kcal` text NOT NULL,
	`protein_g` text DEFAULT '0' NOT NULL,
	`carbs_g` text DEFAULT '0' NOT NULL,
	`fat_g` text DEFAULT '0' NOT NULL,
	`fiber_g` text,
	`sugar_g` text,
	`saturated_fat_g` text,
	`salt_g` text,
	`source` text DEFAULT 'quick' NOT NULL,
	`note` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "food_entries_meal_slot_check" CHECK(meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
	CONSTRAINT "food_entries_source_check" CHECK(source IN ('product', 'recipe', 'quick', 'ai')),
	CONSTRAINT "food_entries_quantity_check" CHECK(quantity_g IS NOT NULL OR servings IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX `food_entries_user_id_logged_on_idx` ON `food_entries` (`user_id`,`logged_on`);
--> statement-breakpoint
CREATE INDEX `food_entries_user_id_product_id_idx` ON `food_entries` (`user_id`,`product_id`);
--> statement-breakpoint
CREATE INDEX `food_entries_user_id_created_at_idx` ON `food_entries` (`user_id`,`created_at`);
--> statement-breakpoint
CREATE TABLE `nutrition_targets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`effective_from` text NOT NULL,
	`kcal` text NOT NULL,
	`protein_g` text DEFAULT '0' NOT NULL,
	`carbs_g` text DEFAULT '0' NOT NULL,
	`fat_g` text DEFAULT '0' NOT NULL,
	`fiber_g` text,
	`source` text DEFAULT 'manual' NOT NULL,
	`calc_inputs` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "nutrition_targets_kcal_check" CHECK(kcal > 0),
	CONSTRAINT "nutrition_targets_macros_check" CHECK(protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0),
	CONSTRAINT "nutrition_targets_source_check" CHECK(source IN ('manual', 'calculated'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `nutrition_targets_user_id_effective_from_unique` ON `nutrition_targets` (`user_id`,`effective_from`);
--> statement-breakpoint
CREATE TABLE `day_flags` (
	`user_id` integer NOT NULL,
	`day` text NOT NULL,
	`is_soft` integer DEFAULT false NOT NULL,
	`is_planned_break` integer DEFAULT false NOT NULL,
	`label` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	PRIMARY KEY(`user_id`, `day`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `meal_marks` (
	`user_id` integer NOT NULL,
	`day` text NOT NULL,
	`meal_slot` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	PRIMARY KEY(`user_id`, `day`, `meal_slot`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "meal_marks_meal_slot_check" CHECK(meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack'))
);
--> statement-breakpoint
CREATE TABLE `weight_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`measured_on` text NOT NULL,
	`weight_kg` text NOT NULL,
	`note` text,
	`source` text DEFAULT 'manual' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "weight_entries_weight_kg_check" CHECK(weight_kg >= 20 AND weight_kg <= 500),
	CONSTRAINT "weight_entries_source_check" CHECK(source IN ('manual', 'bot', 'api', 'health'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weight_entries_user_id_measured_on_unique` ON `weight_entries` (`user_id`,`measured_on`);
--> statement-breakpoint
CREATE TABLE `goals` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`type` text NOT NULL,
	`metric` text NOT NULL,
	`title` text NOT NULL,
	`target_value` text NOT NULL,
	`start_value` text,
	`start_date` text NOT NULL,
	`target_date` text,
	`status` text DEFAULT 'active' NOT NULL,
	`achieved_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "goals_type_check" CHECK(type IN ('weight', 'activity', 'strength')),
	CONSTRAINT "goals_status_check" CHECK(status IN ('active', 'achieved', 'archived'))
);
--> statement-breakpoint
CREATE INDEX `goals_user_id_type_status_idx` ON `goals` (`user_id`,`type`,`status`);
