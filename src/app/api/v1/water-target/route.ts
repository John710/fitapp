import { foodJson } from "@/lib/server/food-catalog/http";
import { requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { getWaterDay, saveWaterTarget } from "@/lib/server/wellbeing/hydration";
import { waterTarget } from "@/lib/server/wellbeing/schemas";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const day = await requestDay(userId, request.nextUrl.searchParams.get("date"));
  if (!day) return error("errors.invalid_request", 400);
  const data = await getWaterDay(userId, day.date, day.today);
  return foodJson({ date: day.date, amount_ml: data.target_ml });
});

export const PUT = wellbeingRoute(async ({ userId, error }, request) => {
  const body = waterTarget.safeParse(await request.json().catch(() => null));
  if (!body.success) return error("errors.invalid_request", 400);
  const day = await requestDay(userId, body.data.effective_from ?? null);
  if (!day) return error("errors.invalid_request", 400);
  await saveWaterTarget(userId, day.date, body.data.amount_ml);
  return foodJson({ effective_from: day.date, amount_ml: body.data.amount_ml });
});
