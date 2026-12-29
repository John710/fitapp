import { addDays, diffDays } from "@/lib/dates";
import { isDiaryDate } from "@/lib/food-diary";
import { getActivitySummary } from "@/lib/server/activity";
import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const { today } = await getTargetContext(userId);
  const from = request.nextUrl.searchParams.get("from") ?? addDays(today, -29);
  const to = request.nextUrl.searchParams.get("to") ?? today;
  if (!isDiaryDate(from) || !isDiaryDate(to) || from > to || diffDays(from, to) > 365)
    return error("errors.invalid_date_range", 400);
  return foodJson({ ...(await getActivitySummary(userId, from, to)), today });
});
