import { foodJson } from "@/lib/server/food-catalog/http";
import { requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { addWater, getWaterDay } from "@/lib/server/wellbeing/hydration";
import { waterInput } from "@/lib/server/wellbeing/schemas";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const day = await requestDay(userId, request.nextUrl.searchParams.get("date"));
  return day
    ? foodJson(await getWaterDay(userId, day.date, day.today))
    : error("errors.invalid_request", 400);
});

export const POST = wellbeingRoute(async ({ userId, error }, request) => {
  const body = waterInput.safeParse(await request.json().catch(() => null));
  if (!body.success) return error("errors.invalid_request", 400);
  const day = await requestDay(userId, body.data.logged_on ?? null);
  if (!day) return error("errors.invalid_request", 400);
  const { amount_ml, request_id } = body.data;
  const row = await addWater(userId, day.date, amount_ml, request_id);
  return foodJson({ id: row.id, logged_on: row.loggedOn, amount_ml: row.amountMl }, 201);
});
