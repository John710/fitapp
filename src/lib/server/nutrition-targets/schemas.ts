import { z } from "zod";
import { isDateOnly } from "@/lib/dates";
import { goalDirections, macroPresetsList, maxTargetAmount } from "@/lib/nutrition-targets";

const percentage = z.int().min(0).max(100);
const shares = z
  .strictObject({ protein: percentage, carbs: percentage, fat: percentage })
  .refine(({ protein, carbs, fat }) => protein + carbs + fat === 100);

export const calculationInput = z
  .strictObject({
    weight_kg: z.number().min(20).max(500).multipleOf(0.01).optional(),
    direction: z.enum(goalDirections),
    rate_kg_per_week: z.number().min(0.1).max(1).multipleOf(0.1).optional(),
    preset: z.enum(macroPresetsList),
    shares: shares.optional(),
  })
  .refine((value) => (value.direction === "maintain") === (value.rate_kg_per_week === undefined))
  .refine((value) => (value.preset === "custom") === (value.shares !== undefined));

export type CalculationInput = z.infer<typeof calculationInput>;

const grams = z.number().min(0).max(maxTargetAmount).multipleOf(0.1);
const values = z.strictObject({
  kcal: grams.min(0.1),
  protein_g: grams,
  carbs_g: grams,
  fat_g: grams,
});
export const targetDay = z.string().refine((day) => isDateOnly(day) && day >= "1000-01-01");
const dates = {
  effective_from: targetDay.optional(),
  fiber_g: grams.nullable().optional(),
};

export const targetUpdate = z.discriminatedUnion("source", [
  values.extend({ ...dates, source: z.literal("manual") }),
  z.strictObject({
    ...dates,
    source: z.literal("calculated"),
    calculation: calculationInput,
    expected: values,
  }),
]);
