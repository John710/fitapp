import { z } from "zod";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { habitIcons, measurementSites, photoPoses } from "@/lib/wellbeing";

export const waterInput = z.strictObject({
  logged_on: diaryDate.optional(),
  amount_ml: z.int().min(1).max(5000),
  request_id: z.uuid().optional(),
});
export const waterTarget = z.strictObject({
  effective_from: diaryDate.optional(),
  amount_ml: z.int().min(250).max(20000),
});
export const supplementInput = z.strictObject({
  name: z.string().trim().min(1).max(120),
  dosage: z.string().trim().max(120).nullable().optional(),
  schedule_note: z.string().trim().max(255).nullable().optional(),
  is_active: z.boolean().optional(),
});
export const habitInput = z
  .strictObject({
    name: z.string().trim().min(1).max(120),
    icon: z.enum(habitIcons).nullable().optional(),
    target_type: z.enum(["daily", "weekly"]),
    weekly_target: z.int().min(1).max(7).nullable().optional(),
  })
  .refine((value) => (value.target_type === "weekly") === (value.weekly_target != null));
export const habitEdit = z.union([habitInput, z.strictObject({ is_archived: z.boolean() })]);
export const sleepInput = z
  .strictObject({
    bedtime_at: z.iso.datetime({ offset: true }).nullable().optional(),
    wake_at: z.iso.datetime({ offset: true }).nullable().optional(),
    duration_min: z.int().min(1).max(1440).optional(),
    quality: z.int().min(1).max(5).nullable().optional(),
  })
  .refine(
    (value) =>
      Boolean(value.bedtime_at) === Boolean(value.wake_at) &&
      Boolean(value.duration_min || (value.bedtime_at && value.wake_at)),
  );
const score = z.int().min(1).max(5).nullable().optional();
export const checkinInput = z
  .strictObject({
    mood: score,
    energy: score,
    recovery: score,
    pain: z.int().min(0).max(5).nullable().optional(),
    resting_hr: z.int().min(25).max(250).nullable().optional(),
    note: z.string().trim().max(4000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0);
export const measurementsInput = z.strictObject({
  sites: z.partialRecord(z.enum(measurementSites), z.number().min(0.1).max(999.9).multipleOf(0.1)),
});
export const compositionInput = z
  .strictObject({
    body_fat_pct: z.number().min(0).max(100).multipleOf(0.1).nullable(),
    muscle_pct: z.number().min(0).max(80).multipleOf(0.1).nullable(),
  })
  .refine((value) => value.body_fat_pct !== null || value.muscle_pct !== null);
export const progressPhotoInput = z.object({ taken_on: diaryDate, pose: z.enum(photoPoses) });
