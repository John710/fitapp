import type { TargetValues } from "./nutrition-targets";

export interface FoodProductInput extends TargetValues {
  name: string;
  brand?: string | null;
  barcode?: string | null;
  unit_kind: "g" | "ml";
  fiber_g?: number | null;
  serving_name?: string | null;
  serving_grams?: number | null;
  is_favorite?: boolean;
}

export interface FoodProduct extends FoodProductInput {
  id: number;
  source: "custom" | "off";
}

export interface ExternalFood extends FoodProductInput {
  barcode: string;
  partial: boolean;
}

export interface RecipeIngredient {
  product_id: number;
  quantity_g: number;
}

export interface FoodRecipe {
  id: number;
  name: string;
  description: string | null;
  servings: number;
  items: RecipeIngredient[];
  per_serving: TargetValues & { fiber_g: number | null };
}
