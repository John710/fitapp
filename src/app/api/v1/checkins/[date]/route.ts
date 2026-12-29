import { foodJson } from "@/lib/server/food-catalog/http";
import { getCheckin, saveCheckin } from "@/lib/server/wellbeing/checkins";
import { type DayRoute, requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { checkinInput } from "@/lib/server/wellbeing/schemas";

export const GET = wellbeingRoute<DayRoute>(async ({ userId, error }, _request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  return day ? foodJson(await getCheckin(userId, day.date)) : error("errors.invalid_request", 400);
});

export const PUT = wellbeingRoute<DayRoute>(async ({ userId, error }, request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  const body = checkinInput.safeParse(await request.json().catch(() => null));
  if (!day || !body.success) return error("errors.invalid_request", 400);
  await saveCheckin(userId, day.date, body.data);
  return foodJson(await getCheckin(userId, day.date));
});

export const DELETE = wellbeingRoute<DayRoute>(async ({ userId, error }, _request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  if (!day) return error("errors.invalid_request", 400);
  await saveCheckin(userId, day.date, null);
  return foodJson(null);
});
