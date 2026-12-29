import { z } from "zod";

export const catalogId = z.int().min(1).max(2_147_483_647);
export const barcodeSchema = z
  .string()
  .trim()
  .regex(/^\d{4,24}$/);
export const quantity = z.number().min(0.01).max(999_999.99).multipleOf(0.01);
export const servings = z.number().min(0.01).max(9999.99).multipleOf(0.01);
const gramsPer100 = z.number().min(0).max(100).multipleOf(0.01);

export const productInput = z.strictObject({
  name: z.string().trim().min(1).max(255),
  brand: z.string().trim().max(255).nullable().optional(),
  barcode: barcodeSchema.nullable().optional(),
  unit_kind: z.enum(["g", "ml"]),
  kcal: z.number().min(0).max(900).multipleOf(0.01),
  protein_g: gramsPer100,
  carbs_g: gramsPer100,
  fat_g: gramsPer100,
  fiber_g: gramsPer100.nullable().optional(),
  serving_name: z.string().trim().max(100).nullable().optional(),
  serving_grams: quantity.nullable().optional(),
  is_favorite: z.boolean().optional(),
});

export const recipeInput = z.strictObject({
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(3000).nullable().optional(),
  servings,
  items: z
    .array(z.strictObject({ product_id: catalogId, quantity_g: quantity }))
    .min(1)
    .max(100),
});
