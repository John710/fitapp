import { addDays } from "@/lib/dates";
import { isDiaryDate } from "@/lib/food-diary";
import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getReport } from "@/lib/server/reports";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";
import { isoMonday } from "@/lib/strength";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const week = request.nextUrl.searchParams.get("week") ?? (await getTargetContext(userId)).today;
  if (!isDiaryDate(week)) return error("errors.invalid_date_range", 400);
  const from = isoMonday(week);
  const to = addDays(from, 6);
  if (!isDiaryDate(from) || !isDiaryDate(to)) return error("errors.invalid_date_range", 400);
  return foodJson(await getReport(userId, from, to));
});
