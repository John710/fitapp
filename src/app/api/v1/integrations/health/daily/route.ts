import { foodJson } from "@/lib/server/food-catalog/http";
import { readDailyHealthMetric } from "@/lib/server/health-metrics";
import { requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const day = await requestDay(userId, request.nextUrl.searchParams.get("date"));
  if (!day) return error("errors.invalid_request", 400);
  return foodJson({ date: day.date, metrics: await readDailyHealthMetric(userId, day.date) });
});
