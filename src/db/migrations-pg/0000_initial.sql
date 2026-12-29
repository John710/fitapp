CREATE TABLE IF NOT EXISTS "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"language" varchar(10) DEFAULT 'ru' NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"email" varchar(191) DEFAULT '' NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"username" varchar(64),
	"display_username" text,
	"two_factor_enabled" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"vapid_public_key" text,
	"vapid_private_key" text,
	"vapid_subject" varchar(255),
	"shoutrrr_url" text,
	"notification_prefs" text,
	"avatar" text,
	"bootstrap_key" text,
	"role" varchar(10) DEFAULT 'user' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");
--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_unique" ON "users" USING btree ("username");
--> statement-breakpoint
CREATE UNIQUE INDEX "users_bootstrap_unique" ON "users" USING btree ("bootstrap_key");
--> statement-breakpoint
CREATE TABLE "session" (
	"id" serial PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" integer NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token"),
	CONSTRAINT "session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE "account" (
	"id" serial PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" integer NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "account_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" serial PRIMARY KEY NOT NULL,
	"identifier" varchar(255) NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");
--> statement-breakpoint
CREATE TABLE "two_factor" (
	"id" serial PRIMARY KEY NOT NULL,
	"secret" text NOT NULL,
	"backup_codes" text NOT NULL,
	"user_id" integer NOT NULL,
	"verified" boolean DEFAULT true,
	"failed_verification_count" integer DEFAULT 0,
	"locked_until" timestamp,
	CONSTRAINT "two_factor_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX "two_factor_secret_idx" ON "two_factor" USING btree ("secret");
--> statement-breakpoint
CREATE INDEX "two_factor_user_id_idx" ON "two_factor" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE "api_tokens" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" varchar(100) NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"last4" varchar(4),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_used_at" timestamp,
	CONSTRAINT "api_tokens_token_hash_key" UNIQUE("token_hash"),
	CONSTRAINT "api_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX "api_tokens_user_id_idx" ON "api_tokens" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE "invites" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(64) NOT NULL,
	"role" varchar(16) DEFAULT 'user' NOT NULL,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp,
	"used_at" timestamp,
	"used_by" integer,
	"reservation_token" text,
	"reserved_until" timestamp,
	CONSTRAINT "invites_code_key" UNIQUE("code"),
	CONSTRAINT "invites_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE set null ON UPDATE no action,
	CONSTRAINT "invites_used_by_fkey" FOREIGN KEY ("used_by") REFERENCES "users"("id") ON DELETE set null ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX "invites_code_idx" ON "invites" USING btree ("code");
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" varchar(50) NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb,
	"is_read" boolean DEFAULT false NOT NULL,
	"active_dedupe_key" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"user_id" integer,
	CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX "notifications_created_at_idx" ON "notifications" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX "notifications_is_read_idx" ON "notifications" USING btree ("is_read");
--> statement-breakpoint
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX "notifications_user_id_idx" ON "notifications" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "notifications_user_id_is_read_idx" ON "notifications" USING btree ("user_id","is_read");
--> statement-breakpoint
CREATE INDEX "notifications_user_id_type_created_at_idx" ON "notifications" USING btree ("user_id","type","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "notification_active_dedupe_unique" ON "notifications" USING btree ("user_id","active_dedupe_key");
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"endpoint" text NOT NULL,
	"p256Dh" text NOT NULL,
	"auth" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"user_id" integer NOT NULL,
	CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX "push_subscriptions_endpoint_unique_index" ON "push_subscriptions" USING btree ("endpoint");
--> statement-breakpoint
CREATE INDEX "push_subscriptions_user_id_idx" ON "push_subscriptions" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE "notification_state" (
	"id" serial PRIMARY KEY NOT NULL,
	"state_key" varchar(191) NOT NULL,
	"value_json" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "notification_state_key_unique" ON "notification_state" USING btree ("state_key");
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"sex" varchar(12) DEFAULT 'unspecified' NOT NULL,
	"birth_date" date,
	"height_cm" numeric(5, 1),
	"activity_level" varchar(16) DEFAULT 'moderate' NOT NULL,
	"timezone" varchar(64) DEFAULT 'UTC' NOT NULL,
	"onboarding_completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "user_profiles_sex_check" CHECK (sex IN ('female', 'male', 'unspecified')),
	CONSTRAINT "user_profiles_activity_level_check" CHECK (activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')),
	CONSTRAINT "user_profiles_height_check" CHECK (height_cm IS NULL OR (height_cm >= 80 AND height_cm <= 250))
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"brand" varchar(255),
	"barcode" varchar(64),
	"source" varchar(12) DEFAULT 'custom' NOT NULL,
	"unit_kind" varchar(8) DEFAULT 'g' NOT NULL,
	"kcal" numeric(8, 2) NOT NULL,
	"protein_g" numeric(8, 2) DEFAULT '0' NOT NULL,
	"carbs_g" numeric(8, 2) DEFAULT '0' NOT NULL,
	"fat_g" numeric(8, 2) DEFAULT '0' NOT NULL,
	"fiber_g" numeric(8, 2),
	"sugar_g" numeric(8, 2),
	"saturated_fat_g" numeric(8, 2),
	"salt_g" numeric(8, 2),
	"serving_name" varchar(100),
	"serving_grams" numeric(9, 2),
	"is_favorite" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "products_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "products_source_check" CHECK (source IN ('custom', 'off')),
	CONSTRAINT "products_unit_kind_check" CHECK (unit_kind IN ('g', 'ml')),
	CONSTRAINT "products_kcal_check" CHECK (kcal >= 0),
	CONSTRAINT "products_macros_check" CHECK (protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0),
	CONSTRAINT "products_serving_grams_check" CHECK (serving_grams IS NULL OR serving_grams > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "products_user_id_barcode_unique" ON "products" USING btree ("user_id","barcode");
--> statement-breakpoint
CREATE INDEX "products_user_id_is_favorite_idx" ON "products" USING btree ("user_id","is_favorite");
--> statement-breakpoint
CREATE TABLE "recipes" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text,
	"servings" numeric(6, 2) DEFAULT '1' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "recipes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "recipes_servings_check" CHECK (servings > 0)
);
--> statement-breakpoint
CREATE INDEX "recipes_user_id_idx" ON "recipes" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE "recipe_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"recipe_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"quantity_g" numeric(9, 2) NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "recipe_items_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "recipe_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE restrict ON UPDATE no action,
	CONSTRAINT "recipe_items_quantity_g_check" CHECK (quantity_g > 0)
);
--> statement-breakpoint
CREATE INDEX "recipe_items_recipe_id_idx" ON "recipe_items" USING btree ("recipe_id");
--> statement-breakpoint
CREATE INDEX "recipe_items_product_id_idx" ON "recipe_items" USING btree ("product_id");
--> statement-breakpoint
CREATE TABLE "off_products_cache" (
	"barcode" varchar(64) PRIMARY KEY NOT NULL,
	"found" boolean DEFAULT false NOT NULL,
	"payload" text,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE INDEX "off_products_cache_expires_at_idx" ON "off_products_cache" USING btree ("expires_at");
--> statement-breakpoint
CREATE TABLE "off_search_cache" (
	"query_key" varchar(64) PRIMARY KEY NOT NULL,
	"payload" text NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE INDEX "off_search_cache_expires_at_idx" ON "off_search_cache" USING btree ("expires_at");
--> statement-breakpoint
CREATE TABLE "food_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"logged_on" date NOT NULL,
	"meal_slot" varchar(12) NOT NULL,
	"name" varchar(255) NOT NULL,
	"product_id" integer,
	"recipe_id" integer,
	"quantity_g" numeric(9, 2),
	"servings" numeric(6, 2),
	"kcal" numeric(8, 2) NOT NULL,
	"protein_g" numeric(8, 2) DEFAULT '0' NOT NULL,
	"carbs_g" numeric(8, 2) DEFAULT '0' NOT NULL,
	"fat_g" numeric(8, 2) DEFAULT '0' NOT NULL,
	"fiber_g" numeric(8, 2),
	"sugar_g" numeric(8, 2),
	"saturated_fat_g" numeric(8, 2),
	"salt_g" numeric(8, 2),
	"source" varchar(12) DEFAULT 'quick' NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "food_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "food_entries_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE set null ON UPDATE no action,
	CONSTRAINT "food_entries_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE set null ON UPDATE no action,
	CONSTRAINT "food_entries_meal_slot_check" CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
	CONSTRAINT "food_entries_source_check" CHECK (source IN ('product', 'recipe', 'quick', 'ai')),
	CONSTRAINT "food_entries_quantity_check" CHECK (quantity_g IS NOT NULL OR servings IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX "food_entries_user_id_logged_on_idx" ON "food_entries" USING btree ("user_id","logged_on");
--> statement-breakpoint
CREATE INDEX "food_entries_user_id_product_id_idx" ON "food_entries" USING btree ("user_id","product_id");
--> statement-breakpoint
CREATE INDEX "food_entries_user_id_created_at_idx" ON "food_entries" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE TABLE "nutrition_targets" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"effective_from" date NOT NULL,
	"kcal" numeric(8, 1) NOT NULL,
	"protein_g" numeric(8, 1) DEFAULT '0' NOT NULL,
	"carbs_g" numeric(8, 1) DEFAULT '0' NOT NULL,
	"fat_g" numeric(8, 1) DEFAULT '0' NOT NULL,
	"fiber_g" numeric(8, 1),
	"source" varchar(12) DEFAULT 'manual' NOT NULL,
	"calc_inputs" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "nutrition_targets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "nutrition_targets_kcal_check" CHECK (kcal > 0),
	CONSTRAINT "nutrition_targets_macros_check" CHECK (protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0),
	CONSTRAINT "nutrition_targets_source_check" CHECK (source IN ('manual', 'calculated'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "nutrition_targets_user_id_effective_from_unique" ON "nutrition_targets" USING btree ("user_id","effective_from");
--> statement-breakpoint
CREATE TABLE "day_flags" (
	"user_id" integer NOT NULL,
	"day" date NOT NULL,
	"is_soft" boolean DEFAULT false NOT NULL,
	"is_planned_break" boolean DEFAULT false NOT NULL,
	"label" varchar(120),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "day_flags_pkey" PRIMARY KEY("user_id","day"),
	CONSTRAINT "day_flags_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE TABLE "meal_marks" (
	"user_id" integer NOT NULL,
	"day" date NOT NULL,
	"meal_slot" varchar(12) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "meal_marks_pkey" PRIMARY KEY("user_id","day","meal_slot"),
	CONSTRAINT "meal_marks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "meal_marks_meal_slot_check" CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack'))
);
--> statement-breakpoint
CREATE TABLE "weight_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"measured_on" date NOT NULL,
	"weight_kg" numeric(6, 2) NOT NULL,
	"note" text,
	"source" varchar(16) DEFAULT 'manual' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "weight_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "weight_entries_weight_kg_check" CHECK (weight_kg >= 20 AND weight_kg <= 500),
	CONSTRAINT "weight_entries_source_check" CHECK (source IN ('manual', 'bot', 'api', 'health'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "weight_entries_user_id_measured_on_unique" ON "weight_entries" USING btree ("user_id","measured_on");
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"type" varchar(16) NOT NULL,
	"metric" varchar(32) NOT NULL,
	"title" varchar(160) NOT NULL,
	"target_value" numeric(12, 2) NOT NULL,
	"start_value" numeric(12, 2),
	"start_date" date NOT NULL,
	"target_date" date,
	"status" varchar(12) DEFAULT 'active' NOT NULL,
	"achieved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "goals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "goals_type_check" CHECK (type IN ('weight', 'activity', 'strength')),
	CONSTRAINT "goals_status_check" CHECK (status IN ('active', 'achieved', 'archived'))
);
--> statement-breakpoint
CREATE INDEX "goals_user_id_type_status_idx" ON "goals" USING btree ("user_id","type","status");
