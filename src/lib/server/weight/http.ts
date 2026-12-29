import { z } from "zod";
import { DbLockBusyError } from "@/lib/db-lock";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getUserLang, jsonError } from "@/lib/session";

const kg = z.number().min(20).max(500).multipleOf(0.01);
export const weightInput = z.strictObject({
  weight_kg: kg,
  note: z.string().trim().max(1000).nullable().optional(),
  preserve_note: z.boolean().optional(),
});
export const goalInput = z.strictObject({
  title: z.string().trim().min(1).max(255),
  target_value: kg,
  target_date: diaryDate.nullable().optional(),
});
export const goalUpdate = goalInput
  .partial()
  .extend({ status: z.literal("archived").optional() })
  .refine((value) => Object.keys(value).length > 0);

export async function weightError(userId: number, error: unknown) {
  if (error instanceof DbLockBusyError)
    return jsonError("weightLog.busy", await getUserLang(userId), 409);
  throw error;
}
