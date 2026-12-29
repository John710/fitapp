import { foodJson } from "@/lib/server/food-catalog/http";
import { getCheckin, getSleep } from "@/lib/server/wellbeing/checkins";
import { requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const day = await requestDay(userId, request.nextUrl.searchParams.get("date"));
  if (!day) return error("errors.invalid_request", 400);
  const [sleep, checkin] = await Promise.all([
    getSleep(userId, day.date),
    getCheckin(userId, day.date),
  ]);
  return foodJson({ date: day.date, today: day.today, timezone: day.timezone, sleep, checkin });
});
