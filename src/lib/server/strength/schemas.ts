import { z } from "zod";
import { exerciseEquipment, muscleGroups } from "@/data/exercises";
import { catalogId } from "@/lib/server/food-catalog/schemas";
import { diaryDate } from "@/lib/server/food-diary/schemas";

const name = z.string().trim().min(1).max(160);
const note = z.string().trim().max(4000).nullable().optional();
const kg = z.number().min(0).max(9999.99).multipleOf(0.01);
const reps = z.int().min(1).max(100);

export const customExerciseInput = z.strictObject({
  name,
  muscle_group: z.enum(muscleGroups),
  equipment: z.enum(exerciseEquipment),
  secondary_muscles: z.array(z.enum(muscleGroups)).max(12).optional(),
  instructions: note,
  is_archived: z.boolean().optional(),
});
const planExercise = z
  .strictObject({
    exercise_id: catalogId,
    target_sets: z.int().min(1).max(20),
    target_reps_min: reps,
    target_reps_max: reps,
    target_weight_kg: kg.nullable().default(null),
    increment_kg: z.number().min(0.01).max(999.99).multipleOf(0.01).default(2.5),
    rest_seconds: z.int().min(0).max(3600).nullable().optional(),
    progression: z.enum(["none", "linear", "double"]).default("none"),
  })
  .refine((value) => value.target_reps_min <= value.target_reps_max);

export const planInput = z.strictObject({
  name,
  description: note,
  days: z
    .array(
      z.strictObject({
        name: z.string().trim().min(1).max(120),
        weekday: z.int().min(1).max(7).nullable().default(null),
        exercises: z.array(planExercise).min(1).max(20),
      }),
    )
    .min(1)
    .max(7),
});
export const planPatch = z
  .strictObject({ name: name.optional(), description: note, is_archived: z.boolean().optional() })
  .refine((value) => Object.keys(value).length > 0);
export const cycleInput = z.strictObject({
  plan_id: catalogId,
  name,
  start_date: diaryDate,
  weeks: z.int().min(4).max(12),
});
export const scheduleInput = z
  .strictObject({
    scheduled_on: diaryDate.optional(),
    status: z.enum(["planned", "skipped"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0);
export const workoutInput = z.strictObject({
  name,
  performed_on: diaryDate,
  duration_min: z.int().min(1).max(720).nullable().optional(),
  note,
  scheduled_workout_id: catalogId.nullable().optional(),
  exercises: z
    .array(
      z.strictObject({
        exercise_id: catalogId,
        note,
        sets: z
          .array(z.strictObject({ weight_kg: kg.nullable(), reps }))
          .min(1)
          .max(20),
      }),
    )
    .min(1)
    .max(30),
});
