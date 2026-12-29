/* FitApp - nutrition: products, recipes, OFF cache, food diary, targets, soft days (MySQL). The three dialect copies are shape-identical conversions of each other. */

import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  datetime,
  decimal,
  foreignKey,
  index,
  int,
  mysqlTable,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth.ts";

export const products = mysqlTable(
  "products",
  {
    id: int().autoincrement().primaryKey(),
    userId: int("user_id").notNull(),
    name: varchar({ length: 255 }).notNull(),
    brand: varchar({ length: 255 }),
    barcode: varchar({ length: 64 }),
    source: varchar({ length: 12 }).default("custom").notNull(),
    unitKind: varchar("unit_kind", { length: 8 }).default("g").notNull(),
    kcal: decimal("kcal", { precision: 8, scale: 2 }).notNull(),
    proteinG: decimal("protein_g", { precision: 8, scale: 2 }).default("0").notNull(),
    carbsG: decimal("carbs_g", { precision: 8, scale: 2 }).default("0").notNull(),
    fatG: decimal("fat_g", { precision: 8, scale: 2 }).default("0").notNull(),
    fiberG: decimal("fiber_g", { precision: 8, scale: 2 }),
    sugarG: decimal("sugar_g", { precision: 8, scale: 2 }),
    saturatedFatG: decimal("saturated_fat_g", { precision: 8, scale: 2 }),
    saltG: decimal("salt_g", { precision: 8, scale: 2 }),
    servingName: varchar("serving_name", { length: 100 }),
    servingGrams: decimal("serving_grams", { precision: 9, scale: 2 }),
    isFavorite: boolean("is_favorite").default(false).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("products_user_id_barcode_unique").on(table.userId, table.barcode),
    index("products_user_id_is_favorite_idx").on(table.userId, table.isFavorite),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "products_user_id_fkey",
    }).onDelete("cascade"),
    check("products_source_check", sql`source IN ('custom', 'off')`),
    check("products_unit_kind_check", sql`unit_kind IN ('g', 'ml')`),
    check("products_kcal_check", sql`kcal >= 0`),
    check("products_macros_check", sql`protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0`),
    check("products_serving_grams_check", sql`serving_grams IS NULL OR serving_grams > 0`),
  ],
);

export const recipes = mysqlTable(
  "recipes",
  {
    id: int().autoincrement().primaryKey(),
    userId: int("user_id").notNull(),
    name: varchar({ length: 255 }).notNull(),
    description: text(),
    servings: decimal({ precision: 6, scale: 2 }).default("1").notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    index("recipes_user_id_idx").on(table.userId),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "recipes_user_id_fkey",
    }).onDelete("cascade"),
    check("recipes_servings_check", sql`servings > 0`),
  ],
);

export const recipeItems = mysqlTable(
  "recipe_items",
  {
    id: int().autoincrement().primaryKey(),
    recipeId: int("recipe_id").notNull(),
    productId: int("product_id").notNull(),
    quantityG: decimal("quantity_g", { precision: 9, scale: 2 }).notNull(),
    position: smallint().default(0).notNull(),
  },
  (table) => [
    index("recipe_items_recipe_id_idx").on(table.recipeId),
    index("recipe_items_product_id_idx").on(table.productId),
    foreignKey({
      columns: [table.recipeId],
      foreignColumns: [recipes.id],
      name: "recipe_items_recipe_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: "recipe_items_product_id_fkey",
    }).onDelete("restrict"),
    check("recipe_items_quantity_g_check", sql`quantity_g > 0`),
  ],
);

/** External, non-personal cache of normalized Open Food Facts products. */
export const offProductsCache = mysqlTable(
  "off_products_cache",
  {
    barcode: varchar({ length: 64 }).primaryKey(),
    found: boolean().default(false).notNull(),
    payload: text(),
    fetchedAt: datetime("fetched_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    expiresAt: datetime("expires_at", { mode: "string" }).notNull(),
  },
  (table) => [index("off_products_cache_expires_at_idx").on(table.expiresAt)],
);

/** External, non-personal cache of normalized Open Food Facts search pages. */
export const offSearchCache = mysqlTable(
  "off_search_cache",
  {
    queryKey: varchar("query_key", { length: 64 }).primaryKey(),
    payload: text().notNull(),
    fetchedAt: datetime("fetched_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    expiresAt: datetime("expires_at", { mode: "string" }).notNull(),
  },
  (table) => [index("off_search_cache_expires_at_idx").on(table.expiresAt)],
);

export const foodEntries = mysqlTable(
  "food_entries",
  {
    id: int().autoincrement().primaryKey(),
    userId: int("user_id").notNull(),
    loggedOn: date("logged_on", { mode: "string" }).notNull(),
    clientRequestId: varchar("client_request_id", { length: 36 }),
    mealSlot: varchar("meal_slot", { length: 12 }).notNull(),
    name: varchar({ length: 255 }).notNull(),
    productId: int("product_id"),
    recipeId: int("recipe_id"),
    quantityG: decimal("quantity_g", { precision: 9, scale: 2 }),
    servings: decimal({ precision: 6, scale: 2 }),
    kcal: decimal("kcal", { precision: 8, scale: 2 }).notNull(),
    proteinG: decimal("protein_g", { precision: 8, scale: 2 }).default("0").notNull(),
    carbsG: decimal("carbs_g", { precision: 8, scale: 2 }).default("0").notNull(),
    fatG: decimal("fat_g", { precision: 8, scale: 2 }).default("0").notNull(),
    fiberG: decimal("fiber_g", { precision: 8, scale: 2 }),
    sugarG: decimal("sugar_g", { precision: 8, scale: 2 }),
    saturatedFatG: decimal("saturated_fat_g", { precision: 8, scale: 2 }),
    saltG: decimal("salt_g", { precision: 8, scale: 2 }),
    source: varchar({ length: 12 }).default("quick").notNull(),
    note: text(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    index("food_entries_user_id_logged_on_idx").on(table.userId, table.loggedOn),
    uniqueIndex("food_entries_user_request_id_unique").on(table.userId, table.clientRequestId),
    index("food_entries_user_id_product_id_idx").on(table.userId, table.productId),
    index("food_entries_user_id_created_at_idx").on(table.userId, table.createdAt),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "food_entries_user_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.productId],
      foreignColumns: [products.id],
      name: "food_entries_product_id_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.recipeId],
      foreignColumns: [recipes.id],
      name: "food_entries_recipe_id_fkey",
    }).onDelete("set null"),
    check(
      "food_entries_meal_slot_check",
      sql`meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')`,
    ),
    check("food_entries_source_check", sql`source IN ('product', 'recipe', 'quick', 'ai')`),
    check("food_entries_quantity_check", sql`quantity_g IS NOT NULL OR servings IS NOT NULL`),
  ],
);

export const nutritionTargets = mysqlTable(
  "nutrition_targets",
  {
    id: int().autoincrement().primaryKey(),
    userId: int("user_id").notNull(),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    kcal: decimal("kcal", { precision: 8, scale: 1 }).notNull(),
    proteinG: decimal("protein_g", { precision: 8, scale: 1 }).default("0").notNull(),
    carbsG: decimal("carbs_g", { precision: 8, scale: 1 }).default("0").notNull(),
    fatG: decimal("fat_g", { precision: 8, scale: 1 }).default("0").notNull(),
    fiberG: decimal("fiber_g", { precision: 8, scale: 1 }),
    source: varchar({ length: 12 }).default("manual").notNull(),
    calcInputs: text("calc_inputs"),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    uniqueIndex("nutrition_targets_user_id_effective_from_unique").on(
      table.userId,
      table.effectiveFrom,
    ),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "nutrition_targets_user_id_fkey",
    }).onDelete("cascade"),
    check("nutrition_targets_kcal_check", sql`kcal > 0`),
    check("nutrition_targets_macros_check", sql`protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0`),
    check("nutrition_targets_source_check", sql`source IN ('manual', 'calculated')`),
  ],
);

export const dayFlags = mysqlTable(
  "day_flags",
  {
    userId: int("user_id").notNull(),
    day: date({ mode: "string" }).notNull(),
    isSoft: boolean("is_soft").default(false).notNull(),
    isPlannedBreak: boolean("is_planned_break").default(false).notNull(),
    label: varchar({ length: 120 }),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: datetime("updated_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.day], name: "day_flags_pkey" }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "day_flags_user_id_fkey",
    }).onDelete("cascade"),
  ],
);

export const mealMarks = mysqlTable(
  "meal_marks",
  {
    userId: int("user_id").notNull(),
    day: date({ mode: "string" }).notNull(),
    mealSlot: varchar("meal_slot", { length: 12 }).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).default(sql`CURRENT_TIMESTAMP`).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.day, table.mealSlot], name: "meal_marks_pkey" }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "meal_marks_user_id_fkey",
    }).onDelete("cascade"),
    check(
      "meal_marks_meal_slot_check",
      sql`meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')`,
    ),
  ],
);
