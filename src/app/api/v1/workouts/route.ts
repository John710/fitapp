import { isDiaryDate } from "@/lib/food-diary";
import { foodJson } from "@/lib/server/food-catalog/http";
import { strengthRoute } from "@/lib/server/strength/http";
import { workoutInput } from "@/lib/server/strength/schemas";
import { listWorkouts, saveWorkout } from "@/lib/server/strength/workouts";
export const GET = strengthRoute(async ({ userId, error }, request) => {
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  if (
    (from !== null && !isDiaryDate(from)) ||
    (to !== null && !isDiaryDate(to)) ||
    (from && to && from > to)
  )
    return error("errors.invalid_date_range", 400);
  return foodJson(await listWorkouts(userId, from ?? undefined, to ?? undefined));
});
export const POST = strengthRoute(async ({ userId, error }, request) => {
  const given = workoutInput.safeParse(await request.json().catch(() => null));
  return given.success
    ? foodJson(await saveWorkout(userId, given.data), 201)
    : error("errors.invalid_request", 400);
});
