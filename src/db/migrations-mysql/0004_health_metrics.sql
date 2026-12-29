ALTER TABLE `daily_metrics` ADD COLUMN `steps` INTEGER;
--> statement-breakpoint
ALTER TABLE `daily_metrics` ADD COLUMN `steps_source` VARCHAR(32);
--> statement-breakpoint
ALTER TABLE `daily_metrics` ADD COLUMN `active_kcal` DECIMAL(10,2);
--> statement-breakpoint
ALTER TABLE `daily_metrics` ADD COLUMN `total_kcal` DECIMAL(10,2);
--> statement-breakpoint
ALTER TABLE `daily_metrics` ADD COLUMN `resting_hr_source` VARCHAR(32);
--> statement-breakpoint
ALTER TABLE `daily_metrics` ADD COLUMN `stress_avg` DECIMAL(5,2);
--> statement-breakpoint
ALTER TABLE `daily_metrics` ADD COLUMN `spo2_avg` DECIMAL(5,2);
--> statement-breakpoint
UPDATE daily_metrics SET resting_hr_source = 'manual' WHERE resting_hr IS NOT NULL;
