import { isDateOnly } from "./dates";
import type { NutritionTarget, TargetValues } from "./nutrition-targets";

export const mealSlots = ["breakfast", "lunch", "dinner", "snack"] as const;
export const diaryNutrients = ["kcal", "protein_g", "carbs_g", "fat_g"] as const;
export const maxEntryNutrient = 999_999.99;
export const maxPortionGrams = 9_999_999.99;
export const firstDiaryDate = "1000-01-01";
export const lastDiaryDate = "9999-12-31";

export type MealSlot = (typeof mealSlots)[number];

export interface FoodEntry extends TargetValues {
  id: number;
  logged_on: string;
  meal_slot: MealSlot;
  name: string;
  quantity_g: number | null;
  servings: number | null;
  fiber_g: number | null;
  product_id: number | null;
  recipe_id: number | null;
  source: string;
}

export interface FoodDiaryDay {
  date: string;
  today: string;
  entries: FoodEntry[];
  target: NutritionTarget | null;
  totals: TargetValues;
  fiber_g: number | null;
  mode: "normal" | "soft" | "break";
  marks: MealSlot[];
  streak: { current: number; best: number };
}

export function isDiaryDate(value: unknown): value is string {
  return isDateOnly(value) && value >= firstDiaryDate;
}

/** Sum hundredths so repeated decimal portions do not accumulate floating-point noise. */
export function sumFoodEntries(entries: readonly TargetValues[]): TargetValues {
  const cents = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
  for (const entry of entries) {
    for (const nutrient of diaryNutrients) cents[nutrient] += Math.round(entry[nutrient] * 100);
  }
  for (const nutrient of diaryNutrients) cents[nutrient] /= 100;
  return cents;
}
