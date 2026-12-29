import { z } from "zod";
import { exerciseEquipment, muscleGroups } from "@/data/exercises";
import { foodJson } from "@/lib/server/food-catalog/http";
import { listExercises, saveExercise } from "@/lib/server/strength/catalogue";
import { strengthRoute } from "@/lib/server/strength/http";
import { customExerciseInput } from "@/lib/server/strength/schemas";

const filter = z.object({
  q: z.string().trim().max(100).optional(),
  group: z.enum(muscleGroups).optional(),
  equipment: z.enum(exerciseEquipment).optional(),
  archived: z.enum(["true", "false"]).optional(),
});
export const GET = strengthRoute(async ({ userId, locale, error }, request) => {
  const given = filter.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!given.success) return error("errors.invalid_request", 400);
  const { archived, ...query } = given.data;
  return foodJson(
    await listExercises(userId, locale, { ...query, includeArchived: archived === "true" }),
  );
});
export const POST = strengthRoute(async ({ userId, locale, error }, request) => {
  const given = customExerciseInput.safeParse(await request.json().catch(() => null));
  return given.success
    ? foodJson(await saveExercise(userId, locale, given.data), 201)
    : error("errors.invalid_request", 400);
});
