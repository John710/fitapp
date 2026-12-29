ALTER TABLE daily_metrics ADD COLUMN steps INTEGER;
--> statement-breakpoint
ALTER TABLE daily_metrics ADD COLUMN steps_source TEXT;
--> statement-breakpoint
ALTER TABLE daily_metrics ADD COLUMN active_kcal TEXT;
--> statement-breakpoint
ALTER TABLE daily_metrics ADD COLUMN total_kcal TEXT;
--> statement-breakpoint
ALTER TABLE daily_metrics ADD COLUMN resting_hr_source TEXT;
--> statement-breakpoint
ALTER TABLE daily_metrics ADD COLUMN stress_avg TEXT;
--> statement-breakpoint
ALTER TABLE daily_metrics ADD COLUMN spo2_avg TEXT;
--> statement-breakpoint
UPDATE daily_metrics SET resting_hr_source = 'manual' WHERE resting_hr IS NOT NULL;
