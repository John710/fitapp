/* FitApp - nutrition: products, recipes, OFF cache, food diary, targets, soft days (SQLite). The three dialect copies are shape-identical conversions of each other. */

import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { users } from "./auth.ts";

export const products = sqliteTable(
  "products",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer("user_id").notNull(),
    name: text().notNull(),
    brand: text(),
    barcode: text(),
    source: text().default("custom").notNull(),
    unitKind: text("unit_kind").default("g").notNull(),
    kcal: text().notNull(),
    proteinG: text("protein_g").default("0").notNull(),
    carbsG: text("carbs_g").default("0").notNull(),
    fatG: text("fat_g").default("0").notNull(),
    fiberG: text("fiber_g"),
    sugarG: text("sugar_g"),
    saturatedFatG: text("saturated_fat_g"),
    saltG: text("salt_g"),
    servingName: text("serving_name"),
    servingGrams: text("serving_grams"),
    isFavorite: integer("is_favorite", { mode: "boolean" }).default(false).notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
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

export const recipes = sqliteTable(
  "recipes",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer("user_id").notNull(),
    name: text().notNull(),
    description: text(),
    servings: text().default("1").notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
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

export const recipeItems = sqliteTable(
  "recipe_items",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    recipeId: integer("recipe_id").notNull(),
    productId: integer("product_id").notNull(),
    quantityG: text("quantity_g").notNull(),
    position: integer().default(0).notNull(),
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
export const offProductsCache = sqliteTable(
  "off_products_cache",
  {
    barcode: text().primaryKey(),
    found: integer("found", { mode: "boolean" }).default(false).notNull(),
    payload: text(),
    fetchedAt: text("fetched_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [index("off_products_cache_expires_at_idx").on(table.expiresAt)],
);

/** External, non-personal cache of normalized Open Food Facts search pages. */
export const offSearchCache = sqliteTable(
  "off_search_cache",
  {
    queryKey: text("query_key").primaryKey(),
    payload: text().notNull(),
    fetchedAt: text("fetched_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [index("off_search_cache_expires_at_idx").on(table.expiresAt)],
);

export const foodEntries = sqliteTable(
  "food_entries",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer("user_id").notNull(),
    loggedOn: text("logged_on").notNull(),
    clientRequestId: text("client_request_id"),
    mealSlot: text("meal_slot").notNull(),
    name: text().notNull(),
    productId: integer("product_id"),
    recipeId: integer("recipe_id"),
    quantityG: text("quantity_g"),
    servings: text("servings"),
    kcal: text().notNull(),
    proteinG: text("protein_g").default("0").notNull(),
    carbsG: text("carbs_g").default("0").notNull(),
    fatG: text("fat_g").default("0").notNull(),
    fiberG: text("fiber_g"),
    sugarG: text("sugar_g"),
    saturatedFatG: text("saturated_fat_g"),
    saltG: text("salt_g"),
    source: text().default("quick").notNull(),
    note: text(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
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

export const nutritionTargets = sqliteTable(
  "nutrition_targets",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer("user_id").notNull(),
    effectiveFrom: text("effective_from").notNull(),
    kcal: text().notNull(),
    proteinG: text("protein_g").default("0").notNull(),
    carbsG: text("carbs_g").default("0").notNull(),
    fatG: text("fat_g").default("0").notNull(),
    fiberG: text("fiber_g"),
    source: text().default("manual").notNull(),
    calcInputs: text("calc_inputs"),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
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

export const dayFlags = sqliteTable(
  "day_flags",
  {
    userId: integer("user_id").notNull(),
    day: text().notNull(),
    isSoft: integer("is_soft", { mode: "boolean" }).default(false).notNull(),
    isPlannedBreak: integer("is_planned_break", { mode: "boolean" }).default(false).notNull(),
    label: text(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
    updatedAt: text("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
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

export const mealMarks = sqliteTable(
  "meal_marks",
  {
    userId: integer("user_id").notNull(),
    day: text().notNull(),
    mealSlot: text("meal_slot").notNull(),
    createdAt: text("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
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
