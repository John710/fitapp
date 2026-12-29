import { addDays } from "@/lib/dates";
import { isDiaryDate } from "@/lib/food-diary";
import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { strengthRoute } from "@/lib/server/strength/http";
import { getWorkoutMuscleWeek } from "@/lib/server/strength/muscles";
import { isoMonday } from "@/lib/strength";

export const GET = strengthRoute(async ({ userId, locale, error }, request) => {
  const requested = request.nextUrl.searchParams.get("week");
  if (requested !== null && !isDiaryDate(requested)) return error("errors.invalid_date_range", 400);
  const week = isoMonday(requested ?? (await getTargetContext(userId)).today);
  const end = addDays(week, 6);
  if (!isDiaryDate(week) || !isDiaryDate(end)) return error("errors.invalid_date_range", 400);
  return foodJson(await getWorkoutMuscleWeek(userId, locale, week, end));
});
