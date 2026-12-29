import { foodJson } from "@/lib/server/food-catalog/http";
import { listHabits, saveHabit } from "@/lib/server/wellbeing/activity";
import { requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { habitInput } from "@/lib/server/wellbeing/schemas";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const day = await requestDay(userId, request.nextUrl.searchParams.get("date"));
  if (!day) return error("errors.invalid_request", 400);
  const include = request.nextUrl.searchParams.get("archived") === "true";
  return foodJson({
    date: day.date,
    today: day.today,
    items: await listHabits(userId, day.date, day.today, include),
  });
});

export const POST = wellbeingRoute(async ({ userId, error }, request) => {
  const body = habitInput.safeParse(await request.json().catch(() => null));
  if (!body.success) return error("errors.invalid_request", 400);
  return foodJson(await saveHabit(userId, body.data), 201);
});
