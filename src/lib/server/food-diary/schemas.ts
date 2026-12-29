import { z } from "zod";
import { isDiaryDate, maxEntryNutrient, maxPortionGrams, mealSlots } from "@/lib/food-diary";
import { catalogId, quantity, servings } from "@/lib/server/food-catalog/schemas";

const nutrient = z.number().min(0).max(maxEntryNutrient).multipleOf(0.01);
export const diaryDate = z.string().refine(isDiaryDate);
const entry = z.strictObject({
  logged_on: diaryDate,
  meal_slot: z.enum(mealSlots),
  name: z.string().trim().min(1).max(255),
  quantity_g: z.number().min(0.01).max(maxPortionGrams).multipleOf(0.01).nullable(),
  kcal: nutrient,
  protein_g: nutrient,
  carbs_g: nutrient,
  fat_g: nutrient,
});
export type EntryInput = z.infer<typeof entry>;
const quickEntry = entry.extend({
  logged_on: diaryDate.optional(),
  quantity_g: entry.shape.quantity_g.optional(),
  request_id: z.uuid().optional(),
  source: z.enum(["quick", "ai"]).optional(),
});
const catalogPortion = z.discriminatedUnion("source", [
  z.strictObject({ source: z.literal("product"), quantity_g: quantity, product_id: catalogId }),
  z.strictObject({ source: z.literal("recipe"), servings, recipe_id: catalogId }),
]);
const catalogFields = {
  logged_on: diaryDate.optional(),
  meal_slot: z.enum(mealSlots),
  request_id: z.uuid().optional(),
};
export const createEntry = z.union([
  quickEntry,
  ...catalogPortion.options.map((option) => option.extend(catalogFields)),
]);
export const updateEntry = z.union([
  entry.partial().refine((value) => Object.keys(value).length > 0),
  z.strictObject({
    source: z.literal("product"),
    quantity_g: quantity,
    logged_on: diaryDate.optional(),
    meal_slot: z.enum(mealSlots).optional(),
  }),
  z.strictObject({
    source: z.literal("recipe"),
    servings,
    logged_on: diaryDate.optional(),
    meal_slot: z.enum(mealSlots).optional(),
  }),
]);
