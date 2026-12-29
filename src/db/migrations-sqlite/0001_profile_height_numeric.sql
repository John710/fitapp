CREATE TABLE `user_profiles_new` (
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
	CONSTRAINT "user_profiles_height_check" CHECK(height_cm IS NULL OR CAST(height_cm AS REAL) BETWEEN 80 AND 250)
);
--> statement-breakpoint
INSERT INTO `user_profiles_new` (
	`user_id`, `sex`, `birth_date`, `height_cm`, `activity_level`, `timezone`,
	`onboarding_completed_at`, `created_at`, `updated_at`
)
SELECT `user_id`, `sex`, `birth_date`, `height_cm`, `activity_level`, `timezone`,
	`onboarding_completed_at`, `created_at`, `updated_at`
FROM `user_profiles`;
--> statement-breakpoint
DROP TABLE `user_profiles`;
--> statement-breakpoint
ALTER TABLE `user_profiles_new` RENAME TO `user_profiles`;
