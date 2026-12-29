CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`language` varchar(10) NOT NULL DEFAULT 'ru',
	`name` text NOT NULL DEFAULT (''),
	`email` varchar(191) NOT NULL DEFAULT '',
	`email_verified` boolean NOT NULL DEFAULT false,
	`image` text,
	`username` varchar(64),
	`display_username` text,
	`two_factor_enabled` boolean DEFAULT false,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`vapid_public_key` text,
	`vapid_private_key` text,
	`vapid_subject` varchar(255),
	`shoutrrr_url` text,
	`notification_prefs` text,
	`avatar` mediumtext,
	`bootstrap_key` varchar(64),
	`role` varchar(10) NOT NULL DEFAULT 'user',
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`),
	CONSTRAINT `users_username_unique` UNIQUE(`username`),
	CONSTRAINT `users_bootstrap_unique` UNIQUE(`bootstrap_key`)
);
--> statement-breakpoint
CREATE TABLE `session` (
	`id` int AUTO_INCREMENT NOT NULL,
	`expires_at` datetime NOT NULL,
	`token` varchar(255) NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`ip_address` text,
	`user_agent` text,
	`user_id` int NOT NULL,
	CONSTRAINT `session_id` PRIMARY KEY(`id`),
	CONSTRAINT `session_token_unique` UNIQUE(`token`),
	CONSTRAINT `session_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX `session_user_id_idx` ON `session` (`user_id`);
--> statement-breakpoint
CREATE TABLE `account` (
	`id` int AUTO_INCREMENT NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` int NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` datetime,
	`refresh_token_expires_at` datetime,
	`scope` text,
	`password` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `account_id` PRIMARY KEY(`id`),
	CONSTRAINT `account_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX `account_user_id_idx` ON `account` (`user_id`);
--> statement-breakpoint
CREATE TABLE `verification` (
	`id` int AUTO_INCREMENT NOT NULL,
	`identifier` varchar(255) NOT NULL,
	`value` text NOT NULL,
	`expires_at` datetime NOT NULL,
	`created_at` datetime DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `verification_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);
--> statement-breakpoint
CREATE TABLE `two_factor` (
	`id` int AUTO_INCREMENT NOT NULL,
	`secret` varchar(255) NOT NULL,
	`backup_codes` text NOT NULL,
	`user_id` int NOT NULL,
	`verified` boolean DEFAULT true,
	`failed_verification_count` int DEFAULT 0,
	`locked_until` datetime,
	CONSTRAINT `two_factor_id` PRIMARY KEY(`id`),
	CONSTRAINT `two_factor_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX `two_factor_secret_idx` ON `two_factor` (`secret`);
--> statement-breakpoint
CREATE INDEX `two_factor_user_id_idx` ON `two_factor` (`user_id`);
--> statement-breakpoint
CREATE TABLE `api_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`name` varchar(100) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`last4` varchar(4),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`last_used_at` datetime,
	CONSTRAINT `api_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `api_tokens_token_hash_key` UNIQUE(`token_hash`),
	CONSTRAINT `api_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX `api_tokens_user_id_idx` ON `api_tokens` (`user_id`);
--> statement-breakpoint
CREATE TABLE `invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`role` varchar(16) NOT NULL DEFAULT 'user',
	`created_by` int,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`expires_at` datetime,
	`used_at` datetime,
	`used_by` int,
	`reservation_token` varchar(64),
	`reserved_until` datetime,
	CONSTRAINT `invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `invites_code_key` UNIQUE(`code`),
	CONSTRAINT `invites_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action,
	CONSTRAINT `invites_used_by_fkey` FOREIGN KEY (`used_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX `invites_code_idx` ON `invites` (`code`);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`type` varchar(50) NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`data` json DEFAULT ('{}'),
	`is_read` boolean NOT NULL DEFAULT false,
	`active_dedupe_key` varchar(191),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`user_id` int,
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`),
	CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action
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
	`id` int AUTO_INCREMENT NOT NULL,
	`endpoint` varchar(768) NOT NULL,
	`p256Dh` text NOT NULL,
	`auth` text NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`user_id` int NOT NULL,
	CONSTRAINT `push_subscriptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `push_subscriptions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `push_subscriptions_endpoint_unique_index` ON `push_subscriptions` (`endpoint`);
--> statement-breakpoint
CREATE INDEX `push_subscriptions_user_id_idx` ON `push_subscriptions` (`user_id`);
--> statement-breakpoint
CREATE TABLE `notification_state` (
	`id` int AUTO_INCREMENT NOT NULL,
	`state_key` varchar(191) NOT NULL,
	`value_json` text NOT NULL,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `notification_state_id` PRIMARY KEY(`id`),
	CONSTRAINT `notification_state_key_unique` UNIQUE(`state_key`)
);
--> statement-breakpoint
CREATE TABLE `user_profiles` (
	`user_id` int NOT NULL,
	`sex` varchar(12) NOT NULL DEFAULT 'unspecified',
	`birth_date` date,
	`height_cm` decimal(5,1),
	`activity_level` varchar(16) NOT NULL DEFAULT 'moderate',
	`timezone` varchar(64) NOT NULL DEFAULT 'UTC',
	`onboarding_completed_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `user_profiles_user_id` PRIMARY KEY(`user_id`),
	CONSTRAINT `user_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `user_profiles_sex_check` CHECK(sex IN ('female', 'male', 'unspecified')),
	CONSTRAINT `user_profiles_activity_level_check` CHECK(activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')),
	CONSTRAINT `user_profiles_height_check` CHECK(height_cm IS NULL OR (height_cm >= 80 AND height_cm <= 250))
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`brand` varchar(255),
	`barcode` varchar(64),
	`source` varchar(12) NOT NULL DEFAULT 'custom',
	`unit_kind` varchar(8) NOT NULL DEFAULT 'g',
	`kcal` decimal(8,2) NOT NULL,
	`protein_g` decimal(8,2) NOT NULL DEFAULT '0',
	`carbs_g` decimal(8,2) NOT NULL DEFAULT '0',
	`fat_g` decimal(8,2) NOT NULL DEFAULT '0',
	`fiber_g` decimal(8,2),
	`sugar_g` decimal(8,2),
	`saturated_fat_g` decimal(8,2),
	`salt_g` decimal(8,2),
	`serving_name` varchar(100),
	`serving_grams` decimal(9,2),
	`is_favorite` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `products_id` PRIMARY KEY(`id`),
	CONSTRAINT `products_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `products_source_check` CHECK(source IN ('custom', 'off')),
	CONSTRAINT `products_unit_kind_check` CHECK(unit_kind IN ('g', 'ml')),
	CONSTRAINT `products_kcal_check` CHECK(kcal >= 0),
	CONSTRAINT `products_macros_check` CHECK(protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0),
	CONSTRAINT `products_serving_grams_check` CHECK(serving_grams IS NULL OR serving_grams > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_user_id_barcode_unique` ON `products` (`user_id`,`barcode`);
--> statement-breakpoint
CREATE INDEX `products_user_id_is_favorite_idx` ON `products` (`user_id`,`is_favorite`);
--> statement-breakpoint
CREATE TABLE `recipes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`servings` decimal(6,2) NOT NULL DEFAULT '1',
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `recipes_id` PRIMARY KEY(`id`),
	CONSTRAINT `recipes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `recipes_servings_check` CHECK(servings > 0)
);
--> statement-breakpoint
CREATE INDEX `recipes_user_id_idx` ON `recipes` (`user_id`);
--> statement-breakpoint
CREATE TABLE `recipe_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`recipe_id` int NOT NULL,
	`product_id` int NOT NULL,
	`quantity_g` decimal(9,2) NOT NULL,
	`position` smallint NOT NULL DEFAULT 0,
	CONSTRAINT `recipe_items_id` PRIMARY KEY(`id`),
	CONSTRAINT `recipe_items_recipe_id_fkey` FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `recipe_items_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE restrict ON UPDATE no action,
	CONSTRAINT `recipe_items_quantity_g_check` CHECK(quantity_g > 0)
);
--> statement-breakpoint
CREATE INDEX `recipe_items_recipe_id_idx` ON `recipe_items` (`recipe_id`);
--> statement-breakpoint
CREATE INDEX `recipe_items_product_id_idx` ON `recipe_items` (`product_id`);
--> statement-breakpoint
CREATE TABLE `off_products_cache` (
	`barcode` varchar(64) NOT NULL,
	`found` boolean NOT NULL DEFAULT false,
	`payload` text,
	`fetched_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`expires_at` datetime NOT NULL,
	CONSTRAINT `off_products_cache_barcode` PRIMARY KEY(`barcode`)
);
--> statement-breakpoint
CREATE INDEX `off_products_cache_expires_at_idx` ON `off_products_cache` (`expires_at`);
--> statement-breakpoint
CREATE TABLE `off_search_cache` (
	`query_key` varchar(64) NOT NULL,
	`payload` text NOT NULL,
	`fetched_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`expires_at` datetime NOT NULL,
	CONSTRAINT `off_search_cache_query_key` PRIMARY KEY(`query_key`)
);
--> statement-breakpoint
CREATE INDEX `off_search_cache_expires_at_idx` ON `off_search_cache` (`expires_at`);
--> statement-breakpoint
CREATE TABLE `food_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`logged_on` date NOT NULL,
	`meal_slot` varchar(12) NOT NULL,
	`name` varchar(255) NOT NULL,
	`product_id` int,
	`recipe_id` int,
	`quantity_g` decimal(9,2),
	`servings` decimal(6,2),
	`kcal` decimal(8,2) NOT NULL,
	`protein_g` decimal(8,2) NOT NULL DEFAULT '0',
	`carbs_g` decimal(8,2) NOT NULL DEFAULT '0',
	`fat_g` decimal(8,2) NOT NULL DEFAULT '0',
	`fiber_g` decimal(8,2),
	`sugar_g` decimal(8,2),
	`saturated_fat_g` decimal(8,2),
	`salt_g` decimal(8,2),
	`source` varchar(12) NOT NULL DEFAULT 'quick',
	`note` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `food_entries_id` PRIMARY KEY(`id`),
	CONSTRAINT `food_entries_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `food_entries_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE set null ON UPDATE no action,
	CONSTRAINT `food_entries_recipe_id_fkey` FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON DELETE set null ON UPDATE no action,
	CONSTRAINT `food_entries_meal_slot_check` CHECK(meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
	CONSTRAINT `food_entries_source_check` CHECK(source IN ('product', 'recipe', 'quick', 'ai')),
	CONSTRAINT `food_entries_quantity_check` CHECK(quantity_g IS NOT NULL OR servings IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX `food_entries_user_id_logged_on_idx` ON `food_entries` (`user_id`,`logged_on`);
--> statement-breakpoint
CREATE INDEX `food_entries_user_id_product_id_idx` ON `food_entries` (`user_id`,`product_id`);
--> statement-breakpoint
CREATE INDEX `food_entries_user_id_created_at_idx` ON `food_entries` (`user_id`,`created_at`);
--> statement-breakpoint
CREATE TABLE `nutrition_targets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`effective_from` date NOT NULL,
	`kcal` decimal(8,1) NOT NULL,
	`protein_g` decimal(8,1) NOT NULL DEFAULT '0',
	`carbs_g` decimal(8,1) NOT NULL DEFAULT '0',
	`fat_g` decimal(8,1) NOT NULL DEFAULT '0',
	`fiber_g` decimal(8,1),
	`source` varchar(12) NOT NULL DEFAULT 'manual',
	`calc_inputs` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `nutrition_targets_id` PRIMARY KEY(`id`),
	CONSTRAINT `nutrition_targets_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `nutrition_targets_kcal_check` CHECK(kcal > 0),
	CONSTRAINT `nutrition_targets_macros_check` CHECK(protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0),
	CONSTRAINT `nutrition_targets_source_check` CHECK(source IN ('manual', 'calculated'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `nutrition_targets_user_id_effective_from_unique` ON `nutrition_targets` (`user_id`,`effective_from`);
--> statement-breakpoint
CREATE TABLE `day_flags` (
	`user_id` int NOT NULL,
	`day` date NOT NULL,
	`is_soft` boolean NOT NULL DEFAULT false,
	`is_planned_break` boolean NOT NULL DEFAULT false,
	`label` varchar(120),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `day_flags_pkey` PRIMARY KEY(`user_id`,`day`),
	CONSTRAINT `day_flags_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE TABLE `meal_marks` (
	`user_id` int NOT NULL,
	`day` date NOT NULL,
	`meal_slot` varchar(12) NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `meal_marks_pkey` PRIMARY KEY(`user_id`,`day`,`meal_slot`),
	CONSTRAINT `meal_marks_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `meal_marks_meal_slot_check` CHECK(meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack'))
);
--> statement-breakpoint
CREATE TABLE `weight_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`measured_on` date NOT NULL,
	`weight_kg` decimal(6,2) NOT NULL,
	`note` text,
	`source` varchar(16) NOT NULL DEFAULT 'manual',
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `weight_entries_id` PRIMARY KEY(`id`),
	CONSTRAINT `weight_entries_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `weight_entries_weight_kg_check` CHECK(weight_kg >= 20 AND weight_kg <= 500),
	CONSTRAINT `weight_entries_source_check` CHECK(source IN ('manual', 'bot', 'api', 'health'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weight_entries_user_id_measured_on_unique` ON `weight_entries` (`user_id`,`measured_on`);
--> statement-breakpoint
CREATE TABLE `goals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`type` varchar(16) NOT NULL,
	`metric` varchar(32) NOT NULL,
	`title` varchar(160) NOT NULL,
	`target_value` decimal(12,2) NOT NULL,
	`start_value` decimal(12,2),
	`start_date` date NOT NULL,
	`target_date` date,
	`status` varchar(12) NOT NULL DEFAULT 'active',
	`achieved_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `goals_id` PRIMARY KEY(`id`),
	CONSTRAINT `goals_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `goals_type_check` CHECK(type IN ('weight', 'activity', 'strength')),
	CONSTRAINT `goals_status_check` CHECK(status IN ('active', 'achieved', 'archived'))
);
--> statement-breakpoint
CREATE INDEX `goals_user_id_type_status_idx` ON `goals` (`user_id`,`type`,`status`);
